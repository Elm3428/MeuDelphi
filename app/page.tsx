'use client';

import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Code2, FileCode, LayoutDashboard } from 'lucide-react';
import TopHeader, { type WorkspaceTab } from '@/components/TopHeader';
import ComponentPalette from '@/components/ComponentPalette';
import ObjectInspector from '@/components/ObjectInspector';
import FormDesigner from '@/components/FormDesigner';
import CodeAndDfmView, { type EditorFileKind } from '@/components/CodeAndDfmView';
import StructureTree from '@/components/StructureTree';
import ProjectManagerPanel from '@/components/ProjectManagerPanel';
import ReaReverseEngineeringView from '@/components/ReaReverseEngineeringView';
import DelphiArchitectureRef from '@/components/DelphiArchitectureRef';
import LocalInterBaseModal from '@/components/LocalInterBaseModal';
import { createDefaultComponent } from '@/lib/delphi/componentRegistry';
import { SAMPLE_DELPHI_PROJECTS } from '@/lib/delphi/presets';
import {
  DEFAULT_LOCAL_INTERBASE_CONFIG,
  loadSavedLocalInterBasePrefs,
  saveLocalInterBasePrefs,
  type LocalInterBaseConfig,
  type ServerInterBaseStatus,
} from '@/lib/delphi/localInterbase';
import {
  decodeBinaryTpf0,
  parseTextDfm,
  serializeToDfm,
  syncPascalSourceWithForm,
} from '@/lib/delphi/dfmCodec';
import type {
  DelphiProject,
  ExtractedDfmResource,
  VclComponent,
  VclComponentType,
} from '@/lib/delphi/types';

const STORAGE_KEY = 'delphi7_rea_studio_active_project_v4';

type ProjectAction =
  | { type: 'SET_PROJECT'; project: DelphiProject }
  | { type: 'UPDATE_FORM'; patch: Partial<DelphiProject> }
  | { type: 'UPDATE_COMPONENT'; id: string; patch: Partial<VclComponent> }
  | { type: 'DELETE_COMPONENT'; id: string }
  | { type: 'PLACE_COMPONENT'; component: VclComponent }
  | { type: 'PLACE_COMPONENTS_BATCH'; components: VclComponent[] }
  | { type: 'BIND_EVENT'; compId: string; eventKey: keyof VclComponent['events'] }
  | { type: 'APPLY_DFM'; dfmText: string }
  | { type: 'UPDATE_PASCAL'; pascalSource: string };

