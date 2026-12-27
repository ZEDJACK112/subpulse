import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ActiveTab,
  AppBackupPayload,
  AppSettings,
  RenewalRecord,
  Subscription,
} from './types';
import {
  advanceDateByCycle,
  getTodayISO,
  getUrgencyLevel,
} from './utils/date';
import { convertCurrency, formatMoney } from './utils/finance';
import {
  createSeedRecords,
  createSeedSubscriptions,
} from './utils/seedData';
import {
  getDesktopDataFilePath,
  isDiskWriteFailed,
  loadInitialData,
  saveRecords,
  saveSettings,
  saveSubscriptions,
  subscribeDiskWrite,
} from './utils/storage';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { CalendarView } from './components/CalendarView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { SubscriptionModal } from './components/SubscriptionModal';

// 外观改版（黑色科技风）后第一次启动默认切到深色；之后用户自己切回浅色不再干预
const DARK_DEFAULT_FLAG_KEY = 'subpulse_ui_v2_theme_applied';

function isDarkDefaultPending(): boolean {
  try {
    return !localStorage.getItem(DARK_DEFAULT_FLAG_KEY);
  } catch {
    return false;
  }
}

function markDarkDefaultApplied(): void {
  try {
    localStorage.setItem(DARK_DEFAULT_FLAG_KEY, '1');
  } catch {
    // 浏览器禁用存储时忽略，下次启动仍按深色处理
  }
}

