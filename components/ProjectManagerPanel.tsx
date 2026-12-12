'use client';

import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  Code2,
  Download,
  FileCode,
  FilePlus2,
  FolderOpen,
  FolderTree,
  ScanSearch,
  Upload,
} from 'lucide-react';
import { PanelHeader } from '@/components/ui/PanelHeader';
import { SAMPLE_DELPHI_PROJECTS } from '@/lib/delphi/presets';
import type { DelphiProject } from '@/lib/delphi/types';

export type CodeFileKind = 'pas' | 'dfm' | 'dpr';

interface ProjectManagerPanelProps {
  activeProject: DelphiProject;
  activeCodeFile: CodeFileKind;
  isDesignerActive: boolean;
  onOpenFile: (file: CodeFileKind) => void;
  onOpenDesigner: () => void;
  onOpenRea?: () => void;
  onSelectProject: (project: DelphiProject) => void;
  onNewBlankProject: () => void;
  onExportFiles: () => void;
  onImportFiles: (files: FileList) => void;
  isRunning: boolean;
}

export default function ProjectManagerPanel({
  activeProject,
  activeCodeFile,
  isDesignerActive,
  onOpenFile,
  onOpenDesigner,
  onOpenRea,
  onSelectProject,
  onNewBlankProject,
  onExportFiles,
  onImportFiles,
  isRunning,
}: ProjectManagerPanelProps) {
  const [pmTab, setPmTab] = useState<'project' | 'samples'>('project');
  const importInputRef = useRef<HTMLInputElement>(null);

  return (
    <section
      aria-label="Project Manager"
      className="bg-ide-surface flex-1 flex flex-col min-h-[240px] lg:min-h-0 overflow-hidden"
    >
      <PanelHeader
        title="Project Manager"
        icon={<FolderTree className="w-3.5 h-3.5" />}
        actions={
          <div className="flex items-center gap-0.5">
            <input
              ref={importInputRef}
              type="file"
              accept=".pas,.dfm"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onImportFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={isRunning}
              onClick={onNewBlankProject}
              title="Novo Projeto em Branco"
              className="p-1 rounded-[2px] text-ide-muted hover:text-ide-text hover:bg-ide-surface transition-colors cursor-pointer disabled:opacity-45"
            >
              <FilePlus2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => importInputRef.current?.click()}
              title="Importar .PAS / .DFM"
              className="p-1 rounded-[2px] text-ide-muted hover:text-ide-text hover:bg-ide-surface transition-colors cursor-pointer disabled:opacity-45"
            >
              <Upload className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={onExportFiles}
              title="Exportar .PAS / .DFM"
              className="p-1 rounded-[2px] text-ide-muted hover:text-ide-text hover:bg-ide-surface transition-colors cursor-pointer"
            >
              <Download className="w-3 h-3" />
            </button>
          </div>
        }
      />

      {/* Seletor rápido de projeto */}
      <div className="px-2 py-1 bg-ide-elevated/50 border-b border-ide-border shrink-0">
        <div className="relative flex items-center">
          <FolderOpen className="w-3 h-3 text-ide-amber absolute left-2 pointer-events-none" />
          <select
            aria-label="Selecionar projeto Delphi 7"
            value={activeProject.id}
            disabled={isRunning}
            onChange={(e) => {
              const found = SAMPLE_DELPHI_PROJECTS.find((p) => p.id === e.target.value);
              if (found) onSelectProject(found);
            }}
            className="appearance-none w-full h-6 pl-6 pr-6 text-[11px] font-medium bg-ide-surface border border-ide-border rounded-[2px] text-ide-text hover:border-ide-border-strong focus:outline-none cursor-pointer disabled:opacity-45"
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
          <ChevronDown className="w-3 h-3 text-ide-muted absolute right-1.5 pointer-events-none" />
        </div>
      </div>

      {/* Árvore de arquivos ou Modelos */}
      <div className="flex-1 overflow-y-auto p-1 text-xs bg-ide-surface">
        {pmTab === 'project' ? (
          <div className="space-y-0.5">
            <div className="px-1.5 py-0.5 flex items-center gap-1.5 font-mono text-[11px] font-semibold text-ide-text">
              <ChevronDown className="w-3 h-3 text-ide-muted shrink-0" />
              <FolderOpen className="w-3.5 h-3.5 text-ide-amber shrink-0" />
              <span className="truncate">{activeProject.projectName}</span>
            </div>

            <button
              type="button"
              onClick={() => onOpenFile('dpr')}
              className={`w-full pl-5 pr-2 py-0.5 rounded-[2px] flex items-center gap-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                !isDesignerActive && activeCodeFile === 'dpr'
                  ? 'bg-ide-accent text-ide-accent-fg font-semibold'
                  : 'text-ide-text hover:bg-ide-elevated'
              }`}
            >
              <FileCode className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeProject.projectName} (Source)</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenFile('pas')}
              className={`w-full pl-5 pr-2 py-0.5 rounded-[2px] flex items-center gap-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                !isDesignerActive && activeCodeFile === 'pas'
                  ? 'bg-ide-accent text-ide-accent-fg font-semibold'
                  : 'text-ide-text hover:bg-ide-elevated'
              }`}
            >
              <Code2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeProject.unitName}.pas</span>
            </button>

            <button
              type="button"
              onClick={onOpenDesigner}
              className={`w-full pl-9 pr-2 py-0.5 rounded-[2px] flex items-center gap-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                isDesignerActive
                  ? 'bg-ide-accent text-ide-accent-fg font-semibold'
                  : 'text-ide-muted hover:text-ide-text hover:bg-ide-elevated'
              }`}
            >
              <FileCode className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {activeProject.formName} ({activeProject.formClass})
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenFile('dfm')}
              className={`w-full pl-9 pr-2 py-0.5 rounded-[2px] flex items-center gap-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                !isDesignerActive && activeCodeFile === 'dfm'
                  ? 'bg-ide-accent text-ide-accent-fg font-semibold'
                  : 'text-ide-muted hover:text-ide-text hover:bg-ide-elevated'
              }`}
            >
              <FileCode className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeProject.unitName}.dfm</span>
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            {SAMPLE_DELPHI_PROJECTS.map((sample) => {
              const isCurrent = sample.id === activeProject.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => onSelectProject(sample)}
                  className={`w-full px-2 py-1 rounded-[2px] text-left transition-colors cursor-pointer disabled:opacity-45 ${
                    isCurrent
                      ? 'bg-ide-accent text-ide-accent-fg'
                      : 'hover:bg-ide-elevated text-ide-text'
                  }`}
                >
                  <div className="font-mono text-[11px] font-semibold truncate">
                    {sample.projectName}
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      isCurrent ? 'text-ide-accent-fg/80' : 'text-ide-muted'
                    }`}
                  >
                    {sample.unitName}.pas · {sample.components.length} componentes
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Abas inferiores do Project Manager (estilo Project | Model | Data da Figura 8.2) */}
      <div className="px-1.5 pt-1 bg-ide-elevated border-t border-ide-border flex items-center gap-1 text-[11px] shrink-0">
        <button
          type="button"
          onClick={() => setPmTab('project')}
          className={`px-2 py-0.5 rounded-t-[2px] border-t border-x transition-colors cursor-pointer ${
            pmTab === 'project'
              ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
              : 'border-transparent text-ide-muted hover:text-ide-text'
          }`}
        >
          Project
        </button>
        <button
          type="button"
          onClick={() => setPmTab('samples')}
          className={`px-2 py-0.5 rounded-t-[2px] border-t border-x transition-colors cursor-pointer ${
            pmTab === 'samples'
              ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
              : 'border-transparent text-ide-muted hover:text-ide-text'
          }`}
        >
          Modelos ({SAMPLE_DELPHI_PROJECTS.length})
        </button>
        {onOpenRea && (
          <button
            type="button"
            onClick={onOpenRea}
            className="px-2 py-0.5 rounded-t-[2px] border-t border-x border-transparent text-ide-muted hover:text-ide-text inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <ScanSearch className="w-3 h-3" />
            <span>REA</span>
          </button>
        )}
      </div>
    </section>
  );
}
