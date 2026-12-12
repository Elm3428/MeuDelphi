import React from 'react';

export function Kbd({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={`inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono font-semibold leading-none rounded border border-current/25 bg-black/15 ${className}`}
    >
      {children}
    </kbd>
  );
}
