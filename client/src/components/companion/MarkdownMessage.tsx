import { Fragment, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

function sanitizeMarkdownHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // block relative javascript:/data:/malformed links
  }
  return null;
}

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(\[[^\]\n]+\]\([^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    const linkMatch = part.match(/^\[([^\]\n]+)\]\(([^)\s]+)\)$/);
    if (linkMatch) {
      const safeHref = sanitizeMarkdownHref(linkMatch[2]);
      if (safeHref) {
        return (
          <a
            key={idx}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[var(--accent-primary)] underline decoration-[var(--accent-primary)]/40 underline-offset-2 hover:opacity-80"
          >
            {linkMatch[1]}
          </a>
        );
      }
      return <span key={idx}>{linkMatch[1]}</span>;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx} className="font-semibold text-[var(--text-primary)]">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--accent-primary)]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={idx} className="italic">{part.slice(1, -1)}</em>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  const copyCode = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className="my-2 overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-glass-strong)]">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        <span>{lang || 'code'}</span>
        <button type="button" onClick={copyCode} className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]">
          {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'Đã chép' : 'Chép'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const isTableSep = (line: string) => /^\|?(\s*:?-+:?\s*\|)+\s*$/.test(line.trim());
const splitTableRow = (line: string) =>
  line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());

export function MarkdownMessage({ content }: { content: string }) {
  const blocks = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 text-sm leading-relaxed text-[var(--text-primary)]">
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const inner = block.slice(3, -3);
          const nl = inner.indexOf('\n');
          const lang = nl > -1 ? inner.slice(0, nl).trim() : '';
          const code = nl > -1 ? inner.slice(nl + 1).trimEnd() : inner.trim();
          return <CodeBlock key={bIdx} code={code} lang={lang} />;
        }

        const lines = block.split('\n');
        const nodes: ReactNode[] = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];
          const trimmed = line.trim();
          if (!trimmed) { i += 1; continue; }

          if (trimmed.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
            const headers = splitTableRow(trimmed);
            i += 2;
            const rows: string[][] = [];
            while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
              rows.push(splitTableRow(lines[i]));
              i += 1;
            }
            nodes.push(
              <div key={`tbl-${bIdx}-${i}`} className="my-2 overflow-x-auto rounded-xl border border-[var(--border-hairline)]">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-[var(--accent-soft)]/50 font-semibold text-[var(--text-primary)]">
                    <tr>{headers.map((h, hi) => <th key={hi} className="border-b border-[var(--border-hairline)] px-2.5 py-1.5">{renderInline(h)}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hairline)]">
                    {rows.map((r, ri) => (
                      <tr key={ri}>{r.map((c, ci) => <td key={ci} className="px-2.5 py-1.5 text-[var(--text-secondary)]">{renderInline(c)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            continue;
          }

          const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
          if (headingMatch) {
            nodes.push(
              <div key={`h-${bIdx}-${i}`} className="font-display pt-1 text-sm font-bold text-[var(--text-primary)]">
                {renderInline(headingMatch[2])}
              </div>
            );
            i += 1;
            continue;
          }

          if (/^[-*•]\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
              i += 1;
            }
            nodes.push(
              <ul key={`ul-${bIdx}-${i}`} className="list-disc space-y-1 pl-5 text-[var(--text-primary)]">
                {items.map((it, ii) => <li key={ii}>{renderInline(it)}</li>)}
              </ul>
            );
            continue;
          }

          if (/^\d+[.)]\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
              i += 1;
            }
            nodes.push(
              <ol key={`ol-${bIdx}-${i}`} className="list-decimal space-y-1 pl-5 text-[var(--text-primary)]">
                {items.map((it, ii) => <li key={ii}>{renderInline(it)}</li>)}
              </ol>
            );
            continue;
          }

          nodes.push(<p key={`p-${bIdx}-${i}`} className="whitespace-pre-line">{renderInline(line)}</p>);
          i += 1;
        }

        return <Fragment key={bIdx}>{nodes}</Fragment>;
      })}
    </div>
  );
}
