import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Edit3,
  Calendar as CalendarIcon,
} from 'lucide-react';
import { AppSettings, Subscription } from '../types';
import {
  formatDateISO,
  getCycleLabel,
  getProjectedRenewalDatesInRange,
  getTodayISO,
} from '../utils/date';
import { convertCurrency, formatMoney } from '../utils/finance';
import { enterStyle } from './motion';

interface CalendarViewProps {
  subscriptions: Subscription[];
  settings: AppSettings;
  onConfirmRenew: (sub: Subscription) => void;
  onEditSub: (sub: Subscription) => void;
}

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  subscriptions,
  settings,
  onConfirmRenew,
  onEditSub,
}) => {
  const todayISO = getTodayISO();
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0-11
  const [selectedDate, setSelectedDate] = useState(todayISO);

  const monthData = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const lastDay = new Date(viewYear, viewMonth + 1, 0);
    const daysInMonth = lastDay.getDate();
    // Monday-first offset (0 = Mon ... 6 = Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const rangeStart = formatDateISO(firstDay);
    const rangeEnd = formatDateISO(lastDay);

    const eventsByDate = new Map<string, Subscription[]>();
    let monthTotal = 0;
    let monthCount = 0;

    for (const sub of subscriptions) {
      if (sub.status !== 'active') continue;
      const dates = getProjectedRenewalDatesInRange(sub, rangeStart, rangeEnd);
      for (const d of dates) {
        const list = eventsByDate.get(d) ?? [];
        list.push(sub);
        eventsByDate.set(d, list);
        monthTotal += convertCurrency(
          sub.price,
          sub.currency,
          settings.baseCurrency,
          settings.exchangeRates
        );
        monthCount += 1;
      }
    }

    const cells: { dateISO: string | null; dayNum: number | null }[] = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ dateISO: null, dayNum: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const dt = new Date(viewYear, viewMonth, day);
      cells.push({ dateISO: formatDateISO(dt), dayNum: day });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateISO: null, dayNum: null });
    }

    return { cells, eventsByDate, monthTotal, monthCount };
  }, [subscriptions, settings, viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const d = new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDate(getTodayISO());
  };

  const selectedItems = monthData.eventsByDate.get(selectedDate) ?? [];
  const selectedDayTotal = selectedItems.reduce(
    (sum, s) =>
      sum +
      convertCurrency(
        s.price,
        s.currency,
        settings.baseCurrency,
        settings.exchangeRates
      ),
    0
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="sp-enter flex flex-wrap items-center justify-between gap-3" style={enterStyle(0)}>
        <div>
          <h1 className="sp-page-title">
            续费日历视图
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
            {viewYear} 年 {viewMonth + 1} 月预计扣费{' '}
            <strong className="text-slate-800 dark:text-slate-200 tabular-nums">
              {monthData.monthCount}
            </strong>{' '}
            笔 · 合计{' '}
            <strong className="text-indigo-600 dark:text-violet-300 tabular-nums">
              {formatMoney(monthData.monthTotal, settings.baseCurrency)}
            </strong>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={goPrevMonth}
            className="sp-btn-secondary w-9 h-9 inline-flex items-center justify-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={goToday}
            className="sp-btn-secondary px-4 py-2 text-sm font-medium tabular-nums"
          >
            {viewYear} 年 {String(viewMonth + 1).padStart(2, '0')} 月
          </button>
          <button
            onClick={goNextMonth}
            className="sp-btn-secondary w-9 h-9 inline-flex items-center justify-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Calendar Grid */}
        <div className="xl:col-span-8 sp-card sp-fog-plum sp-enter p-4 lg:p-5" style={enterStyle(1)}>
          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="py-1.5 text-center text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                周{w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthData.cells.map((cell, idx) => {
              if (!cell.dateISO) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[92px]"
                  />
                );
              }
              const items = monthData.eventsByDate.get(cell.dateISO) ?? [];
              const daySum = items.reduce(
                (sum, s) =>
                  sum +
                  convertCurrency(
                    s.price,
                    s.currency,
                    settings.baseCurrency,
                    settings.exchangeRates
                  ),
                0
              );
              const isToday = cell.dateISO === todayISO;
              const isSelected = cell.dateISO === selectedDate;

              return (
                <button
                  key={cell.dateISO}
                  onClick={() => setSelectedDate(cell.dateISO!)}
                  className={`sp-cal-cell min-h-[92px] p-2 text-left flex flex-col justify-between cursor-pointer ${
                    isSelected ? 'sp-cal-selected' : ''
                  } ${isToday && !isSelected ? 'sp-cal-today' : ''}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'sp-today-num'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {items.length > 0 && (
                      <span className="text-[11px] font-semibold text-indigo-600 dark:text-violet-300 tabular-nums">
                        {formatMoney(daySum, settings.baseCurrency)}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 mt-1 w-full">
                    {items.slice(0, 2).map((sub) => (
                      <div
                        key={sub.id}
                        className="sp-chip px-2 py-0.5 text-[11px] font-medium truncate"
                      >
                        {sub.name}
                      </div>
                    ))}
                    {items.length > 2 && (
                      <div className="text-[11px] text-slate-400 px-1">
                        +{items.length - 2} 项
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Date Detail Panel */}
        <div className="xl:col-span-4 sp-card sp-enter p-5 lg:p-6 flex flex-col" style={enterStyle(2)}>
          <div className="sp-divider pb-3 border-b flex items-center justify-between">
            <div>
              <div className="text-lg font-medium text-slate-900 dark:text-white flex items-center gap-1.5 tabular-nums">
                <CalendarIcon className="w-4 h-4 text-violet-500 dark:text-violet-300" />
                {selectedDate}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                当日预计到期 {selectedItems.length} 项
              </div>
            </div>
            {selectedItems.length > 0 && (
              <div className="text-right tabular-nums">
                <div className="text-[11px] text-slate-400">当日合计</div>
                <div className="text-base font-semibold text-indigo-600 dark:text-violet-300">
                  {formatMoney(selectedDayTotal, settings.baseCurrency)}
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 py-3 space-y-2.5 overflow-y-auto">
            {selectedItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                该日期暂无预计续费项目
              </div>
            ) : (
              selectedItems.map((sub) => {
                const baseVal = convertCurrency(
                  sub.price,
                  sub.currency,
                  settings.baseCurrency,
                  settings.exchangeRates
                );
                const isExactNextDate = sub.nextRenewalDate === selectedDate;
                return (
                  <div
                    key={sub.id}
                    className="sp-list-row p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {sub.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {sub.category} · {getCycleLabel(sub.cycle, sub.customCycleDays)} ·{' '}
                          {sub.autoRenew ? '自动扣费' : '手动续费'}
                        </div>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white">
                          {formatMoney(baseVal, settings.baseCurrency)}
                        </div>
                        {sub.currency !== settings.baseCurrency && (
                          <div className="text-[11px] text-slate-400">
                            {formatMoney(sub.price, sub.currency)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
                      <div>付款方式：{sub.paymentMethod || '未填写'}</div>
                      {sub.accountNote && <div>账号备注：{sub.accountNote}</div>}
                    </div>

                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-400">
                        {isExactNextDate ? '当前待续周期' : '后续周期推演'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onEditSub(sub)}
                          className="sp-btn-secondary inline-flex items-center gap-1 px-3 py-1 text-[11px]"
                        >
                          <Edit3 className="w-3 h-3" />
                          编辑
                        </button>
                        {isExactNextDate && (
                          <button
                            onClick={() => onConfirmRenew(sub)}
                            className="sp-btn-success inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            确认续费
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
