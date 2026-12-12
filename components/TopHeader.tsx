'use client';

import React from 'react';
import {
  Code2,
  Database,
  Download,
  FilePlus2,
  Layers,
  LayoutDashboard,
  Moon,
  Play,
  ScanSearch,
  Square,
  Sun,
} from 'lucide-react';
import { Kbd } from '@/components/ui/Kbd';

export type WorkspaceTab = 'designer' | 'code' | 'rea' | 'architecture';

interface TopHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  isRunning: boolean;
  onToggleRun: () => void;
  projectName?: string;
  onNewBlankProject?: () => void;
  onExportFiles?: () => void;
  onOpenLocalDb?: () => void;
  localDbEnabled?: boolean;
  localDbVerified?: boolean;
  isLightTheme?: boolean;
  onToggleTheme?: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.ReactNode }[] = [
  { id: 'designer', label: 'Designer VCL', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'code', label: 'Código & DFM', icon: <Code2 className="w-3.5 h-3.5" /> },
  { id: 'rea', label: 'Engenharia Reversa', icon: <ScanSearch className="w-3.5 h-3.5" /> },
  { id: 'architecture', label: 'Arquitetura', icon: <Layers className="w-3.5 h-3.5" /> },
];

export default function TopHeader({
  activeTab,
  onSelectTab,
  isRunning,
  onToggleRun,
  projectName,
  onNewBlankProject,
  onExportFiles,
  onOpenLocalDb,
  localDbEnabled = false,
  localDbVerified = false,
  isLightTheme = true,
  onToggleTheme,
}: TopHeaderProps) {
  return (
    <header className="sticky top-0 z-30 shrink-0 select-none">
      {/* Faixa 1: Barra de Título Clássica Win32 / Delphi */}
      <div className="h-7 px-3 bg-gradient-to-r from-[#0A246A] via-[#1B4A9E] to-[#6FA4DC] dark:from-[#0F1419] dark:via-[#161C24] dark:to-[#1D2530] border-b border-[#071A4D] dark:border-ide-border text-white flex items-center justify-between gap-3">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('designer');
          }}
          className="flex items-center gap-2 min-w-0 shrink-0"
        >
          <span className="w-4 h-4 rounded-[2px] bg-[#F59E0B] text-[#0F1419] font-display font-extrabold text-[10px] flex items-center justify-center leading-none shadow-xs">
            D
          </span>
          <span className="text-xs font-semibold tracking-tight truncate">
            {projectName ? `${projectName} — Delphi 7 REA Studio` : 'Delphi 7 REA Studio'}
          </span>
        </a>

        <div className="flex items-center gap-1.5 shrink-0">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              title={isLightTheme ? 'Alternar para tema escuro' : 'Alternar para tema clássico'}
              aria-label={isLightTheme ? 'Alternar para tema escuro' : 'Alternar para tema clássico'}
              className="px-2 py-0.5 rounded-[2px] bg-white/15 hover:bg-white/25 text-[11px] font-medium text-white flex items-center gap-1 cursor-pointer transition-colors"
            >
              {isLightTheme ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3" />}
              <span className="hidden sm:inline">{isLightTheme ? 'Escuro' : 'Clássico'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Faixa 2: Menu Bar & Toolbar Clássica #ECE9D8 (como na Figura 8.2) */}
      <div className="px-2 sm:px-3 py-1 bg-ide-elevated border-b border-ide-border flex flex-wrap items-center justify-between gap-2">
        {/* Esquerda: Abas de navegação estilo menu clássico IDE */}
        <nav aria-label="Principal" className="flex items-center gap-0.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-ide-surface border-ide-border text-ide-text font-semibold shadow-2xs'
                    : 'border-transparent text-ide-text hover:bg-ide-surface/60 hover:border-ide-border/70'
                }`}
              >
                <span className={isActive ? 'text-ide-accent' : 'text-ide-muted'}>
                  {item.icon}
                </span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Direita: Botões da SpeedBar (Novo, Exportar, InterBase Local, Executar F9 / Parar) */}
        <div className="flex items-center gap-1 shrink-0">
          {onNewBlankProject && (
            <button
              type="button"
              disabled={isRunning}
              onClick={onNewBlankProject}
              title="Novo Form em branco"
              className="inline-flex items-center gap-1 h-7 px-2 text-xs bg-ide-surface border border-ide-border hover:border-ide-border-strong text-ide-text rounded-[2px] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-45"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-ide-accent" />
              <span className="hidden md:inline">Novo</span>
            </button>
          )}

          {onExportFiles && (
            <button
              type="button"
              onClick={onExportFiles}
              title="Exportar .PAS e .DFM"
              className="inline-flex items-center gap-1 h-7 px-2 text-xs bg-ide-surface border border-ide-border hover:border-ide-border-strong text-ide-text rounded-[2px] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-ide-blue" />
              <span className="hidden md:inline">Exportar</span>
            </button>
          )}

          {onOpenLocalDb && (
            <button
              type="button"
              onClick={onOpenLocalDb}
              title="Configurar conexão real com o InterBase Local (127.0.0.1:3050)"
              className={`inline-flex items-center gap-1.5 h-7 px-2 text-xs border rounded-[2px] transition-colors whitespace-nowrap cursor-pointer ${
                localDbEnabled
                  ? 'bg-emerald-600/15 border-emerald-600/50 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'bg-ide-surface border-ide-border hover:border-ide-border-strong text-ide-text'
              }`}
            >
              <Database
                className={`w-3.5 h-3.5 ${
                  localDbEnabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-ide-muted'
                }`}
              />
              <span className="hidden md:inline">
                {localDbEnabled ? 'InterBase Local (Ativo)' : 'InterBase Local'}
              </span>
              {localDbEnabled && (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full ${
                    localDbVerified ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
              )}
            </button>
          )}

          <div aria-hidden="true" className="h-5 w-px bg-ide-border mx-0.5" />

          <button
            type="button"
            onClick={onToggleRun}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-semibold rounded-[2px] border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isRunning
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] border-[#991B1B] text-white'
                : 'bg-[#16A34A] hover:bg-[#15803D] border-[#166534] text-white'
            }`}
          >
            {isRunning ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>Parar</span>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span>Executando</span>
                </span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>Executar</span>
                <Kbd className="hidden sm:inline-flex border-white/30 bg-white/15 text-white">
                  F9
                </Kbd>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
