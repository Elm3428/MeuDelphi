'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock, Database, Info, X } from 'lucide-react';
import type { DelphiProject, VclComponent, VclComponentType } from '@/lib/delphi/types';
import { executePascalEvent } from '@/lib/delphi/pascalRuntime';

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
  onBindOrJumpEvent: (compId: string, eventKey: keyof VclComponent['events']) => void;
  isRunning: boolean;
  onStopRunning: () => void;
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
  onBindOrJumpEvent,
  isRunning,
  onStopRunning,
}: FormDesignerProps) {
  const activeComps = isRunning ? runtimeComponents : project.components;
  const activeCaption = isRunning ? runtimeCaption : project.formCaption;

  const [dragState, setDragState] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origLeft: number;
    origTop: number;
    origWidth: number;
    origHeight: number;
  } | null>(null);

  const [dialogQueue, setDialogQueue] = useState<string[]>([]);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  const latestCompsRef = useRef(runtimeComponents);
  const latestCaptionRef = useRef(runtimeCaption);

  useEffect(() => {
    latestCompsRef.current = runtimeComponents;
    latestCaptionRef.current = runtimeCaption;
  }, [runtimeComponents, runtimeCaption]);

  // Handle TTimer ticks when running
  useEffect(() => {
    if (!isRunning) return;
    const activeTimers = runtimeComponents.filter(
      (c) => c.type === 'TTimer' && c.enabled && c.events.OnTimer
    );
    if (activeTimers.length === 0) return;

    const intervals = activeTimers.map((tmr) =>
      setInterval(() => {
        const currentComps = latestCompsRef.current;
        const stillActive = currentComps.find((x) => x.id === tmr.id);
        if (!stillActive || !stillActive.enabled || !stillActive.events.OnTimer) return;

        const res = executePascalEvent(
          project.pascalSource,
          stillActive.events.OnTimer,
          currentComps,
          stillActive.name,
          {
            formCaption: latestCaptionRef.current,
            setFormCaption: onSetRuntimeCaption,
          }
        );
        onSetRuntimeComponents(res.updatedComponents);
        if (res.messages.length > 0) {
          setDialogQueue((prev) => [...prev, ...res.messages]);
        }
        if (res.error) setRuntimeError(res.error);
        if (res.shouldClose) onStopRunning();
      }, Math.max(150, tmr.interval ?? 1000))
    );

    return () => {
      intervals.forEach(clearInterval);
    };
  }, [
    isRunning,
    runtimeComponents,
    project.pascalSource,
    onSetRuntimeComponents,
    onSetRuntimeCaption,
    onStopRunning,
  ]);

  // Dragging & resizing handlers in Design Mode
  useEffect(() => {
    if (!dragState || isRunning) return;
    const handleMove = (e: MouseEvent) => {
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const snap = (v: number) => Math.round(v / 8) * 8;
      if (dragState.mode === 'move') {
        onUpdateComponent(dragState.id, {
          left: Math.max(0, snap(dragState.origLeft + dx)),
          top: Math.max(0, snap(dragState.origTop + dy)),
        });
      } else {
        onUpdateComponent(dragState.id, {
          width: Math.max(24, snap(dragState.origWidth + dx)),
          height: Math.max(20, snap(dragState.origHeight + dy)),
        });
      }
    };
    const handleUp = () => setDragState(null);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [dragState, isRunning, onUpdateComponent]);

  const triggerRuntimeEvent = (
    comp: VclComponent,
    eventKey: keyof VclComponent['events'],
    overrideComps?: VclComponent[]
  ) => {
    const handler = comp.events[eventKey];
    if (!handler) return;
    const res = executePascalEvent(
      project.pascalSource,
      handler,
      overrideComps ?? latestCompsRef.current,
      comp.name,
      {
        formCaption: latestCaptionRef.current,
        setFormCaption: onSetRuntimeCaption,
      }
    );
    onSetRuntimeComponents(res.updatedComponents);
    if (res.messages.length > 0) {
      setDialogQueue((prev) => [...prev, ...res.messages]);
    }
    if (res.error) setRuntimeError(res.error);
    if (res.shouldClose) onStopRunning();
  };

  const updateRuntimeField = (id: string, patch: Partial<VclComponent>) => {
    const next = latestCompsRef.current.map((c) => (c.id === id ? { ...c, ...patch } : c));
    onSetRuntimeComponents(next);
    return next;
  };

  const isNonVisualComponent = (type: VclComponent['type']) =>
    type === 'TTimer' || type.startsWith('TIB');

  const renderControl = (comp: VclComponent) => {
    const isNonVisual = isNonVisualComponent(comp.type);
    if (isRunning && !comp.visible) return null;
    if (isRunning && isNonVisual) return null;

    const isSelected = !isRunning && selectedId === comp.id;

    const commonStyle: React.CSSProperties = {
      left: `${comp.left}px`,
      top: `${comp.top}px`,
      width: isNonVisual ? '32px' : `${comp.width}px`,
      height: isNonVisual ? '32px' : `${comp.height}px`,
      fontFamily: 'Tahoma, "MS Sans Serif", Arial, sans-serif',
      fontSize: comp.font?.size ? `${Math.max(11, comp.font.size + 3)}px` : '12px',
      fontWeight: comp.font?.bold ? 700 : 400,
      color: comp.font?.color || '#0F172A',
      opacity: !isRunning && !comp.visible ? 0.45 : 1,
    };

    const handleDesignMouseDown = (e: React.MouseEvent) => {
      if (isRunning) return;
      e.stopPropagation();
      onSelectId(comp.id);
      setDragState({
        id: comp.id,
        mode: 'move',
        startX: e.clientX,
        startY: e.clientY,
        origLeft: comp.left,
        origTop: comp.top,
        origWidth: comp.width,
        origHeight: comp.height,
      });
    };

    const handleDesignDoubleClick = (e: React.MouseEvent) => {
      if (isRunning) return;
      e.stopPropagation();
      const defaultEv: keyof VclComponent['events'] =
        comp.type === 'TEdit' || comp.type === 'TComboBox'
          ? 'OnChange'
          : comp.type === 'TTimer'
          ? 'OnTimer'
          : 'OnClick';
      onBindOrJumpEvent(comp.id, defaultEv);
    };

    let body: React.ReactNode = null;

    switch (comp.type) {
      case 'TButton':
      case 'TBitBtn':
      case 'TSpeedButton':
        body = (
          <button
            type="button"
            disabled={isRunning && !comp.enabled}
            onClick={() => isRunning && triggerRuntimeEvent(comp, 'OnClick')}
            className="w-full h-full bg-[#D4D0C8] text-slate-900 win98-bevel-out active:win98-bevel-in flex items-center justify-center px-2 text-xs select-none disabled:opacity-50 cursor-pointer"
          >
            {comp.caption || comp.name}
          </button>
        );
        break;

      case 'TLabel':
        body = (
          <div className="w-full h-full flex items-center select-none whitespace-pre-wrap leading-tight">
            {comp.caption ?? comp.name}
          </div>
        );
        break;

      case 'TEdit':
        body = (
          <input
            type="text"
            readOnly={!isRunning || comp.readOnly}
            disabled={isRunning && !comp.enabled}
            value={comp.text ?? ''}
            onChange={(e) => {
              if (!isRunning) return;
              const next = updateRuntimeField(comp.id, { text: e.target.value });
              triggerRuntimeEvent(comp, 'OnChange', next);
            }}
            style={{ backgroundColor: comp.color || '#FFFFFF' }}
            className="w-full h-full px-1.5 text-xs win98-bevel-in focus:outline-none text-slate-900"
          />
        );
        break;

      case 'TMemo':
        body = (
          <textarea
            readOnly={!isRunning || comp.readOnly}
            disabled={isRunning && !comp.enabled}
            value={(comp.lines ?? []).join('\n')}
            onChange={(e) => {
              if (!isRunning) return;
              const next = updateRuntimeField(comp.id, { lines: e.target.value.split('\n') });
              triggerRuntimeEvent(comp, 'OnChange', next);
            }}
            style={{ backgroundColor: comp.color || '#FFFFFF' }}
            className="w-full h-full p-1.5 text-xs win98-bevel-in resize-none focus:outline-none text-slate-900 font-mono"
          />
        );
        break;

      case 'TCheckBox':
        body = (
          <label className="w-full h-full flex items-center gap-1.5 text-xs text-slate-900 select-none cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(comp.checked)}
              disabled={!isRunning || !comp.enabled}
              onChange={(e) => {
                if (!isRunning) return;
                const next = updateRuntimeField(comp.id, { checked: e.target.checked });
                triggerRuntimeEvent(comp, 'OnClick', next);
              }}
              className="w-3.5 h-3.5 accent-blue-700"
            />
            <span className="truncate">{comp.caption || comp.name}</span>
          </label>
        );
        break;

      case 'TRadioButton':
        body = (
          <label className="w-full h-full flex items-center gap-1.5 text-xs text-slate-900 select-none cursor-pointer">
            <input
              type="radio"
              checked={Boolean(comp.checked)}
              disabled={!isRunning || !comp.enabled}
              onChange={(e) => {
                if (!isRunning) return;
                const next = updateRuntimeField(comp.id, { checked: e.target.checked });
                triggerRuntimeEvent(comp, 'OnClick', next);
              }}
              className="w-3.5 h-3.5 accent-blue-700"
            />
            <span className="truncate">{comp.caption || comp.name}</span>
          </label>
        );
        break;

      case 'TListBox':
        body = (
          <div
            style={{ backgroundColor: comp.color || '#FFFFFF' }}
            className="w-full h-full win98-bevel-in overflow-y-auto p-0.5 text-xs text-slate-900"
          >
            {(comp.items ?? []).map((item, idx) => {
              const active = comp.itemIndex === idx;
              return (
                <div
                  key={`${comp.id}-item-${idx}`}
                  onClick={() => {
                    if (!isRunning) return;
                    const next = updateRuntimeField(comp.id, { itemIndex: idx });
                    triggerRuntimeEvent(comp, 'OnClick', next);
                  }}
                  onDoubleClick={() => isRunning && triggerRuntimeEvent(comp, 'OnDblClick')}
                  className={`px-1.5 py-0.5 truncate cursor-pointer ${
                    active ? 'bg-[#0A246A] text-white' : 'hover:bg-slate-100'
                  }`}
                >
                  {item}
                </div>
              );
            })}
          </div>
        );
        break;

      case 'TComboBox':
        body = (
          <select
            disabled={!isRunning || !comp.enabled}
            value={comp.text ?? ''}
            onChange={(e) => {
              if (!isRunning) return;
              const next = updateRuntimeField(comp.id, { text: e.target.value });
              triggerRuntimeEvent(comp, 'OnChange', next);
            }}
            style={{ backgroundColor: comp.color || '#FFFFFF' }}
            className="w-full h-full px-1 text-xs win98-bevel-in text-slate-900 focus:outline-none"
          >
            {comp.text && !(comp.items ?? []).includes(comp.text) && (
              <option value={comp.text}>{comp.text}</option>
            )}
            {(comp.items ?? []).map((item, idx) => (
              <option key={`${comp.id}-opt-${idx}`} value={item}>
                {item}
              </option>
            ))}
          </select>
        );
        break;

      case 'TPanel':
        body = (
          <div
            style={{
              backgroundColor: comp.color || '#D4D0C8',
              color: comp.font?.color || (comp.color === '#1E3A8A' ? '#FFFFFF' : '#0F172A'),
            }}
            className="w-full h-full win98-bevel-out flex items-center justify-center px-3 text-xs select-none"
          >
            {comp.caption}
          </div>
        );
        break;

      case 'TGroupBox':
        body = (
          <fieldset className="w-full h-full border border-slate-400 rounded-xs px-2 pb-2 pt-0">
            <legend className="px-1 text-xs text-slate-800">{comp.caption || comp.name}</legend>
          </fieldset>
        );
        break;

      case 'TProgressBar': {
        const min = comp.min ?? 0;
        const max = Math.max(min + 1, comp.max ?? 100);
        const pos = Math.max(min, Math.min(max, comp.position ?? 0));
        const pct = ((pos - min) / (max - min)) * 100;
        body = (
          <div className="w-full h-full bg-[#D4D0C8] win98-bevel-in p-0.5 overflow-hidden">
            <div
              style={{ width: `${pct}%` }}
              className="h-full bg-[#0A246A] transition-all duration-150"
            />
          </div>
        );
        break;
      }

      case 'TStringGrid':
        body = (
          <div className="w-full h-full bg-white win98-bevel-in overflow-hidden text-[11px]">
            <div className="grid grid-cols-3 bg-[#D4D0C8] border-b border-slate-400 font-semibold">
              <div className="px-1.5 py-0.5 border-r border-slate-400">Col 0</div>
              <div className="px-1.5 py-0.5 border-r border-slate-400">Col 1</div>
              <div className="px-1.5 py-0.5">Col 2</div>
            </div>
            {[0, 1, 2].map((r) => (
              <div key={r} className="grid grid-cols-3 border-b border-slate-200">
                <div className="px-1.5 py-0.5 bg-[#D4D0C8] border-r border-slate-400">Row {r + 1}</div>
                <div className="px-1.5 py-0.5 border-r border-slate-200 text-slate-600">—</div>
                <div className="px-1.5 py-0.5 text-slate-600">—</div>
              </div>
            ))}
          </div>
        );
        break;

      case 'TTimer':
        body = (
          <div
            title={`${comp.name}: TTimer (Interval=${comp.interval ?? 1000}ms)`}
            className="w-8 h-8 bg-[#D4D0C8] win98-bevel-out flex items-center justify-center text-slate-800"
          >
            <Clock className="w-4 h-4" />
          </div>
        );
        break;

      case 'TIBDatabase':
      case 'TIBTransaction':
      case 'TIBTable':
      case 'TIBQuery':
      case 'TIBDataSet':
      case 'TIBSQL':
      case 'TIBStoredProc':
      case 'TIBUpdateSQL':
        body = (
          <div
            title={`${comp.name}: ${comp.type}`}
            className="w-8 h-8 bg-[#D4D0C8] win98-bevel-out flex flex-col items-center justify-center text-amber-900"
          >
            <Database className="w-3.5 h-3.5" />
            <span className="text-[7px] font-bold leading-none tracking-tighter mt-0.5">
              {comp.type.replace('TIB', '').slice(0, 4).toUpperCase()}
            </span>
          </div>
        );
        break;
    }

    return (
      <div
        key={comp.id}
        style={commonStyle}
        onMouseDown={handleDesignMouseDown}
        onDoubleClick={handleDesignDoubleClick}
        className={`absolute ${
          !isRunning ? 'cursor-move' : ''
        } ${isSelected ? 'ring-1 ring-slate-900 z-20' : 'z-10'}`}
      >
        <div className={`w-full h-full ${!isRunning ? 'pointer-events-none' : ''}`}>{body}</div>

        {/* Delphi 7 8-point Selection Handles */}
        {isSelected && (
          <>
            <span className="absolute -top-1 -left-1 w-2 h-2 bg-slate-900" />
            <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-900" />
            <span className="absolute -top-1 -right-1 w-2 h-2 bg-slate-900" />
            <span className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-2 bg-slate-900" />
            <span className="absolute top-1/2 -right-1 -translate-y-1/2 w-2 h-2 bg-slate-900" />
            <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-slate-900" />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-slate-900" />
            <span
              onMouseDown={(e) => {
                e.stopPropagation();
                setDragState({
                  id: comp.id,
                  mode: 'resize',
                  startX: e.clientX,
                  startY: e.clientY,
                  origLeft: comp.left,
                  origTop: comp.top,
                  origWidth: comp.width,
                  origHeight: comp.height,
                });
              }}
              className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-blue-700 border border-white cursor-nwse-resize"
            />
          </>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden h-full min-h-[540px]">
      {/* Canvas Header Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-700">
          <span className="font-semibold text-slate-900">
            {isRunning ? `Executando ${project.projectName}` : `Form Designer — ${project.formName} (${project.formClass})`}
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span className="font-mono text-slate-500 tabular-nums">
            {project.formWidth}×{project.formHeight}px
          </span>
          <span aria-hidden="true" className="text-slate-400">·</span>
          <span className="text-slate-600 tabular-nums">
            {activeComps.length} componentes
          </span>
        </div>

        <div className="text-xs text-slate-500 hidden sm:block">
          {isRunning
            ? 'Modo Runtime ativo: clique nos controles para executar Object Pascal'
            : armedComponent
            ? `Clique no formulário para posicionar ${armedComponent}`
            : 'Arraste para mover · Duplo clique para editar evento'}
        </div>
      </div>

      {/* Main Form Workspace Area */}
      <div className="flex-1 bg-slate-100 p-6 overflow-auto flex items-start justify-center relative">
        {/* Classic Windows / Delphi 7 Form Window */}
        <div
          style={{
            width: `${project.formWidth}px`,
            minHeight: `${project.formHeight}px`,
          }}
          className="bg-[#D4D0C8] win98-bevel-out shadow-lg flex flex-col shrink-0 relative"
        >
          {/* Win32 Title Bar */}
          <div className="h-7 px-2 bg-gradient-to-r from-[#0A246A] to-[#A6CAF0] flex items-center justify-between select-none">
            <span className="text-xs font-bold text-white truncate tracking-tight">
              {activeCaption}
            </span>
            <div className="flex items-center gap-0.5">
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

          {/* Client Area */}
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
            className={`relative flex-1 overflow-hidden ${
              !isRunning ? 'vcl-grid-bg' : ''
            } ${armedComponent && !isRunning ? 'cursor-crosshair' : ''}`}
          >
            {activeComps.map(renderControl)}
          </div>
        </div>

        {/* Authentic Delphi ShowMessage Dialog Overlay */}
        {isRunning && dialogQueue.length > 0 && (
          <div className="absolute inset-0 bg-slate-900/25 flex items-center justify-center z-40 p-4">
            <div className="w-full max-w-sm bg-[#D4D0C8] win98-bevel-out shadow-xl">
              <div className="h-7 px-2 bg-[#0A246A] text-white text-xs font-bold flex items-center justify-between">
                <span>{project.projectName.replace('.dpr', '')}</span>
                <button
                  type="button"
                  onClick={() => setDialogQueue((q) => q.slice(1))}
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
                  onClick={() => setDialogQueue((q) => q.slice(1))}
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
        <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-red-800 flex items-center justify-between gap-2">
          <span>Erro de execução Pascal: {runtimeError}</span>
          <button
            type="button"
            onClick={() => setRuntimeError(null)}
            className="text-red-700 underline cursor-pointer"
          >
            Dispensar
          </button>
        </div>
      )}
    </div>
  );
}
