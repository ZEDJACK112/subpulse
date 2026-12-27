import React, { useRef, useState } from 'react';
import {
  Bell,
  Download,
  Upload,
  RefreshCw,
  Trash2,
  Plus,
  X,
  Mail,
  Webhook,
  Coins,
  Database,
  FolderOpen,
} from 'lucide-react';
import {
  AppBackupPayload,
  AppSettings,
  CurrencyCode,
  RenewalRecord,
  Subscription,
} from '../types';
import { CURRENCY_LIST, CURRENCY_META } from '../utils/finance';
import {
  exportBackupJSON,
  exportRecordsCSV,
  exportSubscriptionsCSV,
  getDesktopDataFilePath,
  openDesktopDataFolder,
  parseBackupJSON,
} from '../utils/storage';
import { enterStyle } from './motion';

interface SettingsViewProps {
  settings: AppSettings;
  subscriptions: Subscription[];
  records: RenewalRecord[];
  onUpdateSettings: (next: AppSettings) => void;
  onImportBackup: (payload: AppBackupPayload) => void;
  onResetSeedData: () => void;
  onClearAllData: () => void;
  onNotify: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  subscriptions,
  records,
  onUpdateSettings,
  onImportBackup,
  onResetSeedData,
  onClearAllData,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const [newPayment, setNewPayment] = useState('');

  const updateRate = (code: CurrencyCode, rawVal: string) => {
    const val = Number(rawVal);
    if (Number.isNaN(val) || val < 0) return;
    onUpdateSettings({
      ...settings,
      exchangeRates: {
        ...settings.exchangeRates,
        [code]: val,
      },
    });
  };

  const resetRates = () => {
    const defaults = CURRENCY_LIST.reduce((acc, code) => {
      acc[code] = CURRENCY_META[code].defaultRateToCNY;
      return acc;
    }, {} as Record<CurrencyCode, number>);
    onUpdateSettings({ ...settings, exchangeRates: defaults });
    onNotify('已恢复默认参考汇率');
  };

  const addCategory = () => {
    const v = newCategory.trim();
    if (!v || settings.categories.includes(v)) return;
    onUpdateSettings({ ...settings, categories: [...settings.categories, v] });
    setNewCategory('');
  };

  const removeCategory = (c: string) => {
    onUpdateSettings({
      ...settings,
      categories: settings.categories.filter((item) => item !== c),
    });
  };

  const addPaymentMethod = () => {
    const v = newPayment.trim();
    if (!v || settings.paymentMethods.includes(v)) return;
    onUpdateSettings({
      ...settings,
      paymentMethods: [...settings.paymentMethods, v],
    });
    setNewPayment('');
  };

  const removePaymentMethod = (pm: string) => {
    onUpdateSettings({
      ...settings,
      paymentMethods: settings.paymentMethods.filter((item) => item !== pm),
    });
  };

