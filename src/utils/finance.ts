import { AppSettings, CurrencyCode, Subscription } from '../types';
import {
  formatDateISO,
  getProjectedRenewalDatesInRange,
  getTodayISO,
  parseLocalDate,
} from './date';

export const CURRENCY_META: Record<
  CurrencyCode,
  { symbol: string; name: string; defaultRateToCNY: number }
> = {
  CNY: { symbol: '¥', name: '人民币 CNY', defaultRateToCNY: 1 },
  USD: { symbol: '$', name: '美元 USD', defaultRateToCNY: 7.25 },
  EUR: { symbol: '€', name: '欧元 EUR', defaultRateToCNY: 7.85 },
  HKD: { symbol: 'HK$', name: '港币 HKD', defaultRateToCNY: 0.93 },
  JPY: { symbol: '¥', name: '日元 JPY', defaultRateToCNY: 0.048 },
  GBP: { symbol: '£', name: '英镑 GBP', defaultRateToCNY: 9.2 },
};

export const CURRENCY_LIST: CurrencyCode[] = ['CNY', 'USD', 'EUR', 'HKD', 'JPY', 'GBP'];

export function convertCurrency(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  exchangeRates: Record<CurrencyCode, number>
): number {
  if (from === to) return amount;
  const fromRate = exchangeRates[from] || CURRENCY_META[from].defaultRateToCNY;
  const toRate = exchangeRates[to] || CURRENCY_META[to].defaultRateToCNY;
  if (!toRate) return amount;
  return (amount * fromRate) / toRate;
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const symbol = CURRENCY_META[currency]?.symbol ?? '';
  const digits = currency === 'JPY' ? 0 : 2;
  const formatted = amount.toLocaleString('zh-CN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${symbol}${formatted}`;
}

export function getAnnualMultiplier(sub: Subscription): number {
  switch (sub.cycle) {
    case 'weekly':
      return 52;
    case 'monthly':
      return 12;
    case 'quarterly':
      return 4;
    case 'semiannual':
      return 2;
    case 'yearly':
      return 1;
    case 'custom': {
      const days = Math.max(1, Number(sub.customCycleDays) || 30);
      return 365 / days;
    }
  }
}

export function getAnnualAmountInBase(sub: Subscription, settings: AppSettings): number {
  const basePrice = convertCurrency(
    sub.price,
    sub.currency,
    settings.baseCurrency,
    settings.exchangeRates
  );
  return basePrice * getAnnualMultiplier(sub);
}

export function getMonthlyAmountInBase(sub: Subscription, settings: AppSettings): number {
  return getAnnualAmountInBase(sub, settings) / 12;
}

export interface MonthlyForecastPoint {
  monthKey: string; // YYYY-MM
  label: string; // MM月
  amount: number;
  count: number;
  items: { name: string; amount: number; date: string }[];
}

export function buildForecast12Months(
  subscriptions: Subscription[],
  settings: AppSettings
): MonthlyForecastPoint[] {
  const today = parseLocalDate(getTodayISO());
  const startYear = today.getFullYear();
  const startMonth = today.getMonth();

  const points: MonthlyForecastPoint[] = [];
  for (let i = 0; i < 12; i += 1) {
    const firstDay = new Date(startYear, startMonth + i, 1);
    const lastDay = new Date(startYear, startMonth + i + 1, 0);
    const rangeStart = i === 0 ? getTodayISO() : formatDateISO(firstDay);
    const rangeEnd = formatDateISO(lastDay);
    const monthKey = `${firstDay.getFullYear()}-${String(firstDay.getMonth() + 1).padStart(2, '0')}`;
    const label = `${firstDay.getMonth() + 1}月`;

    let total = 0;
    const items: { name: string; amount: number; date: string }[] = [];

    for (const sub of subscriptions) {
      if (sub.status !== 'active') continue;
      // 第一个月同时包含已逾期但尚未续费的项目
      const dates =
        i === 0 && sub.nextRenewalDate < rangeStart
          ? [sub.nextRenewalDate, ...getProjectedRenewalDatesInRange(sub, rangeStart, rangeEnd)]
          : getProjectedRenewalDatesInRange(sub, rangeStart, rangeEnd);

      const uniqueDates = Array.from(new Set(dates));
      for (const dt of uniqueDates) {
        const baseVal = convertCurrency(
          sub.price,
          sub.currency,
          settings.baseCurrency,
          settings.exchangeRates
        );
        total += baseVal;
        items.push({ name: sub.name, amount: baseVal, date: dt });
      }
    }

    points.push({
      monthKey,
      label: i === 0 ? `${label}(今)` : label,
      amount: Number(total.toFixed(2)),
      count: items.length,
      items,
    });
  }

  return points;
}

export interface CategoryBreakdownItem {
  category: string;
  monthlyAmount: number;
  annualAmount: number;
  count: number;
  share: number;
}

export function buildCategoryBreakdown(
  subscriptions: Subscription[],
  settings: AppSettings
): CategoryBreakdownItem[] {
  const activeSubs = subscriptions.filter((s) => s.status === 'active');
  const map = new Map<string, { monthly: number; annual: number; count: number }>();

  let totalAnnual = 0;
  for (const sub of activeSubs) {
    const annual = getAnnualAmountInBase(sub, settings);
    const monthly = annual / 12;
    totalAnnual += annual;
    const prev = map.get(sub.category) ?? { monthly: 0, annual: 0, count: 0 };
    map.set(sub.category, {
      monthly: prev.monthly + monthly,
      annual: prev.annual + annual,
      count: prev.count + 1,
    });
  }

  return Array.from(map.entries())
    .map(([category, val]) => ({
      category,
      monthlyAmount: Number(val.monthly.toFixed(2)),
      annualAmount: Number(val.annual.toFixed(2)),
      count: val.count,
      share: totalAnnual > 0 ? (val.annual / totalAnnual) * 100 : 0,
    }))
    .sort((a, b) => b.annualAmount - a.annualAmount);
}

export interface PaymentMethodBreakdownItem {
  paymentMethod: string;
  monthlyAmount: number;
  count: number;
}

export function buildPaymentMethodBreakdown(
  subscriptions: Subscription[],
  settings: AppSettings
): PaymentMethodBreakdownItem[] {
  const activeSubs = subscriptions.filter((s) => s.status === 'active');
  const map = new Map<string, { monthly: number; count: number }>();

  for (const sub of activeSubs) {
    const key = sub.paymentMethod?.trim() || '未指定';
    const monthly = getMonthlyAmountInBase(sub, settings);
    const prev = map.get(key) ?? { monthly: 0, count: 0 };
    map.set(key, { monthly: prev.monthly + monthly, count: prev.count + 1 });
  }

  return Array.from(map.entries())
    .map(([paymentMethod, val]) => ({
      paymentMethod,
      monthlyAmount: Number(val.monthly.toFixed(2)),
      count: val.count,
    }))
    .sort((a, b) => b.monthlyAmount - a.monthlyAmount);
}
