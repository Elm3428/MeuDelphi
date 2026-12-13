'use client';

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  ListTree,
  SlidersHorizontal,
  Trash2,
  Zap,
} from 'lucide-react';
import { PanelHeader } from '@/components/ui/PanelHeader';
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

const PROPERTY_HINTS: Record<string, string> = {
  Name: 'Nome identificador do componente no código Pascal e no arquivo DFM.',
  Class: 'Classe VCL instanciada em tempo de execução.',
  Caption: 'Texto exibido na barra de título, rótulo ou botão do controle.',
  Text: 'Texto editável contido atualmente no controle.',
  Color: 'Cor de fundo aplicada à superfície do componente.',
  Left: 'Distância em pixels da borda esquerda do formulário pai.',
  Top: 'Distância em pixels da borda superior do formulário pai.',
  Width: 'Largura total do componente em pixels.',
  Height: 'Altura total do componente em pixels.',
  Enabled: 'Define se o controle responde a cliques e entradas do usuário.',
  Visible: 'Controla a visibilidade do componente quando o aplicativo executa.',
  Checked: 'Estado marcado/desmarcado do CheckBox ou RadioButton.',
  Position: 'Valor atual preenchido na barra de progresso (TProgressBar).',
  Max: 'Valor máximo da escala de progresso.',
  'Interval (ms)': 'Intervalo em milissegundos entre disparos do evento OnTimer.',
  DatabaseName: 'Caminho ou alias do banco de dados (.GDB / .FDB / servidor).',
  Connected: 'Indica se a conexão com o servidor de banco está aberta.',
  ConnectionName: 'Nome da configuração de conexão dbExpress (ex.: IBConnection).',
  DriverName: 'Driver dbExpress utilizado (ex.: Interbase, Firebird, MySQL, Oracle).',
  SQLConnection: 'Componente TSQLConnection usado para comunicação com o banco.',
  StoredProcName: 'Nome da Stored Procedure executada pelo componente.',
  CommandText: 'Comando SQL ou instrução executada pelo TSQLDataSet.',
  TableName: 'Nome da tabela associada ao dataset TIBTable ou TSQLTable.',
  Active: 'Define se a transação, consulta SQL ou DataSet está ativo.',
  SQL: 'Instrução SQL executada pelo componente.',
  DataSet: 'Componente DataSet (TIB*, TSQL*, TClientDataSet) ligado a este componente.',
  AutoEdit: 'Entra automaticamente em modo de edição quando controles vinculados são alterados.',
  ProviderName: 'Nome do TDataSetProvider ou TXMLTransformProvider de origem.',
  FileName: 'Arquivo XML/CDS/Log associado ao componente.',
  DataSource: 'Componente TDataSource que alimenta este controle visual de dados.',
  DataField: 'Nome da coluna/campo da tabela vinculada (ex.: NOME, CIDADE).',
  ReadOnly: 'Impede edição direta do conteúdo pelo usuário em tempo de execução.',
  Lines: 'Linhas de texto exibidas dentro do TMemo ou TDBMemo.',
  Items: 'Lista de opções disponíveis no controle.',
  Unit: 'Arquivo .PAS associado a este formulário.',
};

const IDENTIFIER_REGEX = /^[A-Za-z_]\w*$/;

const INPUT_CLASS =
  'w-full bg-transparent border border-transparent focus:border-ide-accent focus:bg-ide-surface px-1 py-0.5 text-[11px] text-ide-text transition-colors focus:outline-none disabled:opacity-50';

function ValidatedNameInput({
  value,
  disabled,
  takenNamesLower,
  onCommit,
}: {
  value: string;
  disabled: boolean;
  takenNamesLower: Set<string>;
  onCommit: (nextName: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);

  const validate = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed || !IDENTIFIER_REGEX.test(trimmed)) {
      return 'Use identificador Pascal válido (ex.: Edit1, Btn_OK).';
    }
    if (takenNamesLower.has(trimmed.toLowerCase())) {
      return `O nome "${trimmed}" já está em uso neste formulário.`;
    }
    return null;
  };

  const tryCommit = () => {
    const trimmed = draft.trim();
    if (trimmed === value) {
      setError(null);
      return;
    }
    const err = validate(trimmed);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    onCommit(trimmed);
  };

  return (
    <div className="space-y-1">
      <input
        type="text"
        disabled={disabled}
        value={draft}
        onChange={(e) => {
          const next = e.target.value;
          setDraft(next);
          if (error) setError(validate(next));
        }}
        onBlur={tryCommit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            tryCommit();
          } else if (e.key === 'Escape') {
            setDraft(value);
            setError(null);
          }
        }}
        className={`w-full px-1 py-0.5 text-[11px] focus:outline-none transition-colors disabled:opacity-50 ${
          error
            ? 'bg-ide-red/15 text-ide-red border border-ide-red/60'
            : 'bg-transparent text-ide-text border border-transparent focus:border-ide-accent focus:bg-ide-surface'
        }`}
      />
      {error && <div className="text-[10px] font-sans text-ide-red leading-tight">{error}</div>}
    </div>
  );
}

