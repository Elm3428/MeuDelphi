'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlignLeft,
  ArrowRightLeft,
  Braces,
  CheckSquare,
  CircleDot,
  Clock,
  Columns,
  Database,
  FileCode2,
  FileSpreadsheet,
  FolderSync,
  Gauge,
  GitCommitHorizontal,
  LayoutPanelTop,
  Link2,
  List,
  MousePointer,
  PlayCircle,
  Plug,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Square,
  Table,
  Terminal,
  Type,
  X,
} from 'lucide-react';
import { PALETTE_CATEGORIES } from '@/lib/delphi/componentRegistry';
import type { DelphiProject, PaletteCategory, VclComponentType } from '@/lib/delphi/types';

interface PaletteItem {
  type: VclComponentType;
  shortLabel: string;
  description: string;
  category: PaletteCategory;
  icon: React.ReactNode;
}

const PALETTE_ITEMS: PaletteItem[] = [
  { type: 'TLabel', shortLabel: 'Label', description: 'Rótulo de texto estático (TLabel)', category: 'Standard', icon: <Type className="w-4 h-4" /> },
  { type: 'TEdit', shortLabel: 'Edit', description: 'Caixa de entrada de texto simples (TEdit)', category: 'Standard', icon: <AlignLeft className="w-4 h-4" /> },
  { type: 'TMemo', shortLabel: 'Memo', description: 'Editor de texto multi-linha (TMemo)', category: 'Standard', icon: <Columns className="w-4 h-4" /> },
  { type: 'TButton', shortLabel: 'Button', description: 'Botão de ação padrão VCL (TButton)', category: 'Standard', icon: <Square className="w-4 h-4" /> },
  { type: 'TCheckBox', shortLabel: 'CheckBox', description: 'Caixa de seleção booleana (TCheckBox)', category: 'Standard', icon: <CheckSquare className="w-4 h-4" /> },
  { type: 'TRadioButton', shortLabel: 'Radio', description: 'Botão de opção exclusiva (TRadioButton)', category: 'Standard', icon: <CircleDot className="w-4 h-4" /> },
  { type: 'TListBox', shortLabel: 'ListBox', description: 'Lista selecionável de itens (TListBox)', category: 'Standard', icon: <List className="w-4 h-4" /> },
  { type: 'TComboBox', shortLabel: 'ComboBox', description: 'Caixa suspensa de opções (TComboBox)', category: 'Standard', icon: <LayoutPanelTop className="w-4 h-4" /> },
  { type: 'TPanel', shortLabel: 'Panel', description: 'Painel container com borda bevel (TPanel)', category: 'Standard', icon: <Square className="w-4 h-4" /> },
  { type: 'TGroupBox', shortLabel: 'GroupBox', description: 'Agrupador visual com legenda (TGroupBox)', category: 'Standard', icon: <Square className="w-4 h-4" /> },
  { type: 'TBitBtn', shortLabel: 'BitBtn', description: 'Botão com ícone/glifo modal (TBitBtn)', category: 'Additional', icon: <Square className="w-4 h-4" /> },
  { type: 'TSpeedButton', shortLabel: 'SpeedBtn', description: 'Botão rápido de barra de ferramentas (TSpeedButton)', category: 'Additional', icon: <MousePointer className="w-4 h-4" /> },
  { type: 'TStringGrid', shortLabel: 'StringGrid', description: 'Grade tabular de strings (TStringGrid)', category: 'Additional', icon: <Table className="w-4 h-4" /> },
  { type: 'TProgressBar', shortLabel: 'Progress', description: 'Barra de progresso Win32 (TProgressBar)', category: 'Win32', icon: <Gauge className="w-4 h-4" /> },
  { type: 'TTimer', shortLabel: 'Timer', description: 'Temporizador assíncrono OnTimer (TTimer)', category: 'System', icon: <Clock className="w-4 h-4" /> },
  { type: 'TDataSource', shortLabel: 'DataSource', description: 'Liga controles visuais a um DataSet (TDataSource)', category: 'Data Access', icon: <Link2 className="w-4 h-4" /> },
  { type: 'TClientDataSet', shortLabel: 'ClientDS', description: 'DataSet em memória / pacote local (TClientDataSet)', category: 'Data Access', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { type: 'TDataSetProvider', shortLabel: 'DSProvider', description: 'Provedor de pacotes entre DataSet e ClientDataSet (TDataSetProvider)', category: 'Data Access', icon: <ArrowRightLeft className="w-4 h-4" /> },
  { type: 'TXMLTransform', shortLabel: 'XMLTrans', description: 'Conversor XML/Pacote de dados (TXMLTransform)', category: 'Data Access', icon: <FileCode2 className="w-4 h-4" /> },
  { type: 'TXMLTransformProvider', shortLabel: 'XMLProv', description: 'Provedor XML bidirecional (TXMLTransformProvider)', category: 'Data Access', icon: <FolderSync className="w-4 h-4" /> },
  { type: 'TXMLTransformClient', shortLabel: 'XMLClient', description: 'Cliente de transformação XML (TXMLTransformClient)', category: 'Data Access', icon: <Braces className="w-4 h-4" /> },
  { type: 'TDBGrid', shortLabel: 'DBGrid', description: 'Grade tabular ligada a DataSource (TDBGrid)', category: 'Data Controls', icon: <Table className="w-4 h-4" /> },
  { type: 'TDBNavigator', shortLabel: 'DBNav', description: 'Barra de navegação de registros (TDBNavigator)', category: 'Data Controls', icon: <SlidersHorizontal className="w-4 h-4" /> },
  { type: 'TDBText', shortLabel: 'DBText', description: 'Rótulo somente leitura ligado a campo (TDBText)', category: 'Data Controls', icon: <Type className="w-4 h-4" /> },
  { type: 'TDBEdit', shortLabel: 'DBEdit', description: 'Caixa de edição ligada a DataField (TDBEdit)', category: 'Data Controls', icon: <AlignLeft className="w-4 h-4" /> },
  { type: 'TDBMemo', shortLabel: 'DBMemo', description: 'Memo multi-linha ligado a campo (TDBMemo)', category: 'Data Controls', icon: <Columns className="w-4 h-4" /> },
  { type: 'TDBCheckBox', shortLabel: 'DBCheck', description: 'Caixa de seleção ligada a campo booleano (TDBCheckBox)', category: 'Data Controls', icon: <CheckSquare className="w-4 h-4" /> },
  { type: 'TDBListBox', shortLabel: 'DBListBox', description: 'Lista ligada a DataField (TDBListBox)', category: 'Data Controls', icon: <List className="w-4 h-4" /> },
  { type: 'TDBComboBox', shortLabel: 'DBCombo', description: 'Caixa suspensa ligada a campo (TDBComboBox)', category: 'Data Controls', icon: <LayoutPanelTop className="w-4 h-4" /> },
  { type: 'TDBLookupComboBox', shortLabel: 'DBLookup', description: 'Combo de pesquisa em tabela auxiliar (TDBLookupComboBox)', category: 'Data Controls', icon: <Search className="w-4 h-4" /> },
  { type: 'TDBRadioGroup', shortLabel: 'DBRadioGrp', description: 'Grupo de opções ligado a DataField (TDBRadioGroup)', category: 'Data Controls', icon: <CircleDot className="w-4 h-4" /> },
  { type: 'TSQLConnection', shortLabel: 'SQLConn', description: 'Conexão unidirecional dbExpress (TSQLConnection)', category: 'dbExpress', icon: <Plug className="w-4 h-4" /> },
  { type: 'TSQLDataSet', shortLabel: 'SQLDataSet', description: 'DataSet SQL genérico dbExpress (TSQLDataSet)', category: 'dbExpress', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { type: 'TSQLQuery', shortLabel: 'SQLQuery', description: 'Consulta SQL unidirecional dbExpress (TSQLQuery)', category: 'dbExpress', icon: <Database className="w-4 h-4" /> },
  { type: 'TSQLStoredProc', shortLabel: 'SQLProc', description: 'Stored Procedure dbExpress (TSQLStoredProc)', category: 'dbExpress', icon: <PlayCircle className="w-4 h-4" /> },
  { type: 'TSQLTable', shortLabel: 'SQLTable', description: 'Tabela dbExpress (TSQLTable)', category: 'dbExpress', icon: <Table className="w-4 h-4" /> },
  { type: 'TSQLMonitor', shortLabel: 'SQLMon', description: 'Monitor de rastreamento SQL dbExpress (TSQLMonitor)', category: 'dbExpress', icon: <Activity className="w-4 h-4" /> },
  { type: 'TIBTable', shortLabel: 'IBTable', description: 'Tabela InterBase Express (TIBTable)', category: 'InterBase', icon: <Table className="w-4 h-4" /> },
  { type: 'TIBQuery', shortLabel: 'IBQuery', description: 'Consulta SQL InterBase Express (TIBQuery)', category: 'InterBase', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { type: 'TIBStoredProc', shortLabel: 'IBProc', description: 'Stored Procedure InterBase (TIBStoredProc)', category: 'InterBase', icon: <PlayCircle className="w-4 h-4" /> },
  { type: 'TIBDatabase', shortLabel: 'IBDb', description: 'Conexão com banco .GDB/.FDB (TIBDatabase)', category: 'InterBase', icon: <Database className="w-4 h-4" /> },
  { type: 'TIBTransaction', shortLabel: 'IBTrans', description: 'Controle de transação IBX (TIBTransaction)', category: 'InterBase', icon: <GitCommitHorizontal className="w-4 h-4" /> },
  { type: 'TIBUpdateSQL', shortLabel: 'IBUpd', description: 'SQL customizado de atualização (TIBUpdateSQL)', category: 'InterBase', icon: <RefreshCw className="w-4 h-4" /> },
  { type: 'TIBDataSet', shortLabel: 'IBDataSet', description: 'DataSet bidirecional IBX (TIBDataSet)', category: 'InterBase', icon: <Columns className="w-4 h-4" /> },
  { type: 'TIBSQL', shortLabel: 'IBSQL', description: 'Executor SQL leve unidirecional (TIBSQL)', category: 'InterBase', icon: <Terminal className="w-4 h-4" /> },
];

interface ComponentPaletteProps {
  activeProject?: DelphiProject;
  armedComponent: VclComponentType | null;
  onArmComponent: (type: VclComponentType | null) => void;
  onQuickAdd: (type: VclComponentType) => void;
  onSelectProject?: (project: DelphiProject) => void;
  onNewBlankProject?: () => void;
  onExportFiles?: () => void;
  onImportFiles?: (files: FileList) => void;
  onInsertInterBaseKit?: () => void;
  isRunning: boolean;
}

export default function ComponentPalette({
  armedComponent,
  onArmComponent,
  onQuickAdd,
  onInsertInterBaseKit,
  isRunning,
}: ComponentPaletteProps) {
  const [category, setCategory] = useState<PaletteCategory>('Standard');
  const [filterText, setFilterText] = useState('');

  const visibleItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (q) {
      return PALETTE_ITEMS.filter(
        (item) =>
          item.shortLabel.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
      );
    }
    return PALETTE_ITEMS.filter((item) => item.category === category);
  }, [category, filterText]);

  return (
    <section
      aria-label="Tool Palette"
      className="bg-ide-elevated border-b border-ide-border shrink-0 select-none"
    >
      {/* Linha 1: Abas clássicas Delphi 7 (Standard, Additional, Win32, System, Data Access, Data Controls, dbExpress, InterBase) + Busca rápida */}
      <div className="px-2 sm:px-3 pt-1 border-b border-ide-border flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Categorias da paleta de componentes" className="flex items-center gap-0.5 overflow-x-auto">
          {PALETTE_CATEGORIES.map((cat) => {
            const isActive = category === cat && !filterText.trim();
            return (
              <button
                key={cat}
                role="tab"
                type="button"
                aria-selected={isActive}
                onClick={() => {
                  setCategory(cat);
                  setFilterText('');
                }}
                className={`px-2.5 py-1 text-[11px] rounded-t-[2px] border-t border-x transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
                    : 'border-transparent text-ide-muted hover:text-ide-text hover:bg-ide-surface/50'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pb-1">
          {armedComponent && (
            <span className="hidden md:inline text-[11px] font-medium text-ide-accent">
              Armado: <span className="font-mono">{armedComponent}</span> — clique no Form
            </span>
          )}

          <div className="relative flex items-center">
            <Search className="w-3 h-3 text-ide-muted absolute left-2 pointer-events-none" />
            <input
              type="text"
              aria-label="Buscar componente na paleta"
              placeholder="Buscar componente..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              className="w-36 sm:w-44 h-6 pl-6 pr-6 text-[11px] bg-ide-surface border border-ide-border rounded-[2px] text-ide-text placeholder:text-ide-muted focus:outline-none focus:border-ide-accent"
            />
            {filterText && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setFilterText('')}
                className="absolute right-1.5 text-ide-muted hover:text-ide-text cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Linha 2: Faixa horizontal de componentes no topo para pegar e posicionar no Form */}
      <div className="px-2 sm:px-3 py-1.5 bg-ide-surface flex items-center gap-1.5 overflow-x-auto">
        <button
          type="button"
          disabled={isRunning}
          onClick={() => onArmComponent(null)}
          title="Modo Ponteiro: selecionar e mover componentes no formulário"
          className={`h-11 px-2.5 rounded-[2px] border flex flex-col items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
            armedComponent === null
              ? 'bg-ide-accent text-ide-accent-fg border-ide-accent font-semibold'
              : 'bg-ide-elevated/70 border-ide-border text-ide-text hover:bg-ide-elevated'
          }`}
        >
          <MousePointer className="w-3.5 h-3.5" />
          <span className="text-[10px] leading-none">Ponteiro</span>
        </button>

        <div aria-hidden="true" className="h-8 w-px bg-ide-border shrink-0 mx-0.5" />

        {visibleItems.length === 0 ? (
          <span className="text-xs text-ide-muted px-2">
            Nenhum componente encontrado para &ldquo;{filterText}&rdquo;.
          </span>
        ) : (
          <div className="flex items-center gap-1">
            {visibleItems.map((item) => {
              const isArmed = armedComponent === item.type;
              return (
                <button
                  key={item.type}
                  type="button"
                  disabled={isRunning}
                  onClick={() => onArmComponent(isArmed ? null : item.type)}
                  onDoubleClick={() => onQuickAdd(item.type)}
                  title={`${item.description} — Clique para armar ou duplo clique para inserir no Form`}
                  className={`min-w-[60px] h-11 px-2 rounded-[2px] border flex flex-col items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    isArmed
                      ? 'bg-ide-accent text-ide-accent-fg border-ide-accent font-semibold'
                      : 'bg-ide-elevated/60 border-ide-border text-ide-text hover:bg-ide-elevated hover:border-ide-border-strong'
                  }`}
                >
                  <span className={isArmed ? 'text-ide-accent-fg' : 'text-ide-accent'}>
                    {item.icon}
                  </span>
                  <span className="text-[10px] font-mono leading-none whitespace-nowrap">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {category === 'InterBase' && !filterText.trim() && onInsertInterBaseKit && (
          <>
            <div aria-hidden="true" className="h-8 w-px bg-ide-border shrink-0 mx-1" />
            <button
              type="button"
              disabled={isRunning}
              onClick={onInsertInterBaseKit}
              title="Inserir no formulário atual os componentes de conexão InterBase (Banco, Local, Global, Nome do Banco, IBDatabase, IBTransaction, IBQuery)"
              className="h-11 px-2.5 rounded-[2px] border border-ide-blue/50 bg-ide-blue/10 hover:bg-ide-blue/20 text-ide-text flex flex-col items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Database className="w-3.5 h-3.5 text-ide-blue" />
              <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                + Conexão IBX
              </span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
