import fs from 'node:fs/promises';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { prisma } from '../lib/prisma';
import { decodeMulterFilename, MAX_ATTACHMENT_BYTES } from './documentParserService';
import {
  ALLOWED_RAG_EXTS,
  clearRagIndex,
  cosineSim,
  ensureRagTables,
  extractRagTextFromBuffer,
  getFtsDatabase,
  listRagDocuments,
  tryOllamaEmbed,
  upsertIndexedDocument,
} from './localRagStorage';
import type { WebSourceMeta } from './webContextService';

export { clearRagIndex, ensureRagTables, listRagDocuments };

export interface RagSearchHit {
  docId: string;
  fileName: string;
  filePath: string;
  content: string;
  score: number;
}

export interface RagIndexSummary {
  indexedFiles: number;
  skippedFiles: number;
  totalChunks: number;
  folderUsed: string;
  desktopMode: boolean;
  capabilityMessage?: string;
}

export function getSandboxRagDir(): string {
  const dir = path.resolve(process.cwd(), 'data', 'rag-docs');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

export function isDesktopModeEnabled(): boolean {
  return process.env.PIXEL_DESKTOP_MODE === '1';
}

export async function saveAndIndexUploadedRagFile(buffer: Buffer, rawOriginalName: string) {
  const fileName = path.basename(decodeMulterFilename(rawOriginalName)).replace(/[<>:"/\\|?*]+/g, '_');
  const text = await extractRagTextFromBuffer(buffer, fileName);
  const targetPath = path.join(getSandboxRagDir(), fileName);
  await fs.writeFile(targetPath, buffer);
  return upsertIndexedDocument(targetPath, fileName, text, buffer.length);
}

export async function scanAndIndexDirectory(requestedFolder?: string): Promise<RagIndexSummary> {
  await ensureRagTables();
  const sandboxDir = getSandboxRagDir();
  const desktopMode = isDesktopModeEnabled();
  const trimmed = requestedFolder?.trim();

  let targetDir = sandboxDir;
  let capabilityMessage: string | undefined;

  if (trimmed) {
    const resolved = path.resolve(trimmed);
    const insideSandbox = resolved === sandboxDir || resolved.startsWith(`${sandboxDir}${path.sep}`);
    if (insideSandbox || desktopMode) targetDir = resolved;
    else {
      capabilityMessage =
        'Chế độ Web/Cloud chỉ quét thư mục sandbox cục bộ. Bật PIXEL_DESKTOP_MODE=1 để quét thư mục ngoài trên máy tính.';
    }
  }

  let entries: string[] = [];
  try {
    entries = await fs.readdir(targetDir);
  } catch {
    const totalChunks = await prisma.ragDocument.aggregate({ _sum: { chunkCount: true } }).then((r) => r._sum.chunkCount || 0);
    return {
      indexedFiles: 0,
      skippedFiles: 0,
      totalChunks,
      folderUsed: targetDir,
      desktopMode,
      capabilityMessage: capabilityMessage || `Không thể mở thư mục: ${targetDir}`,
    };
  }

  let indexedFiles = 0;
  let skippedFiles = 0;
  for (const entry of entries) {
    const ext = path.extname(entry).toLowerCase();
    if (!ALLOWED_RAG_EXTS.has(ext)) {
      skippedFiles += 1;
      continue;
    }
    const fullPath = path.join(targetDir, entry);
    try {
      const stat = await fs.stat(fullPath);
      if (!stat.isFile() || stat.size > MAX_ATTACHMENT_BYTES) {
        skippedFiles += 1;
        continue;
      }
      const buf = await fs.readFile(fullPath);
      const text = await extractRagTextFromBuffer(buf, entry);
      if (!text.trim()) {
        skippedFiles += 1;
        continue;
      }
      await upsertIndexedDocument(fullPath, entry, text, stat.size);
      indexedFiles += 1;
    } catch {
      skippedFiles += 1;
    }
  }

  const totalChunks = await prisma.ragDocument.aggregate({ _sum: { chunkCount: true } }).then((r) => r._sum.chunkCount || 0);
  return { indexedFiles, skippedFiles, totalChunks, folderUsed: targetDir, desktopMode, capabilityMessage };
}

export async function searchLocalRag(query: string, limit = 4): Promise<{
  hits: RagSearchHit[];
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

  type CandidateChunk = { docId: string; fileName: string; content: string; embedding?: string | null; rankScore: number };
  let candidates: CandidateChunk[] = [];
  const ftsDb = getFtsDatabase();

  if (ftsDb) {
    const ftsQuery = terms.map((t) => `"${t}"`).join(' OR ');
    try {
      const ftsRows = ftsDb
        .prepare(
          `SELECT chunkId, docId, fileName, content, bm25(rag_chunks_fts) AS rank
           FROM rag_chunks_fts
           WHERE rag_chunks_fts MATCH ?
           ORDER BY rank ASC
           LIMIT ?`
        )
        .all(ftsQuery, limit * 2) as Array<{ chunkId: string; docId: string; fileName: string; content: string }>;

      if (ftsRows.length > 0) {
        const stored = await prisma.ragChunk.findMany({
          where: { chunkId: { in: ftsRows.map((r) => r.chunkId) } },
          select: { chunkId: true, embedding: true },
        });
        const embedMap = new Map(stored.map((s) => [s.chunkId, s.embedding]));
        candidates = ftsRows.map((r, idx) => ({
          docId: r.docId,
          fileName: r.fileName,
          content: r.content,
          embedding: embedMap.get(r.chunkId) ?? null,
          rankScore: 1 / (idx + 1),
        }));
      }
    } catch {
      candidates = [];
    }
  }

  if (candidates.length === 0) {
    const allChunks = await prisma.ragChunk.findMany({ take: 200 });
    candidates = allChunks
      .map((c) => {
        const hay = `${c.fileName} ${c.content}`.toLowerCase();
        const hits = terms.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0);
        return {
          docId: c.docId,
          fileName: c.fileName,
          content: c.content,
          embedding: c.embedding,
          rankScore: hits,
        };
      })
      .filter((c) => c.rankScore > 0)
      .sort((a, b) => b.rankScore - a.rankScore)
      .slice(0, limit * 2);
  }

  if (candidates.length === 0) return { hits: [], sourceMetas: [], contextSection: '' };

  const queryVec = candidates.some((r) => Boolean(r.embedding)) ? await tryOllamaEmbed(query) : null;
  const docs = await prisma.ragDocument.findMany({ where: { id: { in: candidates.map((r) => r.docId) } } });
  const docPathMap = new Map(docs.map((d) => [d.id, d.filePath]));

  const scored: RagSearchHit[] = candidates.map((r) => ({
    docId: r.docId,
    fileName: r.fileName,
    filePath: docPathMap.get(r.docId) || r.fileName,
    content: r.content,
    score:
      r.rankScore +
      (queryVec && r.embedding
        ? (() => {
            try {
              return cosineSim(queryVec, JSON.parse(r.embedding) as number[]) * 2;
            } catch {
              return 0;
            }
          })()
        : 0),
  }));

  scored.sort((a, b) => b.score - a.score);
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

  const contextSection = [
    '[NGUỒN TÀI LIỆU NỘI BỘ (SQLite FTS5 RAG) — Trích dẫn tên file rõ ràng khi trả lời]',
    ...topHits.map((h, i) => `(${i + 1}) [${h.fileName}]: ${h.content}`),
  ].join('\n');

  return { hits: topHits, sourceMetas, contextSection };
}
