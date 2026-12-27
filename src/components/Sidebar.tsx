import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  History,
  Settings,
  Plus,
  Moon,
  Sun,
  BellRing,
} from 'lucide-react';
import { ActiveTab, CurrencyCode } from '../types';

/**
 * 第二版起这里是顶栏（原侧边栏）：左 Logo、中胶囊导航、右操作。
 * 组件名保持 Sidebar，App 里的调用和属性不变。
 */
interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onAddNew: () => void;
  alertCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  baseCurrency: CurrencyCode;
  activeCount: number;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: '总览看板', icon: LayoutDashboard },
  { id: 'subscriptions', label: '订阅台账', icon: ListChecks },
  { id: 'calendar', label: '续费日历', icon: CalendarDays },
  { id: 'history', label: '续费流水', icon: History },
  { id: 'settings', label: '设置与备份', icon: Settings },
];

const Brand: React.FC = () => (
  <div className="flex items-center gap-2.5 shrink-0">
    <div className="sp-logo w-9 h-9 flex items-center justify-center">
      <BellRing className="w-4 h-4" />
    </div>
    <div className="min-w-0">
      <div className="font-semibold text-base tracking-tight text-slate-900 dark:text-white leading-tight">
        SubPulse
      </div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
        本地续费高效看板
      </div>
    </div>
  </div>
);

interface NavPillProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  alertCount: number;
  activeCount: number;
}

interface IndicatorBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 导航滑动指示条：量出当前页签按钮的位置和尺寸。
 * 首次定位不带过渡（animate=false），下一帧起才加过渡，避免“从 0 飞过来”。
 * 窗口尺寸变化、换行、字体加载、角标数字变化后都会重新量。
 */
function useNavIndicator(navRef: React.RefObject<HTMLElement | null>, activeTab: ActiveTab) {
  const [box, setBox] = useState<IndicatorBox | null>(null);
  const [animate, setAnimate] = useState(false);

  const measure = useCallback(() => {
    const btn = navRef.current?.querySelector<HTMLElement>(`[data-tab="${activeTab}"]`);
    if (!btn) return;
    const next = { x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight };
    setBox((prev) =>
      prev && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h ? prev : next
    );
  }, [navRef, activeTab]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;
    ro?.observe(nav);
    nav.querySelectorAll('button').forEach((b) => ro?.observe(b));
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [navRef, measure]);

  useEffect(() => {
    if (!box || animate) return;
    const id = requestAnimationFrame(() => setAnimate(true));
    return () => cancelAnimationFrame(id);
  }, [box, animate]);

  return { box, animate };
}

const NavPill: React.FC<NavPillProps> = ({ activeTab, onSelectTab, alertCount, activeCount }) => {
  const navRef = useRef<HTMLElement | null>(null);
  const { box, animate } = useNavIndicator(navRef, activeTab);
  return (
    <nav ref={navRef} className="sp-nav-pill relative flex items-center gap-0.5 overflow-x-auto max-w-full">
      {box && (
        <span
          aria-hidden="true"
          className={`sp-nav-indicator ${animate ? 'sp-nav-indicator-anim' : ''}`}
          style={{ width: box.w, height: box.h, transform: `translate(${box.x}px, ${box.y}px)` }}
        />
      )}
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            data-tab={item.id}
            onClick={() => onSelectTab(item.id)}
            className={`sp-nav-item shrink-0 flex items-center gap-1.5 px-4 py-2 text-sm font-medium whitespace-nowrap cursor-pointer ${
              active ? 'sp-nav-active' : ''
            }`}
          >
            <Icon className="w-4 h-4 shrink-0 opacity-80" />
            {item.label}
            {item.id === 'dashboard' && alertCount > 0 && (
              <span className="sp-chip-neg px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none">
                {alertCount}
              </span>
            )}
            {item.id === 'subscriptions' && (
              <span className={`text-[11px] tabular-nums ${active ? 'opacity-60' : 'text-slate-400'}`}>
                {activeCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onAddNew,
  alertCount,
  theme,
  onToggleTheme,
  baseCurrency,
  activeCount,
}) => {
  const themeLabel = theme === 'dark' ? '切换浅色模式' : '切换深色模式';
  return (
    <header className="sp-topbar sticky top-0 z-40 select-none">
      <div className="max-w-[1400px] mx-auto px-5 lg:px-8 py-3 flex flex-wrap items-center gap-x-4 gap-y-3">
        <Brand />

        <div className="order-last w-full flex justify-center xl:order-none xl:w-auto xl:flex-1 min-w-0">
          <NavPill
            activeTab={activeTab}
            onSelectTab={onSelectTab}
            alertCount={alertCount}
            activeCount={activeCount}
          />
        </div>

        <div className="ml-auto xl:ml-0 flex items-center gap-2 shrink-0">
          <span className="sp-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs" title="看板统计基准币种">
            基准币种
            <span className="font-semibold text-slate-900 dark:text-white tabular-nums">{baseCurrency}</span>
          </span>
          <button
            onClick={onAddNew}
            className="sp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            新增订阅项目
          </button>
          <button
            onClick={onToggleTheme}
            title={themeLabel}
            aria-label={themeLabel}
            className="sp-icon-btn w-9 h-9 text-slate-600 dark:text-slate-200"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-300" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
