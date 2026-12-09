import { useEffect, useState } from 'react';

interface SubscribeModalProps {
  onClose: () => void;
}

export function SubscribeModal({ onClose }: SubscribeModalProps) {
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://calendar.jjylab.com';
  const httpsUrl = `${origin}/calendar.ics`;
  const webcalUrl = httpsUrl.replace(/^https?:\/\//, 'webcal://');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(httpsUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: ignore
    }
  };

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
        aria-labelledby="subscribe-modal-title"
        className="animate-surface-enter w-full max-w-[440px] bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-lg my-auto"
      >
        <header className="flex items-start justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <span className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-0.5 rounded-full bg-primary-container text-on-primary-container">
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
              <span className="font-body text-label-lg">自动更新订阅</span>
            </span>
            <h2 id="subscribe-modal-title" className="font-headline text-headline-md text-on-surface">
              订阅 MacroPulse 交易日历
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              订阅后，系统日历会自动同步最新 FOMC、宏观数据、中美财报与政策变动（含盘前 1 小时提醒）。
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭弹窗"
            className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        {/* Subscription URL Box */}
        <section className="flex flex-col gap-gutter-xs">
          <span className="font-body text-label-sm text-on-surface-variant">日历订阅地址（ICS / Webcal）</span>
          <div className="flex items-center gap-gutter-xs bg-surface-container-low border border-outline-variant rounded p-gutter-sm">
            <code className="flex-1 font-mono text-mono-sm text-on-surface truncate select-all">
              {httpsUrl}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded-sm bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container transition-colors duration-state-change ease-state-change shrink-0"
            >
              <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">
                {copied ? 'check' : 'content_copy'}
              </span>
              <span className="font-body text-label-sm">{copied ? '已复制' : '复制'}</span>
            </button>
          </div>
        </section>

        {/* Platform Tips */}
        <section className="bg-surface-container-low rounded p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-start gap-gutter-sm">
            <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true">
              laptop_mac
            </span>
            <p className="font-body text-body-sm text-on-surface">
              <strong>Apple 日历（macOS / iOS）</strong>：点击下方「一键订阅」即可直接拉起系统日历订阅并自动刷新。
            </p>
          </div>
          <div className="flex items-start gap-gutter-sm">
            <span className="material-symbols-outlined text-[18px] text-secondary shrink-0 mt-0.5" aria-hidden="true">
              calendar_month
            </span>
            <p className="font-body text-body-sm text-on-surface-variant">
              <strong>Google 日历</strong>：复制上方地址 → 网页版左侧「其他日历 +」→「通过网址添加」粘贴即可。
            </p>
          </div>
        </section>

        {/* Actions */}
        <footer className="flex items-center gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
          <a
            href={webcalUrl}
            className="flex-1 inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary hover:bg-primary/90 transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              event_repeat
            </span>
            <span className="font-body text-label-lg">一键订阅（Apple / 系统日历）</span>
          </a>
        </footer>
      </div>
    </div>
  );
}
