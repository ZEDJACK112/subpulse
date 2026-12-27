import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
  ArrowUpDown,
  Download,
} from 'lucide-react';
import { AppSettings, Subscription, SubscriptionStatus } from '../types';
import { diffDaysFromToday, getCycleLabel, getUrgencyLevel } from '../utils/date';
import {
  convertCurrency,
  formatMoney,
  getMonthlyAmountInBase,
} from '../utils/finance';
import { exportSubscriptionsCSV } from '../utils/storage';
import { UrgencyBadge } from './UrgencyBadge';
import { enterStyle } from './motion';

interface SubscriptionsViewProps {
  subscriptions: Subscription[];
  settings: AppSettings;
  onAddNew: () => void;
  onEdit: (sub: Subscription) => void;
  onDelete: (sub: Subscription) => void;
  onToggleStatus: (sub: Subscription) => void;
  onConfirmRenew: (sub: Subscription) => void;
}

type SortField = 'nextRenewalDate' | 'monthlyPrice' | 'price' | 'name';

export const SubscriptionsView: React.FC<SubscriptionsViewProps> = ({
  subscriptions,
  settings,
  onAddNew,
  onEdit,
  onDelete,
  onToggleStatus,
  onConfirmRenew,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SubscriptionStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [autoRenewFilter, setAutoRenewFilter] = useState<'all' | 'auto' | 'manual'>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>('nextRenewalDate');
  const [sortAsc, setSortAsc] = useState(true);

  const allCategories = useMemo(() => {
    const set = new Set<string>(settings.categories);
    subscriptions.forEach((s) => set.add(s.category));
    return Array.from(set);
  }, [subscriptions, settings.categories]);

  const allPaymentMethods = useMemo(() => {
    const set = new Set<string>();
    subscriptions.forEach((s) => {
      if (s.paymentMethod?.trim()) set.add(s.paymentMethod.trim());
    });
    return Array.from(set);
  }, [subscriptions]);

  const tagCounts = useMemo(() => {
    const map = new Map<string, number>();
    subscriptions.forEach((s) => {
      s.tags.forEach((t) => {
        map.set(t, (map.get(t) ?? 0) + 1);
      });
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [subscriptions]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setPaymentFilter('all');
    setAutoRenewFilter('all');
    setSelectedTags([]);
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    autoRenewFilter !== 'all' ||
    selectedTags.length > 0;

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = subscriptions.filter((sub) => {
      if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && sub.category !== categoryFilter) return false;
      if (paymentFilter !== 'all' && sub.paymentMethod !== paymentFilter) return false;
      if (autoRenewFilter === 'auto' && !sub.autoRenew) return false;
      if (autoRenewFilter === 'manual' && sub.autoRenew) return false;
      if (selectedTags.length > 0) {
        const matchAll = selectedTags.every((t) => sub.tags.includes(t));
        if (!matchAll) return false;
      }
      if (q) {
        const haystack = [
          sub.name,
          sub.category,
          sub.paymentMethod,
          sub.accountNote,
          sub.notes || '',
          sub.tags.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'nextRenewalDate') {
        cmp = a.nextRenewalDate.localeCompare(b.nextRenewalDate);
      } else if (sortField === 'monthlyPrice') {
        cmp =
          getMonthlyAmountInBase(a, settings) - getMonthlyAmountInBase(b, settings);
      } else if (sortField === 'price') {
        cmp =
          convertCurrency(a.price, a.currency, settings.baseCurrency, settings.exchangeRates) -
          convertCurrency(b.price, b.currency, settings.baseCurrency, settings.exchangeRates);
      } else {
        cmp = a.name.localeCompare(b.name, 'zh-CN');
      }
      return sortAsc ? cmp : -cmp;
    });

    return list;
  }, [
    subscriptions,
    search,
    statusFilter,
    categoryFilter,
    paymentFilter,
    autoRenewFilter,
    selectedTags,
    sortField,
    sortAsc,
    settings,
  ]);

  const filteredSummary = useMemo(() => {
    const activeInFiltered = filteredList.filter((s) => s.status === 'active');
    const monthly = activeInFiltered.reduce(
      (sum, s) => sum + getMonthlyAmountInBase(s, settings),
      0
    );
    return {
      count: filteredList.length,
      activeCount: activeInFiltered.length,
      monthly,
      annual: monthly * 12,
    };
  }, [filteredList, settings]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(field === 'nextRenewalDate' || field === 'name');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="sp-enter flex flex-wrap items-center justify-between gap-3" style={enterStyle(0)}>
        <div>
          <h1 className="sp-page-title">
            订阅台账管理
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
            当前筛选命中 <strong className="text-slate-800 dark:text-slate-200 tabular-nums">{filteredSummary.count}</strong> 项（生效 {filteredSummary.activeCount} 项）· 折算月均{' '}
            <strong className="text-indigo-600 dark:text-violet-300 tabular-nums">
              {formatMoney(filteredSummary.monthly, settings.baseCurrency)}
            </strong>{' '}
            / 年化{' '}
            <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
              {formatMoney(filteredSummary.annual, settings.baseCurrency)}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => exportSubscriptionsCSV(filteredList, settings)}
            className="sp-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            导出当前 CSV
          </button>
          <button
            onClick={onAddNew}
            className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" />
            新增订阅
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="sp-card sp-enter p-4 lg:px-5 space-y-3" style={enterStyle(1)}>
        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索项目名、账号邮箱、付款方式、标签或备注..."
              className="sp-input w-full pl-9 pr-8 py-2 text-xs"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Status */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | SubscriptionStatus)}
            className="sp-input px-3 py-2 text-xs"
          >
            <option value="all">全部状态</option>
            <option value="active">生效中</option>
            <option value="paused">已暂停</option>
            <option value="cancelled">已取消</option>
          </select>

          {/* Category */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="sp-input px-3 py-2 text-xs"
          >
            <option value="all">全部分类</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Payment Method */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="sp-input px-3 py-2 text-xs"
          >
            <option value="all">全部付款方式</option>
            {allPaymentMethods.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>

          {/* Auto Renew */}
          <select
            value={autoRenewFilter}
            onChange={(e) => setAutoRenewFilter(e.target.value as 'all' | 'auto' | 'manual')}
            className="sp-input px-3 py-2 text-xs"
          >
            <option value="all">全部续费类型</option>
            <option value="auto">自动续费</option>
            <option value="manual">手动续费</option>
          </select>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="px-2.5 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-full transition-colors cursor-pointer"
            >
              重置筛选
            </button>
          )}
        </div>

        {/* Tag Filter Chips */}
        {tagCounts.length > 0 && (
          <div className="sp-divider flex flex-wrap items-center gap-1.5 pt-3 border-t">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 mr-1">
              <Tag className="w-3 h-3" />
              标签筛选:
            </span>
            {tagCounts.map(([tag, count]) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  onClick={() => toggleTag(tag)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'sp-btn-primary'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.07] dark:text-slate-300 dark:hover:bg-white/[0.12] dark:hover:text-white'
                  }`}
                >
                  #{tag}
                  <span className={active ? 'text-indigo-200 dark:text-[#0b0d17]/60' : 'text-slate-400'}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* High-density Table */}
      <div className="sp-card sp-enter overflow-hidden" style={enterStyle(2)}>
        <div className="overflow-x-auto">
          <table className="sp-table w-full text-xs">
            <thead>
              <tr className="text-left">
                <th className="py-3 pl-6 pr-2 font-semibold">
                  <button
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-violet-300 transition-colors cursor-pointer"
                  >
                    项目与标签
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-2 font-semibold">付款方式 / 账号备注</th>
                <th className="py-3 px-2 font-semibold text-right">
                  <button
                    onClick={() => handleSort('price')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-violet-300 transition-colors cursor-pointer"
                  >
                    单期费用
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-2 font-semibold text-right">
                  <button
                    onClick={() => handleSort('monthlyPrice')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-violet-300 transition-colors cursor-pointer"
                  >
                    折算月均
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 px-2 font-semibold">
                  <button
                    onClick={() => handleSort('nextRenewalDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-violet-300 transition-colors cursor-pointer"
                  >
                    下次续费 / 倒计时
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="py-3 pl-2 pr-6 font-semibold text-right">快捷操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    没有符合条件的订阅记录
                  </td>
                </tr>
              ) : (
                filteredList.map((sub) => {
                  const daysLeft = diffDaysFromToday(sub.nextRenewalDate);
                  const level = getUrgencyLevel(
                    sub,
                    settings.warningDays,
                    settings.urgentDays
                  );
                  const baseSingle = convertCurrency(
                    sub.price,
                    sub.currency,
                    settings.baseCurrency,
                    settings.exchangeRates
                  );
                  const monthlyBase = getMonthlyAmountInBase(sub, settings);

                  return (
                    <tr
                      key={sub.id}
                      className={sub.status !== 'active' ? 'opacity-65' : ''}
                    >
                      {/* Name, category, tags */}
                      <td className="py-3.5 pl-6 pr-2 max-w-[260px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            {sub.name}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.07] text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                            {sub.category}
                          </span>
                          {sub.url && (
                            <a
                              href={sub.url}
                              target="_blank"
                              rel="noreferrer"
                              title={sub.url}
                              className="text-slate-400 hover:text-indigo-600 dark:hover:text-violet-300 shrink-0"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                          {sub.tags.map((t) => (
                            <button
                              key={t}
                              onClick={() => toggleTag(t)}
                              className="px-2 py-0.5 rounded-full bg-indigo-50/80 dark:bg-violet-300/15 text-indigo-700 dark:text-violet-300 text-[11px] hover:bg-indigo-100 dark:hover:bg-violet-300/25 transition-colors cursor-pointer"
                            >
                              #{t}
                            </button>
                          ))}
                          {sub.notes && (
                            <span
                              title={sub.notes}
                              className="text-[11px] text-slate-400 truncate max-w-[160px]"
                            >
                              {sub.notes}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Payment & Account Note */}
                      <td className="py-3.5 px-2 max-w-[200px]">
                        <div className="font-medium text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                          <span>{sub.paymentMethod || '未设置'}</span>
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full ${
                              sub.autoRenew
                                ? 'bg-sky-50 text-sky-700 dark:bg-blue-500/10 dark:text-sky-300'
                                : 'bg-slate-100 text-slate-500 dark:bg-white/[0.05] dark:text-slate-400'
                            }`}
                          >
                            {sub.autoRenew ? '自动' : '手动'}
                          </span>
                        </div>
                        <div
                          title={sub.accountNote}
                          className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5"
                        >
                          {sub.accountNote || '—'}
                        </div>
                      </td>

                      {/* Single Period Price */}
                      <td className="py-3.5 px-2 text-right tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {formatMoney(sub.price, sub.currency)}
                          <span className="text-[11px] font-normal text-slate-400 ml-0.5">
                            /{getCycleLabel(sub.cycle, sub.customCycleDays)}
                          </span>
                        </div>
                        {sub.currency !== settings.baseCurrency && (
                          <div className="text-[11px] text-slate-400">
                            ≈ {formatMoney(baseSingle, settings.baseCurrency)}
                          </div>
                        )}
                      </td>

                      {/* Monthly Equiv */}
                      <td className="py-3.5 px-2 text-right tabular-nums whitespace-nowrap">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {formatMoney(monthlyBase, settings.baseCurrency)}
                        </span>
                        <span className="text-[11px] text-slate-400">/月</span>
                      </td>

                      {/* Next Renewal & Urgency */}
                      <td className="py-3.5 px-2 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums font-medium text-slate-700 dark:text-slate-300">
                            {sub.nextRenewalDate}
                          </span>
                          <UrgencyBadge
                            level={level}
                            daysLeft={daysLeft}
                            status={sub.status}
                          />
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-2 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {sub.status === 'active' && (
                            <button
                              onClick={() => onConfirmRenew(sub)}
                              title="确认已续费（生成流水并顺延下次日期）"
                              className="sp-btn-success-soft inline-flex items-center gap-1 px-3 py-1 font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              续费
                            </button>
                          )}
                          <button
                            onClick={() => onEdit(sub)}
                            title="编辑"
                            className="sp-icon-btn w-7 h-7 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:text-slate-400 dark:hover:text-violet-300 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onToggleStatus(sub)}
                            title={sub.status === 'active' ? '暂停订阅' : '恢复生效'}
                            className="sp-icon-btn w-7 h-7 text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:text-slate-400 dark:hover:text-amber-300 dark:hover:bg-amber-400/10 transition-colors cursor-pointer"
                          >
                            {sub.status === 'active' ? (
                              <PauseCircle className="w-3.5 h-3.5" />
                            ) : (
                              <PlayCircle className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => onDelete(sub)}
                            title="删除"
                            className="sp-icon-btn w-7 h-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
