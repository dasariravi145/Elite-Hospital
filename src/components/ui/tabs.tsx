'use client';

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface AccessibleTabsProps {
  items: ReadonlyArray<TabItem>;
  label: string;
  defaultTabId?: string;
  className?: string;
}

/**
 * WAI-ARIA Tabs pattern supporting roving tabindex and ArrowLeft/ArrowRight/Home/End
 * keyboard navigation.
 */
export function AccessibleTabs({
  items,
  label,
  defaultTabId,
  className,
}: AccessibleTabsProps) {
  const baseId = useId();
  const initialId = defaultTabId ?? items[0]?.id ?? '';
  const [activeId, setActiveId] = useState(initialId);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = items.length;
    if (count === 0) {
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % count;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetItem = items[nextIndex];
      if (targetItem) {
        setActiveId(targetItem.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <div className={cn('flex flex-col gap-5', className)}>
      <div
        role="tablist"
        aria-label={label}
        className="flex flex-wrap gap-2 border-b border-border-hairline pb-3"
      >
        {items.map((item, index) => {
          const isSelected = item.id === activeId;
          const tabId = `${baseId}-tab-${item.id}`;
          const panelId = `${baseId}-tabpanel-${item.id}`;

          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveId(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'min-h-[44px] rounded-editorial px-4 py-2 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand',
                isSelected
                  ? 'bg-emerald-brand text-clinical-white'
                  : 'border border-border-hairline bg-clinical-white text-navy-brand hover:border-emerald-brand hover:text-emerald-brand',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {items.map((item) => {
        const isSelected = item.id === activeId;
        const tabId = `${baseId}-tab-${item.id}`;
        const panelId = `${baseId}-tabpanel-${item.id}`;

        return (
          <div
            key={item.id}
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId}
            tabIndex={0}
            hidden={!isSelected}
          >
            {isSelected && item.content}
          </div>
        );
      })}
    </div>
  );
}
