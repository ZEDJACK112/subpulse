import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Layers,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  Plus,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LabelList,
} from 'recharts';
import { AppSettings, CurrencyCode, Subscription, UrgencyLevel } from '../types';
import { diffDaysFromToday, getCycleLabel, getUrgencyLevel } from '../utils/date';
import {
  buildCategoryBreakdown,
  buildForecast12Months,
  buildPaymentMethodBreakdown,
  CategoryBreakdownItem,
  convertCurrency,
  formatMoney,
  getAnnualAmountInBase,
  getMonthlyAmountInBase,
  MonthlyForecastPoint,
  PaymentMethodBreakdownItem,
} from '../utils/finance';
import { UrgencyBadge } from './UrgencyBadge';
import { CountUpMoney, enterStyle, usePrefersReducedMotion } from './motion';

interface DashboardViewProps {
  subscriptions: Subscription[];
  settings: AppSettings;
  onConfirmRenew: (sub: Subscription) => void;
  onEditSub: (sub: Subscription) => void;
  onGoToSubscriptions: () => void;
  onAddNew: () => void;
}

interface SubWithUrgency {
  sub: Subscription;
  daysLeft: number;
  level: UrgencyLevel;
}

/** 环形图配色（深浅色共用） */
const CHART_COLORS = [
  '#fcd34d',
  '#fb923c',
  '#f472b6',
  '#a78bfa',
  '#60a5fa',
  '#86efac',
  '#2dd4bf',
  '#94a3b8',
];

interface ChartTheme {
  axis: string;
  cursor: string;
  bar: string;
  barCurrent: string;
  barText: string;
  barTextCurrent: string;
  bubbleFill: string;
  bubbleStroke: string;
}

/** recharts 里写死的颜色按当前主题取值 */
function getChartTheme(theme: AppSettings['theme']): ChartTheme {
  if (theme === 'dark') {
    return {
      axis: '#6e7489',
      cursor: 'rgba(255, 255, 255, 0.04)',
      bar: 'rgba(196, 181, 253, 0.28)',
      barCurrent: '#d6bbfb',
      barText: 'rgba(237, 233, 254, 0.85)',
      barTextCurrent: '#2a1a4a',
      bubbleFill: 'rgba(22, 25, 37, 0.9)',
      bubbleStroke: 'rgba(255, 255, 255, 0.12)',
    };
  }
  return {
    axis: '#8e94a8',
    cursor: 'rgba(15, 23, 42, 0.04)',
    bar: 'rgba(139, 92, 246, 0.18)',
    barCurrent: '#8b5cf6',
    barText: '#5b21b6',
    barTextCurrent: '#ffffff',
    bubbleFill: '#12131a',
    bubbleStroke: 'rgba(255, 255, 255, 0)',
  };
}

/** 柱子里写的简写金额：386 / 1.2k */
function formatCompact(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(Math.round(value));
}

/* ------------------------------------------------------------------ */
/* 主卡与两张小卡                                                       */
/* ------------------------------------------------------------------ */

interface HeroCardProps {
  amount: number;
  count: number;
  currency: CurrencyCode;
  totalSubs: number;
  onGoToSubscriptions: () => void;
  onAddNew: () => void;
}

const HeroCard: React.FC<HeroCardProps> = ({
  amount,
  count,
  currency,
  totalSubs,
  onGoToSubscriptions,
  onAddNew,
}) => (
  <div className="sp-card sp-card-hero sp-enter p-6 lg:p-7 flex flex-col justify-between min-h-[260px] overflow-hidden" style={enterStyle(1)}>
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="text-lg font-medium opacity-80">本月待续总额</div>
        <div className="sp-hero-value mt-3 break-all">
          <CountUpMoney value={amount} currency={currency} />
        </div>
        <div className="mt-2 text-sm opacity-75">
          含本月到期及逾期共 <span className="font-semibold tabular-nums">{count}</span> 笔
        </div>
      </div>
      <span className="w-11 h-11 shrink-0 rounded-full bg-white/45 flex items-center justify-center">
        <CalendarClock className="w-5 h-5" />
      </span>
    </div>
    <div className="flex flex-wrap items-center gap-2.5 mt-7">
      <button
        onClick={onGoToSubscriptions}
        className="sp-btn-black inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
      >
        查看全部 {totalSubs} 项台账
        <ArrowUpRight className="w-4 h-4" />
      </button>
      <button
        onClick={onAddNew}
        className="sp-btn-white inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
      >
        <Plus className="w-4 h-4" />
        新增订阅
      </button>
    </div>
  </div>
);

