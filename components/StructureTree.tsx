'use client';

import React, { useMemo } from 'react';
import {
  Box,
  ChevronDown,
  Clock,
  Database,
  FolderTree,
  LayoutTemplate,
  Trash2,
} from 'lucide-react';
import { PanelHeader } from '@/components/ui/PanelHeader';
import type { DelphiProject, VclComponent } from '@/lib/delphi/types';

interface StructureTreeProps {
  project: DelphiProject;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onDeleteComponent: (id: string) => void;
  isRunning: boolean;
}

function getTreeIcon(type: VclComponent['type']) {
  if (type === 'TTimer') return <Clock className="w-3.5 h-3.5 text-ide-amber shrink-0" />;
  if (type.startsWith('TIB')) return <Database className="w-3.5 h-3.5 text-ide-blue shrink-0" />;
  if (type === 'TPanel' || type === 'TGroupBox') {
    return <LayoutTemplate className="w-3.5 h-3.5 text-ide-muted shrink-0" />;
  }
  return <Box className="w-3.5 h-3.5 text-ide-muted shrink-0" />;
}

export default function StructureTree({
  project,
  selectedId,
  onSelectId,
  onDeleteComponent,
  isRunning,
}: StructureTreeProps) {
  const { rootComponents, childrenByParent } = useMemo(() => {
    const idSet = new Set(project.components.map((c) => c.id));
    const roots: VclComponent[] = [];
    const byParent = new Map<string, VclComponent[]>();

    for (const comp of project.components) {
      if (comp.parentId && idSet.has(comp.parentId)) {
        const list = byParent.get(comp.parentId) ?? [];
        list.push(comp);
        byParent.set(comp.parentId, list);
      } else {
        roots.push(comp);
      }
    }

    return { rootComponents: roots, childrenByParent: byParent };
  }, [project.components]);

  const renderNode = (comp: VclComponent, depth: number) => {
    const isSelected = selectedId === comp.id;
    const children = childrenByParent.get(comp.id) ?? [];

    return (
      <div key={comp.id}>
        <div
          role="treeitem"
          aria-selected={isSelected}
          style={{ paddingLeft: `${12 + depth * 14}px` }}
          onClick={() => onSelectId(comp.id)}
          className={`group pr-2 py-1 flex items-center justify-between gap-1.5 text-xs cursor-pointer transition-colors ${
            isSelected
              ? 'bg-ide-accent text-ide-accent-fg font-semibold'
              : 'text-ide-text hover:bg-ide-elevated'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={isSelected ? 'text-ide-accent-fg' : ''}>
              {getTreeIcon(comp.type)}
            </span>
            <span className="truncate font-mono text-[11px]">{comp.name}</span>
            <span
              className={`truncate text-[10px] font-mono ${
                isSelected ? 'text-ide-accent-fg/80' : 'text-ide-muted'
              }`}
            >
              : {comp.type}
            </span>
          </div>

          {isSelected && !isRunning && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteComponent(comp.id);
              }}
              title={`Excluir ${comp.name}`}
              aria-label={`Excluir ${comp.name}`}
              className="p-0.5 rounded hover:bg-black/15 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>

        {children.map((child) => renderNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <section
      aria-label="Structure"
      className="bg-ide-surface flex-1 flex flex-col min-h-0 overflow-hidden"
    >
      <PanelHeader
        title="Structure"
        icon={<FolderTree className="w-3.5 h-3.5" />}
        subtitle={`${project.components.length}`}
      />

      <div role="tree" aria-label="Árvore de componentes do formulário" className="flex-1 overflow-y-auto py-1">
        {/* Nó raiz do Formulário */}
        <div
          role="treeitem"
          aria-selected={selectedId === null}
          onClick={() => onSelectId(null)}
          className={`px-2.5 py-1 flex items-center gap-1.5 text-xs cursor-pointer transition-colors ${
            selectedId === null
              ? 'bg-ide-accent text-ide-accent-fg font-semibold'
              : 'text-ide-text hover:bg-ide-elevated'
          }`}
        >
          <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
          <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate font-mono text-[11px]">{project.formName}</span>
          <span
            className={`truncate text-[10px] font-mono ${
              selectedId === null ? 'text-ide-accent-fg/80' : 'text-ide-muted'
            }`}
          >
            : {project.formClass}
          </span>
        </div>

        {rootComponents.length === 0 ? (
          <div className="px-6 py-3 text-[11px] text-ide-muted">
            Nenhum componente adicionado.
          </div>
        ) : (
          rootComponents.map((comp) => renderNode(comp, 1))
        )}
      </div>
    </section>
  );
}
