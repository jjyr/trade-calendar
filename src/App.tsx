import { useEffect, useMemo, useState } from 'react';
import rawStandard from './data/standard-events.json';
import rawAgent from './data/agent-events.json';
import rawSnapshot from './data/daily-snapshot.json';
import type {
  AgentDataset,
  CalendarEvent,
  EventCategory,
  FilterCategory,
  StandardDataset,
} from './types';
import {
  LEAD_TIMES,
  downloadAllEventsICS,
  getEventTimestamp,
  getTodayKey,
} from './utils/calendar';
import { Header } from './components/Header';
import { CountdownStrip } from './components/CountdownStrip';
import { FilterChips } from './components/FilterChips';
import { CalendarGrid } from './components/CalendarGrid';
import { EventInspector, type DailySnapshotData } from './components/EventInspector';
import { EventDetailModal } from './components/EventDetailModal';

const standardDataset = rawStandard as StandardDataset;
const agentDataset = rawAgent as AgentDataset;
const dailySnapshot = rawSnapshot as DailySnapshotData;

const CATEGORY_RANK: Record<EventCategory, number> = {
  fed: 0,
  macro: 1,
  politics: 2,
  holiday: 3,
};

const REMINDERS_STORAGE_KEY = 'macropulse-reminders-v1';
const LEAD_TIME_STORAGE_KEY = 'macropulse-lead-time-idx';

function loadInitialReminders(): Set<string> {
  try {
    const saved = localStorage.getItem(REMINDERS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return new Set<string>(parsed);
    }
  } catch {
    // ignore storage errors
  }
  return new Set<string>(['2026-12-09']);
}

function loadInitialLeadIdx(): number {
  try {
    const saved = Number(localStorage.getItem(LEAD_TIME_STORAGE_KEY));
    if (Number.isInteger(saved) && saved >= 0 && saved < LEAD_TIMES.length) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 0;
}

export function App() {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const todayKey = useMemo(() => getTodayKey(new Date(nowMs)), [nowMs]);

  // Merge standard + agent events, deduplicating by id and prioritizing standard official feeds
  const allEvents = useMemo(() => {
    const byId = new Map<string, CalendarEvent>();
    for (const ev of standardDataset.events) {
      byId.set(ev.id, ev);
    }
    for (const ev of agentDataset.events) {
      if (!byId.has(ev.id)) {
        byId.set(ev.id, ev);
      }
    }
    return Array.from(byId.values()).sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category];
    });
  }, []);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const ev of allEvents) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [allEvents]);

  const upcomingHighRisk = useMemo(() => {
    const future = allEvents
      .filter((ev) => getEventTimestamp(ev) > nowMs - 12 * 3600 * 1000)
      .sort((a, b) => getEventTimestamp(a) - getEventTimestamp(b));

    const high = future.filter((ev) => ev.priority === 'high');
    if (high.length >= 3) return high.slice(0, 3);
    return future.slice(0, 3);
  }, [allEvents, nowMs]);

  const initialDate = useMemo(() => {
    return upcomingHighRisk[0]?.date || todayKey;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [initialYear, initialMonth] = useMemo(() => {
    const [y, m] = initialDate.split('-').map(Number);
    return [y, m - 1];
  }, [initialDate]);

  const [currentYear, setCurrentYear] = useState(initialYear);
  const [currentMonth, setCurrentMonth] = useState(initialMonth);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');
  const [remindedDates, setRemindedDates] = useState<Set<string>>(loadInitialReminders);
  const [leadIdx, setLeadIdx] = useState<number>(loadInitialLeadIdx);
  const [modalEvent, setModalEvent] = useState<CalendarEvent | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('macropulse-theme', next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleJumpDate = (dateKey: string) => {
    const [y, m] = dateKey.split('-').map(Number);
    if (!Number.isNaN(y) && !Number.isNaN(m)) {
      setCurrentYear(y);
      setCurrentMonth(m - 1);
      setSelectedDate(dateKey);
    }
  };

  const handleJumpToday = () => {
    handleJumpDate(todayKey);
  };

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleToggleRemind = (dateKey: string) => {
    setRemindedDates((prev) => {
      const next = new Set(prev);
      if (next.has(dateKey)) {
        next.delete(dateKey);
      } else {
        next.add(dateKey);
        if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
          Notification.requestPermission().catch(() => {});
        }
      }
      try {
        localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleCycleLeadTime = () => {
    setLeadIdx((prev) => {
      const next = (prev + 1) % LEAD_TIMES.length;
      try {
        localStorage.setItem(LEAD_TIME_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const selectedDayEvents = eventsByDate[selectedDate] || [];
  const primarySelectedEvent = selectedDayEvents[0];
  const currentLeadTime = LEAD_TIMES[leadIdx];
  const activeHistorySeries = primarySelectedEvent?.historySeries || 'fomc';
  const activeHistoryData = standardDataset.historySeries[activeHistorySeries];

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <div className="max-w-[1200px] mx-auto px-page-margin lg:px-gutter-xl py-page-margin lg:py-gutter-xl flex flex-col gap-gutter-lg">
        <Header
          todayKey={todayKey}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          onJumpToday={handleJumpToday}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onExportAll={() => downloadAllEventsICS(allEvents, currentLeadTime.minutes)}
        />

        <CountdownStrip
          events={upcomingHighRisk}
          todayKey={todayKey}
          nowMs={nowMs}
          selectedDate={selectedDate}
          onSelectEvent={(ev) => handleJumpDate(ev.date)}
        />

        <section aria-label="事件颜色图例与筛选" className="xl:hidden">
          <FilterChips activeFilter={activeFilter} onChange={setActiveFilter} compact />
        </section>

        <main className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-start">
          <div className="lg:col-span-8">
            <CalendarGrid
              year={currentYear}
              monthIndex={currentMonth}
              todayKey={todayKey}
              selectedDate={selectedDate}
              activeFilter={activeFilter}
              eventsByDate={eventsByDate}
              remindedDates={remindedDates}
              onSelectDate={setSelectedDate}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
            />
          </div>

          <div className="lg:col-span-4">
            <EventInspector
              selectedDate={selectedDate}
              events={selectedDayEvents}
              isReminded={remindedDates.has(selectedDate)}
              leadTimeLabel={currentLeadTime.label}
              leadTimeMinutes={currentLeadTime.minutes}
              historyData={activeHistoryData}
              dailySnapshot={dailySnapshot}
              onToggleRemind={handleToggleRemind}
              onOpenModal={setModalEvent}
              onJumpDate={handleJumpDate}
            />
          </div>
        </main>

        <footer className="pt-gutter-md border-t border-outline-variant/60 flex flex-wrap items-center justify-between gap-gutter-sm text-body-sm text-on-surface-variant">
          <span>MacroPulse · 美股与加密货币宏观交易日历（数据自 2026/12 起）</span>
          <span className="font-mono text-mono-sm tabular-nums">
            最近同步：{dailySnapshot.today.date} · 覆盖 {allEvents.length} 项重点事件
          </span>
        </footer>
      </div>

      {modalEvent && (
        <EventDetailModal
          event={modalEvent}
          nowMs={nowMs}
          isReminded={remindedDates.has(modalEvent.date)}
          leadTimeLabel={currentLeadTime.label}
          leadTimeMinutes={currentLeadTime.minutes}
          historyData={
            modalEvent.historySeries ? standardDataset.historySeries[modalEvent.historySeries] : undefined
          }
          onCycleLeadTime={handleCycleLeadTime}
          onToggleRemind={handleToggleRemind}
          onClose={() => setModalEvent(null)}
        />
      )}
    </div>
  );
}

export default App;