interface StatCardProps {
  title: string;
  icon: React.ReactNode;
  value: React.ReactNode;
  note: React.ReactNode;
  chip: string;
  chipClass: string;
  fogClass?: string;
  enterIndex: number;
}

const StatCard: React.FC<StatCardProps> = ({ title, icon, value, note, chip, chipClass, fogClass, enterIndex }) => (
  <div
    className={`sp-card sp-enter ${fogClass ?? ''} p-5 lg:p-6 flex flex-col justify-between gap-3`}
    style={enterStyle(enterIndex)}
  >
    <div className="flex items-center justify-between">
      <span className="text-base font-medium text-slate-700 dark:text-slate-200">{title}</span>
      <span className="sp-avatar w-8 h-8 flex items-center justify-center">{icon}</span>
    </div>
    <div className="sp-kpi-value break-all">{value}</div>
    <div className="flex items-end justify-between gap-2">
      <div className="text-xs text-slate-500 dark:text-slate-400 min-w-0">{note}</div>
      <span className={`${chipClass} shrink-0 px-2.5 py-1 text-[11px] font-semibold tabular-nums whitespace-nowrap`}>
        {chip}
      </span>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* 12 个月预测柱状图                                                    */
/* ------------------------------------------------------------------ */

interface BarLabelProps {
  /** recharts 传入的柱子矩形（x, y, width, height） */
  viewBox?: unknown;
  value?: unknown;
  index?: number;
}

function readBarBox(viewBox: unknown): { x: number; y: number; w: number; h: number } {
  const box = (viewBox ?? {}) as { x?: unknown; y?: unknown; width?: unknown; height?: unknown };
  return {
    x: Number(box.x) || 0,
    y: Number(box.y) || 0,
    w: Number(box.width) || 0,
    h: Number(box.height) || 0,
  };
}

/** 柱子底部内侧写简写金额；当前月（第一根）上方浮一个深色气泡显示金额 */
function makeBarLabel(theme: ChartTheme, currency: CurrencyCode) {
  const BarLabel = (props: BarLabelProps) => {
    const { x, y, w, h } = readBarBox(props.viewBox);
    const v = Number(props.value ?? 0);
    const isCurrent = props.index === 0;
    const bubbleW = 92;
    const bubbleX = Math.max(0, x + w / 2 - bubbleW / 2);
    return (
      <g>
        {h >= 24 && w >= 24 && v > 0 && (
          <text
            x={x + w / 2}
            y={y + h - 9}
            textAnchor="middle"
            fontSize={10}
            fontWeight={600}
            fill={isCurrent ? theme.barTextCurrent : theme.barText}
          >
            {formatCompact(v)}
          </text>
        )}
        {isCurrent && (
          <g className="sp-fade-in">
            <rect x={bubbleX} y={y - 32} width={bubbleW} height={24} rx={12} fill={theme.bubbleFill} stroke={theme.bubbleStroke} />
            <text x={bubbleX + bubbleW / 2} y={y - 16} textAnchor="middle" fontSize={11} fontWeight={600} fill="#ffffff">
              {formatMoney(v, currency)}
            </text>
          </g>
        )}
      </g>
    );
  };
  return BarLabel;
}

const ForecastTooltipBox: React.FC<{ point: MonthlyForecastPoint; currency: CurrencyCode }> = ({
  point,
  currency,
}) => (
  <div className="sp-tooltip p-3 text-xs max-w-xs">
    <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center justify-between gap-4">
      <span>{point.monthKey}</span>
      <span className="text-violet-600 dark:text-violet-300 tabular-nums">{formatMoney(point.amount, currency)}</span>
    </div>
    {point.items.length === 0 ? (
      <div className="text-slate-400">本月暂无预计扣费</div>
    ) : (
      <div className="space-y-0.5 max-h-32 overflow-y-auto">
        {point.items.map((it, idx) => (
          <div key={`${it.name}-${idx}`} className="flex items-center justify-between gap-3 text-slate-600 dark:text-slate-300">
            <span className="truncate">{it.name}</span>
            <span className="tabular-nums shrink-0">{formatMoney(it.amount, currency)}</span>
          </div>
        ))}
      </div>
    )}
  </div>
);

const ForecastCard: React.FC<{ forecast: MonthlyForecastPoint[]; settings: AppSettings }> = ({
  forecast,
  settings,
}) => {
  const theme = getChartTheme(settings.theme);
  const reduced = usePrefersReducedMotion();
  const barLabel = useMemo(
    () => makeBarLabel(getChartTheme(settings.theme), settings.baseCurrency),
    [settings.theme, settings.baseCurrency]
  );
  return (
    <div className="sp-card sp-fog-plum sp-enter p-5 lg:p-6" style={enterStyle(4)}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <h2 className="sp-section-title">未来 12 个月扣费现金流预测</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">按各项目实际到期周期推演，快速识别年付高峰月份</p>
        </div>
        <span className="sp-pill shrink-0 px-2.5 py-1 text-[11px] font-medium tabular-nums">单位：{settings.baseCurrency}</span>
      </div>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={forecast} margin={{ top: 40, right: 4, left: 4, bottom: 0 }} barCategoryGap="6%">
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: theme.axis }} axisLine={false} tickLine={false} interval={0} />
            <YAxis hide />
            <Tooltip
              cursor={{ fill: theme.cursor, radius: 12 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0].payload as MonthlyForecastPoint;
                return <ForecastTooltipBox point={point} currency={settings.baseCurrency} />;
              }}
            />
            <Bar
              dataKey="amount"
              radius={[10, 10, 10, 10]}
              maxBarSize={40}
              minPointSize={6}
              isAnimationActive={!reduced}
              animationDuration={700}
              animationEasing="ease-out"
            >
              {forecast.map((p, idx) => (
                <Cell key={p.monthKey} fill={idx === 0 ? theme.barCurrent : theme.bar} />
              ))}
              <LabelList dataKey="amount" content={barLabel} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 分类占比环形图                                                       */
