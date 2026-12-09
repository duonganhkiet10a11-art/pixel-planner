import { prisma } from '../lib/prisma';
import { probeLocalModels } from './localModelDiscovery';
import { cosineSim, getFtsDatabase, tryOllamaEmbed } from './localRagStorage';
import type { WebSourceMeta } from './webContextService';

export interface HybridRagHit {
  docId: string;
  fileName: string;
  filePath: string;
  content: string;
  score: number;
}

const foldDiacritics = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Deterministic 128-dim local semantic vector combining word tokens and character trigrams. */
export function computeLocalVector(text: string): number[] {
  const vec = new Array<number>(128).fill(0);
  const clean = foldDiacritics(text).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
  if (!clean) return vec;
  const tokens = clean.split(/\s+/).filter((t) => t.length >= 2);
  const addFeature = (feat: string, weight: number) => {
    let h = 2166136261;
    for (let i = 0; i < feat.length; i += 1) {
      h ^= feat.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    vec[Math.abs(h) % 128] += weight;
  };
  for (const tok of tokens) {
    addFeature(tok, 1.5);
    for (let i = 0; i <= tok.length - 3; i += 1) {
      addFeature(tok.slice(i, i + 3), 0.5);
    }
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
  return norm > 0 ? vec.map((v) => v / norm) : vec;
}

/** Auto-detect Ollama / LM Studio / local OpenAI models and choose optimal model for fast vs deep tasks. */
export async function selectOptimalLocalModel(
  customLocalUrl: string | undefined,
  taskKind: 'fast' | 'deep'
): Promise<{ model: string; endpoint: string; provider: 'ollama' | 'lmstudio' | 'freellmapi' } | null> {
  const probed = await probeLocalModels(customLocalUrl);
  const localOnly = probed.models.filter((m) => m.provider === 'ollama' || m.provider === 'lmstudio');
  const pool = localOnly.length > 0 ? localOnly : probed.models;
  if (pool.length === 0) return null;

  if (taskKind === 'fast') {
    const preferred =
      pool.find((m) => /qwen2\.5:3b|gemma2?:2b|llama3\.2:3b|3b|2b/i.test(m.id)) ||
      pool.find((m) => m.tier === 'fast') ||
      pool[0];
    return { model: preferred.id, endpoint: preferred.endpoint, provider: preferred.provider };
  }

  const deepPick =
    pool.find((m) => /(?:7b|8b|14b|27b|32b|70b)/i.test(m.id)) ||
    pool.find((m) => m.tier === 'deep') ||
    pool[0];
  return { model: deepPick.id, endpoint: deepPick.endpoint, provider: deepPick.provider };
}

/** Hybrid search blending SQLite FTS5 BM25 (exact keywords/codes/dates) with Vector Cosine Similarity. */
export async function hybridSearchRag(query: string, limit = 4): Promise<{
  hits: HybridRagHit[];
  sourceMetas: WebSourceMeta[];
  contextSection: string;
}> {
  const docCount = await prisma.ragDocument.count();
  if (docCount === 0 || !query.trim()) return { hits: [], sourceMetas: [], contextSection: '' };

  const terms = query
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 2)
    .slice(0, 8);
  if (terms.length === 0) return { hits: [], sourceMetas: [], contextSection: '' };

  type Candidate = { docId: string; fileName: string; content: string; embedding?: string | null; bm25Rank: number };
  const candidateMap = new Map<string, Candidate>();
  const ftsDb = getFtsDatabase();

  if (ftsDb) {
    const ftsQuery = terms.map((t) => `"${t}"`).join(' OR ');
    try {
      const ftsRows = ftsDb
        .prepare(
          `SELECT chunkId, docId, fileName, content, bm25(rag_chunks_fts) AS rank
           FROM rag_chunks_fts WHERE rag_chunks_fts MATCH ? ORDER BY rank ASC LIMIT ?`
        )
        .all(ftsQuery, limit * 3) as Array<{ chunkId: string; docId: string; fileName: string; content: string }>;

      if (ftsRows.length > 0) {
        const stored = await prisma.ragChunk.findMany({
          where: { chunkId: { in: ftsRows.map((r) => r.chunkId) } },
          select: { chunkId: true, embedding: true },
        });
        const embedMap = new Map(stored.map((s) => [s.chunkId, s.embedding]));
        ftsRows.forEach((r, idx) => {
          candidateMap.set(r.chunkId, {
            docId: r.docId,
            fileName: r.fileName,
            content: r.content,
            embedding: embedMap.get(r.chunkId) ?? null,
            bm25Rank: 1 / (idx + 1),
          });
        });
      }
    } catch { /* fallback to Prisma scan */ }
  }

  const allChunks = await prisma.ragChunk.findMany({ take: 200 });
  const foldedTerms = terms.map(foldDiacritics);
  for (const c of allChunks) {
    if (candidateMap.has(c.chunkId)) continue;
    const hay = foldDiacritics(`${c.fileName} ${c.content}`);
    const hits = foldedTerms.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
    if (hits > 0 || candidateMap.size < limit * 2) {
      candidateMap.set(c.chunkId, {
        docId: c.docId,
        fileName: c.fileName,
        content: c.content,
        embedding: c.embedding,
        bm25Rank: hits * 0.4,
      });
    }
  }

  const candidates = Array.from(candidateMap.values());
  if (candidates.length === 0) return { hits: [], sourceMetas: [], contextSection: '' };

  const ollamaQueryVec = candidates.some((r) => Boolean(r.embedding)) ? await tryOllamaEmbed(query) : null;
  const localQueryVec = computeLocalVector(query);
  const docs = await prisma.ragDocument.findMany({ where: { id: { in: candidates.map((r) => r.docId) } } });
  const docPathMap = new Map(docs.map((d) => [d.id, d.filePath]));

  const scored: HybridRagHit[] = candidates
    .map((r) => {
      let vecScore = cosineSim(localQueryVec, computeLocalVector(`${r.fileName} ${r.content}`)) * 1.5;
      if (ollamaQueryVec && r.embedding) {
        try {
          vecScore += cosineSim(ollamaQueryVec, JSON.parse(r.embedding) as number[]) * 2.0;
        } catch { /* ignore */ }
      }
      return {
        docId: r.docId,
        fileName: r.fileName,
        filePath: docPathMap.get(r.docId) || r.fileName,
        content: r.content,
        score: r.bm25Rank + vecScore,
      };
    })
    .filter((h) => h.score > 0.15)
    .sort((a, b) => b.score - a.score);

  const topHits = scored.slice(0, limit);
  const seenFiles = new Set<string>();
  const sourceMetas: WebSourceMeta[] = [];
  for (const hit of topHits) {
    if (seenFiles.has(hit.fileName)) continue;
    seenFiles.add(hit.fileName);
    sourceMetas.push({
      url: `#rag:${encodeURIComponent(hit.fileName)}`,
      domain: 'Tài liệu nội bộ',
      title: hit.fileName,
      via: 'local-rag',
      snippet: hit.content.slice(0, 140),
    });
  }

  const contextSection = topHits.length === 0
    ? ''
    : [
        '[NGUỒN TÀI LIỆU NỘI BỘ (Hybrid SQLite FTS5 + Vector RAG)]',
        ...topHits.map((h, i) => `(${i + 1}) [${h.fileName}]: ${h.content}`),
      ].join('\n');

  return { hits: topHits, sourceMetas, contextSection };
}