function projectReducer(state: DelphiProject, action: ProjectAction): DelphiProject {
  switch (action.type) {
    case 'SET_PROJECT':
      return action.project;
    case 'UPDATE_FORM': {
      const updated = { ...state, ...action.patch };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    }
    case 'UPDATE_COMPONENT': {
      const target = state.components.find((c) => c.id === action.id);
      const updatedComps = state.components.map((c) =>
        c.id === action.id ? { ...c, ...action.patch } : c
      );
      const updated = { ...state, components: updatedComps };
      const renameOpt =
        target && action.patch.name !== undefined && action.patch.name !== target.name
          ? { rename: { oldName: target.name, newName: action.patch.name } }
          : undefined;
      return {
        ...updated,
        pascalSource: renameOpt ? syncPascalSourceWithForm(updated, renameOpt) : state.pascalSource,
      };
    }
    case 'DELETE_COMPONENT': {
      const target = state.components.find((c) => c.id === action.id);
      const updatedComps = state.components.filter((c) => c.id !== action.id);
      const updated = { ...state, components: updatedComps };
      return {
        ...updated,
        pascalSource: syncPascalSourceWithForm(
          updated,
          target ? { deletedNames: [target.name] } : undefined
        ),
      };
    }
    case 'PLACE_COMPONENT': {
      const updated = { ...state, components: [...state.components, action.component] };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    }
    case 'PLACE_COMPONENTS_BATCH': {
      const updated = { ...state, components: [...state.components, ...action.components] };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    }
    case 'BIND_EVENT': {
      const target = state.components.find((c) => c.id === action.compId);
      if (!target) return state;
      const suffix = action.eventKey.replace(/^On/, '');
      const handlerName = target.events[action.eventKey] || `${target.name}${suffix}`;
      const updatedComps = state.components.map((c) =>
        c.id === action.compId
          ? { ...c, events: { ...c.events, [action.eventKey]: handlerName } }
          : c
      );
      const updated = { ...state, components: updatedComps };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    }
    case 'APPLY_DFM': {
      const parsed = parseTextDfm(action.dfmText);
      const updated: DelphiProject = {
        ...state,
        formName: parsed.formName,
        formClass: parsed.formClass,
        formCaption: parsed.formCaption,
        formWidth: parsed.formWidth,
        formHeight: parsed.formHeight,
        formColor: parsed.formColor,
        components: parsed.components,
      };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    }
    case 'UPDATE_PASCAL':
      return { ...state, pascalSource: action.pascalSource };
  }
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function DelphiReaStudioPage() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('designer');
  const [activeCodeFile, setActiveCodeFile] = useState<EditorFileKind>('pas');
  const [project, dispatch] = useReducer(projectReducer, SAMPLE_DELPHI_PROJECTS[0]);
  const [selectedId, setSelectedId] = useState<string | null>(
    SAMPLE_DELPHI_PROJECTS[0].components.find((c) => c.type === 'TIBDatabase')?.id ??
      SAMPLE_DELPHI_PROJECTS[0].components[0]?.id ??
      null
  );
  const [armedComponent, setArmedComponent] = useState<VclComponentType | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [runtimeComponents, setRuntimeComponents] = useState<VclComponent[]>(
    SAMPLE_DELPHI_PROJECTS[0].components
  );
  const [runtimeCaption, setRuntimeCaption] = useState<string>(
    SAMPLE_DELPHI_PROJECTS[0].formCaption
  );
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [isDarkTheme, setIsDarkTheme] = useState(false);
  const [isLocalDbModalOpen, setIsLocalDbModalOpen] = useState(false);
  const [localDbConfig, setLocalDbConfig] = useState<LocalInterBaseConfig>(
    DEFAULT_LOCAL_INTERBASE_CONFIG
  );
  const [localDbVerified, setLocalDbVerified] = useState(false);
  const [serverInterBaseStatus, setServerInterBaseStatus] =
    useState<ServerInterBaseStatus | null>(null);
  const hasHydratedStorageRef = useRef(false);

  const syncServerInterBaseStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/interbase', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as ServerInterBaseStatus & { ok?: boolean };
      if (data.ok) {
        setServerInterBaseStatus(data);
        setLocalDbConfig((prev) => ({
          ...prev,
          host: data.envHost === 'localhost' ? 'localhost' : '127.0.0.1',
          port: data.envPort || prev.port,
          user: prev.user || data.envUser || 'SYSDBA',
        }));
      }
    } catch {
      // Ignora caso offline/sem backend
    }
  }, []);

  const handleChangeLocalDbConfig = useCallback((next: LocalInterBaseConfig) => {
    setLocalDbConfig(next);
    saveLocalInterBasePrefs(next);
  }, []);

  const handleToggleTheme = useCallback(() => {
    setIsDarkTheme((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  }, []);

  // Restaurar projeto salvo no localStorage após montagem (evita mismatch SSR/CSR)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      void (async () => {
        if (cancelled) return;
        try {
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as DelphiProject;
            if (parsed && Array.isArray(parsed.components) && typeof parsed.pascalSource === 'string') {
              dispatch({ type: 'SET_PROJECT', project: parsed });
              setSelectedId(parsed.components[0]?.id ?? null);
            }
          }
          const savedDbPrefs = loadSavedLocalInterBasePrefs();
          if (savedDbPrefs) {
            setLocalDbConfig((prev) => ({ ...prev, ...savedDbPrefs, password: '' }));
          }
        } catch {
          // Ignora storage corrompido ou bloqueado
        } finally {
          hasHydratedStorageRef.current = true;
        }
        try {
          const res = await fetch('/api/interbase', { cache: 'no-store' });
          if (!res.ok || cancelled) return;
          const data = (await res.json()) as ServerInterBaseStatus & { ok?: boolean };
          if (data.ok && !cancelled) {
            setServerInterBaseStatus(data);
            setLocalDbConfig((prev) => ({
              ...prev,
              host: data.envHost === 'localhost' ? 'localhost' : '127.0.0.1',
              port: data.envPort || prev.port,
              user: prev.user || data.envUser || 'SYSDBA',
            }));
          }
        } catch {
          // Ignora caso offline/sem backend
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persistência automática com debounce de 500ms
  useEffect(() => {
    if (!hasHydratedStorageRef.current) return;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      } catch {
        // Ignora quota excedida ou modo privado
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [project]);

  const showNotice = useCallback((msg: string) => {
    setBannerNotice(msg);
    setTimeout(() => setBannerNotice((curr) => (curr === msg ? null : curr)), 5000);
  }, []);

  const startOrStopRun = useCallback(() => {
    if (!isRunning) {
      setRuntimeComponents(
        project.components.map((c) => ({
          ...c,
          items: c.items ? [...c.items] : undefined,
          lines: c.lines ? [...c.lines] : undefined,
          sql: c.sql ? [...c.sql] : undefined,
          events: { ...c.events },
        }))
      );
      setRuntimeCaption(project.formCaption);
      setArmedComponent(null);
      setActiveTab('designer');
      setIsRunning(true);
    } else {
      setIsRunning(false);
    }
  }, [isRunning, project]);

  const handleSelectProject = (nextProj: DelphiProject) => {
    setIsRunning(false);
    dispatch({ type: 'SET_PROJECT', project: nextProj });
    setSelectedId(nextProj.components[0]?.id ?? null);
    setArmedComponent(null);
  };

  const handleNewBlankProject = () => {
    const blank: DelphiProject = {
      id: `custom-${crypto.randomUUID()}`,
      projectName: 'Project1.dpr',
      unitName: 'Unit1',
      formName: 'Form1',
      formClass: 'TForm1',
      formCaption: 'Form1 — Novo Formulário VCL',
      formWidth: 540,
      formHeight: 360,
      formColor: '#D4D0C8',
      components: [
        {
          id: 'btn-hello',
          name: 'Button1',
          type: 'TButton',
          parentId: null,
          left: 24,
          top: 24,
          width: 136,
          height: 30,
          caption: 'Testar Clique',
          enabled: true,
          visible: true,
          tabOrder: 0,
          events: { OnClick: 'Button1Click' },
        },
      ],
      pascalSource: '',
    };
    blank.pascalSource = `unit Unit1;

interface

uses
  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,
  Dialogs, StdCtrls;

type
  TForm1 = class(TForm)
    Button1: TButton;
    procedure Button1Click(Sender: TObject);
  private
    { Private declarations }
  public
    { Public declarations }
  end;

var
  Form1: TForm1;

implementation

{$R *.dfm}

procedure TForm1.Button1Click(Sender: TObject);
begin
  ShowMessage('Olá do Delphi 7 REA Studio!');
end;

end.`;
    handleSelectProject(blank);
  };

  const handleUpdateForm = useCallback((patch: Partial<DelphiProject>) => {
    dispatch({ type: 'UPDATE_FORM', patch });
  }, []);

  const handleUpdateComponent = useCallback((id: string, patch: Partial<VclComponent>) => {
    dispatch({ type: 'UPDATE_COMPONENT', id, patch });
  }, []);

  const handleDeleteComponent = useCallback((id: string) => {
    dispatch({ type: 'DELETE_COMPONENT', id });
    setSelectedId((curr) => (curr === id ? null : curr));
  }, []);

  const handlePlaceComponent = (type: VclComponentType, x: number, y: number) => {
    const created = createDefaultComponent(type, project.components, x, y);
    dispatch({ type: 'PLACE_COMPONENT', component: created });
    setSelectedId(created.id);
    setArmedComponent(null);
  };

  const handleArmComponent = (type: VclComponentType | null) => {
    setArmedComponent(type);
    if (type !== null && activeTab !== 'designer') {
      setActiveTab('designer');
    }
  };

  const handleInsertInterBaseKit = () => {
    const ibTemplate = SAMPLE_DELPHI_PROJECTS.find((p) => p.id === 'interbase-ibx');
    if (!ibTemplate) return;
    const takenNames = new Set(project.components.map((c) => c.name.toLowerCase()));
    const toInsert: VclComponent[] = ibTemplate.components.map((tpl, idx) => {
      let name = tpl.name;
      let suffix = 2;
      while (takenNames.has(name.toLowerCase())) {
        name = `${tpl.name}_${suffix++}`;
      }
      takenNames.add(name.toLowerCase());
      return {
        ...tpl,
        id: `comp_${crypto.randomUUID()}`,
        name,
        tabOrder: project.components.length + idx,
        items: tpl.items ? [...tpl.items] : undefined,
        lines: tpl.lines ? [...tpl.lines] : undefined,
        sql: tpl.sql ? [...tpl.sql] : undefined,
        events: {},
      };
    });
    dispatch({ type: 'PLACE_COMPONENTS_BATCH', components: toInsert });
    const dbComp = toInsert.find((c) => c.type === 'TIBDatabase') ?? toInsert[0];
    if (dbComp) setSelectedId(dbComp.id);
    setActiveTab('designer');
    showNotice('Componentes de conexão InterBase (Banco, Local, Global, Nome do Banco e IBX) adicionados ao formulário.');
  };

  const handleBindOrJumpEvent = (compId: string, eventKey: keyof VclComponent['events']) => {
    dispatch({ type: 'BIND_EVENT', compId, eventKey });
    setActiveCodeFile('pas');
    setActiveTab('code');
  };

  const handleApplyDfmText = (dfmText: string) => {
    dispatch({ type: 'APPLY_DFM', dfmText });
    setSelectedId(null);
  };

  const handleImportFiles = async (files: FileList) => {
    let dfmText: string | null = null;
    let pasText: string | null = null;
    let baseUnitName = '';

    for (const file of Array.from(files)) {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.dfm')) {
        const buf = new Uint8Array(await file.arrayBuffer());
        const isTpf0 =
          buf.length > 4 && buf[0] === 0x54 && buf[1] === 0x50 && buf[2] === 0x46 && buf[3] === 0x30;
        if (isTpf0) {
          const decoded = decodeBinaryTpf0(buf, 0);
          if (decoded) dfmText = decoded.dfmText;
        } else {
          dfmText = new TextDecoder('utf-8', { fatal: false }).decode(buf);
        }
        if (!baseUnitName) baseUnitName = file.name.replace(/\.dfm$/i, '');
      } else if (lower.endsWith('.pas')) {
        pasText = await file.text();
        baseUnitName = file.name.replace(/\.pas$/i, '');
      }
    }

    if (!dfmText && !pasText) {
      showNotice('Nenhum arquivo .pas ou .dfm válido foi selecionado.');
      return;
    }

    const parsedDfm = dfmText ? parseTextDfm(dfmText) : null;
    const unitMatch = pasText?.match(/^\s*unit\s+([A-Za-z_]\w*)\s*;/im);
    const classMatch = pasText?.match(/([A-Za-z_]\w*)\s*=\s*class\s*\(\s*TForm\s*\)/i);
    const varMatch = pasText?.match(/\bvar\s+([A-Za-z_]\w*)\s*:\s*([A-Za-z_]\w*)\s*;/i);

    const nextUnit = unitMatch?.[1] || baseUnitName || project.unitName;
    const nextFormClass = parsedDfm?.formClass || classMatch?.[1] || project.formClass;
    const nextFormName = parsedDfm?.formName || varMatch?.[1] || project.formName;

    const imported: DelphiProject = {
      id: `imported-${crypto.randomUUID()}`,
      projectName: `${nextUnit}.dpr`,
      unitName: nextUnit,
      formName: nextFormName,
      formClass: nextFormClass,
      formCaption: parsedDfm?.formCaption || nextFormName,
      formWidth: parsedDfm?.formWidth ?? project.formWidth,
      formHeight: parsedDfm?.formHeight ?? project.formHeight,
      formColor: parsedDfm?.formColor ?? project.formColor,
      components: parsedDfm ? parsedDfm.components : project.components,
      pascalSource: pasText ?? '',
    };

    imported.pascalSource = syncPascalSourceWithForm(imported);
    setIsRunning(false);
    dispatch({ type: 'SET_PROJECT', project: imported });
    setSelectedId(imported.components[0]?.id ?? null);
    setActiveTab(parsedDfm ? 'designer' : 'code');
    showNotice(
      `Importado com sucesso: ${nextUnit} (${imported.components.length} componente(s) no formulário).`
    );
  };

  const handleReconstructFromRea = (
    dfmResource: ExtractedDfmResource,
    sourceTargetName: string
  ) => {
    const parsed = parseTextDfm(dfmResource.dfmText);
    const unitName = `uReconstructed_${dfmResource.name.replace(/[^A-Za-z0-9_]/g, '')}`;
    const reconstructed: DelphiProject = {
      id: `rea-${crypto.randomUUID()}`,
      projectName: `${dfmResource.name}_REA.dpr`,
      unitName,
      formName: parsed.formName,
      formClass: parsed.formClass,
      formCaption: parsed.formCaption || `${parsed.formName} (Reconstruído via REA)`,
      formWidth: parsed.formWidth,
      formHeight: parsed.formHeight,
      formColor: parsed.formColor,
      components: parsed.components,
      pascalSource: '',
    };
    reconstructed.pascalSource = syncPascalSourceWithForm(reconstructed);
    setIsRunning(false);
    dispatch({ type: 'SET_PROJECT', project: reconstructed });
    setSelectedId(reconstructed.components[0]?.id ?? null);
    setActiveTab('designer');
    showNotice(
      `Formulário ${dfmResource.name} (${parsed.components.length} componentes) reconstruído a partir de ${sourceTargetName}.`
    );
  };

  const handleExportFiles = () => {
    const dfmContent = serializeToDfm(project);
    downloadTextFile(`${project.unitName}.pas`, project.pascalSource);
    downloadTextFile(`${project.unitName}.dfm`, dfmContent);
  };

  // Atalhos globais de teclado (F9 Run/Stop, Delete componente selecionado)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isEditingText = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === 'F9') {
        e.preventDefault();
        startOrStopRun();
      } else if (
        e.key === 'Delete' &&
        !isEditingText &&
        !isRunning &&
        selectedId &&
        activeTab === 'designer'
      ) {
        e.preventDefault();
        handleDeleteComponent(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startOrStopRun, isRunning, selectedId, activeTab, handleDeleteComponent]);

  const activeComps = isRunning ? runtimeComponents : project.components;
  const selectedComp = selectedId
    ? activeComps.find((c) => c.id === selectedId) ?? null
    : null;

  const isWorkbenchActive = activeTab === 'designer' || activeTab === 'code';

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className={`min-h-screen flex flex-col bg-ide-bg text-ide-text ${
          isWorkbenchActive ? 'lg:h-screen lg:overflow-hidden' : ''
        }`}
      >
        <TopHeader
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          isRunning={isRunning}
          onToggleRun={startOrStopRun}
          projectName={project.projectName}
          onNewBlankProject={handleNewBlankProject}
          onExportFiles={handleExportFiles}
          onOpenLocalDb={() => setIsLocalDbModalOpen(true)}
          localDbEnabled={localDbConfig.enabled}
          localDbVerified={localDbVerified}
          isLightTheme={!isDarkTheme}
          onToggleTheme={handleToggleTheme}
        />

        {isWorkbenchActive && (
          <ComponentPalette
            activeProject={project}
            armedComponent={armedComponent}
            onArmComponent={handleArmComponent}
            onQuickAdd={(type) => handlePlaceComponent(type, 32, 32)}
            onSelectProject={handleSelectProject}
            onNewBlankProject={handleNewBlankProject}
            onExportFiles={handleExportFiles}
            onImportFiles={handleImportFiles}
            onInsertInterBaseKit={handleInsertInterBaseKit}
            isRunning={isRunning}
          />
        )}

        {bannerNotice && (
          <div className="bg-ide-blue/15 border-b border-ide-blue/35 px-4 py-1.5 text-xs text-ide-text flex items-center justify-between gap-4 shrink-0">
            <span>{bannerNotice}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="text-ide-accent font-medium underline cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {isWorkbenchActive ? (
          /* Layout clássico Delphi IDE acoplado em 3 colunas com Tool Palette no topo */
          <main className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[264px_1fr_256px] gap-[4px] p-[4px] bg-ide-bg overflow-hidden">
            {/* Coluna Esquerda: Structure (cima) + Object Inspector (baixo) */}
            <div className="order-2 lg:order-1 flex flex-col gap-[4px] overflow-hidden min-h-[380px] lg:min-h-0">
              <div className="border border-ide-border bg-ide-surface flex flex-col min-h-[160px] h-[34%] overflow-hidden">
                <StructureTree
                  project={project}
                  selectedId={selectedId}
                  onSelectId={setSelectedId}
                  onDeleteComponent={handleDeleteComponent}
                  isRunning={isRunning}
                />
              </div>

              <div className="border border-ide-border bg-ide-surface flex-1 flex flex-col min-h-0 overflow-hidden">
                <ObjectInspector
                  project={project}
                  selectedId={selectedId}
                  onSelectId={setSelectedId}
                  onUpdateForm={handleUpdateForm}
                  onUpdateComponent={handleUpdateComponent}
                  onDeleteComponent={handleDeleteComponent}
                  onBindOrJumpEvent={handleBindOrJumpEvent}
                  isRunning={isRunning}
                />
              </div>
            </div>

            {/* Coluna Central: Abas do documento + Form Designer / Code Editor + Barra inferior Code|Design|DFM */}
            <div className="order-1 lg:order-2 flex-1 border border-ide-border flex flex-col overflow-hidden min-w-0 min-h-0 bg-ide-surface">
              {/* Faixa superior de abas de arquivos abertos */}
              <div className="px-1.5 pt-1 bg-ide-elevated border-b border-ide-border flex items-center gap-1 overflow-x-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('designer')}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded-t-[2px] border-t border-x flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    activeTab === 'designer'
                      ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
                      : 'border-transparent text-ide-muted hover:text-ide-text'
                  }`}
                >
                  <LayoutDashboard className="w-3 h-3 text-ide-accent" />
                  <span>{project.unitName}.pas [Design]</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCodeFile('pas');
                    setActiveTab('code');
                  }}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded-t-[2px] border-t border-x flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    activeTab === 'code' && activeCodeFile === 'pas'
                      ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
                      : 'border-transparent text-ide-muted hover:text-ide-text'
                  }`}
                >
                  <Code2 className="w-3 h-3 text-ide-blue" />
                  <span>{project.unitName}.pas</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveCodeFile('dfm');
                    setActiveTab('code');
                  }}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded-t-[2px] border-t border-x flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    activeTab === 'code' && activeCodeFile === 'dfm'
                      ? 'bg-ide-surface border-ide-border text-ide-text font-semibold -mb-px'
                      : 'border-transparent text-ide-muted hover:text-ide-text'
                  }`}
                >
                  <FileCode className="w-3 h-3 text-ide-muted" />
                  <span>{project.unitName}.dfm</span>
                </button>
              </div>

              {/* Área central principal */}
              <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                {activeTab === 'designer' ? (
                  <FormDesigner
                    project={project}
                    runtimeComponents={runtimeComponents}
                    runtimeCaption={runtimeCaption}
                    onSetRuntimeComponents={setRuntimeComponents}
                    onSetRuntimeCaption={setRuntimeCaption}
                    selectedId={selectedId}
                    onSelectId={setSelectedId}
                    armedComponent={armedComponent}
                    onPlaceArmedComponent={(x, y) =>
                      armedComponent && handlePlaceComponent(armedComponent, x, y)
                    }
                    onUpdateComponent={handleUpdateComponent}
                    onUpdateForm={handleUpdateForm}
                    onDeleteComponent={handleDeleteComponent}
                    onBindOrJumpEvent={handleBindOrJumpEvent}
                    isRunning={isRunning}
                    onStopRunning={() => setIsRunning(false)}
                    hideFooter
                    localDbConfig={localDbConfig}
                    onLocalDbVerifiedChange={setLocalDbVerified}
                  />
                ) : (
                  <CodeAndDfmView
                    project={project}
                    onUpdatePascalSource={(src) =>
                      dispatch({ type: 'UPDATE_PASCAL', pascalSource: src })
                    }
                    onApplyDfmText={handleApplyDfmText}
                    activeFile={activeCodeFile}
                    onChangeFile={setActiveCodeFile}
                    hideSidebar
                  />
                )}
              </div>

              {/* Barra inferior clássica estilo Figura 8.2: Status à esquerda + abas Code | Design | DFM */}
              <footer className="px-2.5 py-1 bg-ide-elevated border-t border-ide-border text-[11px] font-mono text-ide-muted flex flex-wrap items-center justify-between gap-2 tabular-nums shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-ide-text font-medium truncate">
                    {selectedComp
                      ? `1 object selected (${selectedComp.name})`
                      : `${project.formName}: ${project.formClass}`}
                  </span>
                  <span aria-hidden="true" className="hidden sm:inline text-ide-border-strong">
                    |
                  </span>
                  <span className="hidden sm:inline">
                    {isRunning ? 'Executando' : 'Design'}
                  </span>
                  <span aria-hidden="true" className="hidden md:inline text-ide-border-strong">
                    |
                  </span>
                  <span className="hidden md:inline">
                    {selectedComp
                      ? `${Math.round(selectedComp.left)},${Math.round(selectedComp.top)} · ${Math.round(selectedComp.width)}×${Math.round(selectedComp.height)}`
                      : `${project.formWidth}×${project.formHeight} px · ${activeComps.length} comp.`}
                  </span>
                </div>

                {/* Abas inferiores estilo Code | Design | History da Figura 8.2 */}
                <div
                  role="tablist"
                  aria-label="Alternar modo do editor central"
                  className="flex items-center gap-0.5 shrink-0"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'code' && activeCodeFile !== 'dfm'}
                    onClick={() => {
                      setActiveCodeFile('pas');
                      setActiveTab('code');
                    }}
                    className={`px-2.5 py-0.5 rounded-b-[2px] border-x border-b text-[11px] font-sans transition-colors cursor-pointer ${
                      activeTab === 'code' && activeCodeFile !== 'dfm'
                        ? 'bg-ide-surface border-ide-border text-ide-text font-semibold'
                        : 'border-transparent text-ide-muted hover:text-ide-text hover:bg-ide-surface/60'
                    }`}
                  >
                    Code
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'designer'}
                    onClick={() => setActiveTab('designer')}
                    className={`px-2.5 py-0.5 rounded-b-[2px] border-x border-b text-[11px] font-sans transition-colors cursor-pointer ${
                      activeTab === 'designer'
                        ? 'bg-ide-surface border-ide-border text-ide-text font-semibold'
                        : 'border-transparent text-ide-muted hover:text-ide-text hover:bg-ide-surface/60'
                    }`}
                  >
                    Design
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'code' && activeCodeFile === 'dfm'}
                    onClick={() => {
                      setActiveCodeFile('dfm');
                      setActiveTab('code');
                    }}
                    className={`px-2.5 py-0.5 rounded-b-[2px] border-x border-b text-[11px] font-sans transition-colors cursor-pointer ${
                      activeTab === 'code' && activeCodeFile === 'dfm'
                        ? 'bg-ide-surface border-ide-border text-ide-text font-semibold'
                        : 'border-transparent text-ide-muted hover:text-ide-text hover:bg-ide-surface/60'
                    }`}
                  >
                    DFM
                  </button>
                </div>
              </footer>
            </div>

            {/* Coluna Direita: Project Manager */}
            <div className="order-3 border border-ide-border bg-ide-surface flex flex-col overflow-hidden min-h-[260px] lg:min-h-0">
              <ProjectManagerPanel
                activeProject={project}
                activeCodeFile={activeCodeFile}
                isDesignerActive={activeTab === 'designer'}
                onOpenFile={(file) => {
                  setActiveCodeFile(file);
                  setActiveTab('code');
                }}
                onOpenDesigner={() => setActiveTab('designer')}
                onOpenRea={() => setActiveTab('rea')}
                onSelectProject={handleSelectProject}
                onNewBlankProject={handleNewBlankProject}
                onExportFiles={handleExportFiles}
                onImportFiles={handleImportFiles}
                isRunning={isRunning}
              />
            </div>
          </main>
        ) : (
          <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
            <AnimatePresence mode="wait">
              {activeTab === 'rea' && (
                <motion.div
                  key="rea"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <ReaReverseEngineeringView onReconstructForm={handleReconstructFromRea} />
                </motion.div>
              )}

              {activeTab === 'architecture' && (
                <motion.div
                  key="architecture"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <DelphiArchitectureRef />
                </motion.div>
              )}
            </AnimatePresence>
          </main>
        )}

        <LocalInterBaseModal
          isOpen={isLocalDbModalOpen}
          onClose={() => setIsLocalDbModalOpen(false)}
          config={localDbConfig}
          onChangeConfig={handleChangeLocalDbConfig}
          serverStatus={serverInterBaseStatus}
          onSyncServerStatus={syncServerInterBaseStatus}
          onConnectionVerified={setLocalDbVerified}
        />
      </div>
    </MotionConfig>
  );
}
