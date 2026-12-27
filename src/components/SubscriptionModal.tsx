import React, { useEffect, useState } from 'react';
import { X, Plus, RefreshCw } from 'lucide-react';
import {
  AppSettings,
  BillingCycle,
  CurrencyCode,
  Subscription,
  SubscriptionStatus,
} from '../types';
import { calculateNextRenewalFromStart, getTodayISO } from '../utils/date';
import {
  convertCurrency,
  CURRENCY_LIST,
  CURRENCY_META,
  formatMoney,
} from '../utils/finance';
import { usePresence } from './motion';

interface SubscriptionModalProps {
  open: boolean;
  editingSub: Subscription | null;
  settings: AppSettings;
  existingTags: string[];
  onClose: () => void;
  onSave: (sub: Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => void;
}

const PRESET_TAGS = ['刚需', '生产力', '可平替', '待评估', '家庭共享', '大促续费', '个人项目', '公司报销'];

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  open,
  editingSub,
  settings,
  existingTags,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState(settings.categories[0] || '其他');
  const [price, setPrice] = useState('20');
  const [currency, setCurrency] = useState<CurrencyCode>(settings.baseCurrency);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [customCycleDays, setCustomCycleDays] = useState('30');
  const [startDate, setStartDate] = useState(getTodayISO());
  const [nextRenewalDate, setNextRenewalDate] = useState(() =>
    calculateNextRenewalFromStart(getTodayISO(), 'monthly', 30)
  );
  const [isRenewalManual, setIsRenewalManual] = useState(false);
  const [autoRenew, setAutoRenew] = useState(true);
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [paymentMethod, setPaymentMethod] = useState(settings.paymentMethods[0] || '支付宝');
  const [accountNote, setAccountNote] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [remindDaysBefore, setRemindDaysBefore] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingSub) {
      setName(editingSub.name);
      setCategory(editingSub.category);
      setPrice(String(editingSub.price));
      setCurrency(editingSub.currency);
      setCycle(editingSub.cycle);
      setCustomCycleDays(String(editingSub.customCycleDays || 30));
      setNextRenewalDate(editingSub.nextRenewalDate);
      setStartDate(editingSub.startDate || getTodayISO());
      setIsRenewalManual(true);
      setAutoRenew(editingSub.autoRenew);
      setStatus(editingSub.status);
      setPaymentMethod(editingSub.paymentMethod || '');
      setAccountNote(editingSub.accountNote || '');
      setTags(editingSub.tags || []);
      setUrl(editingSub.url || '');
      setNotes(editingSub.notes || '');
      setRemindDaysBefore(
        editingSub.remindDaysBefore !== undefined ? String(editingSub.remindDaysBefore) : ''
      );
    } else {
      setName('');
      setCategory(settings.categories[0] || '其他');
      setPrice('');
      setCurrency(settings.baseCurrency);
      const today = getTodayISO();
      setCycle('monthly');
      setCustomCycleDays('30');
      setStartDate(today);
      setNextRenewalDate(calculateNextRenewalFromStart(today, 'monthly', 30));
      setIsRenewalManual(false);
      setAutoRenew(true);
      setStatus('active');
      setPaymentMethod(settings.paymentMethods[0] || '支付宝');
      setAccountNote('');
      setTags([]);
      setUrl('');
      setNotes('');
      setRemindDaysBefore('');
    }
    setTagInput('');
  }, [open, editingSub, settings]);

  const recalcRenewal = (
    nextStart: string,
    nextCycle: BillingCycle,
    nextCustomDays: string,
    force = false
  ) => {
    if (!force && isRenewalManual) return;
    const computed = calculateNextRenewalFromStart(
      nextStart,
      nextCycle,
      Number(nextCustomDays) || 30
    );
    if (computed) {
      setNextRenewalDate(computed);
    }
  };

  const handleCycleChange = (nextCycle: BillingCycle) => {
    setCycle(nextCycle);
    recalcRenewal(startDate, nextCycle, customCycleDays);
  };

  const handleCustomDaysChange = (nextDays: string) => {
    setCustomCycleDays(nextDays);
    if (cycle === 'custom') {
      recalcRenewal(startDate, cycle, nextDays);
    }
  };

  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    recalcRenewal(nextStart, cycle, customCycleDays);
  };

  const handleManualRenewalChange = (val: string) => {
    setNextRenewalDate(val);
    setIsRenewalManual(true);
  };

  const handleResetAutoRenewal = () => {
    setIsRenewalManual(false);
    recalcRenewal(startDate, cycle, customCycleDays, true);
  };

  // 关闭时先播 150ms 淡出再卸载；淡出期间 closing=true，遮罩不接收点击，提交也被拦下
  const { mounted, closing } = usePresence(open, 150);
  if (!mounted) return null;

  const suggestedTags = Array.from(new Set([...PRESET_TAGS, ...existingTags])).slice(0, 12);

  const addTag = (raw: string) => {
    const clean = raw.trim().replace(/^#/, '');
    if (!clean) return;
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput('');
  };

  const removeTag = (t: string) => {
    setTags((prev) => prev.filter((item) => item !== t));
  };

  const numericPrice = Math.max(0, Number(price) || 0);
  const convertedPreview = convertCurrency(
    numericPrice,
    currency,
    settings.baseCurrency,
    settings.exchangeRates
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!open || closing) return; // 淡出途中不允许重复提交
    if (!name.trim()) return;
    const parsedPrice = Number(price);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) return;

    onSave(
      {
        name: name.trim(),
        category: category.trim() || '其他',
        price: parsedPrice,
        currency,
        cycle,
        customCycleDays: cycle === 'custom' ? Math.max(1, Number(customCycleDays) || 30) : undefined,
        nextRenewalDate,
        startDate,
        autoRenew,
        status,
        paymentMethod: paymentMethod.trim(),
        accountNote: accountNote.trim(),
        tags,
        url: url.trim() || undefined,
        notes: notes.trim() || undefined,
        remindDaysBefore:
          remindDaysBefore.trim() !== ''
            ? Math.max(0, Number(remindDaysBefore) || 0)
            : undefined,
      },
      editingSub?.id
    );
    onClose();
  };

  return (
    <div
      className={`sp-overlay fixed inset-0 z-50 flex items-center justify-center p-4 ${
        closing ? 'sp-is-closing' : ''
      }`}
    >
      <div className="sp-modal w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="sp-divider px-6 py-5 border-b flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-medium text-slate-900 dark:text-white">
              {editingSub ? `编辑订阅 · ${editingSub.name}` : '新增订阅项目'}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              填写费用、续费周期、付款方式、账号备注与标签，系统自动换算与预警
            </p>
          </div>
          <button
            onClick={onClose}
            className="sp-icon-btn w-9 h-9 shrink-0 text-slate-400 hover:text-slate-700 dark:hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 text-xs">
          {/* Row 1: Name & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                项目名称 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="如 ChatGPT Plus、阿里云服务器、WPS 会员"
                className="sp-input w-full px-3 py-2"
              />
            </div>

            <div className="sm:col-span-5">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                分类
              </label>
              <input
                list="subpulse-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="sp-input w-full px-3 py-2"
              />
              <datalist id="subpulse-categories">
                {settings.categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Row 2: Price, Currency, Cycle */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                费用金额 <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className="sp-input w-full px-3 py-2 tabular-nums"
              />
              {currency !== settings.baseCurrency && numericPrice > 0 && (
                <div className="text-[11px] text-indigo-600 dark:text-violet-300 mt-1 tabular-nums">
                  约合 {formatMoney(convertedPreview, settings.baseCurrency)}
                </div>
              )}
            </div>

            <div className="sm:col-span-3">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                币种
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="sp-input w-full px-2.5 py-2"
              >
                {CURRENCY_LIST.map((code) => (
                  <option key={code} value={code}>
                    {CURRENCY_META[code].name}
                  </option>
                ))}
              </select>
            </div>

            <div className={cycle === 'custom' ? 'sm:col-span-3' : 'sm:col-span-5'}>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                扣费周期
              </label>
              <select
                value={cycle}
                onChange={(e) => handleCycleChange(e.target.value as BillingCycle)}
                className="sp-input w-full px-2.5 py-2"
              >
                <option value="monthly">每月</option>
                <option value="quarterly">每季（3个月）</option>
                <option value="semiannual">每半年（6个月）</option>
                <option value="yearly">每年</option>
                <option value="weekly">每周</option>
                <option value="custom">自定义天数</option>
              </select>
            </div>

            {cycle === 'custom' && (
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  间隔天数
                </label>
                <input
                  type="number"
                  min="1"
                  value={customCycleDays}
                  onChange={(e) => handleCustomDaysChange(e.target.value)}
                  className="sp-input w-full px-2.5 py-2 tabular-nums"
                />
              </div>
            )}
          </div>

          {/* Row 3: Dates & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                开始订阅日期
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="sp-input w-full px-3 py-2 tabular-nums"
              />
            </div>

            <div className="sm:col-span-4">
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="font-medium text-slate-700 dark:text-slate-300">
                  下次续费日期 <span className="text-rose-500">*</span>
                </label>
                {isRenewalManual ? (
                  <button
                    type="button"
                    onClick={handleResetAutoRenewal}
                    className="inline-flex items-center gap-0.5 text-[10px] text-indigo-600 dark:text-violet-300 hover:underline cursor-pointer"
                    title="按开始订阅日期和扣费周期重新推算"
                  >
                    <RefreshCw className="w-2.5 h-2.5" />
                    按周期重算
                  </button>
                ) : (
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                    已按周期自动算
                  </span>
                )}
              </div>
              <input
                type="date"
                required
                value={nextRenewalDate}
                onChange={(e) => handleManualRenewalChange(e.target.value)}
                className="sp-input w-full px-3 py-2 tabular-nums"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                状态与自动续费
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SubscriptionStatus)}
                  className="sp-input flex-1 px-2.5 py-2"
                >
                  <option value="active">生效中</option>
                  <option value="paused">已暂停</option>
                  <option value="cancelled">已取消</option>
                </select>
                <label className="sp-subcard inline-flex items-center gap-1.5 px-2.5 py-2 cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={autoRenew}
                    onChange={(e) => setAutoRenew(e.target.checked)}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>自动扣费</span>
                </label>
              </div>
            </div>
          </div>

          {/* Row 4: Payment Method & Account Note */}
          <div className="sp-subcard grid grid-cols-1 sm:grid-cols-12 gap-3 p-4">
            <div className="sm:col-span-5">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                付款方式
              </label>
              <input
                list="subpulse-payment-methods"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                placeholder="如 支付宝、招商 Visa、Apple Pay"
                className="sp-input w-full px-3 py-2"
              />
              <datalist id="subpulse-payment-methods">
                {settings.paymentMethods.map((pm) => (
                  <option key={pm} value={pm} />
                ))}
              </datalist>
            </div>

            <div className="sm:col-span-7">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                账号备注（登录邮箱 / 手机号 / 主账号）
              </label>
              <input
                type="text"
                value={accountNote}
                onChange={(e) => setAccountNote(e.target.value)}
                placeholder="如 name@example.com、手机号尾号 0000、家庭组副卡"
                className="sp-input w-full px-3 py-2"
              />
            </div>
          </div>

          {/* Row 5: Tags */}
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              自定义标签（用于台账快速交叉筛选）
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="输入标签后回车添加，或点击下方常用标签"
                className="sp-input flex-1 px-3 py-2"
              />
              <button
                type="button"
                onClick={() => addTag(tagInput)}
                className="sp-btn-secondary inline-flex items-center gap-1 px-4 py-2"
              >
                <Plus className="w-3.5 h-3.5" />
                添加
              </button>
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {tags.map((t) => (
                  <span
                    key={t}
                    className="sp-btn-primary inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px]"
                  >
                    #{t}
                    <button
                      type="button"
                      onClick={() => removeTag(t)}
                      className="opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <span className="text-[11px] text-slate-400">快捷标签：</span>
              {suggestedTags.map((t) => {
                const chosen = tags.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => (chosen ? removeTag(t) : addTag(t))}
                    className={`px-2 py-0.5 rounded-full text-[11px] transition-colors cursor-pointer ${
                      chosen
                        ? 'bg-indigo-100 text-indigo-700 dark:bg-violet-300/15 dark:text-violet-300'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-200'
                    }`}
                  >
                    {chosen ? '✓ ' : '+ '}
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 6: Optional URL, Remind Override, Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                管理 / 退订网址（可选）
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="sp-input w-full px-3 py-2"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                单独提前提醒天数
              </label>
              <input
                type="number"
                min="0"
                value={remindDaysBefore}
                onChange={(e) => setRemindDaysBefore(e.target.value)}
                placeholder={`默认 ${settings.warningDays} 天`}
                className="sp-input w-full px-3 py-2 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              备注说明
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="如优惠码来源、续费策略、退订注意事项..."
              className="sp-input w-full px-3 py-2 resize-none"
            />
          </div>

          {/* Footer Buttons */}
          <div className="sp-divider pt-4 border-t flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="sp-btn-secondary px-5 py-2.5 font-medium"
            >
              取消
            </button>
            <button
              type="submit"
              className="sp-btn-primary px-6 py-2.5 font-medium"
            >
              {editingSub ? '保存修改' : '确认添加'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
