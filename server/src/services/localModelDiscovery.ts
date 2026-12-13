import fs from 'node:fs';
import { isRestrictedLocalAiTarget } from './webContextService';

export interface DiscoveredLocalModel {
  id: string;
  name: string;
  provider: 'ollama' | 'lmstudio' | 'freellmapi';
  parameterSize?: string;
  tier: 'fast' | 'deep' | 'vision' | 'auto';
  endpoint: string;
}

export interface LocalModelsDiscoveryResult {
  providers: {
    ollama: { connected: boolean; count: number };
    lmstudio: { connected: boolean; count: number };
    freellmapi: { connected: boolean; count: number };
  };
  models: DiscoveredLocalModel[];
  visionModels: DiscoveredLocalModel[];
}

function rewriteLoopback(url: string): string {
  if (fs.existsSync('/.dockerenv')) {
    return url.replace(/^http:\/\/(127\.0\.0\.1|localhost)(?=[:/]|$)/i, 'http://host.docker.internal');
  }
  return url;
}

function classifyModel(id: string): { tier: DiscoveredLocalModel['tier']; sizeLabel?: string } {
  const lower = id.toLowerCase();
  if (/(llava|qwen2\.5-vl|qwen2-vl|minicpm-v|llama3\.2-vision|moondream|bakllava|\bvl\b|vision)/i.test(lower)) {
    return { tier: 'vision' };
  }
  const sizeMatch = lower.match(/(\d+(?:\.\d+)?)b\b/);
  const sizeNum = sizeMatch ? Number(sizeMatch[1]) : null;
  const sizeLabel = sizeMatch ? `${sizeMatch[1].toUpperCase()}B` : undefined;

  if ((sizeNum !== null && sizeNum >= 13) || /(deepseek-r1|70b|32b|27b|14b|pro|reasoning|balanced)/i.test(lower)) {
    return { tier: 'deep', sizeLabel };
  }
  if ((sizeNum !== null && sizeNum <= 9) || /(mini|tiny|flash|nano|fast|3b|4b|7b|8b)/i.test(lower)) {
    return { tier: 'fast', sizeLabel };
  }
  return { tier: 'auto', sizeLabel };
}

async function fetchJsonSafe(url: string, timeoutMs = 1500): Promise<unknown | null> {
  const target = rewriteLoopback(url);
  if (isRestrictedLocalAiTarget(target)) return null;
  try {
    const res = await fetch(target, { redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function probeLocalModels(customLocalUrl?: string): Promise<LocalModelsDiscoveryResult> {
  const ollamaOrigin = (() => {
    try {
      const u = new URL(customLocalUrl || '');
      if (u.port === '11434') return u.origin;
    } catch {
      // default
    }
    return 'http://127.0.0.1:11434';
  })();

  const freellmBase = (() => {
    try {
      const u = new URL(customLocalUrl || 'http://127.0.0.1:3002/v1');
      if (u.port !== '11434' && u.port !== '1234') return `${u.origin}/v1`;
    } catch {
      // default
    }
    return 'http://127.0.0.1:3002/v1';
  })();

  const [ollamaRaw, lmStudioRaw, freellmRaw] = await Promise.all([
    fetchJsonSafe(`${ollamaOrigin}/api/tags`),
    fetchJsonSafe('http://127.0.0.1:1234/v1/models'),
    fetchJsonSafe(`${freellmBase}/models`),
  ]);

  const models: DiscoveredLocalModel[] = [];
  let ollamaCount = 0;
  let lmStudioCount = 0;
  let freellmCount = 0;

  if (ollamaRaw && typeof ollamaRaw === 'object' && Array.isArray((ollamaRaw as { models?: unknown[] }).models)) {
    for (const item of (ollamaRaw as { models: Array<{ name?: string; details?: { parameter_size?: string } }> }).models) {
      if (!item?.name) continue;
      const meta = classifyModel(item.name);
      models.push({
        id: item.name,
        name: item.name,
        provider: 'ollama',
        parameterSize: item.details?.parameter_size || meta.sizeLabel,
        tier: meta.tier,
        endpoint: `${ollamaOrigin}/v1`,
      });
      ollamaCount += 1;
    }
  }

  const pushOpenAIModels = (raw: unknown, provider: 'lmstudio' | 'freellmapi', endpoint: string) => {
    if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { data?: unknown[] }).data)) return;
    for (const item of (raw as { data: Array<{ id?: string }> }).data) {
      if (!item?.id) continue;
      const meta = classifyModel(item.id);
      models.push({
        id: item.id,
        name: item.id,
        provider,
        parameterSize: meta.sizeLabel,
        tier: meta.tier,
        endpoint,
      });
      if (provider === 'lmstudio') lmStudioCount += 1;
      else freellmCount += 1;
    }
  };

  pushOpenAIModels(lmStudioRaw, 'lmstudio', 'http://127.0.0.1:1234/v1');
  pushOpenAIModels(freellmRaw, 'freellmapi', freellmBase);

  return {
    providers: {
      ollama: { connected: Boolean(ollamaRaw), count: ollamaCount },
      lmstudio: { connected: Boolean(lmStudioRaw), count: lmStudioCount },
      freellmapi: { connected: Boolean(freellmRaw), count: freellmCount },
    },
    models,
    visionModels: models.filter((m) => m.tier === 'vision'),
  };
}
