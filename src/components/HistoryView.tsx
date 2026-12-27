import React, { useMemo, useState } from 'react';
import { Download, Plus, Trash2, Search, X } from 'lucide-react';
import {
  AppSettings,
  CurrencyCode,
  RenewalRecord,
  Subscription,
} from '../types';
import { getTodayISO } from '../utils/date';
import {
  convertCurrency,
  CURRENCY_LIST,
  CURRENCY_META,
  formatMoney,
} from '../utils/finance';
import { exportRecordsCSV } from '../utils/storage';
import { CountUpMoney, enterStyle } from './motion';

interface HistoryViewProps {
  records: RenewalRecord[];
  subscriptions: Subscription[];
  settings: AppSettings;
  onAddRecord: (record: Omit<RenewalRecord, 'id'>) => void;
  onDeleteRecord: (id: string) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  records,
  subscriptions,
  settings,
  onAddRecord,
  onDeleteRecord,
}) => {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Manual record form state
  const [selectedSubId, setSelectedSubId] = useState('');
  const [customName, setCustomName] = useState('');
  const [category, setCategory] = useState(settings.categories[0] || '其他');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(settings.baseCurrency);
  const [paidDate, setPaidDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState(settings.paymentMethods[0] || '支付宝');
  const [accountNote, setAccountNote] = useState('');
  const [note, setNote] = useState('');

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.paidDate?.length >= 7) set.add(r.paidDate.slice(0, 7));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records
      .filter((r) => {
        if (monthFilter !== 'all' && !r.paidDate.startsWith(monthFilter)) return false;
        if (q) {
          const hay = [
            r.subscriptionName,
            r.category,
            r.paymentMethod,
            r.accountNote || '',
            r.note || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.paidDate.localeCompare(a.paidDate));
  }, [records, search, monthFilter]);

  const totals = useMemo(() => {
    const currentMonthKey = getTodayISO().slice(0, 7);
    const allBase = records.reduce(
      (sum, r) =>
        sum +
        convertCurrency(
          r.amountInBase,
          r.baseCurrency,
          settings.baseCurrency,
          settings.exchangeRates
        ),
      0
    );
    const thisMonthBase = records
      .filter((r) => r.paidDate.startsWith(currentMonthKey))
      .reduce(
        (sum, r) =>
          sum +
          convertCurrency(
            r.amountInBase,
            r.baseCurrency,
            settings.baseCurrency,
            settings.exchangeRates
          ),
        0
      );
    const filteredBase = filtered.reduce(
      (sum, r) =>
        sum +
        convertCurrency(
          r.amountInBase,
          r.baseCurrency,
          settings.baseCurrency,
          settings.exchangeRates
        ),
      0
    );
    return { allBase, thisMonthBase, filteredBase };
  }, [records, filtered, settings]);

  const handleSelectSub = (subId: string) => {
    setSelectedSubId(subId);
    const found = subscriptions.find((s) => s.id === subId);
    if (found) {
      setCustomName(found.name);
      setCategory(found.category);
      setAmount(String(found.price));
      setCurrency(found.currency);
      setPaymentMethod(found.paymentMethod);
      setAccountNote(found.accountNote);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const numAmt = Number(amount);
    if (!name || Number.isNaN(numAmt) || numAmt < 0) return;

    const amountInBase = convertCurrency(
      numAmt,
      currency,
      settings.baseCurrency,
      settings.exchangeRates
    );

    onAddRecord({
      subscriptionId: selectedSubId || 'manual',
      subscriptionName: name,
      category: category.trim() || '其他',
      amount: numAmt,
      currency,
      amountInBase: Number(amountInBase.toFixed(2)),
      baseCurrency: settings.baseCurrency,
      paidDate,
      paymentMethod: paymentMethod.trim(),
      accountNote: accountNote.trim() || undefined,
      note: note.trim() || undefined,
    });

    setShowAddForm(false);
    setSelectedSubId('');
    setCustomName('');
    setAmount('');
    setNote('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="sp-enter flex flex-wrap items-center justify-between gap-3" style={enterStyle(0)}>
        <div>
          <h1 className="sp-page-title">
            历史续费流水
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
            每次点击「确认续费」自动入账，也支持随时补录历史账单
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => exportRecordsCSV(filtered)}
            className="sp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            导出流水 CSV
          </button>
          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            手动补录流水
          </button>
        </div>
      </div>

      {/* Summary KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="sp-card sp-fog-plum sp-enter p-5 lg:p-6" style={enterStyle(1)}>
          <div className="text-sm font-medium text-slate-600 dark:text-slate-300">历史累计入账总额</div>
          <div className="mt-2 sp-kpi-value">
            <CountUpMoney value={totals.allBase} currency={settings.baseCurrency} />
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">共 {records.length} 笔记录</div>
        </div>
        <div className="sp-card sp-enter p-5 lg:p-6" style={enterStyle(2)}>
          <div className="text-sm font-medium text-slate-600 dark:text-slate-300">本月已发生扣费</div>
          <div className="mt-2 sp-kpi-value text-emerald-600 dark:text-lime-300">
            <CountUpMoney value={totals.thisMonthBase} currency={settings.baseCurrency} />
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">{getTodayISO().slice(0, 7)} 月</div>
        </div>
        <div className="sp-card sp-fog-rose sp-enter p-5 lg:p-6" style={enterStyle(3)}>
          <div className="text-sm font-medium text-slate-600 dark:text-slate-300">当前筛选小计</div>
          <div className="mt-2 sp-kpi-value text-indigo-600 dark:text-violet-300">
            <CountUpMoney value={totals.filteredBase} currency={settings.baseCurrency} />
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">命中 {filtered.length} 笔</div>
        </div>
      </div>

      {/* Optional Manual Entry Form */}
      {showAddForm && (
        <form
          onSubmit={handleManualSubmit}
          className="sp-card sp-card-primary sp-enter p-5 lg:p-6 space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="sp-section-title">
              补录历史续费记录
            </span>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="sp-icon-btn w-8 h-8 text-slate-400 hover:text-slate-600 dark:hover:text-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-3">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">
                关联已有订阅（可选）
              </label>
              <select
                value={selectedSubId}
                onChange={(e) => handleSelectSub(e.target.value)}
                className="sp-input w-full px-3 py-2"
              >
                <option value="">-- 手动填写项目 --</option>
                {subscriptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">
                项目名称 *
              </label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="订阅名称"
                className="sp-input w-full px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">
                金额 *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="sp-input w-full px-3 py-2 tabular-nums"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">币种</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="sp-input w-full px-3 py-2"
              >
                {CURRENCY_LIST.map((c) => (
                  <option key={c} value={c}>
                    {CURRENCY_META[c].name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">
                扣费日期
              </label>
              <input
                type="date"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="sp-input w-full px-3 py-2 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
            <div className="sm:col-span-3">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">
                付款方式
              </label>
              <input
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="sp-input w-full px-3 py-2"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">
                账号备注
              </label>
              <input
                type="text"
                value={accountNote}
                onChange={(e) => setAccountNote(e.target.value)}
                className="sp-input w-full px-3 py-2"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-slate-600 dark:text-slate-300 mb-1">备注</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="如续费优惠券/手动补录"
                className="sp-input w-full px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="sp-btn-primary w-full py-2 font-medium"
              >
                保存流水
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="sp-enter flex flex-wrap items-center gap-2" style={enterStyle(4)}>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索项目名、付款方式、账号备注..."
            className="sp-input w-full pl-9 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="sp-input px-3 py-2 text-xs"
        >
          <option value="all">全部月份</option>
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="sp-card sp-enter overflow-hidden" style={enterStyle(5)}>
        <div className="overflow-x-auto">
          <table className="sp-table w-full text-xs">
            <thead>
              <tr className="text-left">
                <th className="py-3 pl-6 pr-2 font-semibold">扣费日期</th>
                <th className="py-3 px-2 font-semibold">订阅项目</th>
                <th className="py-3 px-2 font-semibold">付款方式 / 账号</th>
                <th className="py-3 px-2 font-semibold text-right">实付原币</th>
                <th className="py-3 px-2 font-semibold text-right">记账折算</th>
                <th className="py-3 px-2 font-semibold">备注</th>
                <th className="py-3 pl-2 pr-6 font-semibold text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    暂无历史续费流水
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-3.5 pl-6 pr-2 tabular-nums font-medium text-slate-700 dark:text-slate-300">
                      {rec.paidDate}
                    </td>
                    <td className="py-3.5 px-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {rec.subscriptionName}
                      </span>
                      <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.07] text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-2">
                      <div className="text-slate-700 dark:text-slate-300">
                        {rec.paymentMethod || '—'}
                      </div>
                      {rec.accountNote && (
                        <div className="text-[11px] text-slate-400">{rec.accountNote}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-2 text-right tabular-nums text-slate-700 dark:text-slate-300">
                      {formatMoney(rec.amount, rec.currency)}
                    </td>
                    <td className="py-3.5 px-2 text-right tabular-nums font-semibold text-slate-900 dark:text-white">
                      {formatMoney(rec.amountInBase, rec.baseCurrency)}
                    </td>
                    <td className="py-3.5 px-2 text-slate-500 dark:text-slate-400 max-w-[200px] truncate">
                      {rec.note || '—'}
                    </td>
                    <td className="py-3.5 pl-2 pr-6 text-right">
                      <button
                        onClick={() => onDeleteRecord(rec.id)}
                        title="删除流水"
                        className="sp-icon-btn w-7 h-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
