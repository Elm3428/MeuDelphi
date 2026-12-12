'use client';

import React, { useRef } from 'react';
import {
  AlignCenterHorizontal,
  Code2,
  Grid,
  Info,
  MousePointerClick,
  Trash2,
  X,
} from 'lucide-react';
import VclControlRenderer from '@/components/designer/VclControlRenderer';
import { useDragResize } from '@/hooks/useDragResize';
import { useRuntime } from '@/hooks/useRuntime';
import type { LocalInterBaseConfig } from '@/lib/delphi/localInterbase';
import type { DelphiProject, VclComponent, VclComponentType } from '@/lib/delphi/types';

interface FormDesignerProps {
  project: DelphiProject;
  runtimeComponents: VclComponent[];
  runtimeCaption: string;
  onSetRuntimeComponents: (comps: VclComponent[]) => void;
  onSetRuntimeCaption: (caption: string) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  armedComponent: VclComponentType | null;
  onPlaceArmedComponent: (x: number, y: number) => void;
  onUpdateComponent: (id: string, patch: Partial<VclComponent>) => void;
  onUpdateForm?: (patch: Partial<DelphiProject>) => void;
  onDeleteComponent?: (id: string) => void;
  onBindOrJumpEvent: (compId: string, eventKey: keyof VclComponent['events']) => void;
  isRunning: boolean;
  onStopRunning: () => void;
  hideFooter?: boolean;
  localDbConfig?: LocalInterBaseConfig;
  onLocalDbVerifiedChange?: (verified: boolean) => void;
}

