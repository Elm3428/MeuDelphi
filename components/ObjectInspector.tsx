'use client';

import React, { useState } from 'react';
import { Code2, Trash2 } from 'lucide-react';
import type { DelphiProject, VclComponent } from '@/lib/delphi/types';

interface ObjectInspectorProps {
  project: DelphiProject;
  selectedId: string | null; // null = Form itself
  onSelectId: (id: string | null) => void;
  onUpdateForm: (patch: Partial<DelphiProject>) => void;
  onUpdateComponent: (id: string, patch: Partial<VclComponent>) => void;
  onDeleteComponent: (id: string) => void;
  onBindOrJumpEvent: (compId: string, eventKey: keyof VclComponent['events']) => void;
  isRunning: boolean;
}

const COLOR_PRESETS = [
  { label: 'clBtnFace', hex: '#D4D0C8' },
  { label: 'clWindow', hex: '#FFFFFF' },
  { label: 'clSilver', hex: '#C0C0C0' },
  { label: 'clNavy', hex: '#1E3A8A' },
  { label: 'clBlue', hex: '#2563EB' },
  { label: 'clTeal', hex: '#0F766E' },
  { label: 'clRed', hex: '#DC2626' },
];

export default function ObjectInspector({
  project,
  selectedId,
  onSelectId,
  onUpdateForm,
  onUpdateComponent,
  onDeleteComponent,
  onBindOrJumpEvent,
  isRunning,
}: ObjectInspectorProps) {
  const [tab, setTab] = useState<'properties' | 'events'>('properties');
  const selectedComp = selectedId
    ? project.components.find((c) => c.id === selectedId) ?? null
    : null;

  const renderRow = (label: string, control: React.ReactNode) => (
    <tr className="border-b border-slate-200 hover:bg-slate-50/70">
      <td className="w-[42%] px-3 py-1.5 text-xs font-medium text-slate-700 border-r border-slate-200 truncate">
        {label}
      </td>
      <td className="px-2.5 py-1 text-xs text-slate-900 font-mono">{control}</td>
    </tr>
  );

  return (
    <aside className="bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden h-full min-h-[540px]">
      <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900">Object Inspector</span>
        {selectedComp && !isRunning && (
          <button
            type="button"
            onClick={() => onDeleteComponent(selectedComp.id)}
            title="Remover componente selecionado"
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Excluir</span>
          </button>
        )}
      </div>

      {/* Component Selector */}
      <div className="p-2.5 border-b border-slate-200">
        <select
          aria-label="Selecionar componente no Object Inspector"
          value={selectedId ?? '__form__'}
          onChange={(e) => onSelectId(e.target.value === '__form__' ? null : e.target.value)}
          className="w-full text-xs font-mono bg-white border border-slate-300 rounded px-2.5 py-1.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="__form__">
            {project.formName}: {project.formClass}
          </option>
          {project.components.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}: {c.type}
            </option>
          ))}
        </select>
      </div>

      {/* Properties / Events Tabs */}
      <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs font-medium">
        <button
          type="button"
          onClick={() => setTab('properties')}
          className={`py-2 text-center border-b-2 transition-colors cursor-pointer ${
            tab === 'properties'
              ? 'border-blue-700 bg-white text-slate-900 font-semibold'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Properties
        </button>
        <button
          type="button"
          onClick={() => setTab('events')}
          className={`py-2 text-center border-b-2 transition-colors cursor-pointer ${
            tab === 'events'
              ? 'border-blue-700 bg-white text-slate-900 font-semibold'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Events
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'properties' ? (
          <table className="w-full border-collapse table-fixed">
            <tbody>
              {!selectedComp ? (
                <>
                  {renderRow(
                    'Name',
                    <input
                      type="text"
                      disabled={isRunning}
                      value={project.formName}
                      onChange={(e) => onUpdateForm({ formName: e.target.value })}
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded"
                    />
                  )}
                  {renderRow(
                    'Caption',
                    <input
                      type="text"
                      disabled={isRunning}
                      value={project.formCaption}
                      onChange={(e) => onUpdateForm({ formCaption: e.target.value })}
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded"
                    />
                  )}
                  {renderRow(
                    'Width',
                    <input
                      type="number"
                      disabled={isRunning}
                      min={280}
                      max={960}
                      value={project.formWidth}
                      onChange={(e) => onUpdateForm({ formWidth: Number(e.target.value) || 520 })}
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                    />
                  )}
                  {renderRow(
                    'Height',
                    <input
                      type="number"
                      disabled={isRunning}
                      min={220}
                      max={720}
                      value={project.formHeight}
                      onChange={(e) => onUpdateForm({ formHeight: Number(e.target.value) || 360 })}
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                    />
                  )}
                  {renderRow(
                    'Color',
                    <select
                      disabled={isRunning}
                      value={project.formColor}
                      onChange={(e) => onUpdateForm({ formColor: e.target.value })}
                      className="w-full bg-transparent focus:outline-none py-0.5"
                    >
                      {COLOR_PRESETS.map((cp) => (
                        <option key={cp.hex} value={cp.hex}>
                          {cp.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {renderRow('Unit', <span className="text-slate-500">{project.unitName}.pas</span>)}
                </>
              ) : (
                <>
                  {renderRow(
                    'Name',
                    <input
                      type="text"
                      disabled={isRunning}
                      value={selectedComp.name}
                      onChange={(e) => onUpdateComponent(selectedComp.id, { name: e.target.value })}
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded"
                    />
                  )}
                  {renderRow('Class', <span className="text-slate-500">{selectedComp.type}</span>)}
                  {selectedComp.caption !== undefined &&
                    renderRow(
                      'Caption',
                      <input
                        type="text"
                        disabled={isRunning}
                        value={selectedComp.caption}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, { caption: e.target.value })
                        }
                        className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded"
                      />
                    )}
                  {selectedComp.text !== undefined &&
                    renderRow(
                      'Text',
                      <input
                        type="text"
                        disabled={isRunning}
                        value={selectedComp.text}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, { text: e.target.value })
                        }
                        className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded"
                      />
                    )}
                  {renderRow(
                    'Left',
                    <input
                      type="number"
                      disabled={isRunning}
                      value={Math.round(selectedComp.left)}
                      onChange={(e) =>
                        onUpdateComponent(selectedComp.id, { left: Number(e.target.value) || 0 })
                      }
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                    />
                  )}
                  {renderRow(
                    'Top',
                    <input
                      type="number"
                      disabled={isRunning}
                      value={Math.round(selectedComp.top)}
                      onChange={(e) =>
                        onUpdateComponent(selectedComp.id, { top: Number(e.target.value) || 0 })
                      }
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                    />
                  )}
                  {renderRow(
                    'Width',
                    <input
                      type="number"
                      disabled={isRunning}
                      min={16}
                      value={Math.round(selectedComp.width)}
                      onChange={(e) =>
                        onUpdateComponent(selectedComp.id, {
                          width: Math.max(16, Number(e.target.value) || 80),
                        })
                      }
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                    />
                  )}
                  {renderRow(
                    'Height',
                    <input
                      type="number"
                      disabled={isRunning}
                      min={16}
                      value={Math.round(selectedComp.height)}
                      onChange={(e) =>
                        onUpdateComponent(selectedComp.id, {
                          height: Math.max(16, Number(e.target.value) || 24),
                        })
                      }
                      className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                    />
                  )}
                  {selectedComp.color !== undefined &&
                    renderRow(
                      'Color',
                      <select
                        disabled={isRunning}
                        value={selectedComp.color}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, { color: e.target.value })
                        }
                        className="w-full bg-transparent focus:outline-none py-0.5"
                      >
                        {COLOR_PRESETS.map((cp) => (
                          <option key={cp.hex} value={cp.hex}>
                            {cp.label}
                          </option>
                        ))}
                      </select>
                    )}
                  {selectedComp.checked !== undefined &&
                    renderRow(
                      'Checked',
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isRunning}
                          checked={selectedComp.checked}
                          onChange={(e) =>
                            onUpdateComponent(selectedComp.id, { checked: e.target.checked })
                          }
                        />
                        <span>{selectedComp.checked ? 'True' : 'False'}</span>
                      </label>
                    )}
                  {selectedComp.type === 'TProgressBar' && (
                    <>
                      {renderRow(
                        'Position',
                        <input
                          type="number"
                          disabled={isRunning}
                          value={selectedComp.position ?? 0}
                          onChange={(e) =>
                            onUpdateComponent(selectedComp.id, {
                              position: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                        />
                      )}
                      {renderRow(
                        'Max',
                        <input
                          type="number"
                          disabled={isRunning}
                          value={selectedComp.max ?? 100}
                          onChange={(e) =>
                            onUpdateComponent(selectedComp.id, {
                              max: Number(e.target.value) || 100,
                            })
                          }
                          className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                        />
                      )}
                    </>
                  )}
                  {selectedComp.type === 'TTimer' &&
                    renderRow(
                      'Interval (ms)',
                      <input
                        type="number"
                        disabled={isRunning}
                        min={100}
                        step={100}
                        value={selectedComp.interval ?? 1000}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, {
                            interval: Math.max(100, Number(e.target.value) || 1000),
                          })
                        }
                        className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded tabular-nums"
                      />
                    )}
                  {selectedComp.type === 'TIBDatabase' && (
                    <>
                      {renderRow(
                        'DatabaseName',
                        <input
                          type="text"
                          disabled={isRunning}
                          value={selectedComp.databaseName ?? ''}
                          onChange={(e) =>
                            onUpdateComponent(selectedComp.id, { databaseName: e.target.value })
                          }
                          className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded"
                        />
                      )}
                      {renderRow(
                        'Connected',
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={isRunning}
                            checked={Boolean(selectedComp.connected)}
                            onChange={(e) =>
                              onUpdateComponent(selectedComp.id, { connected: e.target.checked })
                            }
                          />
                          <span>{selectedComp.connected ? 'True' : 'False'}</span>
                        </label>
                      )}
                    </>
                  )}
                  {selectedComp.type === 'TIBTable' &&
                    renderRow(
                      'TableName',
                      <input
                        type="text"
                        disabled={isRunning}
                        value={selectedComp.tableName ?? ''}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, { tableName: e.target.value })
                        }
                        className="w-full bg-transparent focus:outline-none focus:bg-blue-50 px-1 py-0.5 rounded"
                      />
                    )}
                  {(selectedComp.type === 'TIBTransaction' ||
                    selectedComp.type === 'TIBTable' ||
                    selectedComp.type === 'TIBQuery' ||
                    selectedComp.type === 'TIBDataSet' ||
                    selectedComp.type === 'TIBStoredProc') &&
                    renderRow(
                      'Active',
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isRunning}
                          checked={Boolean(selectedComp.active)}
                          onChange={(e) =>
                            onUpdateComponent(selectedComp.id, { active: e.target.checked })
                          }
                        />
                        <span>{selectedComp.active ? 'True' : 'False'}</span>
                      </label>
                    )}
                  {(selectedComp.type === 'TIBQuery' ||
                    selectedComp.type === 'TIBDataSet' ||
                    selectedComp.type === 'TIBSQL' ||
                    selectedComp.type === 'TIBUpdateSQL') &&
                    renderRow(
                      'SQL',
                      <textarea
                        rows={3}
                        disabled={isRunning}
                        value={(selectedComp.sql ?? []).join('\n')}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, { sql: e.target.value.split('\n') })
                        }
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded p-1 focus:outline-none focus:ring-1 focus:ring-blue-600"
                      />
                    )}
                  {renderRow(
                    'Enabled',
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isRunning}
                        checked={selectedComp.enabled}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, { enabled: e.target.checked })
                        }
                      />
                      <span>{selectedComp.enabled ? 'True' : 'False'}</span>
                    </label>
                  )}
                  {renderRow(
                    'Visible',
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isRunning}
                        checked={selectedComp.visible}
                        onChange={(e) =>
                          onUpdateComponent(selectedComp.id, { visible: e.target.checked })
                        }
                      />
                      <span>{selectedComp.visible ? 'True' : 'False'}</span>
                    </label>
                  )}
                  {(selectedComp.type === 'TListBox' ||
                    selectedComp.type === 'TComboBox' ||
                    selectedComp.type === 'TMemo') &&
                    renderRow(
                      selectedComp.type === 'TMemo' ? 'Lines' : 'Items',
                      <textarea
                        rows={3}
                        disabled={isRunning}
                        value={(selectedComp.type === 'TMemo'
                          ? selectedComp.lines
                          : selectedComp.items
                        )?.join('\n') ?? ''}
                        onChange={(e) => {
                          const arr = e.target.value.split('\n');
                          if (selectedComp.type === 'TMemo') {
                            onUpdateComponent(selectedComp.id, { lines: arr });
                          } else {
                            onUpdateComponent(selectedComp.id, { items: arr });
                          }
                        }}
                        className="w-full text-xs bg-slate-50 border border-slate-200 rounded p-1 focus:outline-none focus:ring-1 focus:ring-blue-600"
                      />
                    )}
                </>
              )}
            </tbody>
          </table>
        ) : (
          <div className="p-3 space-y-3">
            {!selectedComp ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                Selecione um componente visual no formulário (ex.: <span className="font-mono">TButton</span>,{' '}
                <span className="font-mono">TEdit</span>, <span className="font-mono">TTimer</span>) para vincular
                ou editar seus handlers Object Pascal.
              </p>
            ) : (
              <div className="space-y-2">
                {(
                  [
                    { key: 'OnClick', label: 'OnClick' },
                    { key: 'OnChange', label: 'OnChange' },
                    { key: 'OnDblClick', label: 'OnDblClick' },
                    ...(selectedComp.type === 'TTimer'
                      ? [{ key: 'OnTimer', label: 'OnTimer' }]
                      : []),
                    ...(selectedComp.type === 'TIBDatabase'
                      ? [{ key: 'BeforeConnect', label: 'BeforeConnect' }]
                      : []),
                    ...(selectedComp.type === 'TIBTable' ||
                    selectedComp.type === 'TIBQuery' ||
                    selectedComp.type === 'TIBDataSet'
                      ? [{ key: 'AfterOpen', label: 'AfterOpen' }]
                      : []),
                  ] as { key: keyof VclComponent['events']; label: string }[]
                ).map((ev) => {
                  const bound = selectedComp.events[ev.key];
                  return (
                    <div
                      key={ev.key}
                      className="flex items-center justify-between gap-2 p-2 border border-slate-200 rounded bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-800">{ev.label}</div>
                        <div className="text-xs font-mono text-slate-500 truncate">
                          {bound || '(não vinculado)'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => onBindOrJumpEvent(selectedComp.id, ev.key)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded hover:bg-blue-50 hover:border-blue-400 text-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        <span>{bound ? 'Editar' : 'Gerar'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
