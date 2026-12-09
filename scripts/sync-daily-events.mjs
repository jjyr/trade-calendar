import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const eventsPath = path.join(rootDir, 'src', 'data', 'events.json');
const snapshotPath = path.join(rootDir, 'src', 'data', 'daily-snapshot.json');

const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad2(n) {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Format a Date in Asia/Shanghai (UTC+8) as YYYY-MM-DD.
 */
function formatDateInTZ(date, timeZone = 'Asia/Shanghai') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function getWeekdayLabel(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return WEEKDAYS_ZH[dt.getUTCDay()];
}

function isWeekend(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
}

function shiftDays(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function resolveMarketSession(dateKey, dayEvents) {
  if (isWeekend(dateKey)) {
    return {
      usMarketStatus: 'weekend',
      usMarketLabel: '周末休市',
      cryptoStatus: '24H 正常交易',
    };
  }
  const holidayEvent = dayEvents.find((ev) => ev.category === 'holiday');
  if (holidayEvent) {
    const isHalfDay = holidayEvent.shortTag.includes('半日') || holidayEvent.title.includes('提前收盘');
    return {
      usMarketStatus: isHalfDay ? 'early-close' : 'closed',
      usMarketLabel: isHalfDay ? '美股提前收盘 (ET 13:00)' : '美股全天休市',
      cryptoStatus: '24H 交易 · 假期低流动',
    };
  }
  return {
    usMarketStatus: 'open',
    usMarketLabel: '美股正常开盘',
    cryptoStatus: '24H 正常交易',
  };
}

function buildDaySnapshot(dateKey, label, allEvents) {
  const dayEvents = allEvents.filter((ev) => ev.date === dateKey);
  const session = resolveMarketSession(dateKey, dayEvents);

  return {
    date: dateKey,
    label,
    weekday: getWeekdayLabel(dateKey),
    ...session,
    eventCount: dayEvents.length,
    events: dayEvents.map((ev) => ({
      id: ev.id,
      category: ev.category,
      shortTag: ev.shortTag,
      title: ev.title,
      timeDisplay: ev.timeDisplay,
      summary: ev.summary,
    })),
  };
}

function main() {
  const raw = fs.readFileSync(eventsPath, 'utf8');
  const dataset = JSON.parse(raw);

  // Allow overriding target date via CLI arg (e.g. `node scripts/sync-daily-events.mjs 2026-12-09`)
  const argDate = process.argv[2];
  const todayKey = /^\d{4}-\d{2}-\d{2}$/.test(argDate || '')
    ? argDate
    : formatDateInTZ(new Date(), 'Asia/Shanghai');
  const yesterdayKey = shiftDays(todayKey, -1);

  const snapshot = {
    generatedAt: new Date().toISOString(),
    timezone: 'Asia/Shanghai',
    today: buildDaySnapshot(todayKey, '当日', dataset.events),
    yesterday: buildDaySnapshot(yesterdayKey, '前一日', dataset.events),
  };

  fs.writeFileSync(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');

  if (dataset.updatedAt !== todayKey) {
    dataset.updatedAt = todayKey;
    fs.writeFileSync(eventsPath, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');
  }

  console.log(
    `[sync-daily-events] Generated snapshot for ${todayKey} (today) and ${yesterdayKey} (yesterday).`
  );
}

main();
