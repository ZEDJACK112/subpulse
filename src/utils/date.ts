import { BillingCycle, Subscription, UrgencyLevel } from '../types';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function diffDaysFromToday(dateStr: string): number {
  const today = parseLocalDate(getTodayISO());
  const target = parseLocalDate(dateStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((target.getTime() - today.getTime()) / msPerDay);
}

export function addDaysISO(dateStr: string, days: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function addMonthsSafe(date: Date, months: number, day = date.getDate()): Date {
  const year = date.getFullYear();
  const month = date.getMonth() + months;
  const targetFirst = new Date(year, month, 1);
  const lastDayOfTargetMonth = new Date(
    targetFirst.getFullYear(),
    targetFirst.getMonth() + 1,
    0
  ).getDate();
  return new Date(
    targetFirst.getFullYear(),
    targetFirst.getMonth(),
    Math.min(day, lastDayOfTargetMonth)
  );
}

/**
 * 原来是几号扣费：29～31 号的订阅过短月时会落到月底，下个月要回到原来的日子。
 * 只有当前日期正好是当月最后一天、原来的日子更晚时才用它，其余按当前日期算。
 */
function billingDay(base: Date, startDateStr?: string): number {
  const day = base.getDate();
  const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  const startDay = Number(startDateStr?.match(/^\d{4}-\d{2}-(\d{2})$/)?.[1]);
  return day === lastDay && startDay > day && startDay <= 31 ? startDay : day;
}

export function advanceDateByCycle(
  dateStr: string,
  cycle: BillingCycle,
  customCycleDays?: number,
  startDateStr?: string
): string {
  const base = parseLocalDate(dateStr);
  const day = billingDay(base, startDateStr);
  switch (cycle) {
    case 'weekly':
      return addDaysISO(dateStr, 7);
    case 'monthly':
      return formatDateISO(addMonthsSafe(base, 1, day));
    case 'quarterly':
      return formatDateISO(addMonthsSafe(base, 3, day));
    case 'semiannual':
      return formatDateISO(addMonthsSafe(base, 6, day));
    case 'yearly':
      return formatDateISO(addMonthsSafe(base, 12, day));
    case 'custom': {
      const days = Math.max(1, Number(customCycleDays) || 30);
      return addDaysISO(dateStr, days);
    }
  }
}

/**
 * 根据「开始订阅日期」与「扣费周期」智能推算下次续费日期：
 * - 若开始日期是今天或未来，返回开始日期 + 1 个周期（按自然月/年对齐，保留月底锚点）。
 * - 若开始日期在过去（老订阅补录），按原始日期锚点顺延到今天及之后的最近一期。
 */
export function calculateNextRenewalFromStart(
  startDateStr: string,
  cycle: BillingCycle,
  customCycleDays?: number
): string {
  if (!startDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(startDateStr)) {
    return '';
  }
  const base = parseLocalDate(startDateStr);
  if (Number.isNaN(base.getTime())) return '';

  const todayISO = getTodayISO();
  const today = parseLocalDate(todayISO);
  const diffDays = Math.floor((today.getTime() - base.getTime()) / (24 * 60 * 60 * 1000));

  const monthsPerStep: Partial<Record<BillingCycle, number>> = {
    monthly: 1,
    quarterly: 3,
    semiannual: 6,
    yearly: 12,
  };

  const monthUnit = monthsPerStep[cycle];
  if (monthUnit) {
    let step = diffDays > 0 ? Math.max(1, Math.floor(diffDays / (monthUnit * 31))) : 1;
    let candidate = formatDateISO(addMonthsSafe(base, step * monthUnit));
    let guard = 0;
    while (candidate < todayISO && guard < 200) {
      step += 1;
      candidate = formatDateISO(addMonthsSafe(base, step * monthUnit));
      guard += 1;
    }
    return candidate;
  }

  const dayUnit = cycle === 'weekly' ? 7 : Math.max(1, Number(customCycleDays) || 30);
  let step = diffDays > 0 ? Math.max(1, Math.floor(diffDays / dayUnit)) : 1;
  let candidate = addDaysISO(startDateStr, step * dayUnit);
  let guard = 0;
  while (candidate < todayISO && guard < 200) {
    step += 1;
    candidate = addDaysISO(startDateStr, step * dayUnit);
    guard += 1;
  }
  return candidate;
}

export function getCycleLabel(cycle: BillingCycle, customCycleDays?: number): string {
  switch (cycle) {
    case 'weekly':
      return '每周';
    case 'monthly':
      return '每月';
    case 'quarterly':
      return '每季';
    case 'semiannual':
      return '每半年';
    case 'yearly':
      return '每年';
    case 'custom':
      return `每 ${customCycleDays || 30} 天`;
  }
}

export function getUrgencyLevel(
  sub: Subscription,
  warningDays: number,
  urgentDays: number
): UrgencyLevel {
  if (sub.status !== 'active') return 'inactive';
  const days = diffDaysFromToday(sub.nextRenewalDate);
  const effectiveWarning =
    sub.remindDaysBefore !== undefined && sub.remindDaysBefore >= 0
      ? sub.remindDaysBefore
      : warningDays;
  const effectiveUrgent = Math.min(urgentDays, effectiveWarning);

  if (days < 0) return 'overdue';
  if (days <= effectiveUrgent) return 'urgent';
  if (days <= effectiveWarning) return 'warning';
  return 'normal';
}

export function formatCountdownText(days: number): string {
  if (days < 0) return `已逾期 ${Math.abs(days)} 天`;
  if (days === 0) return '今日到期';
  if (days === 1) return '明天到期';
  return `${days} 天后`;
}

/**
 * 推演某个活跃订阅在 [rangeStart, rangeEnd] 日期区间内所有预计续费日期
 */
export function getProjectedRenewalDatesInRange(
  sub: Subscription,
  rangeStartISO: string,
  rangeEndISO: string
): string[] {
  if (sub.status !== 'active') return [];
  const results: string[] = [];
  let cursor = sub.nextRenewalDate;
  let guard = 0;

  while (cursor <= rangeEndISO && guard < 120) {
    if (cursor >= rangeStartISO) {
      results.push(cursor);
    }
    const next = advanceDateByCycle(cursor, sub.cycle, sub.customCycleDays, sub.startDate);
    if (next <= cursor) break;
    cursor = next;
    guard += 1;
  }

  return results;
}