export default function App() {
  const initial = useMemo(() => loadInitialData(), []);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(initial.subscriptions);
  const [records, setRecords] = useState<RenewalRecord[]>(initial.records);
  const [settings, setSettings] = useState<AppSettings>(() =>
    isDarkDefaultPending() ? { ...initial.settings, theme: 'dark' } : initial.settings
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const notifiedOnceRef = useRef(false);
  const diskWriteFailed = useSyncExternalStore(subscribeDiskWrite, isDiskWriteFailed);

  // 提示条最后 220ms 处于“正在淡出”状态，总显示时长仍是 3200ms
  const [toastLeaving, setToastLeaving] = useState(false);

  const showToast = (msg: string) => {
    setToastLeaving(false);
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const leaveTimer = window.setTimeout(() => setToastLeaving(true), 2980);
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(timer);
    };
  }, [toast]);

  // Persist to localStorage
  useEffect(() => {
    saveSubscriptions(subscriptions);
  }, [subscriptions]);

  useEffect(() => {
    saveRecords(records);
  }, [records]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // 主题类名在绘制前挂上，避免深色模式启动时先闪一下白底
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // 一次性：深色默认已生效，写入标记（放在 effect 里，StrictMode 重复渲染也不会出错）
  useEffect(() => {
    markDarkDefaultApplied();
  }, []);

  const alertSubs = useMemo(() => {
    return subscriptions.filter((s) => {
      const level = getUrgencyLevel(s, settings.warningDays, settings.urgentDays);
      return level === 'overdue' || level === 'urgent' || level === 'warning';
    });
  }, [subscriptions, settings.warningDays, settings.urgentDays]);

  // One-time browser notification on launch if permitted
  useEffect(() => {
    if (notifiedOnceRef.current) return;
    notifiedOnceRef.current = true;
    if (!settings.enableBrowserNotification || alertSubs.length === 0) return;
    if ('Notification' in window && Notification.permission === 'granted') {
      const names = alertSubs
        .slice(0, 3)
        .map((s) => s.name)
        .join('、');
      new Notification(`SubPulse：有 ${alertSubs.length} 项订阅即将到期或已逾期`, {
        body: alertSubs.length > 3 ? `${names} 等 ${alertSubs.length} 项` : names,
      });
    }
  }, [alertSubs, settings.enableBrowserNotification]);

  const allExistingTags = useMemo(() => {
    const set = new Set<string>();
    subscriptions.forEach((s) => s.tags.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [subscriptions]);

  const handleOpenAdd = () => {
    setEditingSub(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (sub: Subscription) => {
    setEditingSub(sub);
    setModalOpen(true);
  };

  const handleSaveSubscription = (
    data: Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'>,
    id?: string
  ) => {
    const nowISO = new Date().toISOString();
    if (id) {
      setSubscriptions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...data, updatedAt: nowISO } : s))
      );
      showToast(`已更新订阅「${data.name}」`);
    } else {
      const created: Subscription = {
        ...data,
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      setSubscriptions((prev) => [created, ...prev]);
      showToast(`已新增订阅「${data.name}」`);
    }

    // Auto-learn new category & paymentMethod into presets
    const nextCats =
      data.category && !settings.categories.includes(data.category)
        ? [...settings.categories, data.category]
        : settings.categories;
    const nextPms =
      data.paymentMethod && !settings.paymentMethods.includes(data.paymentMethod)
        ? [...settings.paymentMethods, data.paymentMethod]
        : settings.paymentMethods;
    if (nextCats !== settings.categories || nextPms !== settings.paymentMethods) {
      setSettings((prev) => ({
        ...prev,
        categories: nextCats,
        paymentMethods: nextPms,
      }));
    }
  };

  const handleDeleteSubscription = (sub: Subscription) => {
    if (!window.confirm(`确定删除订阅「${sub.name}」吗？（历史续费流水会保留）`)) return;
    setSubscriptions((prev) => prev.filter((s) => s.id !== sub.id));
    showToast(`已删除「${sub.name}」`);
  };

  const handleToggleStatus = (sub: Subscription) => {
    const nextStatus = sub.status === 'active' ? 'paused' : 'active';
    setSubscriptions((prev) =>
      prev.map((s) =>
        s.id === sub.id
          ? { ...s, status: nextStatus, updatedAt: new Date().toISOString() }
          : s
      )
    );
    showToast(
      nextStatus === 'paused'
        ? `已暂停「${sub.name}」`
        : `已恢复「${sub.name}」生效`
    );
  };

  const handleConfirmRenew = (sub: Subscription) => {
    const nextDate = advanceDateByCycle(
      sub.nextRenewalDate,
      sub.cycle,
      sub.customCycleDays,
      sub.startDate
    );
    const amountInBase = convertCurrency(
      sub.price,
      sub.currency,
      settings.baseCurrency,
      settings.exchangeRates
    );

    const newRecord: RenewalRecord = {
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      subscriptionId: sub.id,
      subscriptionName: sub.name,
      category: sub.category,
      amount: sub.price,
      currency: sub.currency,
      amountInBase: Number(amountInBase.toFixed(2)),
      baseCurrency: settings.baseCurrency,
      paidDate: getTodayISO(),
      paymentMethod: sub.paymentMethod,
      accountNote: sub.accountNote || undefined,
      note: sub.autoRenew ? '自动续费确认入账' : '手动续费确认入账',
    };

    setRecords((prev) => [newRecord, ...prev]);
    setSubscriptions((prev) =>
      prev.map((s) =>
        s.id === sub.id
          ? { ...s, nextRenewalDate: nextDate, updatedAt: new Date().toISOString() }
          : s
      )
    );
    showToast(`「${sub.name}」已记入流水，下次续费日顺延至 ${nextDate}`);
  };

  const handleAddRecord = (rec: Omit<RenewalRecord, 'id'>) => {
    const created: RenewalRecord = {
      ...rec,
      id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setRecords((prev) => [created, ...prev]);
    showToast(`已补录「${rec.subscriptionName}」流水`);
  };

  const handleDeleteRecord = (id: string) => {
    const rec = records.find((r) => r.id === id);
    if (!rec) return;
    const detail = `「${rec.subscriptionName}」${rec.paidDate} ${formatMoney(rec.amount, rec.currency)}`;
    if (!window.confirm(`确定删除这条流水吗？\n${detail}`)) return;
    setRecords((prev) => prev.filter((r) => r.id !== id));
    showToast('已删除该条流水记录');
  };

  const handleImportBackup = (payload: AppBackupPayload) => {
    setSubscriptions(payload.subscriptions);
    setRecords(payload.records);
    setSettings(payload.settings);
  };

  const handleResetSeedData = () => {
    setSubscriptions(createSeedSubscriptions());
    setRecords(createSeedRecords());
    showToast('已恢复内置示例数据');
  };

  const handleClearAllData = () => {
    setSubscriptions([]);
    setRecords([]);
    showToast('已清空全部订阅和流水');
  };

  const activeCount = subscriptions.filter((s) => s.status === 'active').length;

  return (
    // sp-ambient：氛围动效总开关（背景色雾漂移、主卡光泽），去掉这个类名即全部停用
    <div className="sp-app sp-ambient min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onAddNew={handleOpenAdd}
        alertCount={alertSubs.length}
        theme={settings.theme}
        onToggleTheme={() =>
          setSettings((prev) => ({
            ...prev,
            theme: prev.theme === 'dark' ? 'light' : 'dark',
          }))
        }
        baseCurrency={settings.baseCurrency}
        activeCount={activeCount}
      />

      <main className="flex-1 min-w-0 w-full px-5 lg:px-8 pt-7 pb-10 overflow-x-hidden">
        <div className="max-w-[1400px] mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              subscriptions={subscriptions}
              settings={settings}
              onConfirmRenew={handleConfirmRenew}
              onEditSub={handleOpenEdit}
              onGoToSubscriptions={() => setActiveTab('subscriptions')}
              onAddNew={handleOpenAdd}
            />
          )}

          {activeTab === 'subscriptions' && (
            <SubscriptionsView
              subscriptions={subscriptions}
              settings={settings}
              onAddNew={handleOpenAdd}
              onEdit={handleOpenEdit}
              onDelete={handleDeleteSubscription}
              onToggleStatus={handleToggleStatus}
              onConfirmRenew={handleConfirmRenew}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              subscriptions={subscriptions}
              settings={settings}
              onConfirmRenew={handleConfirmRenew}
              onEditSub={handleOpenEdit}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              records={records}
              subscriptions={subscriptions}
              settings={settings}
              onAddRecord={handleAddRecord}
              onDeleteRecord={handleDeleteRecord}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              subscriptions={subscriptions}
              records={records}
              onUpdateSettings={setSettings}
              onImportBackup={handleImportBackup}
              onResetSeedData={handleResetSeedData}
              onClearAllData={handleClearAllData}
              onNotify={showToast}
            />
          )}
        </div>
      </main>

      <SubscriptionModal
        open={modalOpen}
        editingSub={editingSub}
        settings={settings}
        existingTags={allExistingTags}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveSubscription}
      />

      {diskWriteFailed && (
        <div
          role="alert"
          className="fixed bottom-5 left-5 z-50 max-w-md rounded-2xl bg-rose-600 px-5 py-3 text-xs leading-relaxed text-white break-all"
        >
          <strong>刚才的改动没有保存到硬盘。</strong>
          关掉软件前，请先到“设置与备份”导出 JSON 备份，再检查这个文件是不是被别的程序占用或设成了只读：
          {getDesktopDataFilePath()}
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          key={toast}
          className={`sp-toast fixed bottom-5 right-5 z-50 px-5 py-2.5 text-xs font-medium ${
            toastLeaving ? 'sp-is-leaving' : ''
          }`}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
