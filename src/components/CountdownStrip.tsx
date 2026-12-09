import type { CalendarEvent } from '../types';
import { CATEGORY_META, formatCountdown, formatShortDate, formatSlashDate } from '../utils/calendar';

interface CountdownStripProps {
  events: CalendarEvent[];
  todayKey: string;
  nowMs: number;
  selectedDate: string;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function CountdownStrip({
  events,
  todayKey,
  nowMs,
  selectedDate,
  onSelectEvent,
}: CountdownStripProps) {
  if (events.length === 0) return null;

  return (
    <section aria-label="近期高风险事件倒计时" className="flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between lg:hidden">
        <h2 className="font-headline text-title-sm text-on-surface">近期高风险倒计时</h2>
        <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
          {formatSlashDate(todayKey)}
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-gutter-sm lg:gap-gutter-md items-stretch">
        {events.slice(0, 3).map((ev, index) => {
          const meta = CATEGORY_META[ev.category];
          const isSelected = ev.date === selectedDate;
          const countdownText = formatCountdown(ev, nowMs);

          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => onSelectEvent(ev)}
              className={`${index === 2 ? 'hidden lg:flex' : 'flex'} h-full text-left bg-surface-container-lowest border rounded p-gutter-md flex-col lg:flex-row lg:items-center justify-between gap-gutter-xs lg:gap-gutter-md hover:bg-surface-container-low transition-colors duration-state-change ease-state-change ${
                isSelected ? 'border-on-surface' : 'border-outline-variant'
              }`}
            >
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span
                    className={`inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-0.5 rounded-full ${meta.badgeBg} ${meta.badgeText}`}
                  >
                    <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotBg}`} aria-hidden="true" />
                    <span className="font-body text-label-lg truncate">{ev.shortTag}</span>
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums lg:hidden">
                    {formatShortDate(ev.date)}
                  </span>
                </div>

                {/* Mobile countdown */}
                <div className={`font-mono text-mono-lg tabular-nums lg:hidden ${meta.countdownColor}`}>
                  {countdownText}
                </div>

                <p className="font-body text-body-sm text-on-surface-variant truncate">
                  <span className="hidden lg:inline">{formatShortDate(ev.date)} · </span>
                  {ev.countdownHint}
                </p>
              </div>

              {/* Desktop countdown */}
              <span
                className={`hidden lg:inline font-mono text-mono-lg tabular-nums shrink-0 ${meta.countdownColor}`}
              >
                {countdownText}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
