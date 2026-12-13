import { useCallback, useEffect, useRef, useState } from 'react';
import { Cpu, Database, FolderSearch, Lock, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { LocalModelsDiscoveryResponse, RagDocumentSummary, UserSetting } from '../../types/models';
import { LuxuryButton, LuxurySelect } from '../ui';

interface LocalAiCapabilities {
  desktopMode: boolean;
  ragStorageDir: string;
  fts5Ready: boolean;
}

export function LocalAiDiscoveryPanel({
  settings,
  onUpdate,
}: {
  settings: UserSetting;
  onUpdate: (patch: Partial<UserSetting>) => Promise<void>;
}) {
  const [discovery, setDiscovery] = useState<LocalModelsDiscoveryResponse | null>(null);
  const [probing, setProbing] = useState(false);
  const [caps, setCaps] = useState<LocalAiCapabilities | null>(null);
  const [ragDocs, setRagDocs] = useState<RagDocumentSummary[]>([]);
  const [ragFolder, setRagFolder] = useState(settings.ragFolderPath || '');
  const [ragBusy, setRagBusy] = useState(false);
  const [ragStatusMsg, setRagStatusMsg] = useState<string | null>(null);
  const ragFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRagFolder(settings.ragFolderPath || '');
  }, [settings.ragFolderPath]);

  const loadDiscoveryAndRag = useCallback(async () => {
    setProbing(true);
    try {
      const [modelsRes, capsRes, docsRes] = await Promise.all([
        apiFetch('/api/ai/local-models'),
        apiFetch('/api/ai/capabilities'),
        apiFetch('/api/ai/rag/documents'),
      ]);
      if (modelsRes.ok) setDiscovery((await modelsRes.json()) as LocalModelsDiscoveryResponse);
      if (capsRes.ok) setCaps((await capsRes.json()) as LocalAiCapabilities);
      if (docsRes.ok) {
        const d = (await docsRes.json()) as { documents?: RagDocumentSummary[] };
        if (Array.isArray(d.documents)) setRagDocs(d.documents);
      }
    } catch {
      // silent fallback when probing offline
    } finally {
      setProbing(false);
    }
  }, []);

  useEffect(() => {
    void loadDiscoveryAndRag();
  }, [loadDiscoveryAndRag]);

  const handleScanIndex = async () => {
    setRagBusy(true);
    setRagStatusMsg(null);
    try {
      const res = await apiFetch('/api/ai/rag/index', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folderPath: ragFolder.trim() || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        summary?: { indexedFiles: number; totalChunks: number; capabilityMessage?: string };
        documents?: RagDocumentSummary[];
      };
      if (Array.isArray(data.documents)) setRagDocs(data.documents);
      if (data.summary) {
        setRagStatusMsg(
          data.summary.capabilityMessage ||
            `Đã lập chỉ mục ${data.summary.indexedFiles} tệp (${data.summary.totalChunks} đoạn FTS5).`
        );
      }
    } finally {
      setRagBusy(false);
    }
  };

  const handleUploadRagFile = async (file: File) => {
    setRagBusy(true);
    setRagStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch('/api/ai/rag/upload', { method: 'POST', body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        document?: RagDocumentSummary;
        documents?: RagDocumentSummary[];
        error?: string;
      };
      if (!res.ok) {
        setRagStatusMsg(data.error || 'Không thể nạp tài liệu.');
        return;
      }
      if (Array.isArray(data.documents)) setRagDocs(data.documents);
      if (data.document) setRagStatusMsg(`Đã nạp "${data.document.fileName}" (${data.document.chunkCount} đoạn).`);
    } finally {
      setRagBusy(false);
    }
  };

  const handleClearRag = async () => {
    setRagBusy(true);
    try {
      const res = await apiFetch('/api/ai/rag/documents', { method: 'DELETE' });
      if (res.ok) {
        setRagDocs([]);
        setRagStatusMsg('Đã xóa toàn bộ chỉ mục RAG cục bộ.');
      }
    } finally {
      setRagBusy(false);
    }
  };

  const discoveredOptions = (discovery?.models ?? []).map((m) => ({
    value: m.id,
    label: `${m.name} (${m.provider}${m.parameterSize ? ` · ${m.parameterSize}` : ''})`,
  }));

  const fastOptions = [
    { value: 'auto:fast', label: 'Tự động Nhanh (3B–7B / auto:fast)' },
    ...discoveredOptions.filter((o) => o.value !== 'auto:fast'),
  ];
  const deepOptions = [
    { value: 'auto:balanced', label: 'Tự động Chuyên sâu (14B+ / auto:balanced)' },
    ...discoveredOptions.filter((o) => o.value !== 'auto:balanced'),
  ];

  const isLocked = Boolean(settings.localOnlyLock);

  return (
    <div className="space-y-4 border-t border-[var(--border-hairline)] pt-4">
      {/* Dual-Model Auto-Discovery */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Cpu className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Nhận diện Model Nội Bộ &amp; Dual-Model Routing</span>
          </div>
          <LuxuryButton
            variant="secondary"
            size="sm"
            loading={probing}
            onClick={() => void loadDiscoveryAndRag()}
            data-attr="refresh-local-models"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Quét cổng AI cục bộ
          </LuxuryButton>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className={`rounded-full border px-2.5 py-0.5 font-medium ${discovery?.providers.ollama.connected ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'}`}>
            Ollama · {discovery?.providers.ollama.connected ? `${discovery.providers.ollama.count} model` : 'Chưa bật'}
          </span>
          <span className={`rounded-full border px-2.5 py-0.5 font-medium ${discovery?.providers.lmstudio.connected ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'}`}>
            LM Studio · {discovery?.providers.lmstudio.connected ? `${discovery.providers.lmstudio.count} model` : 'Chưa bật'}
          </span>
          <span className={`rounded-full border px-2.5 py-0.5 font-medium ${discovery?.providers.freellmapi.connected ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-primary)]' : 'border-[var(--border-hairline)] text-[var(--text-muted)]'}`}>
            FreeLLMAPI · {discovery?.providers.freellmapi.connected ? `${discovery.providers.freellmapi.count} model` : 'Chưa bật'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">Model Nhanh (3B–7B · tạo việc &lt; 1s)</label>
            <LuxurySelect
              label="Chọn Model Nhanh"
              value={settings.fastLocalModel || 'auto:fast'}
              onChange={(val) => void onUpdate({ fastLocalModel: val })}
              options={fastOptions}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--text-secondary)]">Model Chuyên Sâu (14B+ · file &amp; research)</label>
            <LuxurySelect
              label="Chọn Model Chuyên Sâu"
              value={settings.deepLocalModel || 'auto:balanced'}
              onChange={(val) => void onUpdate({ deepLocalModel: val })}
              options={deepOptions}
            />
          </div>
        </div>
      </div>

      {/* SQLite FTS5 RAG */}
      <div className="space-y-2.5 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Database className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Bộ nhớ Ngữ nghĩa Cục bộ (SQLite FTS5 RAG)</span>
          </div>
          <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
            {ragDocs.length} tệp · {caps?.fts5Ready ? 'FTS5 BM25 sẵn sàng' : 'SQLite Search'}
          </span>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={ragFolder}
            disabled={!caps?.desktopMode}
            onChange={(e) => setRagFolder(e.target.value)}
            placeholder={caps?.desktopMode ? 'Đường dẫn thư mục cần quét...' : 'Sandbox server/data/rag-docs (Web Mode)'}
            className="font-mono-num min-h-[44px] w-full flex-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-elevated)] px-3 text-xs text-[var(--text-primary)] disabled:opacity-70"
          />
          <input
            ref={ragFileRef}
            type="file"
            accept=".docx,.xlsx,.xls,.csv,.md,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void handleUploadRagFile(f);
            }}
          />
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            <LuxuryButton variant="secondary" size="sm" loading={ragBusy} onClick={() => void handleScanIndex()} data-attr="rag-scan-index" className="min-h-[42px] w-full sm:w-auto" leftIcon={<FolderSearch className="h-3.5 w-3.5" />}>
              Quét &amp; Lập chỉ mục tài liệu
            </LuxuryButton>
            <LuxuryButton variant="secondary" size="sm" disabled={ragBusy} onClick={() => ragFileRef.current?.click()} data-attr="rag-upload-file" className="min-h-[42px] w-full sm:w-auto" leftIcon={<Upload className="h-3.5 w-3.5" />}>
              Nạp file
            </LuxuryButton>
            {ragDocs.length > 0 && (
              <LuxuryButton variant="danger" size="sm" disabled={ragBusy} onClick={() => void handleClearRag()} className="min-h-[42px] w-full sm:w-auto" leftIcon={<Trash2 className="h-3.5 w-3.5" />}>
                Xóa
              </LuxuryButton>
            )}
          </div>
        </div>
        {ragStatusMsg && <p className="text-xs font-medium text-[var(--accent-primary)]">{ragStatusMsg}</p>}
      </div>

      {/* Air-Gapped Local-Only Lock */}
      <div className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${isLocked ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]' : 'border-[var(--border-hairline)] bg-[var(--surface-subtle)]'}`}>
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            {isLocked ? <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" /> : <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />}
            <span>Khóa Ngoại Tuyến 100% (Local-Only Lock)</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            Khi bật: chặn Gemini Cloud, tắt đọc URL web &amp; Firecrawl, tạm dừng đồng bộ Firestore và Analytics.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isLocked}
          data-attr="local-only-lock-toggle"
          onClick={() => void onUpdate({ localOnlyLock: !isLocked })}
          className={`relative inline-flex h-11 w-16 shrink-0 items-center rounded-full border transition-colors ${isLocked ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]' : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'}`}
        >
          <span className={`inline-block h-8 w-8 rounded-full bg-white shadow-xs transition-transform ${isLocked ? 'translate-x-7' : 'translate-x-1'}`} />
        </button>
      </div>
    </div>
  );
}
