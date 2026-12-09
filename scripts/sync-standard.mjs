import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'src', 'data');

const standardEventsPath = path.join(dataDir, 'standard-events.json');
const agentEventsPath = path.join(dataDir, 'agent-events.json');
const watchlistPath = path.join(dataDir, 'earnings-watchlist.json');
const snapshotPath = path.join(dataDir, 'daily-snapshot.json');
const statePath = path.join(dataDir, 'sync-state.json');

const MIN_DATE = '2026-12-01';
const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const MONTH_MAP = {
  January: 1,
  February: 2,
  March: 3,
  April: 4,
  May: 5,
  June: 6,
  July: 7,
  August: 8,
  September: 9,
  October: 10,
  November: 11,
  December: 12,
};

function pad2(n) {
  return n < 10 ? `0${n}` : String(n);
}

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, obj) {
  fs.writeFileSync(filePath, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
}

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

function shiftDays(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function getIsoWeekKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${pad2(weekNo)}`;
}

function getQuarterKey(dateKey) {
  const [y, m] = dateKey.split('-').map(Number);
  const q = Math.ceil(m / 3);
  return `${y}-Q${q}`;
}

function getNthWeekdayOfMonth(year, month1Based, weekday, nth) {
  const firstDay = new Date(Date.UTC(year, month1Based - 1, 1)).getUTCDay();
  const offset = (weekday - firstDay + 7) % 7;
  const day = 1 + offset + (nth - 1) * 7;
  return `${year}-${pad2(month1Based)}-${pad2(day)}`;
}

function getLastWeekdayOfMonth(year, month1Based, weekday) {
  const lastDate = new Date(Date.UTC(year, month1Based, 0));
  const lastDay = lastDate.getUTCDate();
  const lastDow = lastDate.getUTCDay();
  const offset = (lastDow - weekday + 7) % 7;
  return `${year}-${pad2(month1Based)}-${pad2(lastDay - offset)}`;
}

/**
 * Dynamically generate quarterly US Quadruple Witching (3rd Friday of Mar/Jun/Sep/Dec,
 * shifted to Thursday if Friday is a US market holiday) and Deribit Crypto Quarterly
 * Options Expiry (last Friday of Mar/Jun/Sep/Dec at 08:00 UTC) for target years.
 */
function generateQuarterlyExpiries(years, usHolidayDateSet) {
  const events = [];
  const quarterMonths = [3, 6, 9, 12];

  for (const year of years) {
    for (const month of quarterMonths) {
      const qLabel = `Q${month / 3}`;

      // 1. US Quadruple Witching (3rd Friday; shifts to preceding Thursday if NYSE closed)
      let witchingDate = getNthWeekdayOfMonth(year, month, 5, 3);
      const shiftedForHoliday = usHolidayDateSet.has(witchingDate);
      if (shiftedForHoliday) {
        witchingDate = shiftDays(witchingDate, -1);
      }
      if (witchingDate >= MIN_DATE) {
        const isDst = month >= 3 && month <= 10;
        const isoTime = `${witchingDate}T${isDst ? '20' : '21'}:00:00Z`;
        events.push({
          id: `exp-us-witching-${year}-q${month / 3}`,
          date: witchingDate,
          isoTime,
          category: 'macro',
          shortTag: '美股四巫日',
          mobileTag: '四巫日',
          title: `美股 ${year} ${qLabel} 四巫日（季度期权期货交割）`,
          timeDisplay: `${witchingDate.replace(/-/g, '/')} · ET 15:00-16:00 尾盘交割`,
          countdownHint: '季度交割 · 尾盘放量扫单',
          priority: 'normal',
          summary: shiftedForHoliday
            ? '因原周五逢美股休市，季度股指期货与期权交割提前至周四；尾盘成交量通常放大 2-3 倍。'
            : '美股股指期货、股指期权与个股期权同日到期交割，尾盘最后 1 小时成交量常放大 2-3 倍。',
          usNote: '美股：警惕尾盘无基本面驱动的剧烈扫单与钉盘（Pinning），关注下周 Gamma 解锁后的方向突破。',
          cryptoNote: '加密：若美股尾盘波动外溢，留意 BTC 跟随纳指期货的短线脉冲。',
          source: 'official',
          sourceUrl: 'https://www.cboe.com/',
        });
      }

      // 2. Crypto Quarterly Options Expiry (Last Friday of Mar/Jun/Sep/Dec, 08:00 UTC / 16:00 CST)
      const cryptoDate = getLastWeekdayOfMonth(year, month, 5);
      if (cryptoDate >= MIN_DATE) {
        const isoTime = `${cryptoDate}T08:00:00Z`;
        events.push({
          id: `exp-crypto-quarterly-${year}-q${month / 3}`,
          date: cryptoDate,
          isoTime,
          category: 'macro',
          shortTag: 'BTC季交割',
          mobileTag: '季交割',
          title: `加密 ${year} ${qLabel} 季度期权大交割`,
          timeDisplay: `${cryptoDate.replace(/-/g, '/')} · UTC 08:00 (北京 16:00)`,
          countdownHint: '北京 16:00 · 季度期权交割',
          priority: 'normal',
          summary: 'BTC / ETH 季度期权集中到期交割（Deribit 等主流衍生品平台），名义持仓规模通常居全年高位。',
          usNote: '美股：关注 COIN / MSTR 及现货加密 ETF 盘前联动情绪。',
          cryptoNote: '加密：16:00 交割前易围绕 Max Pain 震荡，交割结束后常出现方向性变盘，避免高倍追单。',
          source: 'official',
          sourceUrl: 'https://www.deribit.com/',
        });
      }
    }
  }

  return events;
}

function getWeekdayLabel(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return WEEKDAYS_ZH[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

function isWeekend(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return day === 0 || day === 6;
}

function formatDualTime(isoString, dateKey) {
  try {
    const dt = new Date(isoString);
    const etParts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(dt);
    const bjParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(dt);

    const et = Object.fromEntries(etParts.map((p) => [p.type, p.value]));
    const bj = Object.fromEntries(bjParts.map((p) => [p.type, p.value]));
    const bjDate = `${bj.year}-${bj.month}-${bj.day}`;
    const nextDayPrefix = bjDate > dateKey ? '北京次日 ' : '北京 ';
    return `${dateKey.replace(/-/g, '/')} · ET ${et.hour}:${et.minute} (${nextDayPrefix}${bj.hour}:${bj.minute})`;
  } catch {
    return `${dateKey.replace(/-/g, '/')} · ET 08:30`;
  }
}

/**
 * Deterministic NYSE/NASDAQ US market holidays & early closes (2026-12 through 2027-12).
 */
function getOfficialUSMarketHolidays() {
  return [
    {
      id: 'nyse-2026-12-24',
      date: '2026-12-24',
      isoTime: '2026-12-24T18:00:00Z',
      category: 'holiday_us',
      shortTag: '平安夜',
      mobileTag: '平安夜',
      title: '平安夜 · 美股提前收盘',
      timeDisplay: '2026/12/24 · ET 13:00 提前休市',
      countdownHint: 'ET 13:00 提前收盘',
      summary: '美股交易时间缩短至半天，机构交易员陆续进入圣诞假期。',
      usNote: '美股：ET 13:00 收盘，尾盘流动性骤降，慎用市价单。',
      cryptoNote: '加密：欧美做市商挂单减少，警惕大额市价砸盘。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2026-12-25',
      date: '2026-12-25',
      isoTime: '2026-12-25T14:30:00Z',
      category: 'holiday_us',
      shortTag: '圣诞节',
      mobileTag: '圣诞',
      title: '圣诞节 · 美股全天休市',
      timeDisplay: '2026/12/25 · NYSE / NASDAQ 休市',
      countdownHint: '欧美主流市场休市',
      summary: '欧美主流金融市场全面休市，传统机构资金暂停流入。',
      usNote: '美股：全天休市，ETF 申赎暂停。',
      cryptoNote: '加密：无 ETF 资金托底，假期波动容易被少数大单放大。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-01-01',
      date: '2027-01-01',
      isoTime: '2027-01-01T14:30:00Z',
      category: 'holiday_us',
      shortTag: '元旦',
      mobileTag: '元旦',
      title: '元旦 · 美股全天休市',
      timeDisplay: '2027/01/01 · NYSE / NASDAQ 休市',
      countdownHint: '新年首日休市',
      summary: '新年法定节假日，美股全天休市。',
      usNote: '美股：全天休市，次个交易日恢复开盘。',
      cryptoNote: '加密：关注跨年资金费率变化与机构调仓动向。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-01-18',
      date: '2027-01-18',
      isoTime: '2027-01-18T14:30:00Z',
      category: 'holiday_us',
      shortTag: '马丁路德金',
      mobileTag: '马丁',
      title: '马丁·路德·金纪念日 · 美股休市',
      timeDisplay: '2027/01/18 · NYSE / NASDAQ 休市',
      countdownHint: '美股全天休市',
      summary: '美国联邦法定假日，美股与美债现货市场全天休市。',
      usNote: '美股：长周末休市，留意周二开盘补涨/补跌跳空。',
      cryptoNote: '加密：现货 ETF 暂停申赎，流动性较平日偏低。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-02-15',
      date: '2027-02-15',
      isoTime: '2027-02-15T14:30:00Z',
      category: 'holiday_us',
      shortTag: '总统日',
      mobileTag: '总统日',
      title: '总统日 · 美股全天休市',
      timeDisplay: '2027/02/15 · NYSE / NASDAQ 休市',
      countdownHint: '美股全天休市',
      summary: '美国总统日法定休市，美股与美债暂停交易。',
      usNote: '美股：休市一天，期指提前收盘。',
      cryptoNote: '加密：美盘缺席期间谨防流动性不足引发的急跌急涨。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-03-26',
      date: '2027-03-26',
      isoTime: '2027-03-26T13:30:00Z',
      category: 'holiday_us',
      shortTag: '耶稣受难日',
      mobileTag: '受难日',
      title: '耶稣受难日 · 美股全天休市',
      timeDisplay: '2027/03/26 · NYSE / NASDAQ 休市',
      countdownHint: '欧美复活节长周末',
      summary: '欧美股市同步休市，跨市场流动性明显收缩。',
      usNote: '美股：休市一天，注意周四收盘前降低隔夜敞口。',
      cryptoNote: '加密：长周末期间成交偏淡，防范异常资金费率。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-05-31',
      date: '2027-05-31',
      isoTime: '2027-05-31T13:30:00Z',
      category: 'holiday_us',
      shortTag: '阵亡将士日',
      mobileTag: '阵亡日',
      title: '阵亡将士纪念日 · 美股全天休市',
      timeDisplay: '2027/05/31 · NYSE / NASDAQ 休市',
      countdownHint: '美股全天休市',
      summary: '美国传统夏季假期起点，美股全天休市。',
      usNote: '美股：休市一天，周二恢复正常交易。',
      cryptoNote: '加密：留意低流动性下的短线扫止损行情。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-06-18',
      date: '2027-06-18',
      isoTime: '2027-06-18T13:30:00Z',
      category: 'holiday_us',
      shortTag: '六月节',
      mobileTag: '六月节',
      title: '六月节补休 · 美股全天休市',
      timeDisplay: '2027/06/18 · NYSE / NASDAQ 休市',
      countdownHint: '美股休市 · 三天长周末',
      summary: '6 月 19 日为周六，美股提前至周五补休。',
      usNote: '美股：全天休市，四巫日交割节奏受假日影响提前。',
      cryptoNote: '加密：节假日美盘资金暂停流入，谨防窄幅震荡后突然变盘。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-07-05',
      date: '2027-07-05',
      isoTime: '2027-07-05T13:30:00Z',
      category: 'holiday_us',
      shortTag: '独立日',
      mobileTag: '独立日',
      title: '美国独立日补休 · 美股全天休市',
      timeDisplay: '2027/07/05 · NYSE / NASDAQ 休市',
      countdownHint: '美股全天休市',
      summary: '7 月 4 日为周日，美股周一补休一天。',
      usNote: '美股：全天休市，周二恢复交易。',
      cryptoNote: '加密：假期交易量偏淡，注意控制挂单滑点。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-09-06',
      date: '2027-09-06',
      isoTime: '2027-09-06T13:30:00Z',
      category: 'holiday_us',
      shortTag: '劳工节',
      mobileTag: '劳工节',
      title: '美国劳工节 · 美股全天休市',
      timeDisplay: '2027/09/06 · NYSE / NASDAQ 休市',
      countdownHint: '美股全天休市',
      summary: '夏季假期结束，劳工节后机构资金逐步回归。',
      usNote: '美股：全天休市，历史 9 月波动率往往高于夏季。',
      cryptoNote: '加密：关注节后 ETF 资金流向是否重新放大。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-11-25',
      date: '2027-11-25',
      isoTime: '2027-11-25T14:30:00Z',
      category: 'holiday_us',
      shortTag: '感恩节',
      mobileTag: '感恩节',
      title: '感恩节 · 美股全天休市',
      timeDisplay: '2027/11/25 · NYSE / NASDAQ 休市',
      countdownHint: '美股全天休市',
      summary: '美股休市且次日提前收盘，机构交易量显著回落。',
      usNote: '美股：无常规盘中交易。',
      cryptoNote: '加密：谨防节假日低流动性插针。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-11-26',
      date: '2027-11-26',
      isoTime: '2027-11-26T18:00:00Z',
      category: 'holiday_us',
      shortTag: '黑五半日',
      mobileTag: '黑五',
      title: '感恩节次日 · 美股提前收盘',
      timeDisplay: '2027/11/26 · ET 13:00 提前休市',
      countdownHint: 'ET 13:00 提前收盘',
      summary: '黑色星期五美股交易缩短至半天，尾盘流动性偏薄。',
      usNote: '美股：ET 13:00 收盘，慎用市价单。',
      cryptoNote: '加密：美盘成交清淡，留意大单异常波动。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
    {
      id: 'nyse-2027-12-24',
      date: '2027-12-24',
      isoTime: '2027-12-24T14:30:00Z',
      category: 'holiday_us',
      shortTag: '圣诞节',
      mobileTag: '圣诞',
      title: '圣诞节补休 · 美股全天休市',
      timeDisplay: '2027/12/24 · NYSE / NASDAQ 休市',
      countdownHint: '圣诞长周末休市',
      summary: '12 月 25 日为周六，美股提前至周五全天休市。',
      usNote: '美股：全天休市，ETF 申赎暂停。',
      cryptoNote: '加密：欧美机构缺席期间注意仓位防护。',
      source: 'official',
      sourceUrl: 'https://www.nyse.com/markets/hours-calendars',
    },
  ];
}

/**
 * China statutory market holidays for 2027 (A-share / Stock Connect; verified via Chinese lunar calendar).
 */
function getOfficialChinaMarketHolidays() {
  const cnyDays = ['2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11', '2027-02-12'];
  const laborDays = ['2027-05-03', '2027-05-04', '2027-05-05'];
  const nationalDays = ['2027-10-01', '2027-10-04', '2027-10-05', '2027-10-06', '2027-10-07'];

  const makeCnHoliday = (date, shortTag, mobileTag, title, summary) => ({
    id: `cn-holiday-${date}`,
    date,
    isoTime: `${date}T01:30:00Z`,
    category: 'holiday_cn',
    shortTag,
    mobileTag,
    title,
    timeDisplay: `${date.replace(/-/g, '/')} · A股休市 / 港股通暂停`,
    countdownHint: 'A股休市 · 留意中概与港股',
    summary,
    usNote: '港美股：美股正常交易，但南向/北向资金暂停，中概股成交可能偏淡。',
    cryptoNote: '加密：亚盘部分时段流动性偏低，留意节假日期间波动。',
    source: 'official',
    sourceUrl: 'https://www.gov.cn/',
  });

  return [
    makeCnHoliday(
      '2027-01-01',
      '元旦',
      '元旦',
      '元旦 · A股/港股休市',
      '新年法定假日，A 股与港股全天休市。'
    ),
    ...cnyDays.map((d) =>
      makeCnHoliday(
        d,
        '春节',
        '春节',
        '春节假期 · A股休市',
        '2027 年农历春节（正月初一 2/7）法定长假期间，A 股及陆港通暂停交易。'
      )
    ),
    makeCnHoliday(
      '2027-04-05',
      '清明节',
      '清明',
      '清明节 · A股/港股休市',
      '清明节法定假日，A 股与港股同步休市。'
    ),
    ...laborDays.map((d) =>
      makeCnHoliday(
        d,
        '劳动节',
        '五一',
        '劳动节假期 · A股休市',
        '五一劳动节法定假期，A 股休市，美股正常开盘。'
      )
    ),
    makeCnHoliday(
      '2027-06-09',
      '端午节',
      '端午',
      '端午节 · A股/港股休市',
      '2027 年端午节（农历五月初五），A 股与港股休市；同日夜间美股正常交易并迎来 FOMC 议息。'
    ),
    makeCnHoliday(
      '2027-09-15',
      '中秋节',
      '中秋',
      '中秋节 · A股休市',
      '2027 年中秋节（农历八月十五），A 股休市；同日夜间美股正常交易并迎来 FOMC 议息。'
    ),
    ...nationalDays.map((d) =>
      makeCnHoliday(
        d,
        '国庆节',
        '国庆',
        '国庆黄金周 · A股休市',
        '国庆节法定长假期间，A 股及南北向港股通暂停交易，关注假期港股与美股中概股表现。'
      )
    ),
  ];
}

/**
 * Fetch official FOMC meeting dates from federalreserve.gov (run monthly to avoid redundant scraping).
 */
async function fetchOfficialFomcEvents() {
  const url = 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm';
  const res = await fetch(url, { headers: { 'User-Agent': 'MacroPulse/1.0' } });
  if (!res.ok) throw new Error(`FOMC fetch failed: ${res.status}`);
  const html = await res.text();

  const events = [];
  const yearBlocks = html.split(/<div class="panel panel-default">/);
  for (const block of yearBlocks) {
    const ym = block.match(/(\d{4}) FOMC Meetings/);
    if (!ym) continue;
    const year = Number(ym[1]);
    if (year < 2026) continue;

    const rows = [
      ...block.matchAll(
        /fomc-meeting__month[^>]*><strong>([^<]+)<\/strong>[\s\S]*?fomc-meeting__date[^>]*>([^<]+)</g
      ),
    ];

    for (const row of rows) {
      const monthRaw = row[1].trim();
      const dateRaw = row[2].trim();
      const hasSep = dateRaw.includes('*');

      // Handle cross-month like "April/May" -> decision is on the 2nd month's date
      const monthParts = monthRaw.split('/');
      const decisionMonthName = monthParts[monthParts.length - 1].trim();
      const monthNum = MONTH_MAP[decisionMonthName];
      if (!monthNum) continue;

      // Extract decision day (second number in "8-9*" or "31-1")
      const dayMatches = dateRaw.match(/\d+/g);
      if (!dayMatches || dayMatches.length === 0) continue;
      const decisionDay = Number(dayMatches[dayMatches.length - 1]);

      const dateKey = `${year}-${pad2(monthNum)}-${pad2(decisionDay)}`;
      if (dateKey < MIN_DATE) continue;

      // Estimate UTC time: ET 14:00 (UTC 18:00 in DST Mar-Oct, UTC 19:00 in EST Nov-Feb)
      const isDst = monthNum >= 3 && monthNum <= 10;
      const isoTime = `${dateKey}T${isDst ? '18' : '19'}:00:00Z`;

      events.push({
        id: `fomc-${dateKey}`,
        date: dateKey,
        isoTime,
        category: 'fed',
        shortTag: hasSep ? 'FOMC 点阵图' : 'FOMC 议息',
        mobileTag: '议息',
        title: hasSep
          ? `美联储 ${monthNum}月 FOMC 利率决议与点阵图`
          : `美联储 ${monthNum}月 FOMC 利率决议`,
        timeDisplay: formatDualTime(isoTime, dateKey),
        countdownHint: hasSep ? 'ET 14:00 · 点阵图与降杠杆' : 'ET 14:00 · 建议提前降杠杆',
        priority: 'high',
        summary: hasSep
          ? '利率决议与季度经济预测（SEP/点阵图）同步公布，决议前 30 分钟流动性明显变薄。'
          : '美联储公布基准利率决议与货币政策声明，美联储主席半小时后召开新闻发布会。',
        usNote: '美股：纳斯达克与罗素 2000 对利率措辞高度敏感，避免决议前追高。',
        cryptoNote: '加密：BTC/ETH 合约建议提前降至 3x 以下，防范发布会双向插针。',
        checklist: {
          risk: '风控要点：ET 13:30 后盘口深度下降，建议提前降低杠杆并暂停窄幅网格。',
          insight: hasSep
            ? '观察重点：对比点阵图利率中位数与市场预期差，谨防冲高回落。'
            : '观察重点：留意声明措辞对通胀粘性与就业降温的侧重变化。',
        },
        historySeries: 'fomc',
        source: 'official',
        sourceUrl: url,
      });
    }
  }
  return events;
}

function calcHistoricalAvgBtcMove(historySeries, seriesKey) {
  const records = historySeries?.[seriesKey]?.records || [];
  const nums = records
    .map((r) => parseFloat(String(r.btc || '').replace('%', '')))
    .filter((n) => !Number.isNaN(n))
    .map((n) => Math.abs(n));
  if (nums.length === 0) return '—';
  const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
  return `±${avg.toFixed(1)}%`;
}

/**
 * Group & normalize ForexFactory USD high-impact events so simultaneous sub-events
 * (e.g. 4 CPI prints or 4 FOMC sub-items) become ONE clean trader catalyst per day.
 */
async function fetchForexFactoryEvents(historySeries) {
  const url = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
  const res = await fetch(url, { headers: { 'User-Agent': 'MacroPulse/1.0' } });
  if (!res.ok) throw new Error(`FF fetch failed: ${res.status}`);
  const raw = await res.json();

  const relevantItems = raw.filter(
    (item) =>
      (item.country === 'USD' && (item.impact === 'High' || item.impact === 'Holiday')) ||
      (item.country === 'CNY' && item.impact === 'High')
  );

  // Group by (country + date + catalystBucket)
  const buckets = new Map();

  for (const item of relevantItems) {
    const dt = new Date(item.date);
    const tz = item.country === 'CNY' ? 'Asia/Shanghai' : 'America/New_York';
    const localDate = formatDateInTZ(dt, tz);
    if (localDate < MIN_DATE) continue;

    const titleLower = item.title.toLowerCase();
    let bucketKey = `macro-${titleLower.replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`;
    let kind = 'other';

    if (item.country === 'CNY') {
      if (titleLower.includes('pmi')) {
        bucketKey = 'cn-pmi';
        kind = 'cn-pmi';
      } else if (titleLower.includes('cpi')) {
        bucketKey = 'cn-cpi';
        kind = 'cn-cpi';
      } else if (titleLower.includes('gdp')) {
        bucketKey = 'cn-gdp';
        kind = 'cn-gdp';
      } else if (titleLower.includes('loan prime rate') || titleLower.includes('lpr')) {
        bucketKey = 'cn-lpr';
        kind = 'cn-lpr';
      } else if (titleLower.includes('trade balance')) {
        bucketKey = 'cn-trade';
        kind = 'cn-trade';
      } else if (titleLower.includes('industrial production') || titleLower.includes('retail sales')) {
        bucketKey = 'cn-activity';
        kind = 'cn-activity';
      } else {
        bucketKey = `cn-${titleLower.replace(/[^a-z0-9]+/g, '-').slice(0, 20)}`;
        kind = 'cn-other';
      }
    } else if (
      titleLower.includes('federal funds rate') ||
      titleLower.includes('fomc statement') ||
      titleLower.includes('fomc press conference') ||
      titleLower.includes('fomc economic projections')
    ) {
      bucketKey = 'fomc';
      kind = 'fomc';
    } else if (titleLower.includes('cpi')) {
      bucketKey = 'cpi';
      kind = 'cpi';
    } else if (
      titleLower.includes('non-farm employment') ||
      titleLower.includes('unemployment rate') ||
      titleLower.includes('average hourly earnings')
    ) {
      bucketKey = 'nfp';
      kind = 'nfp';
    } else if (titleLower.includes('core pce') || titleLower.includes('pce price')) {
      bucketKey = 'pce';
      kind = 'pce';
    } else if (titleLower.includes('gdp')) {
      bucketKey = 'gdp';
      kind = 'gdp';
    } else if (titleLower.includes('retail sales')) {
      bucketKey = 'retail';
      kind = 'retail';
    } else if (titleLower.includes('ppi')) {
      bucketKey = 'ppi';
      kind = 'ppi';
    } else if (titleLower.includes('unemployment claims')) {
      bucketKey = 'claims';
      kind = 'claims';
    } else if (item.impact === 'Holiday') {
      bucketKey = 'holiday';
      kind = 'holiday';
    }

    const mapKey = `${item.country}::${localDate}::${bucketKey}`;
    if (!buckets.has(mapKey)) {
      buckets.set(mapKey, { country: item.country, date: localDate, kind, items: [] });
    }
    buckets.get(mapKey).items.push(item);
  }

  const normalized = [];

  for (const group of buckets.values()) {
    const { date, kind, items } = group;
    const primaryItem =
      items.find((i) => i.forecast || i.previous) || items[0];
    const isoTime = new Date(primaryItem.date).toISOString();
    const timeDisplay = formatDualTime(isoTime, date);
    const monthNum = Number(date.split('-')[1]);

    if (kind === 'fomc') {
      const rateItem = items.find((i) => i.title.toLowerCase().includes('federal funds rate')) || primaryItem;
      const hasSep = items.some((i) => i.title.toLowerCase().includes('projections'));
      const metrics = [];
      if (rateItem.previous) metrics.push({ label: '前值利率', value: rateItem.previous, tone: 'neutral' });
      if (rateItem.forecast) metrics.push({ label: '市场预期', value: rateItem.forecast, tone: 'primary' });
      metrics.push({
        label: '历史BTC均幅',
        value: calcHistoricalAvgBtcMove(historySeries, 'fomc'),
        tone: 'error',
      });

      normalized.push({
        id: `fomc-${date}`,
        date,
        isoTime,
        category: 'fed',
        shortTag: hasSep ? 'FOMC 点阵图' : 'FOMC 议息',
        mobileTag: '议息',
        title: hasSep ? `美联储 FOMC 利率决议与点阵图` : `美联储 FOMC 利率决议`,
        timeDisplay,
        countdownHint: 'ET 14:00 · 建议提前降杠杆',
        priority: 'high',
        summary: `市场聚焦联邦基金利率（前值 ${rateItem.previous || '—'}，预期 ${rateItem.forecast || '—'}），决议前 30 分钟流动性明显变薄。`,
        usNote: '美股：纳斯达克与罗素 2000 对点阵图及发布会措辞高度敏感，避免追高。',
        cryptoNote: '加密：BTC/ETH 合约建议提前降至 3x 以下，防范发布会双向插针。',
        checklist: {
          risk: '风控要点：ET 13:30 后盘口深度下降，建议提前将合约杠杆降至 3x 以下并暂停窄幅网格。',
          insight: '观察重点：对比点阵图路径与市场定价差，留意新闻发布会前后的反转脉冲。',
        },
        metrics,
        historySeries: 'fomc',
        source: 'forexfactory',
        sourceUrl: 'https://www.forexfactory.com/calendar',
      });
    } else if (kind === 'cpi') {
      const coreYoy = items.find((i) => i.title.toLowerCase().includes('core cpi y/y'));
      const headlineYoy = items.find((i) => i.title.toLowerCase() === 'cpi y/y');
      const ref = coreYoy || headlineYoy || primaryItem;
      const metrics = [];
      if (ref.previous) metrics.push({ label: '前值 CPI', value: ref.previous, tone: 'neutral' });
      if (ref.forecast) metrics.push({ label: '市场预期', value: ref.forecast, tone: 'primary' });
      metrics.push({
        label: '历史BTC均幅',
        value: calcHistoricalAvgBtcMove(historySeries, 'cpi'),
        tone: 'error',
      });

      normalized.push({
        id: `cpi-${date}`,
        date,
        isoTime,
        category: 'macro',
        shortTag: `${monthNum}月 CPI`,
        mobileTag: 'CPI',
        title: `美国 CPI 通胀数据公布`,
        timeDisplay,
        countdownHint: 'ET 08:30 · 谨防盘前插针',
        priority: 'high',
        summary: `核心 CPI 与整体 CPI 同步公布（${ref.title} 前值 ${ref.previous || '—'}，预期 ${ref.forecast || '—'}），直接定价利率预期。`,
        usNote: '美股：若核心 CPI 高于预期，长端美债收益率上行，成长股易承压。',
        cryptoNote: '加密：公布前 1 小时建议撤离窄幅网格与高倍多空单。',
        checklist: {
          risk: '风控要点：ET 08:30 公布瞬间点差扩大，避免挂市价止损单被扫损。',
          insight: '观察重点：重点看核心服务项与核心 CPI 环比，而非仅看 headline 同比。',
        },
        metrics,
        historySeries: 'cpi',
        source: 'forexfactory',
        sourceUrl: 'https://www.forexfactory.com/calendar',
      });
    } else if (kind === 'nfp') {
      const nfpItem = items.find((i) => i.title.toLowerCase().includes('non-farm')) || primaryItem;
      const metrics = [];
      if (nfpItem.previous) metrics.push({ label: '前值非农', value: nfpItem.previous, tone: 'neutral' });
      if (nfpItem.forecast) metrics.push({ label: '市场预期', value: nfpItem.forecast, tone: 'primary' });
      metrics.push({
        label: '历史BTC均幅',
        value: calcHistoricalAvgBtcMove(historySeries, 'nfp'),
        tone: 'error',
      });

      normalized.push({
        id: `nfp-${date}`,
        date,
        isoTime,
        category: 'macro',
        shortTag: '非农就业',
        mobileTag: '非农',
        title: '美国非农就业与失业率报告',
        timeDisplay,
        countdownHint: 'ET 08:30 · 就业报告',
        priority: 'high',
        summary: `非农就业人数（前值 ${nfpItem.previous || '—'}，预期 ${nfpItem.forecast || '—'}）与失业率公布，牵动美联储政策路径。`,
        usNote: '美股：关注标普 500 期货盘前瞬间定价与薪资增速分项。',
        cryptoNote: '加密：BTC 常在数据公布后 15 分钟内出现假突破，等待结构企稳。',
        metrics,
        historySeries: 'nfp',
        source: 'forexfactory',
        sourceUrl: 'https://www.forexfactory.com/calendar',
      });
    } else if (kind === 'holiday') {
      // Handled authoritatively by NYSE official holiday table
      continue;
    } else if (kind.startsWith('cn-')) {
      const cnMap = {
        'cn-pmi': { shortTag: '中国 PMI', mobileTag: 'PMI', title: '中国制造业 / 非制造业 PMI' },
        'cn-cpi': { shortTag: '中国 CPI', mobileTag: '中CPI', title: '中国 CPI / PPI 通胀数据' },
        'cn-gdp': { shortTag: '中国 GDP', mobileTag: '中GDP', title: '中国季度 GDP 增速公布' },
        'cn-lpr': { shortTag: '中国 LPR', mobileTag: 'LPR', title: '中国央行 LPR 贷款市场报价利率' },
        'cn-trade': { shortTag: '中国贸易帐', mobileTag: '贸易', title: '中国进出口贸易帐数据' },
        'cn-activity': { shortTag: '中国经济月报', mobileTag: '中宏观', title: '中国工业增加值与社零消费数据' },
        'cn-other': { shortTag: '中国宏观', mobileTag: '中宏观', title: `中国 ${primaryItem.title}` },
      };
      const meta = cnMap[kind] || cnMap['cn-other'];
      const metrics = [];
      if (primaryItem.previous) metrics.push({ label: '前值', value: primaryItem.previous, tone: 'neutral' });
      if (primaryItem.forecast) metrics.push({ label: '市场预期', value: primaryItem.forecast, tone: 'primary' });
      metrics.push({ label: '市场影响', value: '中概/商品', tone: 'error' });

      normalized.push({
        id: `ff-cn-${date}-${kind}`,
        date,
        isoTime,
        category: 'macro',
        shortTag: meta.shortTag,
        mobileTag: meta.mobileTag,
        title: meta.title,
        timeDisplay,
        countdownHint: '中国高权重宏观数据',
        priority: kind === 'cn-gdp' || kind === 'cn-pmi' || kind === 'cn-lpr' ? 'high' : 'normal',
        summary: `${primaryItem.title}（前值 ${primaryItem.previous || '—'}，预期 ${primaryItem.forecast || '—'}），牵动中概股、恒生科技与大宗商品风险偏好。`,
        usNote: '港美股：留意恒生科技、中概互联及铜/原油等中国需求敏感资产。',
        cryptoNote: '加密：亚盘流动性时段易受离岸人民币与风险偏好共振影响。',
        metrics,
        source: 'forexfactory',
        sourceUrl: 'https://www.forexfactory.com/calendar',
      });
    } else {
      const labelMap = {
        pce: { shortTag: '核心 PCE', mobileTag: 'PCE', title: '美国核心 PCE 物价指数' },
        gdp: { shortTag: '美国 GDP', mobileTag: 'GDP', title: '美国季度 GDP 数据' },
        retail: { shortTag: '零售销售', mobileTag: '零售', title: '美国零售销售月率' },
        ppi: { shortTag: '美国 PPI', mobileTag: 'PPI', title: '美国生产者物价指数 PPI' },
        claims: { shortTag: '初请失业', mobileTag: '初请', title: '美国当周初请失业金人数' },
        other: {
          shortTag: primaryItem.title.slice(0, 10),
          mobileTag: '宏观',
          title: `美国 ${primaryItem.title}`,
        },
      };
      const meta = labelMap[kind] || labelMap.other;
      const metrics = [];
      if (primaryItem.previous) metrics.push({ label: '前值', value: primaryItem.previous, tone: 'neutral' });
      if (primaryItem.forecast) metrics.push({ label: '市场预期', value: primaryItem.forecast, tone: 'primary' });
      if (metrics.length > 0) metrics.push({ label: '影响级别', value: '高权重', tone: 'error' });

      normalized.push({
        id: `ff-${date}-${kind}`,
        date,
        isoTime,
        category: 'macro',
        shortTag: meta.shortTag,
        mobileTag: meta.mobileTag,
        title: meta.title,
        timeDisplay,
        countdownHint: '高权重宏观数据公布',
        priority: kind === 'pce' || kind === 'gdp' ? 'high' : 'normal',
        summary: `${primaryItem.title}（前值 ${primaryItem.previous || '—'}，预期 ${primaryItem.forecast || '—'}），高影响美元宏观指标。`,
        usNote: '美股：数据公布瞬间股指期货与美债收益率易快速重定价。',
        cryptoNote: '加密：留意数据公布前后 15 分钟的流动性波动。',
        metrics: metrics.length > 0 ? metrics : undefined,
        source: 'forexfactory',
        sourceUrl: 'https://www.forexfactory.com/calendar',
      });
    }
  }

  return normalized;
}

/**
 * Fetch upcoming earnings dates for the curated US & China mega-cap watchlist
 * via a single TradingView Global Scanner POST request (zero API key, cached weekly).
 */
async function fetchWatchlistEarnings() {
  const watchlist = readJson(watchlistPath, []);
  if (!Array.isArray(watchlist) || watchlist.length === 0) return [];

  const byTvSymbol = new Map(watchlist.map((w) => [w.tvSymbol, w]));
  const res = await fetch('https://scanner.tradingview.com/global/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify({
      symbols: { tickers: watchlist.map((w) => w.tvSymbol) },
      columns: [
        'name',
        'description',
        'earnings_release_next_date',
        'earnings_per_share_forecast_next_fq',
        'earnings_per_share_fq',
      ],
    }),
  });
  if (!res.ok) throw new Error(`TradingView earnings fetch failed: ${res.status}`);
  const json = await res.json();

  const events = [];
  for (const row of json.data || []) {
    const meta = byTvSymbol.get(row.s);
    if (!meta) continue;
    const [, , nextTs, epsEst, epsLast] = row.d || [];
    if (!nextTs) continue;

    const dt = new Date(nextTs * 1000);
    const tz = meta.market === 'cn' && meta.currency === 'HKD' ? 'Asia/Shanghai' : 'America/New_York';
    const dateKey = formatDateInTZ(dt, tz);
    if (dateKey < MIN_DATE) continue;

    // Default US earnings to ET 16:05 (after close) and HK earnings to Beijing 17:00
    const isoTime =
      meta.currency === 'HKD' ? `${dateKey}T09:00:00Z` : `${dateKey}T21:05:00Z`;
    const timeDisplay =
      meta.currency === 'HKD'
        ? `${dateKey.replace(/-/g, '/')} · 港股盘后预计公布`
        : `${dateKey.replace(/-/g, '/')} · 美股盘前/盘后财报`;

    const curPrefix = meta.currency === 'HKD' ? 'HK$' : '$';
    const metrics = [];
    if (typeof epsLast === 'number') {
      metrics.push({ label: '上季 EPS', value: `${curPrefix}${epsLast.toFixed(2)}`, tone: 'neutral' });
    }
    if (typeof epsEst === 'number') {
      metrics.push({ label: '预期 EPS', value: `${curPrefix}${epsEst.toFixed(2)}`, tone: 'primary' });
    }
    metrics.push({
      label: '所属市场',
      value: meta.market === 'cn' ? '中概/港股' : '美股权重',
      tone: 'error',
    });

    const slug = meta.symbol.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    events.push({
      id: `earn-${dateKey}-${slug}`,
      date: dateKey,
      isoTime,
      category: 'earnings',
      shortTag: meta.shortTag,
      mobileTag: meta.mobileTag,
      title: `${meta.name} 季度财报公布`,
      timeDisplay,
      countdownHint: `${meta.market === 'cn' ? '中概权重' : '美股权重'} · 留意业绩指引`,
      priority: meta.priority || 'normal',
      summary: meta.sectorNote,
      usNote:
        meta.market === 'cn'
          ? '港美股：关注中概互联 ETF（KWEB）与恒生科技板块联动。'
          : '美股：关注财报电话会指引对纳斯达克与同板块龙头的外溢效应。',
      cryptoNote:
        meta.symbol === 'NVDA' || meta.symbol === 'COIN' || meta.symbol === 'MSTR' || meta.symbol === 'TSM'
          ? '加密：该标的与风险偏好 / AI 叙事 / BTC 代理情绪高度联动，注意盘后波动。'
          : '加密：大盘风险偏好若因财报大幅波动，留意 BTC 与纳指短线相关性。',
      metrics,
      source: 'tradingview',
      sourceUrl: `https://www.tradingview.com/symbols/${meta.tvSymbol.replace(':', '-')}/financials-earnings/`,
    });
  }
  return events;
}

