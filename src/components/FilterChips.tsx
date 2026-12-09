import type { EventCategory, FilterCategory } from '../types';
import { CATEGORY_META } from '../utils/calendar';

interface FilterChipsProps {
  activeFilter: FilterCategory;
  onChange: (filter: FilterCategory) => void;
  compact?: boolean;
}

const CATEGORIES: EventCategory[] = ['fed', 'politics', 'macro', 'earnings', 'holiday_us', 'holiday_cn'];

export function FilterChips({ activeFilter, onChange, compact = false }: FilterChipsProps) {
  return (
    <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="事件分类筛选">
      <button
        type="button"
        onClick={() => onChange('all')}
        aria-pressed={activeFilter === 'all'}
        className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ease-state-change ${
          activeFilter === 'all'
            ? 'bg-primary text-on-primary'
            : `${compact ? 'bg-surface-container-lowest' : 'bg-surface-container-low'} border border-outline-variant text-on-surface hover:bg-surface-container`
        }`}
      >
        <span className="font-body text-label-lg">全部</span>
      </button>

      {CATEGORIES.map((category) => {
        const meta = CATEGORY_META[category];
        const isActive = activeFilter === category;
        return (
          <button
            key={category}
            type="button"
            onClick={() => onChange(category)}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full transition-colors duration-state-change ease-state-change ${
              isActive
                ? 'bg-primary text-on-primary'
                : `${compact ? 'bg-surface-container-lowest' : 'bg-surface-container-low'} border border-outline-variant text-on-surface hover:bg-surface-container`
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-on-primary' : meta.dotBg}`}
              aria-hidden="true"
            />
            <span className="font-body text-label-lg">{meta.filterLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
