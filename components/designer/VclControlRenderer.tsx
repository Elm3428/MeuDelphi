'use client';

import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  Link2,
  Minus,
  Pencil,
  Play,
  Plug,
  Plus,
  RotateCw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import { COMPONENT_REGISTRY } from '@/lib/delphi/componentRegistry';
import type { VclComponent, VclComponentType } from '@/lib/delphi/types';

interface VclControlRendererProps {
  comp: VclComponent;
  allComponents: VclComponent[];
  isRunning: boolean;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  onStartMove: (comp: VclComponent, clientX: number, clientY: number) => void;
  onStartResize: (comp: VclComponent, clientX: number, clientY: number) => void;
  onUpdateComponent?: (id: string, patch: Partial<VclComponent>) => void;
  onBindOrJumpEvent: (compId: string, eventKey: keyof VclComponent['events']) => void;
  onTriggerRuntimeEvent: (
    comp: VclComponent,
    eventKey: keyof VclComponent['events'],
    overrideComps?: VclComponent[]
  ) => void;
  onUpdateRuntimeField: (id: string, patch: Partial<VclComponent>) => VclComponent[];
}

const CAPTION_COMPONENT_TYPES = new Set<VclComponentType>([
  'TButton',
  'TBitBtn',
  'TSpeedButton',
  'TLabel',
  'TCheckBox',
  'TRadioButton',
  'TPanel',
  'TGroupBox',
  'TDBText',
  'TDBCheckBox',
  'TDBRadioGroup',
]);

const TEXT_COMPONENT_TYPES = new Set<VclComponentType>([
  'TEdit',
  'TComboBox',
  'TDBEdit',
  'TDBComboBox',
]);