/**
 * Fetch official Federal Funds Target Range upper limit from FRED public CSV
 * to label an FOMC decision accurately ("加25bp" / "降25bp" / "维持 X.XX%").
 */
async function fetchFredFomcDecision(dateKey) {
  try {
    const startKey = shiftDays(dateKey, -7);
    const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=DFEDTARU&cosd=${startKey}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'MacroPulse/1.0' } });
    if (!res.ok) return null;
    const csv = await res.text();
    const map = new Map();
    for (const line of csv.trim().split('\n').slice(1)) {
      const [d, v] = line.split(',');
      if (v && v !== '.') map.set(d, Number(v));
    }
    const prevKey = shiftDays(dateKey, -1);
    const nextKey = shiftDays(dateKey, 1);
    const before = map.get(prevKey) ?? map.get(dateKey);
    const after = map.get(nextKey) ?? map.get(dateKey);
    if (before == null || after == null) return null;
    const diffBp = Math.round((after - before) * 100);
    if (diffBp > 0) return { label: `加${diffBp}bp`, changed: true };
    if (diffBp < 0) return { label: `降${Math.abs(diffBp)}bp`, changed: true };
    return { label: `维持 ${after.toFixed(2)}%`, changed: false };
  } catch (err) {
    console.warn('[sync-standard] FRED rate fetch skipped:', err.message);
    return null;
  }
}

