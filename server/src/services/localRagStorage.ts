import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { prisma } from '../lib/prisma';
import {
  AttachmentValidationError,
  MAX_ATTACHMENT_BYTES,
  parseDocumentAttachment,
  validateDocumentMagicBytes,
} from './documentParserService';

export const ALLOWED_RAG_EXTS = new Set(['.docx', '.xlsx', '.xls', '.csv', '.md', '.txt']);
const MAX_CHUNKS_PER_DOC = 60;
const CHUNK_SIZE = 720;
const CHUNK_OVERLAP = 100;

interface SqliteStmtLike {
  run: (...params: Array<string | number | null>) => unknown;
  all: (...params: Array<string | number | null>) => Array<Record<string, unknown>>;
}
interface SqliteDbLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStmtLike;
}

let ftsDb: SqliteDbLike | null = null;
let ftsInitialized = false;
let fts5Supported = false;

export function getFtsDatabase(): SqliteDbLike | null {
  if (ftsInitialized) return ftsDb;
  ftsInitialized = true;
  try {
    // Use dedicated FTS5 SQLite file so Prisma `prisma db push` on dev.db never sees shadow FTS tables.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('node:sqlite') as { DatabaseSync?: new (p: string) => SqliteDbLike };
    if (!mod?.DatabaseSync) return null;
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
    const db = new mod.DatabaseSync(path.join(dataDir, 'rag-fts5.db'));
    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS rag_chunks_fts USING fts5(
        chunkId UNINDEXED,
        docId UNINDEXED,
        fileName,
        content,
        tokenize='unicode61 remove_diacritics 2'
      );
    `);
    ftsDb = db;
    fts5Supported = true;
  } catch {
    ftsDb = null;
    fts5Supported = false;
  }
  return ftsDb;
}

export function isFts5Supported(): boolean {
  getFtsDatabase();
  return fts5Supported;
}

export async function ensureRagTables(): Promise<{ fts5: boolean }> {
  const db = getFtsDatabase();
  return { fts5: Boolean(db && fts5Supported) };
}

function splitIntoChunks(text: string): string[] {
  const clean = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length && chunks.length < MAX_CHUNKS_PER_DOC) {
    const end = Math.min(start + CHUNK_SIZE, clean.length);
    const slice = clean.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= clean.length) break;
    start = Math.max(0, end - CHUNK_OVERLAP);
  }
  return chunks;
}

export async function tryOllamaEmbed(text: string): Promise<number[] | null> {
  if (!existsSync('/.dockerenv') && process.env.DISABLE_LOCAL_EMBED === '1') return null;
  const baseUrl = existsSync('/.dockerenv')
    ? 'http://host.docker.internal:11434'
    : 'http://127.0.0.1:11434';
  for (const model of ['nomic-embed-text', 'bge-m3']) {
    try {
      const res = await fetch(`${baseUrl}/api/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt: text.slice(0, 1200) }),
        signal: AbortSignal.timeout(1200),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { embedding?: number[] };
      if (Array.isArray(data.embedding) && data.embedding.length > 0) return data.embedding;
    } catch {
      return null;
    }
  }
  return null;
}

export function cosineSim(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na > 0 && nb > 0 ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}

export async function extractRagTextFromBuffer(buffer: Buffer, fileName: string): Promise<string> {
  const ext = path.extname(fileName).toLowerCase();
  if (!ALLOWED_RAG_EXTS.has(ext)) {
    throw new AttachmentValidationError(`Chỉ hỗ trợ .docx, .xlsx, .xls, .csv, .md, .txt (nhận ${ext || 'không rõ'}).`);
  }
  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new AttachmentValidationError('Tệp vượt quá giới hạn 5MB cho RAG cục bộ.');
  }
  if (ext === '.md' || ext === '.txt') {
    validateDocumentMagicBytes(buffer, ext);
    return buffer.toString('utf8').slice(0, 40000);
  }
  const parsed = await parseDocumentAttachment(fileName, buffer);
  return parsed.extractedContext;
}

export async function upsertIndexedDocument(
  filePath: string,
  fileName: string,
  content: string,
  sizeBytes: number
) {
  const db = getFtsDatabase();
  const ext = path.extname(fileName).toLowerCase().replace('.', '') || 'txt';
  const chunks = splitIntoChunks(content);

  const doc = await prisma.ragDocument.upsert({
    where: { filePath },
    update: { fileName, fileType: ext, chunkCount: chunks.length, sizeBytes },
    create: { filePath, fileName, fileType: ext, chunkCount: chunks.length, sizeBytes },
  });

  await prisma.ragChunk.deleteMany({ where: { docId: doc.id } });
  if (db) {
    db.prepare(`DELETE FROM rag_chunks_fts WHERE docId = ?`).run(doc.id);
  }

  let canEmbed = chunks.length > 0 && chunks.length <= 10;
  const insertFts = db
    ? db.prepare(`INSERT INTO rag_chunks_fts (chunkId, docId, fileName, content) VALUES (?, ?, ?, ?)`)
    : null;

  for (let i = 0; i < chunks.length; i += 1) {
    const chunkId = `${doc.id}::${i}`;
    let vecJson: string | null = null;
    if (canEmbed) {
      const vec = await tryOllamaEmbed(chunks[i]);
      if (vec) vecJson = JSON.stringify(vec);
      else canEmbed = false;
    }
    await prisma.ragChunk.create({
      data: { chunkId, docId: doc.id, fileName, chunkIndex: i, content: chunks[i], embedding: vecJson },
    });
    if (insertFts) insertFts.run(chunkId, doc.id, fileName, chunks[i]);
  }
  return doc;
}

export async function listRagDocuments() {
  return prisma.ragDocument.findMany({ orderBy: { updatedAt: 'desc' } });
}

export async function clearRagIndex() {
  const db = getFtsDatabase();
  if (db) db.exec(`DELETE FROM rag_chunks_fts`);
  await prisma.ragChunk.deleteMany({});
  await prisma.ragDocument.deleteMany({});
}
