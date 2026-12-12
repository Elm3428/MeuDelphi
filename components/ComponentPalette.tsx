'use client';

import React, { useState } from 'react';
import {
  AlignLeft,
  CheckSquare,
  CircleDot,
  Clock,
  Columns,
  Database,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Gauge,
  GitCommitHorizontal,
  LayoutPanelTop,
  List,
  MousePointer,
  PlayCircle,
  Plus,
  RefreshCw,
  Square,
  Table,
  Terminal,
  Type,
} from 'lucide-react';
import type { DelphiProject, PaletteCategory, VclComponentType } from '@/lib/delphi/types';
import { SAMPLE_DELPHI_PROJECTS } from '@/lib/delphi/presets';

interface PaletteItem {
  type: VclComponentType;
  label: string;
  category: PaletteCategory;
  icon: React.ReactNode;
}

const PALETTE_ITEMS: PaletteItem[] = [
  { type: 'TLabel', label: 'TLabel', category: 'Standard', icon: <Type className="w-3.5 h-3.5" /> },
  { type: 'TEdit', label: 'TEdit', category: 'Standard', icon: <AlignLeft className="w-3.5 h-3.5" /> },
  { type: 'TMemo', label: 'TMemo', category: 'Standard', icon: <Columns className="w-3.5 h-3.5" /> },
  { type: 'TButton', label: 'TButton', category: 'Standard', icon: <Square className="w-3.5 h-3.5" /> },
  { type: 'TCheckBox', label: 'TCheckBox', category: 'Standard', icon: <CheckSquare className="w-3.5 h-3.5" /> },
  { type: 'TRadioButton', label: 'TRadioButton', category: 'Standard', icon: <CircleDot className="w-3.5 h-3.5" /> },
  { type: 'TListBox', label: 'TListBox', category: 'Standard', icon: <List className="w-3.5 h-3.5" /> },
  { type: 'TComboBox', label: 'TComboBox', category: 'Standard', icon: <LayoutPanelTop className="w-3.5 h-3.5" /> },
  { type: 'TPanel', label: 'TPanel', category: 'Standard', icon: <Square className="w-3.5 h-3.5" /> },
  { type: 'TGroupBox', label: 'TGroupBox', category: 'Standard', icon: <Square className="w-3.5 h-3.5" /> },
  { type: 'TBitBtn', label: 'TBitBtn', category: 'Additional', icon: <Square className="w-3.5 h-3.5" /> },
  { type: 'TSpeedButton', label: 'TSpeedButton', category: 'Additional', icon: <MousePointer className="w-3.5 h-3.5" /> },
  { type: 'TStringGrid', label: 'TStringGrid', category: 'Additional', icon: <Table className="w-3.5 h-3.5" /> },
  { type: 'TProgressBar', label: 'TProgressBar', category: 'Win32', icon: <Gauge className="w-3.5 h-3.5" /> },
  { type: 'TTimer', label: 'TTimer', category: 'System', icon: <Clock className="w-3.5 h-3.5" /> },
  { type: 'TIBTable', label: 'TIBTable', category: 'InterBase', icon: <Table className="w-3.5 h-3.5" /> },
  { type: 'TIBQuery', label: 'TIBQuery', category: 'InterBase', icon: <FileSpreadsheet className="w-3.5 h-3.5" /> },
  { type: 'TIBStoredProc', label: 'TIBStoredProc', category: 'InterBase', icon: <PlayCircle className="w-3.5 h-3.5" /> },
  { type: 'TIBDatabase', label: 'TIBDatabase', category: 'InterBase', icon: <Database className="w-3.5 h-3.5" /> },
  { type: 'TIBTransaction', label: 'TIBTransaction', category: 'InterBase', icon: <GitCommitHorizontal className="w-3.5 h-3.5" /> },
  { type: 'TIBUpdateSQL', label: 'TIBUpdateSQL', category: 'InterBase', icon: <RefreshCw className="w-3.5 h-3.5" /> },
  { type: 'TIBDataSet', label: 'TIBDataSet', category: 'InterBase', icon: <Columns className="w-3.5 h-3.5" /> },
  { type: 'TIBSQL', label: 'TIBSQL', category: 'InterBase', icon: <Terminal className="w-3.5 h-3.5" /> },
];

const CATEGORIES: PaletteCategory[] = ['Standard', 'Additional', 'Win32', 'System', 'InterBase'];

interface ComponentPaletteProps {
  activeProject: DelphiProject;
  armedComponent: VclComponentType | null;
  onArmComponent: (type: VclComponentType | null) => void;
  onQuickAdd: (type: VclComponentType) => void;
  onSelectProject: (project: DelphiProject) => void;
  onNewBlankProject: () => void;
  onExportFiles: () => void;
  isRunning: boolean;
}

export default function ComponentPalette({
  activeProject,
  armedComponent,
  onArmComponent,
  onQuickAdd,
  onSelectProject,
  onNewBlankProject,
  onExportFiles,
  isRunning,
}: ComponentPaletteProps) {
  const [category, setCategory] = useState<PaletteCategory>('Standard');
  const visibleItems = PALETTE_ITEMS.filter((item) => item.category === category);

  return (
    <div className="bg-white border-b border-slate-200 px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      {/* Left: Project Switcher & Export */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
          <span className="font-medium whitespace-nowrap">Projeto:</span>
        </div>
        <select
          aria-label="Selecionar projeto Delphi 7"
          value={activeProject.id}
          disabled={isRunning}
          onChange={(e) => {
            const found = SAMPLE_DELPHI_PROJECTS.find((p) => p.id === e.target.value);
            if (found) onSelectProject(found);
          }}
          className="text-xs font-medium bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-50"
        >
          {SAMPLE_DELPHI_PROJECTS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.projectName} ({p.formClass})
            </option>
          ))}
          {!SAMPLE_DELPHI_PROJECTS.some((p) => p.id === activeProject.id) && (
            <option value={activeProject.id}>
              {activeProject.projectName} ({activeProject.formClass})
            </option>
          )}
        </select>

        <button
          type="button"
          disabled={isRunning}
          onClick={onNewBlankProject}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Novo Form</span>
        </button>

        <button
          type="button"
          onClick={onExportFiles}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Exportar .PAS / .DFM</span>
        </button>
      </div>

      {/* Right: Delphi 7 VCL Component Palette Tabs & Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="h-5 w-px bg-slate-200 hidden sm:block" />

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => onArmComponent(null)}
            title="Modo Seleção"
            className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
              armedComponent === null
                ? 'bg-blue-50 border-blue-300 text-blue-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <MousePointer className="w-3.5 h-3.5" />
            <span>Selecionar</span>
          </button>

          {visibleItems.map((item) => {
            const isArmed = armedComponent === item.type;
            return (
              <button
                key={item.type}
                type="button"
                disabled={isRunning}
                onClick={() => onArmComponent(isArmed ? null : item.type)}
                onDoubleClick={() => onQuickAdd(item.type)}
                title={`Clique para posicionar ${item.label} ou clique duplo para inserir no formulário`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                  isArmed
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
