# MacroPulse 交易日历

基于 MacroPulse（Botanical Mint Studio + Crisp Precision Grid）设计语言的响应式美股与加密货币宏观交易日历。

- **在线地址**：`https://calendar.jjylab.com`（GitHub Pages 托管）
- **数据范围**：2026 年 12 月起（覆盖 FOMC 议息、CPI、非农就业、美股休市与美国政治/加密监管事件）
- **工作日定时同步**：GitHub Actions 每周一至周五自动运行 `scripts/sync-daily-events.mjs`，生成当日（D）与前一日（D-1）的交易日状态与事件快照并自动重新部署。

## 本地开发

```bash
npm install
npm run dev
```

## 手动生成当日 / 前一日快照

```bash
npm run sync:daily
# 或指定日期（Asia/Shanghai）
node scripts/sync-daily-events.mjs 2026-12-09
```

## 域名绑定（jjylab.com 子域名）

当前 `public/CNAME` 已配置为 `calendar.jjylab.com`。在你的域名 DNS 服务商（如 Cloudflare）添加一条记录即可生效：

| 类型 | 名称 | 目标 |
| --- | --- | --- |
| `CNAME` | `calendar` | `jjyr.github.io` |
