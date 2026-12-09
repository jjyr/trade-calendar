export type EventCategory = 'fed' | 'politics' | 'holiday' | 'macro';

export type FilterCategory = 'all' | EventCategory;

export interface EventMetric {
  label: string;
  value: string;
  tone: 'neutral' | 'primary' | 'error';
}

export interface HistoricalRecord {
  date: string; // e.g. "26/11/05"
  outcome: string; // e.g. "降25bp" | "维持" | "高于预期"
  type: 'primary' | 'secondary'; // used for filter chip
  spx: string; // e.g. "+1.4%"
  btc: string; // e.g. "+4.8%"
  positive: boolean;
}

export interface CalendarEvent {
  id: string;
  date: string; // YYYY-MM-DD
  isoTime?: string; // ISO-8601 UTC timestamp for accurate countdown & ICS export
  category: EventCategory;
  shortTag: string; // desktop short tag (4-6 chars)
  mobileTag: string; // mobile compact tag (2 chars)
  title: string;
  timeDisplay: string; // e.g. "2026/12/16 · ET 14:00 (北京次日 03:00)"
  countdownHint: string; // short hint shown in countdown strip
  priority?: 'high' | 'normal'; // high-risk events appear in top countdown strip
  summary: string;
  usNote: string;
  cryptoNote: string;
  checklist?: {
    risk: string;
    insight: string;
  };
  metrics?: EventMetric[];
  historySeries?: 'fomc' | 'cpi' | 'nfp';
}

export interface HistorySeriesData {
  title: string;
  compactTitle: string;
  filterLabel: string;
  records: HistoricalRecord[];
}

export interface CalendarDataset {
  version: string;
  updatedAt: string;
  historySeries: Record<'fomc' | 'cpi' | 'nfp', HistorySeriesData>;
  events: CalendarEvent[];
}