  const handleTestNotification = async () => {
    if (!('Notification' in window)) {
      onNotify('当前浏览器环境不支持系统桌面通知');
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm === 'granted') {
      new Notification('SubPulse 续费提醒测试', {
        body: '系统桌面通知工作正常！启动看板时会自动提示临期与逾期项目。',
      });
      onNotify('已发送测试桌面通知');
    } else {
      onNotify('桌面通知权限被拒绝，请在浏览器地址栏设置中允许通知');
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseBackupJSON(String(reader.result || ''));
        const question = `将用备份里的 ${parsed.subscriptions.length} 项订阅、${parsed.records.length} 条流水，替换现在的 ${subscriptions.length} 项订阅、${records.length} 条流水和全部设置。确定恢复吗？`;
        if (!window.confirm(question)) return;
        onImportBackup(parsed);
        onNotify(`导入成功：已恢复 ${parsed.subscriptions.length} 项订阅与 ${parsed.records.length} 条流水`);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : '备份文件解析失败');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="sp-enter" style={enterStyle(0)}>
        <h1 className="sp-page-title">
          设置、汇率与数据备份
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
          所有配置自动保存于本机浏览器存储，可随时一键导出 JSON 全量迁移
        </p>
      </div>

      {/* 1. Currency & Exchange Rates */}
      <section className="sp-card sp-enter p-5 lg:p-6 space-y-3.5" style={enterStyle(1)}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="sp-section-title">
            <Coins className="w-4 h-4 text-indigo-500" />
            多币种与基准汇率设置
          </h2>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">看板统计基准币种：</span>
            <select
              value={settings.baseCurrency}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  baseCurrency: e.target.value as CurrencyCode,
                })
              }
              className="sp-input px-3 py-1.5 font-semibold"
            >
              {CURRENCY_LIST.map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_META[code].name}
                </option>
              ))}
            </select>
            <button
              onClick={resetRates}
              className="sp-btn-secondary inline-flex items-center gap-1 px-3.5 py-1.5"
            >
              <RefreshCw className="w-3 h-3" />
              重置汇率
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          {CURRENCY_LIST.map((code) => (
            <div
              key={code}
              className="sp-subcard p-3"
            >
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 dark:tracking-wide tabular-nums mb-1">
                1 {code} → CNY
              </div>
              <input
                type="number"
                step="0.001"
                min="0"
                disabled={code === 'CNY'}
                value={settings.exchangeRates[code]}
                onChange={(e) => updateRate(code, e.target.value)}
                className="sp-input w-full px-3 py-1.5 tabular-nums disabled:opacity-60"
              />
            </div>
          ))}
        </div>
      </section>

      {/* 2. Reminder Thresholds & Local Notification */}
      <section className="sp-card sp-enter p-5 lg:p-6 space-y-3" style={enterStyle(2)}>
        <h2 className="sp-section-title">
          <Bell className="w-4 h-4 text-amber-500 dark:text-amber-400" />
          本地预警阈值与桌面通知
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
          <div>
            <label className="block text-slate-600 dark:text-slate-300 mb-1">
              紧急高亮阈值（天，橙色预警）
            </label>
            <input
              type="number"
              min="0"
              max="30"
              value={settings.urgentDays}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  urgentDays: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="sp-input w-full px-3 py-2 tabular-nums"
            />
          </div>
          <div>
            <label className="block text-slate-600 dark:text-slate-300 mb-1">
              提前提醒阈值（天，黄色预警）
            </label>
            <input
              type="number"
              min="1"
              max="60"
              value={settings.warningDays}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  warningDays: Math.max(1, Number(e.target.value) || 7),
                })
              }
              className="sp-input w-full px-3 py-2 tabular-nums"
            />
          </div>
          <div className="sp-subcard flex items-center justify-between gap-2 px-3 py-2">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={settings.enableBrowserNotification}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    enableBrowserNotification: e.target.checked,
                  })
                }
                className="rounded text-indigo-600"
              />
              <span>启动时系统弹窗提醒</span>
            </label>
            <button
              onClick={handleTestNotification}
              className="sp-btn-primary px-3.5 py-1.5 font-medium shrink-0"
            >
              测试弹窗
            </button>
          </div>
        </div>
      </section>

      {/* 3. Categories & Payment Methods Presets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="sp-card sp-enter p-5 lg:p-6 space-y-3 text-xs" style={enterStyle(3)}>
          <h2 className="sp-section-title">
            常用分类管理
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addCategory()}
              placeholder="新增分类名称..."
              className="sp-input flex-1 px-3 py-2"
            />
            <button
              onClick={addCategory}
              className="sp-btn-primary inline-flex items-center gap-1 px-4 py-2 font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              添加
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {settings.categories.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 dark:bg-white/[0.07] text-slate-700 dark:text-slate-300 "
              >
                {c}
                <button
                  onClick={() => removeCategory(c)}
                  className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </section>

        <section className="sp-card sp-enter p-5 lg:p-6 space-y-3 text-xs" style={enterStyle(4)}>
          <h2 className="sp-section-title">
            常用付款方式管理
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newPayment}
              onChange={(e) => setNewPayment(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addPaymentMethod()}
              placeholder="如 招行信用卡尾号 1234..."
              className="sp-input flex-1 px-3 py-2"
            />
            <button
              onClick={addPaymentMethod}
              className="sp-btn-primary inline-flex items-center gap-1 px-4 py-2 font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              添加
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {settings.paymentMethods.map((pm) => (
              <span
                key={pm}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 dark:bg-white/[0.07] text-slate-700 dark:text-slate-300 "
              >
                {pm}
                <button
                  onClick={() => removePaymentMethod(pm)}
                  className="text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* 4. Data Backup & Migration */}
      <section className="sp-card sp-enter p-5 lg:p-6 space-y-3 text-xs" style={enterStyle(5)}>
        <h2 className="sp-section-title">
          <Database className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
          数据导入导出与本地管理
        </h2>

        {getDesktopDataFilePath() && (
          <div className="sp-subcard px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                当前本地硬盘数据文件（实时自动保存，随绿色版目录迁移）：
              </div>
              <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate mt-0.5">
                {getDesktopDataFilePath()}
              </div>
            </div>
            <button
              onClick={() => openDesktopDataFolder()}
              className="sp-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 font-medium shrink-0"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              打开文件位置
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              exportBackupJSON(subscriptions, records, settings);
              onNotify('已导出完整 JSON 备份');
            }}
            className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            导出全量 JSON 备份
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="sp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 font-medium"
          >
            <Upload className="w-3.5 h-3.5" />
            从 JSON 恢复数据
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileImport}
            className="hidden"
          />

          <button
            onClick={() => {
              exportSubscriptionsCSV(subscriptions, settings);
              onNotify('已导出订阅台账 CSV');
            }}
            className="sp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            导出订阅 CSV
          </button>

          <button
            onClick={() => {
              exportRecordsCSV(records);
              onNotify('已导出续费流水 CSV');
            }}
            className="sp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            导出流水 CSV
          </button>

          <div className="flex-1" />

          <button
            onClick={() => {
              if (window.confirm('确认重置为内置示例数据？当前未备份的数据将被覆盖。')) {
                onResetSeedData();
              }
            }}
            className="sp-btn-secondary inline-flex items-center gap-1 px-4 py-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            恢复示例数据
          </button>

          <button
            onClick={() => {
              if (window.confirm('确认清空全部订阅和流水数据？建议先导出 JSON 备份。')) {
                onClearAllData();
              }
            }}
            className="sp-btn-danger inline-flex items-center gap-1 px-4 py-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空所有数据
          </button>
        </div>
      </section>

      {/* 5. Reserved Backend Push Channels (SMTP + Webhook) */}
      <section style={enterStyle(6)} className="sp-card sp-card-dashed sp-enter p-5 lg:p-6 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="sp-section-title">
              后端定时推送扩展配置（SMTP 邮件 / Webhook）
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              当前为纯前端本地版，以下参数会随本地配置与 JSON 备份持久化保存；后续接入本地/云服务器定时任务后可直接读取生效。
            </p>
          </div>
          <span className="sp-chip px-2 py-0.5 font-medium text-[11px]">
            已预留接口结构
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* SMTP */}
          <div className="sp-subcard p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-indigo-500" />
                SMTP 邮件提醒
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.smtpConfig.enabled}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      smtpConfig: { ...settings.smtpConfig, enabled: e.target.checked },
                    })
                  }
                />
                <span>启用配置</span>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                placeholder="SMTP 服务器 (如 smtp.qq.com)"
                value={settings.smtpConfig.host}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    smtpConfig: { ...settings.smtpConfig, host: e.target.value },
                  })
                }
                className="sp-input col-span-2 px-3 py-2"
              />
              <input
                type="number"
                placeholder="端口"
                value={settings.smtpConfig.port}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    smtpConfig: {
                      ...settings.smtpConfig,
                      port: Number(e.target.value) || 465,
                    },
                  })
                }
                className="sp-input px-3 py-2 tabular-nums"
              />
            </div>
            <input
              type="email"
              placeholder="发件人邮箱"
              value={settings.smtpConfig.user}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  smtpConfig: { ...settings.smtpConfig, user: e.target.value },
                })
              }
              className="sp-input w-full px-3 py-2"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="email"
                placeholder="收件人邮箱"
                value={settings.smtpConfig.toEmail}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    smtpConfig: { ...settings.smtpConfig, toEmail: e.target.value },
                  })
                }
                className="sp-input col-span-2 px-3 py-2"
              />
              <input
                type="time"
                value={settings.smtpConfig.scheduleTime}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    smtpConfig: { ...settings.smtpConfig, scheduleTime: e.target.value },
                  })
                }
                className="sp-input px-3 py-2 tabular-nums"
              />
            </div>
          </div>

          {/* Webhook */}
          <div className="sp-subcard p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Webhook className="w-3.5 h-3.5 text-sky-500 dark:text-violet-300" />
                微信 / 飞书 / 钉钉 / Bark Webhook
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.webhookConfig.enabled}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      webhookConfig: {
                        ...settings.webhookConfig,
                        enabled: e.target.checked,
                      },
                    })
                  }
                />
                <span>启用配置</span>
              </label>
            </div>
            <select
              value={settings.webhookConfig.channel}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  webhookConfig: {
                    ...settings.webhookConfig,
                    channel: e.target.value as AppSettings['webhookConfig']['channel'],
                  },
                })
              }
              className="sp-input w-full px-3 py-2"
            >
              <option value="feishu">飞书机器人 Webhook</option>
              <option value="dingtalk">钉钉机器人 Webhook</option>
              <option value="wechat">企业微信 / Server酱</option>
              <option value="bark">Bark (iOS 推送)</option>
              <option value="custom">自定义 JSON Webhook</option>
            </select>
            <input
              type="url"
              placeholder="Webhook URL"
              value={settings.webhookConfig.url}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  webhookConfig: { ...settings.webhookConfig, url: e.target.value },
                })
              }
              className="sp-input w-full px-3 py-2"
            />
            <input
              type="password"
              placeholder="签名密钥 / Token（可选）"
              value={settings.webhookConfig.secret}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  webhookConfig: { ...settings.webhookConfig, secret: e.target.value },
                })
              }
              className="sp-input w-full px-3 py-2"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
