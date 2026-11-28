'use client';

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface AccordionItem {
  id: string;
  title: string;
  content: ReactNode;
}

export interface EditorialAccordionProps {
  items: ReadonlyArray<AccordionItem>;
  allowMultiple?: boolean;
  defaultOpenIds?: ReadonlyArray<string>;
  className?: string;
}

export function EditorialAccordion({
  items,
  allowMultiple = false,
  defaultOpenIds = [],
  className,
}: EditorialAccordionProps) {
  const baseId = useId();
  const [openIds, setOpenIds] = useState<string[]>([...defaultOpenIds]);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const toggleItem = (id: string) => {
    setOpenIds((prev) => {
      const isOpen = prev.includes(id);
      if (isOpen) {
        return prev.filter((item) => item !== id);
      }
      return allowMultiple ? [...prev, id] : [id];
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = items.length;
    if (count === 0) {
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className={cn('divide-y divide-border-hairline border-y border-border-hairline', className)}>
      {items.map((item, index) => {
        const isOpen = openIds.includes(item.id);
        const headerId = `${baseId}-header-${item.id}`;
        const panelId = `${baseId}-panel-${item.id}`;

        return (
          <div key={item.id}>
            <h3>
              <button
                ref={(el) => {
                  buttonRefs.current[index] = el;
                }}
                id={headerId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggleItem(item.id)}
                onKeyDown={(event) => handleKeyDown(event, index)}
                className="flex min-h-[54px] w-full items-center justify-between gap-4 py-4 text-left font-heading text-body font-semibold text-navy-brand transition-colors hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
              >
                <span>{item.title}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150',
                    isOpen && 'rotate-180 text-emerald-brand',
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={headerId}
              hidden={!isOpen}
              className="pb-5 pr-8 text-body-sm text-ink-secondary"
            >
              {isOpen && item.content}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface ExpandableInformationProps {
  label: string;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export function ExpandableInformation({
  label,
  children,
  defaultOpen = false,
  className,
}: ExpandableInformationProps) {
  const panelId = useId();
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className={cn('rounded-editorial border border-border-hairline bg-ivory-elevated', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-body-sm font-semibold text-navy-brand hover:text-emerald-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-brand"
      >
        <span>{label}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 transition-transform duration-150',
            open && 'rotate-180',
          )}
          aria-hidden="true"
        />
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="border-t border-border-hairline px-4 py-3 text-body-sm text-ink-secondary"
      >
        {open && children}
      </div>
    </div>
  );
}
