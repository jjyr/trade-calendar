import type { CalendarEvent, HistorySeriesData } from '../types';
import { CATEGORY_META, downloadEventICS, formatShortDate } from '../utils/calendar';

export interface DailyDaySnapshot {
  date: string;
  label: string;
  weekday: string;
  usMarketStatus: string;
  usMarketLabel: string;
  cryptoStatus: string;
  eventCount: number;
  events: Array<{
    id: string;
    category: string;
    shortTag: string;
    title: string;
    timeDisplay: string;
    summary: string;
  }>;
}

export interface DailySnapshotData {
  generatedAt: string;
  timezone: string;
  today: DailyDaySnapshot;
  yesterday: DailyDaySnapshot;
}

interface EventInspectorProps {
  selectedDate: string;
  event?: CalendarEvent;
  isReminded: boolean;
  leadTimeLabel: string;
  leadTimeMinutes: number;
  historyData: HistorySeriesData;
  dailySnapshot: DailySnapshotData;
  onToggleRemind: (dateKey: string) => void;
  onOpenModal: (event: CalendarEvent) => void;
  onJumpDate: (dateKey: string) => void;
}

export function EventInspector({
  selectedDate,
  event,
  isReminded,
  leadTimeLabel,
  leadTimeMinutes,
  historyData,
  dailySnapshot,
  onToggleRemind,
  onOpenModal,
  onJumpDate,
}: EventInspectorProps) {
  const dateLabel = formatShortDate(selectedDate);
  const meta = event ? CATEGORY_META[event.category] : null;

  return (
    <aside aria-label="选中日期交易注意事项" className="flex flex-col gap-gutter-md">
      {/* Main Selected Day Risk Brief Card */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <header className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
            {meta ? (
              <span
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full ${meta.badgeBg} ${meta.badgeText}`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${meta.dotBg}`} aria-hidden="true" />
                <span className="font-body text-label-lg">{meta.label}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 rounded-full bg-surface-container text-on-surface-variant">
                <span className="w-2 h-2 rounded-full shrink-0 bg-outline" aria-hidden="true" />
                <span className="font-body text-label-lg">常规交易日</span>
              </span>
            )}

            <span className={`font-body text-label-lg ${meta ? meta.riskColor : 'text-on-surface-variant'}`}>
              {meta ? meta.riskText : '风险等级：常规波动'}
            </span>
          </div>

          <h3 className="font-headline text-title-md text-on-surface">
            {event ? event.title : `${dateLabel} 无重大宏观/政治事件`}
          </h3>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            {event ? event.timeDisplay : `${dateLabel} · 美股正常开盘 · 加密 24H`}
          </span>
        </header>

        {/* Actionable Notes */}
        <div className="flex flex-col gap-gutter-sm bg-surface-container-low rounded p-gutter-md">
          {event ? (
            <>
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5" aria-hidden="true">
                  warning
                </span>
                <p className="font-body text-body-md text-on-surface">{event.summary}</p>
              </div>
              <div className="flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  candlestick_chart
                </span>
                <p className="font-body text-body-sm text-on-surface-variant">{event.usNote}</p>
              </div>
              <div className="flex items-start gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[18px] text-secondary shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  currency_bitcoin
                </span>
                <p className="font-body text-body-sm text-on-surface-variant">{event.cryptoNote}</p>
              </div>
            </>
          ) : (
            <div className="flex items-start gap-gutter-sm">
              <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true">
                check_circle
              </span>
              <p className="font-body text-body-md text-on-surface">
                当日无美联储议息、休市或高权重宏观数据公布，适合按技术面与常规仓位管理执行交易计划。
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <footer className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => onToggleRemind(selectedDate)}
              className={`flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded transition-colors duration-state-change ease-state-change ${
                isReminded
                  ? 'bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high'
                  : 'bg-primary text-on-primary hover:bg-primary/90'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {isReminded ? 'notifications_off' : 'notifications_active'}
              </span>
              <span className="font-body text-label-lg">
                {isReminded ? `已开启${leadTimeLabel}提醒` : `开启${leadTimeLabel}提醒`}
              </span>
            </button>

            {event && (
              <button
                type="button"
                onClick={() => downloadEventICS(event, leadTimeMinutes)}
                title="添加到系统日历 (.ics)"
                aria-label="导出此事件为 ICS 日历文件"
                className="inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                  event_available
                </span>
              </button>
            )}
          </div>

          {event && (
            <button
              type="button"
              onClick={() => onOpenModal(event)}
              className="w-full inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                analytics
              </span>
              <span className="font-body text-label-lg">查看历史 24h 波动与风控详情</span>
            </button>
          )}
        </footer>
      </article>

      {/* Compact Historical Reference Card */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h4 className="font-headline text-title-sm text-on-surface">{historyData.compactTitle}</h4>
          <span className="font-mono text-mono-sm text-on-surface-variant">标普 / BTC</span>
        </div>
        <div className="divide-y divide-outline-variant/60">
          {historyData.records.slice(0, 3).map((row) => (
            <div key={row.date} className="py-gutter-xs first:pt-0 last:pb-0 flex items-center justify-between">
              <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                {row.date} · {row.outcome}
              </span>
              <span
                className={`font-mono text-mono-sm tabular-nums ${row.positive ? 'text-primary' : 'text-error'}`}
              >
                {row.spx} / {row.btc}
              </span>
            </div>
          ))}
        </div>
      </article>

      {/* Daily Automated Snapshot (Today & Yesterday) */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h4 className="font-headline text-title-sm text-on-surface">工作日自动快照</h4>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">当日 / 前一日</span>
        </div>
        <div className="grid grid-cols-2 gap-gutter-sm">
          {[dailySnapshot.today, dailySnapshot.yesterday].map((item) => (
            <button
              key={item.date}
              type="button"
              onClick={() => onJumpDate(item.date)}
              className="text-left bg-surface-container-low border border-outline-variant/60 rounded p-gutter-sm flex flex-col gap-gutter-xs hover:bg-surface-container transition-colors duration-state-change ease-state-change"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-body text-label-sm text-primary">{item.label}</span>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {formatShortDate(item.date)} {item.weekday}
                </span>
              </div>
              <span className="font-body text-body-sm text-on-surface font-semibold truncate">
                {item.usMarketLabel}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant truncate">
                {item.eventCount > 0 ? `${item.eventCount} 项重点事件` : '常规交易日'}
              </span>
            </button>
          ))}
        </div>
      </article>
    </aside>
  );
}