/**
 * Fetch real daily return (%) for BTC (Binance Vision) and SPX (Yahoo Finance) for a given dateKey.
 */
async function fetchDailyVolatility(dateKey) {
  let btcPct = null;
  let spxPct = null;

  try {
    const startMs = Date.parse(`${dateKey}T00:00:00Z`);
    const endMs = startMs + 24 * 3600 * 1000;
    const btcUrl = `https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1d&startTime=${startMs}&endTime=${endMs}&limit=1`;
    const res = await fetch(btcUrl);
    if (res.ok) {
      const klines = await res.json();
      if (Array.isArray(klines) && klines.length > 0) {
        const open = Number(klines[0][1]);
        const close = Number(klines[0][4]);
        if (open > 0) {
          const pct = ((close - open) / open) * 100;
          btcPct = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
        }
      }
    }
  } catch (err) {
    console.warn('[sync-standard] BTC kline fetch skipped:', err.message);
  }

  try {
    const yfUrl = 'https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?interval=1d&range=10d';
    const res = await fetch(yfUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.ok) {
      const json = await res.json();
      const result = json?.chart?.result?.[0];
      const timestamps = result?.timestamp || [];
      const closes = result?.indicators?.quote?.[0]?.close || [];
      for (let i = 1; i < timestamps.length; i++) {
        const dKey = formatDateInTZ(new Date(timestamps[i] * 1000), 'America/New_York');
        if (dKey === dateKey && closes[i] != null && closes[i - 1] != null) {
          const pct = ((closes[i] - closes[i - 1]) / closes[i - 1]) * 100;
          spxPct = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
          break;
        }
      }
    }
  } catch (err) {
    console.warn('[sync-standard] Yahoo SPX fetch skipped:', err.message);
  }

  return { spxPct, btcPct };
}

