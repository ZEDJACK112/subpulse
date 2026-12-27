import React, { useEffect, useRef, useState } from 'react';
import { CurrencyCode } from '../types';
import { formatMoney } from '../utils/finance';

/**
 * 动效小工具（第三版）：
 * - prefersReducedMotion / usePrefersReducedMotion：系统“减少动效”开关
 * - enterStyle：给进场动画（sp-enter）设置错开序号
 * - useCountUp / CountUpMoney：金额数字滚动
 */

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(REDUCED_QUERY).matches;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const mq = window.matchMedia?.(REDUCED_QUERY);
    if (!mq) return;
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/** 进场错开序号：配合 index.css 里的 .sp-enter（延迟 = 序号 × 45ms，最多 6 档） */
export function enterStyle(index: number): React.CSSProperties {
  return { '--sp-i': index } as React.CSSProperties;
}

/** 数字从旧值缓出滚到新值（首次从 0 起）；结束时严格等于 target */
export function useCountUp(target: number, duration = 600): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  const shownRef = useRef(value);

  useEffect(() => {
    const from = shownRef.current;
    if (prefersReducedMotion() || from === target) {
      shownRef.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t >= 1 ? target : from + (target - from) * eased;
      shownRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

/**
 * 弹窗出场：open 变 false 后再保留 exitMs 毫秒（播淡出），然后才真正卸载。
 * - mounted：是否还要渲染；closing：正在淡出（此时应禁止交互、禁止再次提交）
 * - 淡出途中又被打开：取消卸载计时，直接回到打开状态
 * - 系统“减少动效”时不等待，立即卸载
 */
export function usePresence(open: boolean, exitMs: number): { mounted: boolean; closing: boolean } {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useEffect(() => {
    if (open || !mounted) return;
    const timer = window.setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : exitMs);
    return () => window.clearTimeout(timer);
  }, [open, mounted, exitMs]);

  return { mounted: open || mounted, closing: !open && mounted };
}

/** 滚动中的金额，每一帧都用 formatMoney 格式化，最终显示与 formatMoney(value) 一字不差 */
export const CountUpMoney: React.FC<{ value: number; currency: CurrencyCode }> = ({ value, currency }) => {
  const shown = useCountUp(value);
  return <>{formatMoney(shown, currency)}</>;
};
