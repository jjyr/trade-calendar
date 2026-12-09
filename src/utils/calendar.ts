import type { CalendarEvent, EventCategory } from '../types';

export interface CategoryMeta {
  label: string;
  filterLabel: string;
  cellBg: string;
  cellText: string;
  dotBg: string;
  badgeBg: string;
  badgeText: string;
  riskText: string;
  riskColor: string;
  countdownColor: string;
}

export const CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  fed: {
    label: '美联储议息',
    filterLabel: '美联储',
    cellBg: 'bg-error-container',
    cellText: 'text-on-error-container',
    dotBg: 'bg-error',
    badgeBg: 'bg-error-container',
    badgeText: 'text-on-error-container',
    riskText: '风险等级：极高波动',
    riskColor: 'text-error',
    countdownColor: 'text-error',
  },
  politics: {
    label: '政策监管',
    filterLabel: '政策监管',
    cellBg: 'bg-secondary-container',
    cellText: 'text-on-secondary-container',
    dotBg: 'bg-secondary',
    badgeBg: 'bg-secondary-container',
    badgeText: 'text-on-secondary-container',
    riskText: '风险等级：政策跳空',
    riskColor: 'text-secondary',
    countdownColor: 'text-secondary',
  },
  holiday_us: {
    label: '美股休市',
    filterLabel: '美股休市',
    cellBg: 'bg-primary-container',
    cellText: 'text-on-primary-container',
    dotBg: 'bg-primary',
    badgeBg: 'bg-primary-container',
    badgeText: 'text-on-primary-container',
    riskText: '风险等级：美股休市/低流动',
    riskColor: 'text-primary',
    countdownColor: 'text-primary',
  },
  holiday_cn: {
    label: 'A股休市',
    filterLabel: 'A股休市',
    cellBg: 'bg-holiday-cn-container',
    cellText: 'text-on-holiday-cn-container',
    dotBg: 'bg-holiday-cn',
    badgeBg: 'bg-holiday-cn-container',
    badgeText: 'text-on-holiday-cn-container',
    riskText: '风险等级：A股休市/港股通暂停',
    riskColor: 'text-holiday-cn',
    countdownColor: 'text-holiday-cn',
  },
  macro: {
    label: '宏观数据',
    filterLabel: '宏观数据',
    cellBg: 'bg-tertiary-container',
    cellText: 'text-on-tertiary-container',
    dotBg: 'bg-tertiary',
    badgeBg: 'bg-tertiary-container',
    badgeText: 'text-on-tertiary-container',
    riskText: '风险等级：高波动',
    riskColor: 'text-tertiary',
    countdownColor: 'text-on-surface',
  },
  earnings: {
    label: '重点财报',
    filterLabel: '重点财报',
    cellBg: 'bg-earnings-container',
    cellText: 'text-on-earnings-container',
    dotBg: 'bg-earnings',
    badgeBg: 'bg-earnings-container',
    badgeText: 'text-on-earnings-container',
    riskText: '风险等级：板块联动',
    riskColor: 'text-earnings',
    countdownColor: 'text-earnings',
  },
};

export const LEAD_TIMES = [
  { minutes: 60, label: '提前 1 小时' },
  { minutes: 30, label: '提前 30 分钟' },
  { minutes: 120, label: '提前 2 小时' },
] as const;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

export function getTodayKey(now: Date = new Date()): string {
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function formatSlashDate(dateKey: string): string {
  return dateKey.replace(/-/g, '/');
}

export function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-');
  return `${parts[1]}/${parts[2]}`;
}

export function getEventTimestamp(event: CalendarEvent): number {
  if (event.isoTime) {
    return new Date(event.isoTime).getTime();
  }
  return new Date(`${event.date}T14:00:00Z`).getTime();
}

export function formatCountdown(event: CalendarEvent, nowMs: number): string {
  const targetMs = getEventTimestamp(event);
  const diffMs = targetMs - nowMs;

  if (diffMs <= 0) {
    const absHours = Math.floor(Math.abs(diffMs) / 3600000);
    if (absHours < 24) return '今日触发';
    return '已公布';
  }

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days >= 10) {
    return `${pad2(days)}天`;
  }
  if (days > 0) {
    return `${pad2(days)}天 ${pad2(hours)}时`;
  }
  if (hours > 0) {
    return `${pad2(hours)}时 ${pad2(minutes)}分`;
  }
  return `${Math.max(1, minutes)}分后`;
}

function formatIcsUtc(date: Date): string {
  return (
    date.getUTCFullYear().toString() +
    pad2(date.getUTCMonth() + 1) +
    pad2(date.getUTCDate()) +
    'T' +
    pad2(date.getUTCHours()) +
    pad2(date.getUTCMinutes()) +
    pad2(date.getUTCSeconds()) +
    'Z'
  );
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function buildVEvent(event: CalendarEvent, leadMinutes: number): string {
  const start = new Date(getEventTimestamp(event));
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const now = new Date();
  const description = [event.summary, event.usNote, event.cryptoNote].join('\n');

  return [
    'BEGIN:VEVENT',
    `UID:${event.id}@calendar.jjylab.com`,
    `DTSTAMP:${formatIcsUtc(now)}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:[${CATEGORY_META[event.category].label}] ${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'BEGIN:VALARM',
    `TRIGGER:-PT${leadMinutes}M`,
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(event.title)}`,
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');
}

function triggerIcsDownload(filename: string, body: string): void {
  const blob = new Blob([body], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadEventICS(event: CalendarEvent, leadMinutes = 60): void {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MacroPulse//Trade Calendar//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    buildVEvent(event, leadMinutes),
    'END:VCALENDAR',
  ].join('\r\n');

  triggerIcsDownload(`macropulse-${event.date}-${event.id}.ics`, ics);
}

export function downloadAllEventsICS(events: CalendarEvent[], leadMinutes = 60): void {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MacroPulse//Trade Calendar//ZH',
    'X-WR-CALNAME:MacroPulse 交易日历',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events.map((ev) => buildVEvent(ev, leadMinutes)),
    'END:VCALENDAR',
  ].join('\r\n');

  triggerIcsDownload('macropulse-trade-calendar.ics', ics);
}
