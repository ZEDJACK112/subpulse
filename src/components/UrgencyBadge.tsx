import React from 'react';
import { UrgencyLevel } from '../types';
import { formatCountdownText } from '../utils/date';

interface UrgencyBadgeProps {
  level: UrgencyLevel;
  daysLeft: number;
  status: 'active' | 'paused' | 'cancelled';
}

export const UrgencyBadge: React.FC<UrgencyBadgeProps> = ({
  level,
  daysLeft,
  status,
}) => {
  if (status === 'paused') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-white/[0.08] dark:text-slate-300">
        <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
        已暂停
      </span>
    );
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500 line-through dark:bg-white/[0.05] dark:text-slate-500">
        已取消
      </span>
    );
  }

  const styles: Record<Exclude<UrgencyLevel, 'inactive'>, { bg: string; dot: string }> = {
    overdue: {
      bg: 'sp-chip-neg',
      dot: 'bg-white sp-breathe',
    },
    urgent: {
      bg: 'rounded-full bg-orange-100 text-orange-700 dark:bg-orange-400/15 dark:text-orange-300',
      dot: 'bg-orange-500 dark:bg-orange-400',
    },
    warning: {
      bg: 'rounded-full bg-amber-100 text-amber-800 dark:bg-amber-300/15 dark:text-amber-200',
      dot: 'bg-amber-500 dark:bg-amber-300',
    },
    normal: {
      bg: 'rounded-full bg-lime-100 text-lime-800 dark:bg-lime-300/15 dark:text-lime-200',
      dot: 'bg-lime-600 dark:bg-lime-300',
    },
  };

  const s = styles[level === 'inactive' ? 'normal' : level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium tabular-nums whitespace-nowrap ${s.bg}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {formatCountdownText(daysLeft)}
    </span>
  );
};
