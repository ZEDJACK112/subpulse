import {
  AppBackupPayload,
  AppSettings,
  RenewalRecord,
  Subscription,
} from '../types';
import { getCycleLabel } from './date';
import { convertCurrency } from './finance';
import { checkRecords, checkSubscriptions, isCurrencyCode } from './backupCheck';
import {
  createSeedRecords,
  createSeedSubscriptions,
  DEFAULT_SETTINGS,
} from './seedData';

const KEYS = {
  SUBSCRIPTIONS: 'subpulse_subscriptions_v1',
  RECORDS: 'subpulse_records_v1',
  SETTINGS: 'subpulse_settings_v1',
  INITIALIZED: 'subpulse_initialized_v1',
};

interface LocalSnapshot {
  subscriptions: Subscription[];
  records: RenewalRecord[];
  settings: AppSettings;
}

let memorySnapshot: LocalSnapshot | null = null;

function mergeExchangeRates(raw: unknown): AppSettings['exchangeRates'] {
  const valid = Object.entries(raw && typeof raw === 'object' ? raw : {}).filter(
    ([code, rate]) => isCurrencyCode(code) && Number.isFinite(rate) && (rate as number) > 0
  );
  return { ...DEFAULT_SETTINGS.exchangeRates, ...Object.fromEntries(valid) };
}

function textListOr(raw: unknown, fallback: string[]): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : fallback;
}

function numberOr(raw: unknown, fallback: number): number {
  return Number.isFinite(raw) ? (raw as number) : fallback;
}

function mergeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    baseCurrency: isCurrencyCode(raw.baseCurrency) ? raw.baseCurrency : DEFAULT_SETTINGS.baseCurrency,
    exchangeRates: mergeExchangeRates(raw.exchangeRates),
    warningDays: numberOr(raw.warningDays, DEFAULT_SETTINGS.warningDays),
    urgentDays: numberOr(raw.urgentDays, DEFAULT_SETTINGS.urgentDays),
    categories: textListOr(raw.categories, DEFAULT_SETTINGS.categories),
    paymentMethods: textListOr(raw.paymentMethods, DEFAULT_SETTINGS.paymentMethods),
    smtpConfig: {
      ...DEFAULT_SETTINGS.smtpConfig,
      ...(raw.smtpConfig || {}),
    },
    webhookConfig: {
      ...DEFAULT_SETTINGS.webhookConfig,
      ...(raw.webhookConfig || {}),
    },
  };
}

// 最近一次写硬盘有没有失败，界面据此显示“没有保存到硬盘”的提示
let diskWriteFailed = false;
const diskWriteListeners = new Set<() => void>();

export function subscribeDiskWrite(listener: () => void): () => void {
  diskWriteListeners.add(listener);
  return () => diskWriteListeners.delete(listener);
}

export function isDiskWriteFailed(): boolean {
  return diskWriteFailed;
}

function flushToDesktopFile(): void {
  if (typeof window === 'undefined' || !window.subpulseDesktop || !memorySnapshot) {
    return;
  }
  let ok = false;
  try {
    ok = window.subpulseDesktop.writeDataSync({
      subscriptions: memorySnapshot.subscriptions,
      records: memorySnapshot.records,
      settings: memorySnapshot.settings,
    });
  } catch {
    // Fallback to localStorage already saved
  }
  if (diskWriteFailed === ok) {
    diskWriteFailed = !ok;
    diskWriteListeners.forEach((notify) => notify());
  }
}

export function getDesktopDataFilePath(): string | null {
  if (typeof window === 'undefined' || !window.subpulseDesktop) return null;
  try {
    return window.subpulseDesktop.getDataPathSync() || null;
  } catch {
    return null;
  }
}

export async function openDesktopDataFolder(): Promise<void> {
  if (typeof window === 'undefined' || !window.subpulseDesktop) return;
  await window.subpulseDesktop.openDataFolder();
}

export function loadInitialData(): LocalSnapshot {
  try {
    // 1. Desktop mode: prefer portable local JSON file on disk
    if (typeof window !== 'undefined' && window.subpulseDesktop) {
      const diskData = window.subpulseDesktop.readDataSync();
      if (diskData && Array.isArray(diskData.subscriptions)) {
        const snapshot: LocalSnapshot = {
          subscriptions: diskData.subscriptions as Subscription[],
          records: Array.isArray(diskData.records)
            ? (diskData.records as RenewalRecord[])
            : [],
          settings: mergeSettings(diskData.settings as Partial<AppSettings>),
        };
        memorySnapshot = snapshot;
        try {
          localStorage.setItem(KEYS.SUBSCRIPTIONS, JSON.stringify(snapshot.subscriptions));
          localStorage.setItem(KEYS.RECORDS, JSON.stringify(snapshot.records));
          localStorage.setItem(KEYS.SETTINGS, JSON.stringify(snapshot.settings));
          localStorage.setItem(KEYS.INITIALIZED, '1');
        } catch {
          // ignore localStorage quota errors in desktop mode
        }
        return snapshot;
      }
    }

    // 2. Web mode or first desktop run (migrate localStorage if present)
    const initialized = localStorage.getItem(KEYS.INITIALIZED);
    const rawSettings = localStorage.getItem(KEYS.SETTINGS);
    const parsedSettings = mergeSettings(rawSettings ? JSON.parse(rawSettings) : null);

    if (!initialized) {
      const subs = createSeedSubscriptions();
      const recs = createSeedRecords();
      const snapshot: LocalSnapshot = {
        subscriptions: subs,
        records: recs,
        settings: parsedSettings,
      };
      memorySnapshot = snapshot;
      localStorage.setItem(KEYS.SUBSCRIPTIONS, JSON.stringify(subs));
      localStorage.setItem(KEYS.RECORDS, JSON.stringify(recs));
      localStorage.setItem(KEYS.SETTINGS, JSON.stringify(parsedSettings));
      localStorage.setItem(KEYS.INITIALIZED, '1');
      flushToDesktopFile();
      return snapshot;
    }

    const rawSubs = localStorage.getItem(KEYS.SUBSCRIPTIONS);
    const rawRecs = localStorage.getItem(KEYS.RECORDS);
    const snapshot: LocalSnapshot = {
      subscriptions: rawSubs ? JSON.parse(rawSubs) : [],
      records: rawRecs ? JSON.parse(rawRecs) : [],
      settings: parsedSettings,
    };
    memorySnapshot = snapshot;
    flushToDesktopFile();
    return snapshot;
  } catch {
    const fallback: LocalSnapshot = {
      subscriptions: createSeedSubscriptions(),
      records: createSeedRecords(),
      settings: DEFAULT_SETTINGS,
    };
    memorySnapshot = fallback;
    flushToDesktopFile();
    return fallback;
  }
}