function resolveMarketSession(dateKey, dayEvents) {
  if (isWeekend(dateKey)) {
    return {
      usMarketStatus: 'weekend',
      usMarketLabel: '周末休市',
      cryptoStatus: '24H 正常交易',
    };
  }
  const usHolidayEvent = dayEvents.find((ev) => ev.category === 'holiday_us');
  if (usHolidayEvent) {
    const isHalfDay = usHolidayEvent.shortTag.includes('半日') || usHolidayEvent.title.includes('提前收盘');
    return {
      usMarketStatus: isHalfDay ? 'early-close' : 'closed',
      usMarketLabel: isHalfDay ? '美股提前收盘 (ET 13:00)' : '美股全天休市',
      cryptoStatus: '24H 交易 · 假期低流动',
    };
  }
  const cnHolidayEvent = dayEvents.find((ev) => ev.category === 'holiday_cn');
  if (cnHolidayEvent) {
    return {
      usMarketStatus: 'open',
      usMarketLabel: '美股正常 · A股休市',
      cryptoStatus: '24H 正常交易',
    };
  }
  return {
    usMarketStatus: 'open',
    usMarketLabel: '美股正常开盘',
    cryptoStatus: '24H 正常交易',
  };
}

function mergeEventsById(existing, incoming) {
  const map = new Map();
  for (const ev of existing) {
    if (ev.date >= MIN_DATE) map.set(ev.id, ev);
  }
  for (const ev of incoming) {
    if (ev.date < MIN_DATE) continue;
    const prev = map.get(ev.id);
    // Preserve rich fields like metrics if incoming omits them
    map.set(ev.id, prev ? { ...prev, ...ev, metrics: ev.metrics || prev.metrics } : ev);
  }
  return Array.from(map.values()).sort((a, b) =>
    a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)
  );
}

