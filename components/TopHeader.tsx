'use client';

import React from 'react';
import { Play, Square } from 'lucide-react';

export type WorkspaceTab = 'designer' | 'code' | 'rea' | 'architecture';

interface TopHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  isRunning: boolean;
  onToggleRun: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'designer', label: 'Designer VCL' },
  { id: 'code', label: 'Código & DFM' },
  { id: 'rea', label: 'Engenharia Reversa' },
  { id: 'architecture', label: 'Arquitetura' },
];

export default function TopHeader({
  activeTab,
  onSelectTab,
  isRunning,
  onToggleRun,
}: TopHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-8 px-6 py-3.5 bg-white border-b border-slate-200 sticky top-0 z-30">
      <a
        href="#top"
        onClick={(e) => {
          e.preventDefault();
          onSelectTab('designer');
        }}
        className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
      >
        Delphi 7 REA Studio
      </a>

      <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'border-blue-700 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleRun}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isRunning
              ? 'bg-red-700 text-white hover:bg-red-800'
              : 'bg-blue-700 text-white hover:bg-blue-800'
          }`}
        >
          {isRunning ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Parar (Ctrl+F2)</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Executar (F9)</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
