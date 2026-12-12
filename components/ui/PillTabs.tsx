'use client';

import React from 'react';
import { motion } from 'motion/react';

export interface PillTabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  count?: number;
}

interface PillTabsProps<T extends string> {
  items: PillTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
  ariaLabel?: string;
  compactOnMobile?: boolean;
  fullWidth?: boolean;
  className?: string;
}

export function PillTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  ariaLabel,
  compactOnMobile = false,
  fullWidth = false,
  className = '',
}: PillTabsProps<T>) {
  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = items[(idx + 1) % items.length];
      onChange(next.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = items[(idx - 1 + items.length) % items.length];
      onChange(prev.id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 p-0.5 rounded-md bg-ide-bg/70 border border-ide-border ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      {items.map((item, idx) => {
        const isActive = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            aria-label={item.label}
            title={item.label}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`relative inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              fullWidth ? 'flex-1' : ''
            } ${isActive ? 'text-ide-text' : 'text-ide-muted hover:text-ide-text'}`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 rounded bg-ide-surface border border-ide-border-strong shadow-xs"
              />
            )}
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-2.5 bottom-0 h-[2px] rounded-full bg-ide-accent"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {item.icon && (
                <span className={isActive ? 'text-ide-accent' : 'text-current'}>{item.icon}</span>
              )}
              <span className={compactOnMobile ? 'hidden md:inline' : ''}>{item.label}</span>
              {item.count !== undefined && (
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    isActive ? 'text-ide-accent' : 'text-ide-muted'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
