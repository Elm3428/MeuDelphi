'use client';

import React from 'react';

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: React.ReactNode;
  showLabel?: boolean;
  variant?: 'ghost' | 'surface' | 'accent';
}

export function IconButton({
  label,
  icon,
  showLabel = false,
  variant = 'surface',
  className = '',
  disabled,
  ...rest
}: IconButtonProps) {
  const styles = {
    ghost:
      'text-ide-muted hover:text-ide-text hover:bg-ide-elevated border border-transparent',
    surface:
      'text-ide-text bg-ide-surface border border-ide-border hover:border-ide-border-strong hover:bg-ide-elevated',
    accent:
      'text-ide-accent-fg bg-ide-accent border border-ide-accent font-semibold hover:brightness-110',
  };

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 h-7 ${
        showLabel ? 'px-2.5' : 'w-7'
      } text-xs font-medium rounded transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        styles[variant]
      } ${className}`}
      {...rest}
    >
      {icon}
      {showLabel && <span>{label}</span>}
    </button>
  );
}