export default function FormDesigner({
  project,
  runtimeComponents,
  runtimeCaption,
  onSetRuntimeComponents,
  onSetRuntimeCaption,
  selectedId,
  onSelectId,
  armedComponent,
  onPlaceArmedComponent,
  onUpdateComponent,
  onUpdateForm,
  onDeleteComponent,
  onBindOrJumpEvent,
  isRunning,
  onStopRunning,
  hideFooter = false,
  localDbConfig,
  onLocalDbVerifiedChange,
}: FormDesignerProps) {
  const activeComps = isRunning ? runtimeComponents : project.components;
  const activeCaption = isRunning ? runtimeCaption : project.formCaption;
  const selectedComp = selectedId
    ? activeComps.find((c) => c.id === selectedId) ?? null
    : null;

  const formResizeOriginRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);

  const {
    dialogQueue,
    runtimeError,
    triggerRuntimeEvent,
    updateRuntimeField,
    dismissDialog,
    dismissError,
  } = useRuntime({
    pascalSource: project.pascalSource,
    isRunning,
    runtimeComponents,
    runtimeCaption,
    onSetRuntimeComponents,
    onSetRuntimeCaption,
    onStopRunning,
    localDbConfig,
    onLocalDbVerifiedChange,
  });

  const [isEditingFormCaption, setIsEditingFormCaption] = React.useState(false);
  const [formCaptionDraft, setFormCaptionDraft] = React.useState('');

  const { startMove, startResize } = useDragResize(isRunning, onUpdateComponent);

  const commitFormCaption = () => {
    if (onUpdateForm) {
      onUpdateForm({ formCaption: formCaptionDraft });
    }
    setIsEditingFormCaption(false);
  };

  const handleStartFormResize = (e: React.MouseEvent) => {
    if (isRunning || !onUpdateForm) return;
    e.preventDefault();
    e.stopPropagation();
    formResizeOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startW: project.formWidth,
      startH: project.formHeight,
    };

    const onMouseMove = (ev: MouseEvent) => {
      if (!formResizeOriginRef.current) return;
      const dx = ev.clientX - formResizeOriginRef.current.startX;
      const dy = ev.clientY - formResizeOriginRef.current.startY;
      const nextW = Math.max(280, Math.min(960, Math.round((formResizeOriginRef.current.startW + dx) / 8) * 8));
      const nextH = Math.max(220, Math.min(720, Math.round((formResizeOriginRef.current.startH + dy) / 8) * 8));
      onUpdateForm({ formWidth: nextW, formHeight: nextH });
    };

    const onMouseUp = () => {
      formResizeOriginRef.current = null;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const snapSelectedToGrid = () => {
    if (isRunning || !selectedComp) return;
    onUpdateComponent(selectedComp.id, {
      left: Math.round(selectedComp.left / 8) * 8,
      top: Math.round(selectedComp.top / 8) * 8,
      width: Math.max(16, Math.round(selectedComp.width / 8) * 8),
      height: Math.max(16, Math.round(selectedComp.height / 8) * 8),
    });
  };

  const centerSelectedHorizontal = () => {
    if (isRunning || !selectedComp) return;
    const centeredLeft = Math.max(0, Math.round((project.formWidth - selectedComp.width) / 16) * 8);
    onUpdateComponent(selectedComp.id, { left: centeredLeft });
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden min-h-[420px]">
      {/* Mini-toolbar do Form Designer (estilo faixa acima do Form1 na Figura 8.2) */}
      <div className="px-2.5 py-1 bg-ide-elevated border-b border-ide-border flex items-center justify-between gap-2 text-[11px] shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            disabled={isRunning || !selectedComp}
            onClick={snapSelectedToGrid}
            title="Alinhar componente selecionado à grade (8px)"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-ide-surface border border-ide-border hover:border-ide-border-strong text-ide-text disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Grid className="w-3 h-3 text-ide-muted" />
            <span className="hidden sm:inline">Grade 8px</span>
          </button>

          <button
            type="button"
            disabled={isRunning || !selectedComp}
            onClick={centerSelectedHorizontal}
            title="Centralizar horizontalmente no formulário"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-ide-surface border border-ide-border hover:border-ide-border-strong text-ide-text disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            <AlignCenterHorizontal className="w-3 h-3 text-ide-muted" />
            <span className="hidden sm:inline">Centralizar</span>
          </button>

          {selectedComp && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onBindOrJumpEvent(selectedComp.id, 'OnClick')}
              title="Gerar / Editar handler OnClick no código Pascal"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-ide-surface border border-ide-border hover:border-ide-border-strong text-ide-text disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <Code2 className="w-3 h-3 text-ide-blue" />
              <span className="hidden md:inline">Evento Pascal</span>
            </button>
          )}

          {selectedComp && onDeleteComponent && (
            <button
              type="button"
              disabled={isRunning}
              onClick={() => onDeleteComponent(selectedComp.id)}
              title={`Excluir ${selectedComp.name} (Delete)`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] bg-ide-surface border border-ide-border hover:border-ide-red text-ide-red disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              <span className="hidden md:inline">Excluir</span>
            </button>
          )}
        </div>

        <span className="text-ide-muted truncate hidden sm:inline">
          {isRunning
            ? 'Modo Runtime: interaja com os controles'
            : armedComponent
            ? `Clique no Form para inserir ${armedComponent}`
            : 'Duplo clique para editar texto · Arraste para mover'}
        </span>
      </div>

      {/* Área do Form Designer: formulário Win32 com 8 handles de seleção no canto superior esquerdo */}
      <div className="flex-1 ide-canvas-dots p-5 sm:p-7 overflow-auto flex items-start justify-start relative">
        <div
          style={{
            width: `${project.formWidth}px`,
            minHeight: `${project.formHeight}px`,
          }}
          className="bg-[#D4D0C8] win98-bevel-out shadow-[0_12px_30px_-8px_rgba(0,0,0,0.35)] flex flex-col shrink-0 relative"
        >
          {/* 8 alças de seleção clássicas ao redor da borda do Form1 (como na Figura 8.2) */}
          {!isRunning && (
            <>
              <span aria-hidden="true" className="absolute -top-1.5 -left-1.5 w-2 h-2 bg-[#1F2937] border border-white pointer-events-none" />
              <span aria-hidden="true" className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#1F2937] border border-white pointer-events-none" />
              <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 w-2 h-2 bg-[#1F2937] border border-white pointer-events-none" />
              <span aria-hidden="true" className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-2 h-2 bg-[#1F2937] border border-white pointer-events-none" />
              <span aria-hidden="true" className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2 h-2 bg-[#1F2937] border border-white pointer-events-none" />
              <span aria-hidden="true" className="absolute -bottom-1.5 -left-1.5 w-2 h-2 bg-[#1F2937] border border-white pointer-events-none" />
              <span aria-hidden="true" className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#1F2937] border border-white pointer-events-none" />
              <span
                title="Arraste para redimensionar o formulário"
                onMouseDown={handleStartFormResize}
                className="absolute -bottom-1.5 -right-1.5 w-2.5 h-2.5 bg-[#0A246A] border border-white cursor-nwse-resize z-30"
              />
            </>
          )}

          {/* Win32 Title Bar (preservada retrô Delphi 7; duplo clique edita Caption do Form) */}
          <div
            onDoubleClick={() => {
              if (isRunning || !onUpdateForm) return;
              setFormCaptionDraft(project.formCaption);
              setIsEditingFormCaption(true);
            }}
            title={!isRunning && onUpdateForm ? 'Duplo clique para editar o título do formulário' : undefined}
            className="h-7 px-2 bg-gradient-to-r from-[#0A246A] to-[#A6CAF0] flex items-center justify-between select-none"
          >
            {!isRunning && isEditingFormCaption ? (
              <input
                type="text"
                autoFocus
                aria-label="Editar título do formulário"
                value={formCaptionDraft}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setFormCaptionDraft(e.target.value)}
                onBlur={commitFormCaption}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitFormCaption();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    setIsEditingFormCaption(false);
                  }
                }}
                className="flex-1 mr-2 h-5 px-1.5 text-xs font-bold bg-white text-slate-900 border border-[#0A246A] focus:outline-none"
              />
            ) : (
              <span className="text-xs font-bold text-white truncate tracking-tight">
                {activeCaption}
              </span>
            )}
            <div className="flex items-center gap-0.5 shrink-0">
              <span className="w-4 h-4 bg-[#D4D0C8] win98-bevel-out text-[10px] font-bold text-slate-900 flex items-center justify-center">
                _
              </span>
              <span className="w-4 h-4 bg-[#D4D0C8] win98-bevel-out text-[10px] font-bold text-slate-900 flex items-center justify-center">
                □
              </span>
              <button
                type="button"
                onClick={() => isRunning && onStopRunning()}
                title={isRunning ? 'Fechar janela em execução' : 'Form Designer'}
                className="w-4 h-4 bg-[#D4D0C8] win98-bevel-out text-[10px] font-bold text-slate-900 flex items-center justify-center cursor-pointer"
              >
                ×
              </button>
            </div>
          </div>

          {/* Client Area (preservada retrô #D4D0C8 + vcl-grid-bg) */}
          <div
            onMouseDown={(e) => {
              if (isRunning) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(0, Math.round((e.clientX - rect.left) / 8) * 8);
              const y = Math.max(0, Math.round((e.clientY - rect.top) / 8) * 8);
              if (armedComponent) {
                onPlaceArmedComponent(x, y);
              } else {
                onSelectId(null);
              }
            }}
            style={{
              backgroundColor: isRunning ? project.formColor : undefined,
            }}
            className={`relative flex-1 overflow-hidden ${!isRunning ? 'vcl-grid-bg' : ''} ${
              armedComponent && !isRunning ? 'cursor-crosshair' : ''
            }`}
          >
            {activeComps.length === 0 && !isRunning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-none">
                <MousePointerClick className="w-6 h-6 text-slate-700/70 mb-2" />
                <p className="text-xs font-medium text-slate-800 bg-[#D4D0C8]/90 px-3 py-1.5 border border-slate-400/70 rounded">
                  Selecione um componente na paleta acima para começar
                </p>
              </div>
            )}

            {activeComps
              .filter((c) => !c.parentId || !activeComps.some((p) => p.id === c.parentId))
              .map((comp) => (
                <VclControlRenderer
                  key={comp.id}
                  comp={comp}
                  allComponents={activeComps}
                  isRunning={isRunning}
                  selectedId={selectedId}
                  onSelectId={onSelectId}
                  onStartMove={startMove}
                  onStartResize={startResize}
                  onUpdateComponent={onUpdateComponent}
                  onBindOrJumpEvent={onBindOrJumpEvent}
                  onTriggerRuntimeEvent={triggerRuntimeEvent}
                  onUpdateRuntimeField={updateRuntimeField}
                />
              ))}
          </div>
        </div>

        {/* Diálogo clássico ShowMessage do Delphi 7 */}
        {isRunning && dialogQueue.length > 0 && (
          <div className="absolute inset-0 bg-black/45 flex items-center justify-center z-40 p-4">
            <div className="w-full max-w-sm bg-[#D4D0C8] win98-bevel-out shadow-2xl">
              <div className="h-7 px-2 bg-[#0A246A] text-white text-xs font-bold flex items-center justify-between">
                <span>{project.projectName.replace('.dpr', '')}</span>
                <button
                  type="button"
                  onClick={dismissDialog}
                  className="w-4 h-4 bg-[#D4D0C8] win98-bevel-out text-slate-900 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              <div className="p-4 flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-blue-700 text-white flex items-center justify-center shrink-0">
                  <Info className="w-4 h-4" />
                </div>
                <p className="text-xs text-slate-900 leading-relaxed pt-1 break-words">
                  {dialogQueue[0]}
                </p>
              </div>
              <div className="pb-3 px-4 flex justify-center">
                <button
                  type="button"
                  onClick={dismissDialog}
                  className="px-6 py-1 bg-[#D4D0C8] win98-bevel-out text-xs font-medium text-slate-900 cursor-pointer"
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {isRunning && runtimeError && (
        <div className="px-4 py-2 bg-ide-red/15 border-t border-ide-red/40 text-xs text-ide-red flex items-center justify-between gap-2 shrink-0">
          <span>Erro: {runtimeError}</span>
          <button
            type="button"
            onClick={dismissError}
            className="text-ide-text underline cursor-pointer shrink-0"
          >
            Dispensar
          </button>
        </div>
      )}

      {!hideFooter && (
        <footer className="px-3 py-1.5 bg-ide-elevated border-t border-ide-border text-[11px] font-mono text-ide-muted flex flex-wrap items-center justify-between gap-x-4 gap-y-1 tabular-nums shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ide-text">{activeComps.length} componentes</span>
            <span aria-hidden="true">·</span>
            <span>
              Formulário {project.formWidth}×{project.formHeight} px
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedComp ? (
              <>
                <span className="text-ide-accent font-semibold">
                  {selectedComp.name}: {selectedComp.type}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  x={Math.round(selectedComp.left)}, y={Math.round(selectedComp.top)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {Math.round(selectedComp.width)}×{Math.round(selectedComp.height)}
                </span>
              </>
            ) : (
              <span>
                Selecionado: {project.formName}: {project.formClass}
              </span>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}
