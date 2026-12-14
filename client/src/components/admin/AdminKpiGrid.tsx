import { useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, Banknote, CheckCircle2, Layers, ShieldAlert, Users } from 'lucide-react';
import type { AdminOverviewData } from '../../types/models';

interface AdminKpiGridProps {
  overview: AdminOverviewData;
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;
}

function SparklineSvg({ values, strokeColor, id }: { values: number[]; strokeColor: string; id: string }) {
  const w = 120;
  const h = 34;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const coords = values.map((val, i) => ({
    x: Number((i * step).toFixed(1)),
    y: Number((h - 4 - (val / max) * (h - 10)).toFixed(1)),
  }));
  const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${w} ${h} L 0 ${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-28 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${id})`} />
      <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AdminKpiGrid({ overview }: AdminKpiGridProps) {
  const [chartMode, setChartMode] = useState<'revenue' | 'ai'>('revenue');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const totalPlanUsers = Math.max(
    1,
    overview.planBreakdown.FREE + overview.planBreakdown.PRO + overview.planBreakdown.ULTRA_PRO
  );
  const freePct = (overview.planBreakdown.FREE / totalPlanUsers) * 100;
  const proPct = (overview.planBreakdown.PRO / totalPlanUsers) * 100;
  const ultraPct = (overview.planBreakdown.ULTRA_PRO / totalPlanUsers) * 100;

  const series =
    chartMode === 'revenue'
      ? overview.revenue7d.map((d) => ({ label: d.label, value: d.amountVnd, formatted: formatVnd(d.amountVnd) }))
      : overview.aiUsage7d.map((d) => ({ label: d.label, value: d.count, formatted: `${d.count} lượt` }));
  const seriesMax = Math.max(1, ...series.map((s) => s.value));
  const deltaPositive = overview.revenueDeltaPct >= 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Revenue */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Banknote className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
              Doanh thu thực nhận
            </span>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                deltaPositive ? 'bg-emerald-500/12 text-[#15803D] dark:text-emerald-400' : 'bg-rose-500/12 text-rose-600'
              }`}
            >
              {deltaPositive ? <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} /> : <ArrowDownRight className="h-3 w-3" strokeWidth={1.75} />}
              {deltaPositive ? '+' : ''}
              {overview.revenueDeltaPct}%
            </span>
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <div>
              <div className="font-mono-num text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {formatVnd(overview.totalRevenueVnd)}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                7 ngày: {formatVnd(overview.revenue7dTotalVnd)}
              </div>
            </div>
            <SparklineSvg
              id="admin-spark-rev"
              values={overview.revenue7d.map((d) => d.amountVnd)}
              strokeColor="#C85A28"
            />
          </div>
        </div>

        {/* Card 2: Users */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
              Người dùng hoạt động
            </span>
            <span className="rounded-full bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-primary)]">
              +{overview.newUsersToday} hôm nay
            </span>
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <div>
              <div className="font-mono-num text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {overview.totalUsers.toLocaleString('vi-VN')}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                {overview.pendingTransactions} đơn chờ đối soát
              </div>
            </div>
            <SparklineSvg
              id="admin-spark-users"
              values={overview.users7d.map((d) => d.count)}
              strokeColor="#15803D"
            />
          </div>
        </div>

        {/* Card 3: Plan Upgrade Mix */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
              Tỷ lệ nâng cấp Pro / Ultra
            </span>
            <span className="font-mono-num text-xs font-bold text-[#C85A28]">
              {overview.conversionRatePct}%
            </span>
          </div>
          <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
            <div style={{ width: `${freePct}%` }} className="bg-stone-300 dark:bg-stone-700" title={`Free: ${overview.planBreakdown.FREE}`} />
            <div style={{ width: `${proPct}%` }} className="bg-[#C85A28]" title={`Pro: ${overview.planBreakdown.PRO}`} />
            <div style={{ width: `${ultraPct}%` }} className="bg-[#15803D]" title={`Ultra Pro: ${overview.planBreakdown.ULTRA_PRO}`} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-stone-400" />
              Free {overview.planBreakdown.FREE}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#C85A28]" />
              Pro {overview.planBreakdown.PRO}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              Ultra {overview.planBreakdown.ULTRA_PRO}
            </span>
          </div>
        </div>

        {/* Card 4: AI Usage & Error Health */}
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-[#C85A28]" strokeWidth={1.75} />
              Sức khỏe hệ thống & AI
            </span>
            {overview.unresolvedErrors === 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-[#15803D] dark:text-emerald-400">
                <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} />
                0 lỗi mới
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-[#B45309] dark:text-amber-300">
                <ShieldAlert className="h-3 w-3" strokeWidth={1.75} />
                {overview.unresolvedErrors} lỗi cần xem
              </span>
            )}
          </div>
          <div className="mt-2.5 flex items-end justify-between gap-2">
            <div>
              <div className="font-mono-num text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {overview.aiUsageToday.toLocaleString('vi-VN')}
              </div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)]">
                Lượt AI hôm nay · {overview.securityAlerts} cảnh báo bảo mật
              </div>
            </div>
            <SparklineSvg
              id="admin-spark-ai"
              values={overview.aiUsage7d.map((d) => d.count)}
              strokeColor="#B45309"
            />
          </div>
        </div>
      </div>

      {/* 7-Day Interactive SVG Bar Chart */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Xu hướng 7 ngày gần nhất</h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Di chuột hoặc chạm vào từng cột để xem số liệu chi tiết theo ngày (UTC+7)
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5">
            <button
              type="button"
              onClick={() => setChartMode('revenue')}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                chartMode === 'revenue'
                  ? 'bg-[#C85A28] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Doanh thu 7 ngày
            </button>
            <button
              type="button"
              onClick={() => setChartMode('ai')}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                chartMode === 'ai'
                  ? 'bg-[#C85A28] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Lượt dùng AI 7 ngày
            </button>
          </div>
        </div>

        <div className="mt-5 grid h-44 grid-cols-7 items-end gap-2 sm:gap-4">
          {series.map((item, idx) => {
            const pct = Math.max(6, Math.round((item.value / seriesMax) * 100));
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                tabIndex={0}
                className="relative flex h-full cursor-pointer flex-col items-center justify-end gap-2 outline-none"
              >
                {isHovered && (
                  <div className="pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-lg border border-[var(--border-hairline)] bg-[var(--text-primary)] px-2 py-1 text-[10px] font-semibold text-[var(--bg-surface)] shadow-md">
                    {item.label}: {item.formatted}
                  </div>
                )}
                <div className="flex w-full flex-1 items-end justify-center">
                  <svg viewBox="0 0 32 100" preserveAspectRatio="none" className="h-full w-full max-w-[44px] overflow-visible">
                    <rect
                      x="0"
                      y={100 - pct}
                      width="32"
                      height={pct}
                      rx="6"
                      fill={isHovered ? '#C85A28' : chartMode === 'revenue' ? '#D96B38' : '#B45309'}
                      fillOpacity={item.value === 0 ? 0.18 : isHovered ? 1 : 0.82}
                    />
                  </svg>
                </div>
                <span className="font-mono-num text-[10px] font-medium text-[var(--text-muted)]">{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