async function main() {
  const args = process.argv.slice(2);
  const forceOfficial = args.includes('--force-official');
  const forceFF = args.includes('--force-ff');
  const forceEarnings = args.includes('--force-earnings');
  const forceRules = args.includes('--force-rules');
  const dateArg = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));

  const todayKey = dateArg || formatDateInTZ(new Date(), 'Asia/Shanghai');
  const yesterdayKey = shiftDays(todayKey, -1);
  const currentMonth = todayKey.slice(0, 7);
  const currentWeek = getIsoWeekKey(todayKey);
  const currentQuarter = getQuarterKey(todayKey);

  const state = readJson(statePath, {
    lastStandardSyncDate: null,
    lastFomcSyncMonth: null,
    lastFFSyncAt: null,
    lastEarningsSyncWeek: null,
    lastRulesSyncQuarter: null,
    backfilledDates: [],
  });

  const standardData = readJson(standardEventsPath, {
    version: '2026.12',
    updatedAt: todayKey,
    historySeries: {
      fomc: {
        title: '历史议息日 24h 波动',
        compactTitle: '近期 FOMC 24h 历史波动',
        filterLabel: '利率变动',
        records: [],
      },
      cpi: {
        title: '历史 CPI 公布日 24h 波动',
        compactTitle: '近期 CPI 24h 历史波动',
        filterLabel: '标普收涨',
        records: [],
      },
      nfp: {
        title: '历史非农日 24h 波动',
        compactTitle: '近期非农 24h 历史波动',
        filterLabel: '标普收涨',
        records: [],
      },
    },
    events: [],
  });

  let mergedEvents = standardData.events.filter((ev) => ev.date >= MIN_DATE);

  // 0. Quarterly pure-rule schedules (holidays + US Quadruple Witching + Crypto Quarterly Expiry)
  if (forceRules || state.lastRulesSyncQuarter !== currentQuarter) {
    const usHolidays = getOfficialUSMarketHolidays();
    const cnHolidays = getOfficialChinaMarketHolidays();
    const usHolidayDateSet = new Set(usHolidays.map((h) => h.date));
    const baseYear = Number(todayKey.slice(0, 4));
    const expiries = generateQuarterlyExpiries([baseYear, baseYear + 1], usHolidayDateSet);
    mergedEvents = mergeEventsById(mergedEvents, [...usHolidays, ...cnHolidays, ...expiries]);
    state.lastRulesSyncQuarter = currentQuarter;
    console.log(
      `[sync-standard] Synced quarterly calendar rules for ${currentQuarter} (${expiries.length} expiries).`
    );
  } else {
    console.log(`[sync-standard] Skipping quarterly rules (already synced in ${currentQuarter}).`);
  }

  // 1. Official FOMC schedule: only scrape once per month (or when forced)
  if (forceOfficial || state.lastFomcSyncMonth !== currentMonth) {
    try {
      const fomcEvents = await fetchOfficialFomcEvents();
      mergedEvents = mergeEventsById(mergedEvents, fomcEvents);
      state.lastFomcSyncMonth = currentMonth;
      console.log(`[sync-standard] Synced ${fomcEvents.length} official FOMC dates from federalreserve.gov.`);
    } catch (err) {
      console.warn('[sync-standard] Official FOMC sync failed (keeping cached):', err.message);
    }
  } else {
    console.log(`[sync-standard] Skipping FOMC scrape (already synced in ${currentMonth}).`);
  }

  // 2. ForexFactory this-week high-impact USD events (6h cooldown to avoid 429 & duplicate scans)
  const sixHoursMs = 6 * 60 * 60 * 1000;
  const ffCooldownActive =
    !forceFF && state.lastFFSyncAt && Date.now() - Date.parse(state.lastFFSyncAt) < sixHoursMs;
  if (ffCooldownActive) {
    console.log(`[sync-standard] Skipping ForexFactory (synced within 6h at ${state.lastFFSyncAt}).`);
  } else {
    try {
      const ffEvents = await fetchForexFactoryEvents(standardData.historySeries);
      mergedEvents = mergeEventsById(mergedEvents, ffEvents);
      state.lastFFSyncAt = new Date().toISOString();
      console.log(`[sync-standard] Merged ${ffEvents.length} grouped USD catalysts from ForexFactory.`);
    } catch (err) {
      console.warn('[sync-standard] ForexFactory sync failed (keeping cached):', err.message);
    }
  }

  // 2b. Curated US & China mega-cap earnings (cached weekly to avoid duplicate scans)
  if (forceEarnings || state.lastEarningsSyncWeek !== currentWeek) {
    try {
      const earningsEvents = await fetchWatchlistEarnings();
      mergedEvents = mergeEventsById(mergedEvents, earningsEvents);
      state.lastEarningsSyncWeek = currentWeek;
      console.log(`[sync-standard] Synced ${earningsEvents.length} watchlist earnings dates from TradingView.`);
    } catch (err) {
      console.warn('[sync-standard] Watchlist earnings sync failed (keeping cached):', err.message);
    }
  } else {
    console.log(`[sync-standard] Skipping watchlist earnings sync (already synced in ${currentWeek}).`);
  }

  // 3. Backfill D-1 real market volatility (skip if already backfilled)
  let yesterdayVol = { spxPct: null, btcPct: null };
  const alreadyBackfilled = state.backfilledDates.includes(yesterdayKey);
  if (!alreadyBackfilled) {
    yesterdayVol = await fetchDailyVolatility(yesterdayKey);
    if (yesterdayVol.btcPct || yesterdayVol.spxPct) {
      state.backfilledDates = [...state.backfilledDates.slice(-60), yesterdayKey];

      // If yesterday had an FOMC/CPI/NFP event, prepend real 24h return into historySeries
      const yEvents = mergedEvents.filter((ev) => ev.date === yesterdayKey && ev.historySeries);
      for (const ev of yEvents) {
        const series = standardData.historySeries[ev.historySeries];
        const shortDate = yesterdayKey.slice(2).replace(/-/g, '/');
        if (series && !series.records.some((r) => r.date === shortDate)) {
          const spxStr = yesterdayVol.spxPct || '—';
          const btcStr = yesterdayVol.btcPct || '—';
          const positive = spxStr !== '—' ? !spxStr.startsWith('-') : !btcStr.startsWith('-');
          let outcome = '实盘回填';
          let type = positive ? 'primary' : 'secondary';

          if (ev.historySeries === 'fomc') {
            const fredDecision = await fetchFredFomcDecision(yesterdayKey);
            if (fredDecision) {
              outcome = fredDecision.label;
              type = fredDecision.changed ? 'primary' : 'secondary';
            }
          }

          series.records.unshift({
            date: shortDate,
            outcome,
            type,
            spx: spxStr,
            btc: btcStr,
            positive,
          });
          series.records = series.records.slice(0, 8);
        }
      }
      console.log(
        `[sync-standard] Backfilled ${yesterdayKey} volatility: SPX=${yesterdayVol.spxPct || 'N/A'}, BTC=${yesterdayVol.btcPct || 'N/A'}`
      );
    }
  } else {
    const existingSnap = readJson(snapshotPath, null);
    if (existingSnap?.yesterday?.date === yesterdayKey) {
      yesterdayVol = {
        spxPct: existingSnap.yesterday.spxChange || null,
        btcPct: existingSnap.yesterday.btcChange || null,
      };
    }
    console.log(`[sync-standard] Skipping D-1 volatility backfill (${yesterdayKey} already cached).`);
  }

  standardData.updatedAt = todayKey;
  standardData.events = mergedEvents;
  writeJson(standardEventsPath, standardData);

  // Combine standard + agent events for daily D / D-1 snapshot
  const agentData = readJson(agentEventsPath, { events: [] });
  const combinedEvents = [...mergedEvents, ...(agentData.events || [])];

  const buildDay = (dateKey, label, vol = null) => {
    const dayEvents = combinedEvents.filter((ev) => ev.date === dateKey);
    const session = resolveMarketSession(dateKey, dayEvents);
    return {
      date: dateKey,
      label,
      weekday: getWeekdayLabel(dateKey),
      ...session,
      spxChange: vol?.spxPct || null,
      btcChange: vol?.btcPct || null,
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
  };

  const snapshot = {
    generatedAt: new Date().toISOString(),
    timezone: 'Asia/Shanghai',
    today: buildDay(todayKey, '当日'),
    yesterday: buildDay(yesterdayKey, '前一日', yesterdayVol),
  };

  writeJson(snapshotPath, snapshot);

  state.lastStandardSyncDate = todayKey;
  writeJson(statePath, state);
}

main().catch((err) => {
  console.error('[sync-standard] Fatal error:', err);
  process.exit(1);
});
