import { BillingCycle, CurrencyCode, RenewalRecord, Subscription, SubscriptionStatus } from '../types';
import { formatDateISO, parseLocalDate } from './date';
import { CURRENCY_LIST } from './finance';

/**
 * 恢复备份前逐条检查：不合格就抛错，说明第几条的哪个字段不对，整份都不导入。
 * 一条坏数据会让页面算不出金额而打不开，所以宁可拒绝，也不带病导入。
 */

type Raw = Record<string, unknown>;

const CYCLES: BillingCycle[] = ['monthly', 'quarterly', 'semiannual', 'yearly', 'weekly', 'custom'];
const STATUSES: SubscriptionStatus[] = ['active', 'paused', 'cancelled'];

export function isValidDateISO(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    formatDateISO(parseLocalDate(value)) === value
  );
}

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return CURRENCY_LIST.includes(value as CurrencyCode);
}

function asText(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asObject(item: unknown, where: string): Raw {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new Error(`${where}格式不对，没有导入`);
  }
  return item as Raw;
}

function need(ok: boolean, where: string, field: string): void {
  if (!ok) throw new Error(`${where}的「${field}」缺失或不对，没有导入`);
}

function needUniqueIds(items: { id: string }[], label: string): void {
  if (new Set(items.map((x) => x.id)).size !== items.length) {
    throw new Error(`${label}里有重复的编号（id），没有导入`);
  }
}

function checkSubscription(item: unknown, index: number): Subscription {
  const raw = asObject(item, `第 ${index + 1} 条订阅`);
  const name = asText(raw.name).trim();
  const where = `第 ${index + 1} 条订阅${name ? `「${name}」` : ''}`;
  need(name !== '', where, '名称');
  need(Number.isFinite(raw.price), where, '金额');
  need(isCurrencyCode(raw.currency), where, '币种');
  need(CYCLES.includes(raw.cycle as BillingCycle), where, '周期');
  need(STATUSES.includes(raw.status as SubscriptionStatus), where, '状态');
  need(isValidDateISO(raw.nextRenewalDate), where, '下次续费日期');

  const nowISO = new Date().toISOString();
  return {
    ...(raw as unknown as Subscription),
    id: asText(raw.id) || `sub-import-${Date.now()}-${index}`,
    name,
    category: asText(raw.category) || '其他',
    startDate: isValidDateISO(raw.startDate) ? raw.startDate : (raw.nextRenewalDate as string),
    autoRenew: raw.autoRenew === true,
    paymentMethod: asText(raw.paymentMethod),
    accountNote: asText(raw.accountNote),
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t): t is string => typeof t === 'string') : [],
    url: asText(raw.url) || undefined,
    notes: asText(raw.notes) || undefined,
    remindDaysBefore: Number.isFinite(raw.remindDaysBefore) ? (raw.remindDaysBefore as number) : undefined,
    createdAt: asText(raw.createdAt) || nowISO,
    updatedAt: asText(raw.updatedAt) || nowISO,
  };
}

function checkRecord(item: unknown, index: number): RenewalRecord {
  const where = `第 ${index + 1} 条流水`;
  const raw = asObject(item, where);
  need(asText(raw.subscriptionName).trim() !== '', where, '订阅名称');
  need(Number.isFinite(raw.amount), where, '金额');
  need(Number.isFinite(raw.amountInBase), where, '折算金额');
  need(isCurrencyCode(raw.currency), where, '币种');
  need(isCurrencyCode(raw.baseCurrency), where, '折算币种');
  need(isValidDateISO(raw.paidDate), where, '扣费日期');
  return {
    ...(raw as unknown as RenewalRecord),
    id: asText(raw.id) || `rec-import-${Date.now()}-${index}`,
    subscriptionId: asText(raw.subscriptionId),
    category: asText(raw.category) || '其他',
    paymentMethod: asText(raw.paymentMethod),
    accountNote: asText(raw.accountNote) || undefined,
    note: asText(raw.note) || undefined,
  };
}

export function checkSubscriptions(items: unknown[]): Subscription[] {
  const result = items.map(checkSubscription);
  needUniqueIds(result, '订阅');
  return result;
}

export function checkRecords(items: unknown[]): RenewalRecord[] {
  const result = items.map(checkRecord);
  needUniqueIds(result, '流水');
  return result;
}
