import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'src', 'data');
const outPath = path.join(rootDir, 'public', 'calendar.ics');

const CATEGORY_LABELS = {
  fed: '美联储议息',
  politics: '政策监管',
  macro: '宏观数据',
  earnings: '重点财报',
  holiday_us: '美股休市',
  holiday_cn: 'A股休市',
};

function pad2(n) {
  return n < 10 ? `0${n}` : String(n);
}

function formatIcsUtc(date) {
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

function escapeIcsText(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function buildVEvent(ev, nowStamp) {
  const isHoliday = ev.category === 'holiday_us' || ev.category === 'holiday_cn';
  const label = CATEGORY_LABELS[ev.category] || '宏观事件';
  const descParts = [ev.summary, ev.usNote, ev.cryptoNote];
  if (ev.sourceUrl) descParts.push(`来源：${ev.sourceUrl}`);
  const description = descParts.filter(Boolean).join('\n');

  const lines = [
    'BEGIN:VEVENT',
    `UID:${ev.id}@calendar.jjylab.com`,
    `DTSTAMP:${nowStamp}`,
  ];

  if (isHoliday) {
    const startCompact = ev.date.replace(/-/g, '');
    const [y, m, d] = ev.date.split('-').map(Number);
    const nextDay = new Date(Date.UTC(y, m - 1, d + 1));
    const endCompact = `${nextDay.getUTCFullYear()}${pad2(nextDay.getUTCMonth() + 1)}${pad2(nextDay.getUTCDate())}`;
    lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
    lines.push(`DTEND;VALUE=DATE:${endCompact}`);
  } else {
    const start = new Date(ev.isoTime || `${ev.date}T14:00:00Z`);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    lines.push(`DTSTART:${formatIcsUtc(start)}`);
    lines.push(`DTEND:${formatIcsUtc(end)}`);
  }

  lines.push(`SUMMARY:[${label}] ${escapeIcsText(ev.title)}`);
  lines.push(`DESCRIPTION:${escapeIcsText(description)}`);
  if (ev.sourceUrl) {
    lines.push(`URL:${ev.sourceUrl}`);
  }

  if (!isHoliday) {
    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT60M');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${escapeIcsText(ev.title)}`);
    lines.push('END:VALARM');
  }

  lines.push('END:VEVENT');
  return lines.join('\r\n');
}

function main() {
  const standard = readJson(path.join(dataDir, 'standard-events.json'), { events: [] });
  const agent = readJson(path.join(dataDir, 'agent-events.json'), { events: [] });

  const byId = new Map();
  for (const ev of standard.events || []) byId.set(ev.id, ev);
  for (const ev of agent.events || []) {
    if (!byId.has(ev.id)) byId.set(ev.id, ev);
  }

  const allEvents = Array.from(byId.values()).sort((a, b) =>
    a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)
  );

  // Deterministic DTSTAMP based on latest updatedAt so unchanged data doesn't cause git diff noise
  const latestDate = standard.updatedAt || agent.updatedAt || '2026-12-09';
  const dtStamp = `${latestDate.replace(/-/g, '')}T010000Z`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MacroPulse//Trade Calendar//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'NAME:Stock',
    'X-WR-CALNAME:Stock',
    'X-WR-CALDESC:美股、中概与加密货币宏观风险与重点财报日历（自动更新）',
    'X-WR-TIMEZONE:Asia/Shanghai',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
    ...allEvents.map((ev) => buildVEvent(ev, dtStamp)),
    'END:VCALENDAR',
    '',
  ].join('\r\n');

  fs.writeFileSync(outPath, ics, 'utf8');
  console.log(`[generate-ics] Wrote ${allEvents.length} events to public/calendar.ics`);
}

main();
