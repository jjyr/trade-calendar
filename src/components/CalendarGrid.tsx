import type { CalendarEvent, FilterCategory } from '../types';
import { CATEGORY_META, formatDateKey } from '../utils/calendar';

interface CalendarGridProps {
  year: number;
  monthIndex: number; // 0-11
  todayKey: string;
  selectedDate: string;
  activeFilter: FilterCategory;
  eventsByDate: Record<string, CalendarEvent[]>;
  remindedDates: Set<string>;
  onSelectDate: (dateKey: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

const WEEKDAYS_MOBILE = ['日', '一', '二', '三', '四', '五', '六'];
const WEEKDAYS_DESKTOP = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function CalendarGrid({
  year,
  monthIndex,
  todayKey,
  selectedDate,
  activeFilter,
  eventsByDate,
  remindedDates,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
}: CalendarGridProps) {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  let visibleEventCount = 0;
  const days: Array<{
    day: number;
    key: string;
    matchingEvents: CalendarEvent[];
  }> = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const key = formatDateKey(year, monthIndex, d);
    const dayEvents = eventsByDate[key] || [];
    const matchingEvents =
      activeFilter === 'all' ? dayEvents : dayEvents.filter((ev) => ev.category === activeFilter);
    visibleEventCount += matchingEvents.length;
    days.push({ day: d, key, matchingEvents });
  }

  return (
    <section
      aria-label="整月色块日历"
      className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md"
    >
      {/* Month Header */}
      <div className="flex items-center justify-between gap-gutter-sm lg:gap-gutter-md">
        <button
          type="button"
          onClick={onPrevMonth}
          aria-label="上一月"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-[20px]">chevron_left</span>
        </button>

        <div className="flex items-center gap-gutter-sm lg:gap-gutter-md">
          <h2 className="font-headline text-title-md lg:text-headline-md text-on-surface tabular-nums">
            {year}年 {monthIndex + 1}月
          </h2>
          <span
            role="status"
            className="inline-flex items-center justify-center px-gutter-sm lg:px-gutter-md py-0.5 rounded-full bg-surface-container text-on-surface-variant"
          >
            <span className="font-mono text-mono-sm tabular-nums">{visibleEventCount} 项提醒</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onNextMonth}
          aria-label="下一月"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change"
        >
          <span className="material-symbols-outlined text-[20px]">chevron_right</span>
        </button>

        <div className="hidden lg:flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="上一月"
            className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_left</span>
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="下一月"
            className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_right</span>
          </button>
        </div>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-gutter-xs sm:gap-gutter-sm text-center">
        {WEEKDAYS_DESKTOP.map((label, idx) => (
          <span key={label} className="font-body text-body-sm text-on-surface-variant">
            <span className="sm:hidden">{WEEKDAYS_MOBILE[idx]}</span>
            <span className="hidden sm:inline">{label}</span>
          </span>
        ))}
      </div>

      {/* Calendar Days Grid */}
      <div className="grid grid-cols-7 gap-gutter-xs sm:gap-gutter-sm">
        {Array.from({ length: firstDay }).map((_, idx) => (
          <div key={`empty-${idx}`} className="min-h-[50px] sm:min-h-[82px]" aria-hidden="true" />
        ))}

        {days.map(({ day, key, matchingEvents }) => {
          const primaryEvent = matchingEvents[0];
          const extraCount = matchingEvents.length - 1;
          const isToday = key === todayKey;
          const isSelected = key === selectedDate;
          const isReminded = remindedDates.has(key);
          const meta = primaryEvent ? CATEGORY_META[primaryEvent.category] : null;

          const surfaceClass = meta
            ? `${meta.cellBg} ${meta.cellText}`
            : 'bg-surface-container-low text-on-surface hover:bg-surface-container';

          const borderClass = isSelected
            ? 'border-2 border-on-surface'
            : isToday
              ? 'ring-2 ring-primary border border-transparent'
              : 'border border-outline-variant/60';

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDate(key)}
              aria-pressed={isSelected}
              aria-label={`${key}${primaryEvent ? ` ${primaryEvent.title}` : ''}`}
              className={`min-h-[50px] sm:min-h-[82px] rounded-sm p-1 sm:p-gutter-sm flex flex-col items-center sm:items-start justify-between text-center sm:text-left transition-colors duration-state-change ease-state-change ${surfaceClass} ${borderClass}`}
            >
              {/* Top Row */}
              <div className="w-full flex items-center justify-center sm:justify-between gap-1">
                <span className="font-mono text-mono-sm tabular-nums leading-none">
                  <span className="sm:hidden">{isToday ? `${day}今` : day}</span>
                  <span className="hidden sm:inline">{day}</span>
                </span>

                <div className="hidden sm:flex items-center gap-1">
                  {isReminded && (
                    <span
                      className="material-symbols-outlined text-[13px] opacity-80"
                      title="已开启盘前提醒"
                      aria-hidden="true"
                    >
                      notifications_active
                    </span>
                  )}
                  {isToday ? (
                    <span className="font-body text-label-sm px-1.5 py-0.5 rounded bg-primary text-on-primary leading-none">
                      今日
                    </span>
                  ) : meta ? (
                    <span className={`w-2 h-2 rounded-full ${meta.dotBg}`} aria-hidden="true" />
                  ) : null}
                </div>
              </div>

              {/* Bottom Tag */}
              {primaryEvent ? (
                <div className="w-full flex items-center justify-center sm:justify-between gap-1">
                  <span className="font-body text-label-sm sm:text-body-sm font-semibold leading-tight truncate">
                    <span className="sm:hidden">{primaryEvent.mobileTag}</span>
                    <span className="hidden sm:inline">{primaryEvent.shortTag}</span>
                  </span>
                  {extraCount > 0 && (
                    <span className="hidden sm:inline font-mono text-label-sm opacity-80 tabular-nums shrink-0">
                      +{extraCount}
                    </span>
                  )}
                </div>
              ) : (
                <span className="sm:hidden w-1 h-1 rounded-full bg-outline-variant" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