export default function VclControlRenderer({
  comp,
  allComponents,
  isRunning,
  selectedId,
  onSelectId,
  onStartMove,
  onStartResize,
  onUpdateComponent,
  onBindOrJumpEvent,
  onTriggerRuntimeEvent,
  onUpdateRuntimeField,
}: VclControlRendererProps) {
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [inlineDraft, setInlineDraft] = useState('');

  const isNonVisual = COMPONENT_REGISTRY[comp.type]?.isNonVisual ?? false;
  if (isRunning && !comp.visible) return null;
  if (isRunning && isNonVisual) return null;

  const isSelected = !isRunning && selectedId === comp.id;
  const supportsText = TEXT_COMPONENT_TYPES.has(comp.type);
  const supportsCaption = CAPTION_COMPONENT_TYPES.has(comp.type);
  const canEditInline = Boolean(onUpdateComponent && (supportsText || supportsCaption));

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

  const commitInlineEdit = () => {
    if (!onUpdateComponent) {
      setIsEditingInline(false);
      return;
    }
    if (supportsText) {
      onUpdateComponent(comp.id, { text: inlineDraft });
    } else if (supportsCaption) {
      onUpdateComponent(comp.id, { caption: inlineDraft });
    }
    setIsEditingInline(false);
  };

  const handleDesignMouseDown = (e: React.MouseEvent) => {
    if (isRunning || isEditingInline) return;
    e.stopPropagation();
    onSelectId(comp.id);
    // Evita iniciar arraste acidental no segundo clique de um duplo clique
    if (e.detail >= 2) return;
    onStartMove(comp, e.clientX, e.clientY);
  };

  const handleDesignDoubleClick = (e: React.MouseEvent) => {
    if (isRunning) return;
    e.stopPropagation();

    // Alt + Duplo clique ou componentes sem texto visível abrem o evento Pascal diretamente
    if (!e.altKey && canEditInline) {
      const initialValue = supportsText
        ? comp.text ?? ''
        : comp.caption ?? comp.name;
      setInlineDraft(initialValue);
      setIsEditingInline(true);
      return;
    }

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
          onClick={() => isRunning && onTriggerRuntimeEvent(comp, 'OnClick')}
          className="w-full h-full bg-[#D4D0C8] text-slate-900 win98-bevel-out active:win98-bevel-in flex items-center justify-center px-2 text-xs select-none disabled:opacity-50 cursor-pointer"
        >
          {comp.caption || comp.name}
        </button>
      );
      break;

    case 'TLabel':
    case 'TDBText':
      body = (
        <div className="w-full h-full flex items-center select-none whitespace-pre-wrap leading-tight">
          {comp.type === 'TDBText' && comp.dataField && (!comp.caption || comp.caption === comp.name)
            ? `[${comp.dataField}]`
            : comp.caption ?? comp.name}
        </div>
      );
      break;

    case 'TEdit':
    case 'TDBEdit':
      body = (
        <input
          type="text"
          readOnly={!isRunning || comp.readOnly}
          disabled={isRunning && !comp.enabled}
          placeholder={comp.type === 'TDBEdit' && comp.dataField ? comp.dataField : undefined}
          value={comp.text ?? ''}
          onChange={(e) => {
            if (!isRunning) return;
            const next = onUpdateRuntimeField(comp.id, { text: e.target.value });
            onTriggerRuntimeEvent(comp, 'OnChange', next);
          }}
          style={{ backgroundColor: comp.color || '#FFFFFF' }}
          className="w-full h-full px-1.5 text-xs win98-bevel-in focus:outline-none text-slate-900"
        />
      );
      break;

    case 'TMemo':
    case 'TDBMemo':
      body = (
        <textarea
          readOnly={!isRunning || comp.readOnly}
          disabled={isRunning && !comp.enabled}
          placeholder={comp.type === 'TDBMemo' && comp.dataField ? comp.dataField : undefined}
          value={(comp.lines ?? []).join('\n')}
          onChange={(e) => {
            if (!isRunning) return;
            const next = onUpdateRuntimeField(comp.id, { lines: e.target.value.split('\n') });
            onTriggerRuntimeEvent(comp, 'OnChange', next);
          }}
          style={{ backgroundColor: comp.color || '#FFFFFF' }}
          className="w-full h-full p-1.5 text-xs win98-bevel-in resize-none focus:outline-none text-slate-900 font-mono"
        />
      );
      break;

    case 'TCheckBox':
    case 'TDBCheckBox':
      body = (
        <label className="w-full h-full flex items-center gap-1.5 text-xs text-slate-900 select-none cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(comp.checked)}
            disabled={!isRunning || !comp.enabled}
            onChange={(e) => {
              if (!isRunning) return;
              const next = onUpdateRuntimeField(comp.id, { checked: e.target.checked });
              onTriggerRuntimeEvent(comp, 'OnClick', next);
            }}
            className="w-3.5 h-3.5 accent-blue-700"
          />
          <span className="truncate">{comp.caption || comp.dataField || comp.name}</span>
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
              const next = onUpdateRuntimeField(comp.id, { checked: e.target.checked });
              onTriggerRuntimeEvent(comp, 'OnClick', next);
            }}
            className="w-3.5 h-3.5 accent-blue-700"
          />
          <span className="truncate">{comp.caption || comp.name}</span>
        </label>
      );
      break;

    case 'TListBox':
    case 'TDBListBox':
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
                  const next = onUpdateRuntimeField(comp.id, { itemIndex: idx });
                  onTriggerRuntimeEvent(comp, 'OnClick', next);
                }}
                onDoubleClick={() => isRunning && onTriggerRuntimeEvent(comp, 'OnDblClick')}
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
    case 'TDBComboBox':
    case 'TDBLookupComboBox':
      body = (
        <select
          disabled={!isRunning || !comp.enabled}
          value={comp.text ?? ''}
          onChange={(e) => {
            if (!isRunning) return;
            const next = onUpdateRuntimeField(comp.id, { text: e.target.value });
            onTriggerRuntimeEvent(comp, 'OnChange', next);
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

    case 'TDBGrid':
      body = (
        <div
          style={{ backgroundColor: comp.color || '#FFFFFF' }}
          className="w-full h-full win98-bevel-in overflow-hidden text-[11px] flex flex-col"
        >
          <div className="grid grid-cols-[18px_72px_1fr_100px] bg-[#D4D0C8] border-b border-slate-400 font-semibold text-slate-900 shrink-0">
            <div className="px-1 py-0.5 border-r border-slate-400 text-center" />
            <div className="px-1.5 py-0.5 border-r border-slate-400 truncate">CODIGO</div>
            <div className="px-1.5 py-0.5 border-r border-slate-400 truncate">NOME</div>
            <div className="px-1.5 py-0.5 truncate">CIDADE</div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {[0, 1, 2, 3].map((r) => (
              <div
                key={r}
                className={`grid grid-cols-[18px_72px_1fr_100px] border-b border-slate-200 ${
                  r === 0 ? 'bg-[#0A246A]/10' : ''
                }`}
              >
                <div className="px-0.5 py-0.5 bg-[#D4D0C8] border-r border-slate-400 flex items-center justify-center">
                  {r === 0 && <Play className="w-2.5 h-2.5 fill-slate-800 text-slate-800" />}
                </div>
                <div className="px-1.5 py-0.5 border-r border-slate-200 text-slate-500 truncate">
                  {r === 0 && comp.dataSource ? `(${comp.dataSource})` : ''}
                </div>
                <div className="px-1.5 py-0.5 border-r border-slate-200 text-slate-400 truncate" />
                <div className="px-1.5 py-0.5 text-slate-400 truncate" />
              </div>
            ))}
          </div>
        </div>
      );
      break;

    case 'TDBNavigator': {
      const navButtons = [
        { key: 'First', title: 'First (Primeiro)', icon: <SkipBack className="w-3 h-3" /> },
        { key: 'Prior', title: 'Prior (Anterior)', icon: <ChevronLeft className="w-3 h-3" /> },
        { key: 'Next', title: 'Next (Próximo)', icon: <ChevronRight className="w-3 h-3" /> },
        { key: 'Last', title: 'Last (Último)', icon: <SkipForward className="w-3 h-3" /> },
        { key: 'Insert', title: 'Insert (Novo)', icon: <Plus className="w-3 h-3" /> },
        { key: 'Delete', title: 'Delete (Excluir)', icon: <Minus className="w-3 h-3" /> },
        { key: 'Edit', title: 'Edit (Editar)', icon: <Pencil className="w-3 h-3" /> },
        { key: 'Post', title: 'Post (Gravar)', icon: <Check className="w-3 h-3 text-emerald-700" /> },
        { key: 'Cancel', title: 'Cancel (Cancelar)', icon: <X className="w-3 h-3 text-red-700" /> },
        { key: 'Refresh', title: 'Refresh (Atualizar)', icon: <RotateCw className="w-3 h-3 text-blue-700" /> },
      ];
      body = (
        <div className="w-full h-full bg-[#D4D0C8] win98-bevel-out grid grid-cols-10">
          {navButtons.map((btn) => (
            <button
              key={btn.key}
              type="button"
              disabled={isRunning && !comp.enabled}
              title={btn.title}
              onClick={() => isRunning && onTriggerRuntimeEvent(comp, 'OnClick')}
              className="h-full bg-[#D4D0C8] win98-bevel-out active:win98-bevel-in flex items-center justify-center text-slate-900 disabled:opacity-50 cursor-pointer"
            >
              {btn.icon}
            </button>
          ))}
        </div>
      );
      break;
    }

    case 'TDBRadioGroup':
      body = (
        <fieldset className="w-full h-full border border-slate-400 rounded-xs px-2 pb-1.5 pt-0.5 overflow-y-auto">
          <legend className="px-1 text-xs text-slate-800">{comp.caption || comp.name}</legend>
          <div className="space-y-1 pt-0.5">
            {(comp.items ?? ['Opção A', 'Opção B']).map((item, idx) => (
              <label
                key={`${comp.id}-rb-${idx}`}
                className="flex items-center gap-1.5 text-xs text-slate-900 select-none cursor-pointer"
              >
                <input
                  type="radio"
                  name={`dbrg-${comp.id}`}
                  checked={(comp.itemIndex ?? 0) === idx}
                  disabled={!isRunning || !comp.enabled}
                  onChange={() => {
                    if (!isRunning) return;
                    const next = onUpdateRuntimeField(comp.id, { itemIndex: idx });
                    onTriggerRuntimeEvent(comp, 'OnClick', next);
                  }}
                  className="w-3.5 h-3.5 accent-blue-700"
                />
                <span className="truncate">{item}</span>
              </label>
            ))}
          </div>
        </fieldset>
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

    case 'TDataSource':
    case 'TClientDataSet':
    case 'TDataSetProvider':
    case 'TXMLTransform':
    case 'TXMLTransformProvider':
    case 'TXMLTransformClient': {
      const badgeMap: Record<string, string> = {
        TDataSource: 'DS',
        TClientDataSet: 'CDS',
        TDataSetProvider: 'DSP',
        TXMLTransform: 'XMLT',
        TXMLTransformProvider: 'XMLP',
        TXMLTransformClient: 'XMLC',
      };
      body = (
        <div
          title={`${comp.name}: ${comp.type}${comp.dataSet ? ` (DataSet=${comp.dataSet})` : ''}`}
          className="w-8 h-8 bg-[#D4D0C8] win98-bevel-out flex flex-col items-center justify-center text-sky-900"
        >
          <Link2 className="w-3.5 h-3.5" />
          <span className="text-[7px] font-bold leading-none tracking-tighter mt-0.5">
            {badgeMap[comp.type] ?? 'DATA'}
          </span>
        </div>
      );
      break;
    }

    case 'TSQLConnection':
    case 'TSQLDataSet':
    case 'TSQLQuery':
    case 'TSQLStoredProc':
    case 'TSQLTable':
    case 'TSQLMonitor': {
      const sqlBadgeMap: Record<string, string> = {
        TSQLConnection: 'SQLC',
        TSQLDataSet: 'SQLD',
        TSQLQuery: 'SQLQ',
        TSQLStoredProc: 'SQLP',
        TSQLTable: 'SQLT',
        TSQLMonitor: 'SQLM',
      };
      body = (
        <div
          title={`${comp.name}: ${comp.type}${comp.sqlConnection ? ` (SQLConnection=${comp.sqlConnection})` : ''}`}
          className="w-8 h-8 bg-[#D4D0C8] win98-bevel-out flex flex-col items-center justify-center text-indigo-900"
        >
          <Plug className="w-3.5 h-3.5" />
          <span className="text-[7px] font-bold leading-none tracking-tighter mt-0.5">
            {sqlBadgeMap[comp.type] ?? 'DBX'}
          </span>
        </div>
      );
      break;
    }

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

  const childControls = allComponents.filter((c) => c.parentId === comp.id);

  return (
    <div
      style={commonStyle}
      onMouseDown={handleDesignMouseDown}
      onDoubleClick={handleDesignDoubleClick}
      className={`absolute ${!isRunning && !isEditingInline ? 'cursor-move' : ''} ${
        isSelected || isEditingInline ? 'ring-1 ring-slate-900 z-20' : 'z-10'
      }`}
    >
      <div className={`w-full h-full ${!isRunning ? 'pointer-events-none' : ''}`}>{body}</div>

      {!isRunning && isEditingInline && (
        <input
          type="text"
          autoFocus
          aria-label={`Editar texto de ${comp.name}`}
          value={inlineDraft}
          onFocus={(e) => e.currentTarget.select()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onChange={(e) => setInlineDraft(e.target.value)}
          onBlur={commitInlineEdit}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              e.preventDefault();
              commitInlineEdit();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              setIsEditingInline(false);
            }
          }}
          className="absolute inset-0 min-w-[120px] min-h-[24px] px-1.5 text-xs font-sans bg-white text-slate-900 border-2 border-[#0A246A] shadow-md focus:outline-none z-40"
        />
      )}

      {childControls.map((child) => (
        <VclControlRenderer
          key={child.id}
          comp={child}
          allComponents={allComponents}
          isRunning={isRunning}
          selectedId={selectedId}
          onSelectId={onSelectId}
          onStartMove={onStartMove}
          onStartResize={onStartResize}
          onUpdateComponent={onUpdateComponent}
          onBindOrJumpEvent={onBindOrJumpEvent}
          onTriggerRuntimeEvent={onTriggerRuntimeEvent}
          onUpdateRuntimeField={onUpdateRuntimeField}
        />
      ))}

      {isSelected && !isEditingInline && (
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
              onStartResize(comp, e.clientX, e.clientY);
            }}
            className="absolute -bottom-1 -right-1 w-2.5 h-2.5 bg-blue-700 border border-white cursor-nwse-resize"
          />
        </>
      )}
    </div>
  );
}
