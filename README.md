# MacroPulse 交易日历

基于 MacroPulse（Botanical Mint Studio + Crisp Precision Grid）设计语言的响应式美股与加密货币宏观交易日历。

- **在线地址**：`https://calendar.jjylab.com`（GitHub Pages 静态托管，`git push` 自动部署）
- **数据范围**：2026 年 12 月起
- **本地双轨数据维护（零额外 API Key）**：
  1. **标准数据抓取（`npm run sync:standard`）**：自动抓取美联储官方 FOMC 日程、ForexFactory 本周高影响 USD 宏观数据、NYSE 休市表，以及 Binance Vision + Yahoo Finance 的前一日（D-1）BTC / 标普 500 实际涨跌幅；通过 `src/data/sync-state.json` 记录冷却与水位，避免重复扫描。
  2. **Agent 重大事件（`src/data/agent-events.json`）**：由本地 Agent（如 agy）按需或定期搜索美国政治、关税、加密监管等非标重大事件并去重写入。

## 本地开发与同步

```bash
npm install
npm run dev

# 增量同步标准数据 + 生成当日/前一日快照（内置防重复冷却）
npm run sync:standard

# 强制刷新美联储官方全年 FOMC 日程
npm run sync:official
```

## 域名绑定（jjylab.com 子域名）

`public/CNAME` 已配置为 `calendar.jjylab.com`。在域名 DNS 添加以下记录即可生效：

| 类型 | 名称 | 目标 |
| --- | --- | --- |
| `CNAME` | `calendar` | `jjyr.github.io` |
