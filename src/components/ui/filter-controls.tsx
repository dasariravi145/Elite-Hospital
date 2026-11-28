'use client';

import { useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

export interface FilterControlsProps {
  label: string;
  options: ReadonlyArray<FilterOption>;
  selectedValue: string;
  onChange: (value: string) => void;
  className?: string;
}

export function FilterControls({
  label,
  options,
  selectedValue,
  onChange,
  className,
}: FilterControlsProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex flex-wrap items-center gap-2', className)}
    >
      {options.map((option) => {
        const isSelected = option.value === selectedValue;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex min-h-[44px] items-center gap-2 rounded-pill border px-4 py-2 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
              isSelected
                ? 'border-emerald-brand bg-emerald-brand text-clinical-white'
                : 'border-border-hairline bg-clinical-white text-navy-brand hover:border-emerald-brand hover:text-emerald-brand',
            )}
          >
            <span>{option.label}</span>
            {typeof option.count === 'number' && (
              <span
                className={cn(
                  'text-caption',
                  isSelected ? 'text-ivory-brand/85' : 'text-ink-muted',
                )}
              >
                ({option.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export interface SearchFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  resultCountMessage?: string;
  className?: string;
}

export function SearchField({
  label,
  value,
  onChange,
  placeholder = 'Search…',
  resultCountMessage,
  className,
}: SearchFieldProps) {
  const inputId = useId();

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={inputId} className="text-body-sm font-semibold text-navy-brand">
        {label}
      </label>

      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-ink-muted"
          aria-hidden="true"
        />
        <input
          id={inputId}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="min-h-[46px] w-full rounded-editorial border border-border-hairline bg-clinical-white pl-10 pr-12 py-2.5 text-body text-navy-brand placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
        />
        {value.length > 0 && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear search"
            className="absolute right-1 inline-flex h-10 w-10 items-center justify-center rounded-editorial text-ink-muted hover:bg-ivory-brand hover:text-navy-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {resultCountMessage && (
        <p aria-live="polite" className="text-caption text-ink-muted">
          {resultCountMessage}
        </p>
      )}
    </div>
  );
}

export interface FeatureNavigationItem {
  id: string;
  label: string;
  href: string;
}

export function FeatureNavigation({
  items,
  label = 'Section navigation',
  className,
}: {
  items: ReadonlyArray<FeatureNavigationItem>;
  label?: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn('border-b border-border-hairline pb-3', className)}>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={item.href}
              className="inline-flex min-h-[44px] items-center rounded-editorial border border-border-hairline bg-ivory-elevated px-3.5 py-2 text-body-sm font-medium text-navy-brand transition-colors hover:border-emerald-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