/* ------------------------------------------------------------------ */

const CategoryLegendItem: React.FC<{ item: CategoryBreakdownItem; color: string; currency: CurrencyCode }> = ({
  item,
  color,
  currency,
}) => (
  <div className="min-w-0">
    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
      {item.category} <span className="text-slate-400 dark:text-slate-500">({item.count})</span>
    </div>
    <div className="flex items-center gap-1.5 mt-0.5">
      <span className="w-1 h-4 rounded-full shrink-0" style={{ backgroundColor: color }} />
      <span className="text-lg leading-6 font-semibold text-slate-900 dark:text-white tabular-nums">
        {item.share.toFixed(0)}%
      </span>
    </div>
    <div className="text-[11px] text-slate-400 tabular-nums truncate">{formatMoney(item.monthlyAmount, currency)}/月</div>
  </div>
);

const CategoryCard: React.FC<{ data: CategoryBreakdownItem[]; currency: CurrencyCode }> = ({ data, currency }) => {
  const annualTotal = data.reduce((sum, c) => sum + c.annualAmount, 0);
  const reduced = usePrefersReducedMotion();
  return (
    <div className="sp-card sp-fog-rose sp-enter p-5 lg:p-6 flex flex-col" style={enterStyle(5)}>
      <div className="mb-3">
        <h2 className="sp-section-title">
          <Layers className="w-4 h-4 text-violet-500 dark:text-violet-300" />
          分类支出占比（年化）
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">仅统计当前生效订阅</p>
      </div>
      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-400 py-12">暂无生效中的订阅数据</div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4 flex-1">
          <div className="relative w-44 h-44 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data} dataKey="annualAmount" nameKey="category" cx="50%" cy="50%" innerRadius={56} outerRadius={78} paddingAngle={4} cornerRadius={8} stroke="none" startAngle={90} endAngle={-270} isAnimationActive={!reduced} animationDuration={800} animationEasing="ease-out">
                  {data.map((entry, index) => (
                    <Cell key={entry.category} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0];
                    const idx = data.findIndex((c) => c.category === String(item.name));
                    return (
                      <div className="sp-tooltip px-3 py-2 text-xs flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[Math.max(0, idx) % CHART_COLORS.length] }} />
                        <span className="text-slate-600 dark:text-slate-300">{String(item.name)}</span>
                        <span className="font-semibold text-slate-900 dark:text-white tabular-nums">{formatMoney(Number(item.value), currency)}</span>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">年化合计</span>
              <span className="text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                <CountUpMoney value={annualTotal} currency={currency} />
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 w-full max-h-56 overflow-y-auto pr-1">
            {data.map((item, idx) => (
              <CategoryLegendItem key={item.category} item={item} color={CHART_COLORS[idx % CHART_COLORS.length]} currency={currency} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 付款渠道                                                             */
/* ------------------------------------------------------------------ */

const PaymentCard: React.FC<{ data: PaymentMethodBreakdownItem[]; currency: CurrencyCode }> = ({ data, currency }) => {
  const maxAmount = data[0]?.monthlyAmount || 1;
  return (
    <div className="sp-card sp-enter p-5 lg:p-6" style={enterStyle(6)}>
      <h2 className="sp-section-title mb-4">
        <CreditCard className="w-4 h-4 text-violet-500 dark:text-violet-300" />
        付款渠道月均分布
      </h2>
      {data.length === 0 ? (
        <div className="text-xs text-slate-400 py-6 text-center">暂无数据</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5">
          {data.map((pm) => {
            const pct = Math.max(4, (pm.monthlyAmount / maxAmount) * 100);
            return (
              <div key={pm.paymentMethod} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                    {pm.paymentMethod} <span className="text-slate-400 font-normal">({pm.count} 项)</span>
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                    {formatMoney(pm.monthlyAmount, currency)}/月
                  </span>
                </div>
                <div className="h-2.5 w-full sp-meter-track overflow-hidden">
                  <div className="h-full sp-meter-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 右栏：急需关注的续费                                                 */
/* ------------------------------------------------------------------ */

interface AlertRowProps {
  item: SubWithUrgency;
  enterIndex: number;
  settings: AppSettings;
  onEditSub: (sub: Subscription) => void;
  onConfirmRenew: (sub: Subscription) => void;
}

const AlertRow: React.FC<AlertRowProps> = ({ item, enterIndex, settings, onEditSub, onConfirmRenew }) => {
  const { sub, daysLeft, level } = item;
  const baseAmt = convertCurrency(sub.price, sub.currency, settings.baseCurrency, settings.exchangeRates);
  return (
    <div className="sp-list-row sp-enter p-3.5 space-y-2.5" style={enterStyle(enterIndex)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <UrgencyBadge level={level} daysLeft={daysLeft} status={sub.status} />
            <button
              onClick={() => onEditSub(sub)}
              className="font-medium text-sm text-slate-900 dark:text-white hover:text-violet-600 dark:hover:text-violet-300 transition-colors cursor-pointer truncate max-w-full"
            >
              {sub.name}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="sp-pill px-2 py-0.5">{sub.category}</span>
            <span className={`px-2 py-0.5 ${sub.autoRenew ? 'sp-chip' : 'sp-pill'}`}>{sub.autoRenew ? '自动续费' : '手动续费'}</span>
            <span className="text-slate-500 dark:text-slate-400">
              {sub.paymentMethod || '未填付款方式'}
              {sub.accountNote ? ` · ${sub.accountNote}` : ''}
            </span>
          </div>
        </div>
        <div className="text-right tabular-nums shrink-0">
          <div className="text-base font-semibold text-slate-900 dark:text-white">{formatMoney(baseAmt, settings.baseCurrency)}</div>
          {sub.currency !== settings.baseCurrency && (
            <div className="text-[11px] text-slate-400">
              原价 {formatMoney(sub.price, sub.currency)}/{getCycleLabel(sub.cycle, sub.customCycleDays)}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        {sub.url && (
          <a href={sub.url} target="_blank" rel="noreferrer" title="打开管理页面" className="sp-icon-btn w-8 h-8 text-slate-500 hover:text-violet-600 dark:text-slate-300 dark:hover:text-white">
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        <button
          onClick={() => onConfirmRenew(sub)}
          className="sp-btn-success inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          确认续费
        </button>
      </div>
    </div>
  );
};

interface AlertCardProps {
  alertSubs: SubWithUrgency[];
  overdueCount: number;
  settings: AppSettings;
  onEditSub: (sub: Subscription) => void;
  onConfirmRenew: (sub: Subscription) => void;
}

const AlertCard: React.FC<AlertCardProps> = ({ alertSubs, overdueCount, settings, onEditSub, onConfirmRenew }) => {
  const hasAlerts = alertSubs.length > 0;
  return (
    <div className={`sp-card sp-enter ${hasAlerts ? 'sp-card-danger' : ''} p-5 lg:p-6`} style={enterStyle(2)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="sp-section-title">
          <AlertTriangle className={`w-4 h-4 ${hasAlerts ? 'text-rose-500 dark:text-rose-400' : 'text-lime-600 dark:text-lime-300'}`} />
          急需关注的续费
        </h2>
        <span className={`${hasAlerts ? 'sp-chip-neg' : 'sp-chip-pos'} px-2.5 py-0.5 text-xs font-semibold tabular-nums`}>
          {alertSubs.length} 项
        </span>
      </div>
      <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
        {hasAlerts ? (
          <span>
            已逾期 <strong className="text-rose-600 dark:text-rose-400 tabular-nums">{overdueCount}</strong> 项 · 临期{' '}
            <strong className="text-amber-600 dark:text-amber-300 tabular-nums">{alertSubs.length - overdueCount}</strong> 项
          </span>
        ) : (
          <span className="text-lime-700 dark:text-lime-300">近期无到期压力</span>
        )}
      </div>
      {hasAlerts && (
        <>
          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">点击「确认续费」将自动记入流水并顺延下个周期</p>
          <div className="mt-4 space-y-2.5 max-h-[560px] overflow-y-auto pr-0.5">
            {alertSubs.map((item, idx) => (
              <AlertRow key={item.sub.id} item={item} enterIndex={3 + idx} settings={settings} onEditSub={onEditSub} onConfirmRenew={onConfirmRenew} />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 右栏：最近到期排期队列                                               */
/* ------------------------------------------------------------------ */

const UpcomingRow: React.FC<{
  item: SubWithUrgency;
  enterIndex: number;
  settings: AppSettings;
  onEditSub: (sub: Subscription) => void;
}> = ({ item, enterIndex, settings, onEditSub }) => {
  const { sub, daysLeft, level } = item;
  const baseAmt = convertCurrency(sub.price, sub.currency, settings.baseCurrency, settings.exchangeRates);
  const initial = (Array.from(sub.name.trim())[0] ?? '?').toUpperCase();
  return (
    <button
      onClick={() => onEditSub(sub)}
      className="sp-list-row sp-enter w-full text-left p-3 flex items-center gap-3 cursor-pointer"
      style={enterStyle(enterIndex)}
    >
      <span className="sp-avatar w-10 h-10 shrink-0 flex items-center justify-center text-sm font-semibold">{initial}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-sm text-slate-900 dark:text-white truncate">{sub.name}</span>
        <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {sub.category} · {getCycleLabel(sub.cycle, sub.customCycleDays)}
        </span>
        <span className="block text-[11px] text-slate-400 dark:text-slate-500 truncate">
          {sub.paymentMethod || '—'} · {sub.accountNote || '无账号备注'}
        </span>
      </span>
      <span className="text-right shrink-0">
        <span className="block text-base font-semibold text-slate-900 dark:text-white tabular-nums">
          {formatMoney(baseAmt, settings.baseCurrency)}
        </span>
        <span className="flex items-center justify-end gap-1.5 mt-1">
          <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{sub.nextRenewalDate}</span>
          <UrgencyBadge level={level} daysLeft={daysLeft} status={sub.status} />
        </span>
      </span>
    </button>
  );
};

const UpcomingCard: React.FC<{ items: SubWithUrgency[]; settings: AppSettings; onEditSub: (sub: Subscription) => void }> = ({
  items,
  settings,
  onEditSub,
}) => (
  <div className="sp-card sp-enter p-5 lg:p-6" style={enterStyle(3)}>
    <div className="flex items-center justify-between gap-2 mb-4">
      <h2 className="sp-section-title">最近到期排期队列</h2>
      <span className="text-xs text-slate-400">按到期时间先后排序</span>
    </div>
    {items.length === 0 ? (
      <div className="text-xs text-slate-400 py-6 text-center">暂无生效中的订阅</div>
    ) : (
      <div className="space-y-2.5">
        {items.map((item, idx) => (
          <UpcomingRow key={item.sub.id} item={item} enterIndex={4 + idx} settings={settings} onEditSub={onEditSub} />
        ))}
      </div>
    )}
  </div>
);

/* ------------------------------------------------------------------ */
/* 看板主体                                                             */
/* ------------------------------------------------------------------ */

export const DashboardView: React.FC<DashboardViewProps> = ({
  subscriptions,
  settings,
  onConfirmRenew,
  onEditSub,
  onGoToSubscriptions,
  onAddNew,
}) => {
  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'active'),
    [subscriptions]
  );

  const metrics = useMemo(() => {
    const monthlyTotal = activeSubs.reduce(
      (acc, s) => acc + getMonthlyAmountInBase(s, settings),
      0
    );
    const annualTotal = activeSubs.reduce(
      (acc, s) => acc + getAnnualAmountInBase(s, settings),
      0
    );

    const forecast = buildForecast12Months(subscriptions, settings);
    const thisMonthDue = forecast[0]?.amount ?? 0;
    const thisMonthCount = forecast[0]?.count ?? 0;

    const alertSubs = activeSubs
      .map((s) => ({
        sub: s,
        daysLeft: diffDaysFromToday(s.nextRenewalDate),
        level: getUrgencyLevel(s, settings.warningDays, settings.urgentDays),
      }))
      .filter((x) => x.level === 'overdue' || x.level === 'urgent' || x.level === 'warning')
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const overdueCount = alertSubs.filter((x) => x.level === 'overdue').length;

    return {
      monthlyTotal,
      annualTotal,
      thisMonthDue,
      thisMonthCount,
      alertSubs,
      overdueCount,
      forecast,
    };
  }, [activeSubs, subscriptions, settings]);

  const categoryData = useMemo(
    () => buildCategoryBreakdown(subscriptions, settings),
    [subscriptions, settings]
  );

  const paymentData = useMemo(
    () => buildPaymentMethodBreakdown(subscriptions, settings),
    [subscriptions, settings]
  );

  const upcomingNormal = useMemo(() => {
    return activeSubs
      .map((s) => ({
        sub: s,
        daysLeft: diffDaysFromToday(s.nextRenewalDate),
        level: getUrgencyLevel(s, settings.warningDays, settings.urgentDays),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 6);
  }, [activeSubs, settings]);

  const autoCount = activeSubs.filter((s) => s.autoRenew).length;
  const manualCount = activeSubs.length - autoCount;
  const base = settings.baseCurrency;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="sp-enter" style={enterStyle(0)}>
        <h1 className="sp-page-title">订阅支出总览看板</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
          所有金额已自动按当前汇率折算为 {base} · 预警阈值：紧急 ≤ {settings.urgentDays} 天 / 提醒 ≤ {settings.warningDays} 天
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        {/* 左栏 2/3 */}
        <div className="xl:col-span-2 space-y-5 min-w-0">
          <div className="grid grid-cols-1 md:grid-cols-[1.55fr_1fr] gap-5">
            <HeroCard
              amount={metrics.thisMonthDue}
              count={metrics.thisMonthCount}
              currency={base}
              totalSubs={subscriptions.length}
              onGoToSubscriptions={onGoToSubscriptions}
              onAddNew={onAddNew}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-5">
              <StatCard
                title="月均折算开销"
                icon={<Wallet className="w-4 h-4 text-lime-600 dark:text-lime-300" />}
                value={<CountUpMoney value={metrics.monthlyTotal} currency={base} />}
                note={
                  <>
                    生效中 <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">{activeSubs.length}</span> 项 · 日均{' '}
                    <span className="tabular-nums">{formatMoney(metrics.monthlyTotal / 30, base)}</span>
                  </>
                }
                chip={`生效 ${activeSubs.length} 项`}
                chipClass="sp-chip-pos"
                enterIndex={2}
              />
              <StatCard
                title="年化总支出"
                icon={<TrendingUp className="w-4 h-4 text-violet-500 dark:text-violet-300" />}
                value={<CountUpMoney value={metrics.annualTotal} currency={base} />}
                note={`自动续费 ${autoCount} 项 / 手动 ${manualCount} 项`}
                chip={`自动 ${autoCount} / 手动 ${manualCount}`}
                chipClass="sp-chip"
                fogClass="sp-fog-rose"
                enterIndex={3}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ForecastCard forecast={metrics.forecast} settings={settings} />
            <CategoryCard data={categoryData} currency={base} />
          </div>

          <PaymentCard data={paymentData} currency={base} />
        </div>

        {/* 右栏 1/3 */}
        <div className="space-y-5 min-w-0">
          <AlertCard
            alertSubs={metrics.alertSubs}
            overdueCount={metrics.overdueCount}
            settings={settings}
            onEditSub={onEditSub}
            onConfirmRenew={onConfirmRenew}
          />
          <UpcomingCard items={upcomingNormal} settings={settings} onEditSub={onEditSub} />
        </div>
      </div>
    </div>
  );
};
