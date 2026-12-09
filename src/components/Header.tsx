import type { FilterCategory } from '../types';
import { formatShortDate, formatSlashDate } from '../utils/calendar';
import { FilterChips } from './FilterChips';

interface HeaderProps {
  todayKey: string;
  activeFilter: FilterCategory;
  onFilterChange: (filter: FilterCategory) => void;
  onJumpToday: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onExportAll: () => void;
}

export function Header({
  todayKey,
  activeFilter,
  onFilterChange,
  onJumpToday,
  isDark,
  onToggleTheme,
  onExportAll,
}: HeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-gutter-sm lg:gap-gutter-md pt-gutter-xs lg:pt-0 lg:pb-gutter-md lg:border-b lg:border-outline-variant">
      {/* Brand */}
      <div className="flex items-center gap-gutter-sm lg:gap-gutter-md">
        <div className="hidden lg:flex w-10 h-10 rounded bg-primary-container items-center justify-center text-on-primary-container shrink-0">
          <span className="material-symbols-outlined icon-filled text-[24px]" aria-hidden="true">
            calendar_month
          </span>
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined icon-filled text-[22px] text-primary lg:hidden" aria-hidden="true">
              calendar_month
            </span>
            <h1 className="font-headline text-title-md lg:text-headline-lg text-on-surface">
              MacroPulse 交易日历
            </h1>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            <span className="lg:hidden">美股与加密货币宏观风险提醒</span>
            <span className="hidden lg:inline">美股与加密货币宏观风险提醒 · 北京时间 / 美东时间双显</span>
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-gutter-xs lg:gap-gutter-sm">
        <div className="hidden xl:block">
          <FilterChips activeFilter={activeFilter} onChange={onFilterChange} />
        </div>

        <button
          type="button"
          onClick={onJumpToday}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
        >
          <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
            today
          </span>
          <span className="font-body text-label-lg tabular-nums">
            <span className="lg:hidden">今日 {formatShortDate(todayKey)}</span>
            <span className="hidden lg:inline">今日 {formatSlashDate(todayKey)}</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onExportAll}
          title="导出全部事件到日历 (.ics)"
          aria-label="导出全部事件到日历"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
        >
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            download
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? '切换至浅色 Botanical Mint 主题' : '切换至深色主题'}
          aria-label={isDark ? '切换至浅色主题' : '切换至深色主题'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {isDark ? 'light_mode' : 'dark_mode'}
          </span>
        </button>
      </div>
    </header>
  );
}