function NumericDraftInput({
  value,
  disabled,
  min,
  max,
  fallback,
  onCommit,
}: {
  value: number;
  disabled: boolean;
  min?: number;
  max?: number;
  fallback: number;
  onCommit: (num: number) => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(value)));

  const commit = () => {
    const trimmed = draft.trim();
    const parsed = trimmed === '' ? NaN : Number(trimmed);
    let next = Number.isFinite(parsed) ? Math.round(parsed) : fallback;
    if (min !== undefined) next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    setDraft(String(next));
    if (next !== Math.round(value)) {
      onCommit(next);
    }
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      disabled={disabled}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
        } else if (e.key === 'Escape') {
          setDraft(String(Math.round(value)));
        }
      }}
      className={`${INPUT_CLASS} tabular-nums`}
    />
  );
}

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
  const [focusedProp, setFocusedProp] = useState<string>('Name');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const selectedComp = selectedId
    ? project.components.find((c) => c.id === selectedId) ?? null
    : null;

  const toggleGroup = (group: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  const renderGroupHeader = (groupTitle: string) => {
    const isCollapsed = Boolean(collapsedGroups[groupTitle]);
    return (
      <tr key={`grp-${groupTitle}`} className="bg-ide-elevated/85 border-b border-ide-border">
        <td colSpan={2} className="p-0">
          <button
            type="button"
            onClick={() => toggleGroup(groupTitle)}
            className="w-full px-2 py-1 flex items-center gap-1 text-[11px] font-semibold text-ide-text hover:bg-ide-elevated cursor-pointer text-left"
          >
            {isCollapsed ? (
              <ChevronRight className="w-3 h-3 text-ide-muted shrink-0" />
            ) : (
              <ChevronDown className="w-3 h-3 text-ide-muted shrink-0" />
            )}
            <span>{groupTitle}</span>
          </button>
        </td>
      </tr>
    );
  };

  const renderRow = (label: string, control: React.ReactNode) => {
    const isFocused = focusedProp === label;
    return (
      <tr
        key={label}
        onClick={() => setFocusedProp(label)}
        onFocus={() => setFocusedProp(label)}
        className={`border-b border-ide-border/60 transition-colors ${
          isFocused ? 'bg-ide-accent/10' : 'hover:bg-ide-elevated/50'
        }`}
      >
        <td
          className={`w-[44%] px-2.5 py-1 text-[11px] border-r border-ide-border/70 truncate align-top ${
            isFocused ? 'font-semibold text-ide-accent' : 'text-ide-text'
          }`}
        >
          {label}
        </td>
        <td className="px-1.5 py-0.5 text-[11px] text-ide-text font-mono">{control}</td>
      </tr>
    );
  };

  const takenForForm = new Set([
    project.formClass.toLowerCase(),
    ...project.components.map((c) => c.name.toLowerCase()),
  ]);

  const takenForComp = selectedComp
    ? new Set([
        project.formName.toLowerCase(),
        project.formClass.toLowerCase(),
        ...project.components
          .filter((c) => c.id !== selectedComp.id)
          .map((c) => c.name.toLowerCase()),
      ])
    : new Set<string>();

  return (
    <aside className="bg-ide-surface flex-1 flex flex-col overflow-hidden min-h-[240px] lg:min-h-0">
      <PanelHeader
        title="Object Inspector"
        icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
        actions={
          selectedComp &&
          !isRunning && (
            <button
              type="button"
              onClick={() => onDeleteComponent(selectedComp.id)}
              title="Remover componente selecionado"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-medium text-ide-red hover:bg-ide-red/15 rounded-[2px] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Excluir</span>
            </button>
          )
        }
      />

      {/* Seletor de componente */}
      <div className="p-1.5 border-b border-ide-border bg-ide-elevated/50 shrink-0">
        <div className="relative flex items-center">
          <select
            aria-label="Selecionar componente no Object Inspector"
            value={selectedId ?? '__form__'}
            onChange={(e) => onSelectId(e.target.value === '__form__' ? null : e.target.value)}
            className="appearance-none w-full text-[11px] font-mono bg-ide-surface border border-ide-border rounded-[2px] pl-2 pr-7 py-1 text-ide-text hover:border-ide-border-strong focus:outline-none cursor-pointer"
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
          <ChevronDown className="w-3 h-3 text-ide-muted absolute right-2 pointer-events-none" />
        </div>
      </div>

      {/* Abas clássicas Properties / Events */}
      <div className="px-1.5 pt-1 bg-ide-elevated border-b border-ide-border flex items-center gap-1 text-[11px] shrink-0">
        <button
          type="button"
          onClick={() => setTab('properties')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-t border-t border-x transition-colors cursor-pointer ${
            tab === 'properties'
              ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
              : 'border-transparent text-ide-muted hover:text-ide-text'
          }`}
        >
          <ListTree className="w-3 h-3 text-ide-accent" />
          <span>Properties</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('events')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-t border-t border-x transition-colors cursor-pointer ${
            tab === 'events'
              ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
              : 'border-transparent text-ide-muted hover:text-ide-text'
          }`}
        >
          <Zap className="w-3 h-3 text-ide-amber" />
          <span>Events</span>
        </button>
      </div>

      {/* Grade de Propriedades agrupada como na Figura 8.2 */}
      <div className="flex-1 overflow-y-auto bg-ide-surface">
        {tab === 'properties' ? (
          <table className="w-full border-collapse table-fixed">
            <tbody>
              {!selectedComp ? (
                <>
                  {renderGroupHeader('Identificação')}
                  {!collapsedGroups['Identificação'] && (
                    <>
                      {renderRow(
                        'Name',
                        <ValidatedNameInput
                          key={`form-name-${project.id}-${project.formName}`}
                          value={project.formName}
                          disabled={isRunning}
                          takenNamesLower={takenForForm}
                          onCommit={(nextName) => onUpdateForm({ formName: nextName })}
                        />
                      )}
                      {renderRow('Unit', <span className="text-ide-muted">{project.unitName}.pas</span>)}
                    </>
                  )}

                  {renderGroupHeader('Aparência')}
                  {!collapsedGroups['Aparência'] && (
                    <>
                      {renderRow(
                        'Caption',
                        <input
                          type="text"
                          disabled={isRunning}
                          value={project.formCaption}
                          onChange={(e) => onUpdateForm({ formCaption: e.target.value })}
                          className={INPUT_CLASS}
                        />
                      )}
                      {renderRow(
                        'Color',
                        <select
                          disabled={isRunning}
                          value={project.formColor}
                          onChange={(e) => onUpdateForm({ formColor: e.target.value })}
                          className={`${INPUT_CLASS} cursor-pointer`}
                        >
                          {COLOR_PRESETS.map((cp) => (
                            <option key={cp.hex} value={cp.hex}>
                              {cp.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </>
                  )}

                  {renderGroupHeader('Layout')}
                  {!collapsedGroups['Layout'] && (
                    <>
                      {renderRow(
                        'Width',
                        <NumericDraftInput
                          key={`form-width-${project.id}-${project.formWidth}`}
                          value={project.formWidth}
                          disabled={isRunning}
                          min={280}
                          max={960}
                          fallback={520}
                          onCommit={(num) => onUpdateForm({ formWidth: num })}
                        />
                      )}
                      {renderRow(
                        'Height',
                        <NumericDraftInput
                          key={`form-height-${project.id}-${project.formHeight}`}
                          value={project.formHeight}
                          disabled={isRunning}
                          min={220}
                          max={720}
                          fallback={360}
                          onCommit={(num) => onUpdateForm({ formHeight: num })}
                        />
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  {renderGroupHeader('Identificação')}
                  {!collapsedGroups['Identificação'] && (
                    <>
                      {renderRow(
                        'Name',
                        <ValidatedNameInput
                          key={`comp-name-${project.id}-${selectedComp.id}-${selectedComp.name}`}
                          value={selectedComp.name}
                          disabled={isRunning}
                          takenNamesLower={takenForComp}
                          onCommit={(nextName) => onUpdateComponent(selectedComp.id, { name: nextName })}
                        />
                      )}
                      {renderRow('Class', <span className="text-ide-accent">{selectedComp.type}</span>)}
                    </>
                  )}

                  {renderGroupHeader('Aparência')}
                  {!collapsedGroups['Aparência'] && (
                    <>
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
                            className={INPUT_CLASS}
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
                            className={INPUT_CLASS}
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
                            className={`${INPUT_CLASS} cursor-pointer`}
                          >
                            {COLOR_PRESETS.map((cp) => (
                              <option key={cp.hex} value={cp.hex}>
                                {cp.label}
                              </option>
                            ))}
                          </select>
                        )}
                      {(selectedComp.type === 'TListBox' ||
                        selectedComp.type === 'TComboBox' ||
                        selectedComp.type === 'TMemo' ||
                        selectedComp.type === 'TDBListBox' ||
                        selectedComp.type === 'TDBComboBox' ||
                        selectedComp.type === 'TDBLookupComboBox' ||
                        selectedComp.type === 'TDBRadioGroup' ||
                        selectedComp.type === 'TDBMemo') &&
                        renderRow(
                          selectedComp.type === 'TMemo' || selectedComp.type === 'TDBMemo'
                            ? 'Lines'
                            : 'Items',
                          <textarea
                            rows={3}
                            disabled={isRunning}
                            value={
                              (selectedComp.type === 'TMemo' || selectedComp.type === 'TDBMemo'
                                ? selectedComp.lines
                                : selectedComp.items
                              )?.join('\n') ?? ''
                            }
                            onChange={(e) => {
                              const arr = e.target.value.split('\n');
                              if (
                                selectedComp.type === 'TMemo' ||
                                selectedComp.type === 'TDBMemo'
                              ) {
                                onUpdateComponent(selectedComp.id, { lines: arr });
                              } else {
                                onUpdateComponent(selectedComp.id, { items: arr });
                              }
                            }}
                            className="w-full text-[11px] bg-ide-surface border border-ide-border rounded-[2px] p-1 text-ide-text focus:border-ide-accent focus:outline-none"
                          />
                        )}
                    </>
                  )}

                  {renderGroupHeader('Layout')}
                  {!collapsedGroups['Layout'] && (
                    <>
                      {renderRow(
                        'Left',
                        <NumericDraftInput
                          key={`comp-left-${selectedComp.id}-${selectedComp.left}`}
                          value={selectedComp.left}
                          disabled={isRunning}
                          min={0}
                          max={2000}
                          fallback={0}
                          onCommit={(num) => onUpdateComponent(selectedComp.id, { left: num })}
                        />
                      )}
                      {renderRow(
                        'Top',
                        <NumericDraftInput
                          key={`comp-top-${selectedComp.id}-${selectedComp.top}`}
                          value={selectedComp.top}
                          disabled={isRunning}
                          min={0}
                          max={2000}
                          fallback={0}
                          onCommit={(num) => onUpdateComponent(selectedComp.id, { top: num })}
                        />
                      )}
                      {renderRow(
                        'Width',
                        <NumericDraftInput
                          key={`comp-width-${selectedComp.id}-${selectedComp.width}`}
                          value={selectedComp.width}
                          disabled={isRunning}
                          min={16}
                          max={2000}
                          fallback={80}
                          onCommit={(num) => onUpdateComponent(selectedComp.id, { width: num })}
                        />
                      )}
                      {renderRow(
                        'Height',
                        <NumericDraftInput
                          key={`comp-height-${selectedComp.id}-${selectedComp.height}`}
                          value={selectedComp.height}
                          disabled={isRunning}
                          min={16}
                          max={2000}
                          fallback={24}
                          onCommit={(num) => onUpdateComponent(selectedComp.id, { height: num })}
                        />
                      )}
                    </>
                  )}

                  {renderGroupHeader('Comportamento')}
                  {!collapsedGroups['Comportamento'] && (
                    <>
                      {selectedComp.checked !== undefined &&
                        renderRow(
                          'Checked',
                          <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                            <input
                              type="checkbox"
                              disabled={isRunning}
                              checked={selectedComp.checked}
                              onChange={(e) =>
                                onUpdateComponent(selectedComp.id, { checked: e.target.checked })
                              }
                              className="accent-ide-accent"
                            />
                            <span>{selectedComp.checked ? 'True' : 'False'}</span>
                          </label>
                        )}
                      {selectedComp.type === 'TProgressBar' && (
                        <>
                          {renderRow(
                            'Position',
                            <NumericDraftInput
                              key={`comp-pos-${selectedComp.id}-${selectedComp.position ?? 0}`}
                              value={selectedComp.position ?? 0}
                              disabled={isRunning}
                              min={0}
                              max={selectedComp.max ?? 100}
                              fallback={0}
                              onCommit={(num) => onUpdateComponent(selectedComp.id, { position: num })}
                            />
                          )}
                          {renderRow(
                            'Max',
                            <NumericDraftInput
                              key={`comp-max-${selectedComp.id}-${selectedComp.max ?? 100}`}
                              value={selectedComp.max ?? 100}
                              disabled={isRunning}
                              min={1}
                              max={1000000}
                              fallback={100}
                              onCommit={(num) => onUpdateComponent(selectedComp.id, { max: num })}
                            />
                          )}
                        </>
                      )}
                      {selectedComp.type === 'TTimer' &&
                        renderRow(
                          'Interval (ms)',
                          <NumericDraftInput
                            key={`comp-int-${selectedComp.id}-${selectedComp.interval ?? 1000}`}
                            value={selectedComp.interval ?? 1000}
                            disabled={isRunning}
                            min={100}
                            max={3600000}
                            fallback={1000}
                            onCommit={(num) => onUpdateComponent(selectedComp.id, { interval: num })}
                          />
                        )}
                      {renderRow(
                        'Enabled',
                        <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                          <input
                            type="checkbox"
                            disabled={isRunning}
                            checked={selectedComp.enabled}
                            onChange={(e) =>
                              onUpdateComponent(selectedComp.id, { enabled: e.target.checked })
                            }
                            className="accent-ide-accent"
                          />
                          <span>{selectedComp.enabled ? 'True' : 'False'}</span>
                        </label>
                      )}
                      {renderRow(
                        'Visible',
                        <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                          <input
                            type="checkbox"
                            disabled={isRunning}
                            checked={selectedComp.visible}
                            onChange={(e) =>
                              onUpdateComponent(selectedComp.id, { visible: e.target.checked })
                            }
                            className="accent-ide-accent"
                          />
                          <span>{selectedComp.visible ? 'True' : 'False'}</span>
                        </label>
                      )}
                    </>
                  )}

                  {selectedComp.type.startsWith('TIB') && (
                    <>
                      {renderGroupHeader('InterBase Express')}
                      {!collapsedGroups['InterBase Express'] && (
                        <>
                          {selectedComp.type === 'TIBDatabase' && (
                            <>
                              {renderRow(
                                'DatabaseName',
                                <input
                                  type="text"
                                  disabled={isRunning}
                                  value={selectedComp.databaseName ?? ''}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, {
                                      databaseName: e.target.value,
                                    })
                                  }
                                  className={INPUT_CLASS}
                                />
                              )}
                              {renderRow(
                                'Connected',
                                <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                                  <input
                                    type="checkbox"
                                    disabled={isRunning}
                                    checked={Boolean(selectedComp.connected)}
                                    onChange={(e) =>
                                      onUpdateComponent(selectedComp.id, {
                                        connected: e.target.checked,
                                      })
                                    }
                                    className="accent-ide-accent"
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
                                className={INPUT_CLASS}
                              />
                            )}
                          {(selectedComp.type === 'TIBTransaction' ||
                            selectedComp.type === 'TIBTable' ||
                            selectedComp.type === 'TIBQuery' ||
                            selectedComp.type === 'TIBDataSet' ||
                            selectedComp.type === 'TIBStoredProc') &&
                            renderRow(
                              'Active',
                              <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                                <input
                                  type="checkbox"
                                  disabled={isRunning}
                                  checked={Boolean(selectedComp.active)}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, { active: e.target.checked })
                                  }
                                  className="accent-ide-accent"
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
                                  onUpdateComponent(selectedComp.id, {
                                    sql: e.target.value.split('\n'),
                                  })
                                }
                                className="w-full text-[11px] bg-ide-surface border border-ide-border rounded-[2px] p-1 text-ide-text focus:border-ide-accent focus:outline-none"
                              />
                            )}
                        </>
                      )}
                    </>
                  )}

                  {(selectedComp.type === 'TDataSource' ||
                    selectedComp.type === 'TClientDataSet' ||
                    selectedComp.type === 'TDataSetProvider' ||
                    selectedComp.type.startsWith('TXMLTransform')) && (
                    <>
                      {renderGroupHeader('Data Access')}
                      {!collapsedGroups['Data Access'] && (
                        <>
                          {(selectedComp.type === 'TDataSource' ||
                            selectedComp.type === 'TDataSetProvider') &&
                            renderRow(
                              'DataSet',
                              <select
                                disabled={isRunning}
                                value={selectedComp.dataSet ?? ''}
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    dataSet: e.target.value,
                                  })
                                }
                                className={`${INPUT_CLASS} cursor-pointer`}
                              >
                                <option value="">(nenhum)</option>
                                {project.components
                                  .filter(
                                    (c) =>
                                      c.type === 'TIBTable' ||
                                      c.type === 'TIBQuery' ||
                                      c.type === 'TIBDataSet' ||
                                      c.type === 'TIBStoredProc' ||
                                      c.type === 'TSQLDataSet' ||
                                      c.type === 'TSQLQuery' ||
                                      c.type === 'TSQLStoredProc' ||
                                      c.type === 'TSQLTable' ||
                                      c.type === 'TClientDataSet'
                                  )
                                  .map((ds) => (
                                    <option key={ds.id} value={ds.name}>
                                      {ds.name} ({ds.type})
                                    </option>
                                  ))}
                              </select>
                            )}
                          {selectedComp.type === 'TDataSource' &&
                            renderRow(
                              'AutoEdit',
                              <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                                <input
                                  type="checkbox"
                                  disabled={isRunning}
                                  checked={selectedComp.autoEdit ?? true}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, {
                                      autoEdit: e.target.checked,
                                    })
                                  }
                                  className="accent-ide-accent"
                                />
                                <span>{selectedComp.autoEdit ?? true ? 'True' : 'False'}</span>
                              </label>
                            )}
                          {selectedComp.type === 'TClientDataSet' &&
                            renderRow(
                              'Active',
                              <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                                <input
                                  type="checkbox"
                                  disabled={isRunning}
                                  checked={Boolean(selectedComp.active)}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, {
                                      active: e.target.checked,
                                    })
                                  }
                                  className="accent-ide-accent"
                                />
                                <span>{selectedComp.active ? 'True' : 'False'}</span>
                              </label>
                            )}
                          {(selectedComp.type === 'TClientDataSet' ||
                            selectedComp.type === 'TXMLTransformClient') &&
                            renderRow(
                              'ProviderName',
                              <select
                                disabled={isRunning}
                                value={selectedComp.providerName ?? ''}
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    providerName: e.target.value,
                                  })
                                }
                                className={`${INPUT_CLASS} cursor-pointer`}
                              >
                                <option value="">(nenhum)</option>
                                {project.components
                                  .filter(
                                    (c) =>
                                      c.type === 'TDataSetProvider' ||
                                      c.type === 'TXMLTransformProvider'
                                  )
                                  .map((prov) => (
                                    <option key={prov.id} value={prov.name}>
                                      {prov.name} ({prov.type})
                                    </option>
                                  ))}
                              </select>
                            )}
                          {(selectedComp.type === 'TClientDataSet' ||
                            selectedComp.type === 'TXMLTransform' ||
                            selectedComp.type === 'TXMLTransformProvider') &&
                            renderRow(
                              'FileName',
                              <input
                                type="text"
                                disabled={isRunning}
                                value={selectedComp.fileName ?? ''}
                                placeholder="Ex.: dados.xml"
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    fileName: e.target.value,
                                  })
                                }
                                className={INPUT_CLASS}
                              />
                            )}
                        </>
                      )}
                    </>
                  )}

                  {selectedComp.type.startsWith('TDB') && (
                    <>
                      {renderGroupHeader('Data Controls')}
                      {!collapsedGroups['Data Controls'] && (
                        <>
                          {renderRow(
                            'DataSource',
                            <select
                              disabled={isRunning}
                              value={selectedComp.dataSource ?? ''}
                              onChange={(e) =>
                                onUpdateComponent(selectedComp.id, {
                                  dataSource: e.target.value,
                                })
                              }
                              className={`${INPUT_CLASS} cursor-pointer`}
                            >
                              <option value="">(nenhum)</option>
                              {project.components
                                .filter((c) => c.type === 'TDataSource')
                                .map((ds) => (
                                  <option key={ds.id} value={ds.name}>
                                    {ds.name} (TDataSource)
                                  </option>
                                ))}
                            </select>
                          )}
                          {selectedComp.type !== 'TDBGrid' &&
                            selectedComp.type !== 'TDBNavigator' &&
                            renderRow(
                              'DataField',
                              <input
                                type="text"
                                disabled={isRunning}
                                value={selectedComp.dataField ?? ''}
                                placeholder="Ex.: NOME"
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    dataField: e.target.value,
                                  })
                                }
                                className={INPUT_CLASS}
                              />
                            )}
                          {(selectedComp.type === 'TDBGrid' ||
                            selectedComp.type === 'TDBEdit' ||
                            selectedComp.type === 'TDBMemo') &&
                            renderRow(
                              'ReadOnly',
                              <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                                <input
                                  type="checkbox"
                                  disabled={isRunning}
                                  checked={Boolean(selectedComp.readOnly)}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, {
                                      readOnly: e.target.checked,
                                    })
                                  }
                                  className="accent-ide-accent"
                                />
                                <span>{selectedComp.readOnly ? 'True' : 'False'}</span>
                              </label>
                            )}
                        </>
                      )}
                    </>
                  )}

                  {selectedComp.type.startsWith('TSQL') && (
                    <>
                      {renderGroupHeader('dbExpress')}
                      {!collapsedGroups['dbExpress'] && (
                        <>
                          {selectedComp.type === 'TSQLConnection' && (
                            <>
                              {renderRow(
                                'ConnectionName',
                                <input
                                  type="text"
                                  disabled={isRunning}
                                  value={selectedComp.connectionName ?? ''}
                                  placeholder="Ex.: IBConnection"
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, {
                                      connectionName: e.target.value,
                                    })
                                  }
                                  className={INPUT_CLASS}
                                />
                              )}
                              {renderRow(
                                'DriverName',
                                <select
                                  disabled={isRunning}
                                  value={selectedComp.driverName ?? 'Interbase'}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, {
                                      driverName: e.target.value,
                                    })
                                  }
                                  className={`${INPUT_CLASS} cursor-pointer`}
                                >
                                  {['Interbase', 'Firebird', 'MySQL', 'Oracle', 'MSSQL', 'Informix', 'DB2'].map(
                                    (drv) => (
                                      <option key={drv} value={drv}>
                                        {drv}
                                      </option>
                                    )
                                  )}
                                </select>
                              )}
                              {renderRow(
                                'DatabaseName',
                                <input
                                  type="text"
                                  disabled={isRunning}
                                  value={selectedComp.databaseName ?? ''}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, {
                                      databaseName: e.target.value,
                                    })
                                  }
                                  className={INPUT_CLASS}
                                />
                              )}
                              {renderRow(
                                'Connected',
                                <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                                  <input
                                    type="checkbox"
                                    disabled={isRunning}
                                    checked={Boolean(selectedComp.connected)}
                                    onChange={(e) =>
                                      onUpdateComponent(selectedComp.id, {
                                        connected: e.target.checked,
                                      })
                                    }
                                    className="accent-ide-accent"
                                  />
                                  <span>{selectedComp.connected ? 'True' : 'False'}</span>
                                </label>
                              )}
                            </>
                          )}

                          {selectedComp.type !== 'TSQLConnection' &&
                            renderRow(
                              'SQLConnection',
                              <select
                                disabled={isRunning}
                                value={selectedComp.sqlConnection ?? ''}
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    sqlConnection: e.target.value,
                                  })
                                }
                                className={`${INPUT_CLASS} cursor-pointer`}
                              >
                                <option value="">(nenhum)</option>
                                {project.components
                                  .filter((c) => c.type === 'TSQLConnection')
                                  .map((conn) => (
                                    <option key={conn.id} value={conn.name}>
                                      {conn.name} (TSQLConnection)
                                    </option>
                                  ))}
                              </select>
                            )}

                          {selectedComp.type === 'TSQLTable' &&
                            renderRow(
                              'TableName',
                              <input
                                type="text"
                                disabled={isRunning}
                                value={selectedComp.tableName ?? ''}
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, { tableName: e.target.value })
                                }
                                className={INPUT_CLASS}
                              />
                            )}

                          {selectedComp.type === 'TSQLStoredProc' &&
                            renderRow(
                              'StoredProcName',
                              <input
                                type="text"
                                disabled={isRunning}
                                value={selectedComp.storedProcName ?? ''}
                                placeholder="Ex.: SP_CLIENTES"
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    storedProcName: e.target.value,
                                  })
                                }
                                className={INPUT_CLASS}
                              />
                            )}

                          {(selectedComp.type === 'TSQLDataSet' ||
                            selectedComp.type === 'TSQLQuery') &&
                            renderRow(
                              selectedComp.type === 'TSQLDataSet' ? 'CommandText' : 'SQL',
                              <textarea
                                rows={3}
                                disabled={isRunning}
                                value={(selectedComp.sql ?? []).join('\n')}
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    sql: e.target.value.split('\n'),
                                  })
                                }
                                className="w-full text-[11px] bg-ide-surface border border-ide-border rounded-[2px] p-1 text-ide-text focus:border-ide-accent focus:outline-none"
                              />
                            )}

                          {selectedComp.type === 'TSQLMonitor' &&
                            renderRow(
                              'FileName',
                              <input
                                type="text"
                                disabled={isRunning}
                                value={selectedComp.fileName ?? ''}
                                placeholder="Ex.: dbxtrace.log"
                                onChange={(e) =>
                                  onUpdateComponent(selectedComp.id, {
                                    fileName: e.target.value,
                                  })
                                }
                                className={INPUT_CLASS}
                              />
                            )}

                          {selectedComp.type !== 'TSQLConnection' &&
                            renderRow(
                              'Active',
                              <label className="inline-flex items-center gap-1.5 cursor-pointer py-0.5">
                                <input
                                  type="checkbox"
                                  disabled={isRunning}
                                  checked={Boolean(selectedComp.active)}
                                  onChange={(e) =>
                                    onUpdateComponent(selectedComp.id, { active: e.target.checked })
                                  }
                                  className="accent-ide-accent"
                                />
                                <span>{selectedComp.active ? 'True' : 'False'}</span>
                              </label>
                            )}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </tbody>
          </table>
        ) : (
          <div className="p-2.5 space-y-2">
            {!selectedComp ? (
              <p className="text-xs text-ide-muted leading-relaxed">
                Selecione um componente no formulário (ex.:{' '}
                <span className="font-mono text-ide-text">TButton</span>,{' '}
                <span className="font-mono text-ide-text">TEdit</span>,{' '}
                <span className="font-mono text-ide-text">TTimer</span>) para vincular ou editar seus
                handlers Object Pascal.
              </p>
            ) : (
              <div className="space-y-1.5">
                {(
                  [
                    { key: 'OnClick', label: 'OnClick' },
                    { key: 'OnChange', label: 'OnChange' },
                    { key: 'OnDblClick', label: 'OnDblClick' },
                    ...(selectedComp.type === 'TTimer'
                      ? [{ key: 'OnTimer', label: 'OnTimer' }]
                      : []),
                    ...(selectedComp.type === 'TDataSource'
                      ? [
                          { key: 'OnDataChange', label: 'OnDataChange' },
                          { key: 'OnStateChange', label: 'OnStateChange' },
                        ]
                      : []),
                    ...(selectedComp.type === 'TIBDatabase' ||
                    selectedComp.type === 'TSQLConnection'
                      ? [{ key: 'BeforeConnect', label: 'BeforeConnect' }]
                      : []),
                    ...(selectedComp.type === 'TIBTable' ||
                    selectedComp.type === 'TIBQuery' ||
                    selectedComp.type === 'TIBDataSet' ||
                    selectedComp.type === 'TClientDataSet' ||
                    selectedComp.type === 'TSQLDataSet' ||
                    selectedComp.type === 'TSQLQuery' ||
                    selectedComp.type === 'TSQLStoredProc' ||
                    selectedComp.type === 'TSQLTable'
                      ? [{ key: 'AfterOpen', label: 'AfterOpen' }]
                      : []),
                  ] as { key: keyof VclComponent['events']; label: string }[]
                ).map((ev) => {
                  const bound = selectedComp.events[ev.key];
                  return (
                    <div
                      key={ev.key}
                      className="flex items-center justify-between gap-2 p-2 border border-ide-border rounded-[2px] bg-ide-elevated/40"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-ide-text">{ev.label}</div>
                        <div
                          className={`text-[11px] font-mono truncate ${
                            bound ? 'text-ide-accent' : 'text-ide-muted'
                          }`}
                        >
                          {bound || '(não vinculado)'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isRunning}
                        onClick={() => onBindOrJumpEvent(selectedComp.id, ev.key)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium bg-ide-surface border border-ide-border rounded-[2px] hover:border-ide-accent hover:text-ide-accent text-ide-text transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <Code2 className="w-3 h-3" />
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

      {/* Caixa de descrição inferior clássica do Object Inspector */}
      <div className="px-2.5 py-2 bg-ide-elevated border-t border-ide-border text-[11px] shrink-0">
        <div className="font-semibold text-ide-text truncate">
          {tab === 'properties'
            ? focusedProp
            : selectedComp
            ? `${selectedComp.name}: ${selectedComp.type}`
            : `${project.formName}: ${project.formClass}`}
        </div>
        <div className="text-ide-muted leading-snug line-clamp-2">
          {tab === 'properties'
            ? PROPERTY_HINTS[focusedProp] ??
              `${selectedComp ? selectedComp.name : project.formName} (${
                selectedComp ? selectedComp.type : project.formClass
              })`
            : 'Duplo clique no Form ou clique em Gerar/Editar para abrir o handler Pascal'}
        </div>
      </div>
    </aside>
  );
}
