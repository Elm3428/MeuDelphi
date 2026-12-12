'use client';

import React from 'react';

interface PanelHeaderProps {
  title: string;
  icon?: React.ReactNode;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function PanelHeader({
  title,
  icon,
  subtitle,
  actions,
  className = '',
}: PanelHeaderProps) {
  return (
    <div
      className={`px-2.5 py-1.5 bg-ide-elevated border-b border-ide-border flex items-center justify-between gap-2 shrink-0 ${className}`}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        {icon && <span className="text-ide-accent shrink-0">{icon}</span>}
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="text-xs font-semibold text-ide-text truncate">{title}</h2>
          {subtitle && (
            <>
              <span aria-hidden="true" className="text-ide-muted text-xs">
                ·
              </span>
              <span className="text-[11px] text-ide-muted truncate font-mono tabular-nums">
                {subtitle}
              </span>
            </>
          )}
        </div>
      </div>
      {actions && <div className="flex items-center gap-1 shrink-0">{actions}</div>}
    </div>
  );
}
