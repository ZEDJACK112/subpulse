export type CurrencyCode = 'CNY' | 'USD' | 'EUR' | 'HKD' | 'JPY' | 'GBP';

export type BillingCycle =
  | 'monthly'
  | 'quarterly'
  | 'semiannual'
  | 'yearly'
  | 'weekly'
  | 'custom';

export type SubscriptionStatus = 'active' | 'paused' | 'cancelled';

export interface Subscription {
  id: string;
  name: string;
  category: string;
  price: number;
  currency: CurrencyCode;
  cycle: BillingCycle;
  customCycleDays?: number;
  nextRenewalDate: string; // YYYY-MM-DD
  startDate: string; // YYYY-MM-DD
  autoRenew: boolean;
  status: SubscriptionStatus;
  paymentMethod: string;
  accountNote: string;
  tags: string[];
  url?: string;
  notes?: string;
  remindDaysBefore?: number;
  createdAt: string;
  updatedAt: string;
}

export interface RenewalRecord {
  id: string;
  subscriptionId: string;
  subscriptionName: string;
  category: string;
  amount: number;
  currency: CurrencyCode;
  amountInBase: number;
  baseCurrency: CurrencyCode;
  paidDate: string; // YYYY-MM-DD
  paymentMethod: string;
  accountNote?: string;
  note?: string;
}

export interface SmtpConfig {
  enabled: boolean;
  host: string;
  port: number;
  user: string;
  toEmail: string;
  scheduleTime: string;
}

export interface WebhookConfig {
  enabled: boolean;
  channel: 'wechat' | 'feishu' | 'dingtalk' | 'bark' | 'custom';
  url: string;
  secret: string;
}

export interface AppSettings {
  baseCurrency: CurrencyCode;
  /** 1 unit of currency equals how many CNY */
  exchangeRates: Record<CurrencyCode, number>;
  warningDays: number;
  urgentDays: number;
  theme: 'light' | 'dark';
  enableBrowserNotification: boolean;
  categories: string[];
  paymentMethods: string[];
  smtpConfig: SmtpConfig;
  webhookConfig: WebhookConfig;
}

export interface AppBackupPayload {
  version: number;
  exportedAt: string;
  subscriptions: Subscription[];
  records: RenewalRecord[];
  settings: AppSettings;
}

export type ActiveTab = 'dashboard' | 'subscriptions' | 'calendar' | 'history' | 'settings';

export type UrgencyLevel = 'overdue' | 'urgent' | 'warning' | 'normal' | 'inactive';