export function saveSubscriptions(subs: Subscription[]): void {
  if (memorySnapshot) {
    memorySnapshot = { ...memorySnapshot, subscriptions: subs };
  }
  try {
    localStorage.setItem(KEYS.SUBSCRIPTIONS, JSON.stringify(subs));
    localStorage.setItem(KEYS.INITIALIZED, '1');
  } catch {
    // ignore
  }
  flushToDesktopFile();
}

export function saveRecords(records: RenewalRecord[]): void {
  if (memorySnapshot) {
    memorySnapshot = { ...memorySnapshot, records };
  }
  try {
    localStorage.setItem(KEYS.RECORDS, JSON.stringify(records));
  } catch {
    // ignore
  }
  flushToDesktopFile();
}

export function saveSettings(settings: AppSettings): void {
  if (memorySnapshot) {
    memorySnapshot = { ...memorySnapshot, settings };
  }
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
  flushToDesktopFile();
}

export function triggerFileDownload(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJSON(
  subscriptions: Subscription[],
  records: RenewalRecord[],
  settings: AppSettings
): void {
  const payload: AppBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    subscriptions,
    records,
    settings,
  };
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(
    JSON.stringify(payload, null, 2),
    `subpulse-backup-${dateTag}.json`,
    'application/json;charset=utf-8'
  );
}

function escapeCsvCell(val: string | number | boolean | undefined): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportSubscriptionsCSV(
  subscriptions: Subscription[],
  settings: AppSettings
): void {
  const headers = [
    '名称',
    '分类',
    '状态',
    '原价',
    '币种',
    `折算(${settings.baseCurrency})`,
    '周期',
    '下次续费日',
    '自动续费',
    '付款方式',
    '账号备注',
    '标签',
    '管理网址',
    '备注',
  ];

  const statusMap = { active: '生效中', paused: '已暂停', cancelled: '已取消' };
  const rows = subscriptions.map((s) => {
    const converted = convertCurrency(
      s.price,
      s.currency,
      settings.baseCurrency,
      settings.exchangeRates
    ).toFixed(2);
    return [
      s.name,
      s.category,
      statusMap[s.status],
      s.price,
      s.currency,
      converted,
      getCycleLabel(s.cycle, s.customCycleDays),
      s.nextRenewalDate,
      s.autoRenew ? '是' : '否',
      s.paymentMethod,
      s.accountNote,
      s.tags.join(' / '),
      s.url || '',
      s.notes || '',
    ].map(escapeCsvCell);
  });

  const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(csv, `subpulse-subscriptions-${dateTag}.csv`, 'text/csv;charset=utf-8');
}

export function exportRecordsCSV(records: RenewalRecord[]): void {
  const headers = [
    '扣费日期',
    '订阅名称',
    '分类',
    '原币金额',
    '原币种',
    '记账折算金额',
    '基准币种',
    '付款方式',
    '账号备注',
    '备注',
  ];
  const rows = records.map((r) =>
    [
      r.paidDate,
      r.subscriptionName,
      r.category,
      r.amount,
      r.currency,
      r.amountInBase.toFixed(2),
      r.baseCurrency,
      r.paymentMethod,
      r.accountNote || '',
      r.note || '',
    ].map(escapeCsvCell)
  );
  const csv = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerFileDownload(csv, `subpulse-history-${dateTag}.csv`, 'text/csv;charset=utf-8');
}

export function parseBackupJSON(text: string): AppBackupPayload {
  let parsed;
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('这个文件不是有效的 JSON 备份，没有导入');
  }
  if (!parsed || !Array.isArray(parsed.subscriptions)) {
    throw new Error('备份文件格式无效：缺少 subscriptions 数组');
  }
  return {
    version: parsed.version || 1,
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    subscriptions: checkSubscriptions(parsed.subscriptions),
    records: checkRecords(Array.isArray(parsed.records) ? parsed.records : []),
    settings: mergeSettings(parsed.settings),
  };
}
