import { useEffect, useState } from 'react';
import type { CalendarEvent, HistorySeriesData } from '../types';
import { CATEGORY_META, downloadEventICS, formatCountdown } from '../utils/calendar';

interface EventDetailModalProps {
  event: CalendarEvent;
  nowMs: number;
  isReminded: boolean;
  leadTimeLabel: string;
  leadTimeMinutes: number;
  historyData?: HistorySeriesData;
  onCycleLeadTime: () => void;
  onToggleRemind: (dateKey: string) => void;
  onClose: () => void;
}

export function EventDetailModal({
  event,
  nowMs,
  isReminded,
  leadTimeLabel,
  leadTimeMinutes,
  historyData,
  onCycleLeadTime,
  onToggleRemind,
  onClose,
}: EventDetailModalProps) {
  const [histFilter, setHistFilter] = useState<'all' | 'primary'>('all');
  const meta = CATEGORY_META[event.category];
  const countdownText = formatCountdown(event, nowMs);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredRecords = historyData
    ? historyData.records.filter((r) => histFilter === 'all' || r.type === 'primary')
    : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-on-surface/40 dark:bg-black/65 flex items-center justify-center p-page-margin overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className="animate-surface-enter w-full max-w-[440px] bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-lg my-auto"
      >
        {/* Modal Header */}
        <header className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              <span
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full ${meta.badgeBg} ${meta.badgeText}`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotBg}`} aria-hidden="true" />
                <span className="font-body text-label-lg">{meta.label}</span>
              </span>
              <span className="inline-flex items-center px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant">
                <span className="font-mono text-mono-sm tabular-nums">{countdownText}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭弹窗"
              className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <h2 id="modal-title" className="font-headline text-headline-md text-on-surface">
              {event.title}
            </h2>
            <p className="font-mono text-mono-sm text-on-surface-variant tabular-nums">{event.timeDisplay}</p>
          </div>
        </header>

        {/* Forecast vs Previous Metrics */}
        {event.metrics && event.metrics.length > 0 && (
          <section aria-label="关键预期对比" className="grid grid-cols-3 gap-gutter-sm">
            {event.metrics.map((metric) => {
              const cardClasses =
                metric.tone === 'primary'
                  ? 'bg-primary-container/50 border-primary/20'
                  : metric.tone === 'error'
                    ? 'bg-error-container/50 border-error/20'
                    : 'bg-surface-container-low border-outline-variant/60';
              const labelClasses =
                metric.tone === 'primary'
                  ? 'text-on-primary-container'
                  : metric.tone === 'error'
                    ? 'text-on-error-container'
                    : 'text-on-surface-variant';
              const valueClasses =
                metric.tone === 'primary'
                  ? 'text-primary'
                  : metric.tone === 'error'
                    ? 'text-error'
                    : 'text-on-surface';

              return (
                <div key={metric.label} className={`border rounded p-gutter-sm flex flex-col gap-gutter-xs ${cardClasses}`}>
                  <span className={`font-body text-body-sm ${labelClasses}`}>{metric.label}</span>
                  <span className={`font-mono text-mono-lg tabular-nums ${valueClasses}`}>{metric.value}</span>
                </div>
              );
            })}
          </section>
        )}

        {/* Historical Impact Table */}
        {historyData && (
          <section aria-label="历史同日市场表现" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-headline text-title-sm text-on-surface">{historyData.title}</h3>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => setHistFilter('all')}
                  aria-pressed={histFilter === 'all'}
                  className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full transition-colors duration-state-change ease-state-change ${
                    histFilter === 'all'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface'
                  }`}
                >
                  <span className="font-body text-label-lg">全部</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHistFilter('primary')}
                  aria-pressed={histFilter === 'primary'}
                  className={`inline-flex items-center px-gutter-sm py-0.5 rounded-full transition-colors duration-state-change ease-state-change ${
                    histFilter === 'primary'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface'
                  }`}
                >
                  <span className="font-body text-label-lg">{historyData.filterLabel}</span>
                </button>
              </div>
            </div>

            <div className="border border-outline-variant rounded overflow-hidden">
              <div className="grid grid-cols-4 gap-gutter-xs bg-surface-container-low px-gutter-sm py-gutter-xs border-b border-outline-variant">
                <span className="font-body text-body-sm text-on-surface-variant">日期</span>
                <span className="font-body text-body-sm text-on-surface-variant">结果</span>
                <span className="font-body text-body-sm text-on-surface-variant text-right">标普500</span>
                <span className="font-body text-body-sm text-on-surface-variant text-right">BTC</span>
              </div>
              <div className="divide-y divide-outline-variant/60 bg-surface-container-lowest">
                {filteredRecords.map((row) => (
                  <div key={row.date} className="grid grid-cols-4 gap-gutter-xs px-gutter-sm py-gutter-sm items-center">
                    <span className="font-mono text-mono-sm text-on-surface tabular-nums">{row.date}</span>
                    <span
                      className={`font-body text-body-sm ${row.positive ? 'text-primary' : 'text-on-surface-variant'}`}
                    >
                      {row.outcome}
                    </span>
                    <span
                      className={`font-mono text-mono-sm text-right tabular-nums ${row.positive ? 'text-primary' : 'text-error'}`}
                    >
                      {row.spx}
                    </span>
                    <span
                      className={`font-mono text-mono-sm text-right tabular-nums ${row.positive ? 'text-primary' : 'text-error'}`}
                    >
                      {row.btc}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Trader Action Checklist */}
        <section aria-label="交易注意事项" className="bg-surface-container-low rounded p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-start gap-gutter-sm">
            <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5" aria-hidden="true">
              warning
            </span>
            <p className="font-body text-body-sm text-on-surface">
              {event.checklist?.risk || event.summary}
            </p>
          </div>
          <div className="flex items-start gap-gutter-sm">
            <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true">
              insights
            </span>
            <p className="font-body text-body-sm text-on-surface-variant">
              {event.checklist?.insight || `${event.usNote} ${event.cryptoNote}`}
            </p>
          </div>
        </section>

        {/* Modal Footer */}
        <footer className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
          <button
            type="button"
            onClick={onCycleLeadTime}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              schedule
            </span>
            <span className="font-body text-label-lg">{leadTimeLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleRemind(event.date)}
            className={`flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded transition-colors duration-state-change ease-state-change ${
              isReminded
                ? 'bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high'
                : 'bg-primary text-on-primary hover:bg-primary/90'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isReminded ? 'check_circle' : 'notifications_active'}
            </span>
            <span className="font-body text-label-lg">{isReminded ? '已开启提醒' : '开启盘前提醒'}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadEventICS(event, leadTimeMinutes)}
            title="导出 .ics 日历"
            aria-label="导出 ICS 日历文件"
            className="inline-flex items-center justify-center w-10 h-10 rounded bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              event_available
            </span>
          </button>
        </footer>
      </div>
    </div>
  );
}
