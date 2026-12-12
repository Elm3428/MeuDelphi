'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import TopHeader, { type WorkspaceTab } from '@/components/TopHeader';
import ComponentPalette from '@/components/ComponentPalette';
import ObjectInspector from '@/components/ObjectInspector';
import FormDesigner from '@/components/FormDesigner';
import CodeAndDfmView from '@/components/CodeAndDfmView';
import ReaReverseEngineeringView from '@/components/ReaReverseEngineeringView';
import DelphiArchitectureRef from '@/components/DelphiArchitectureRef';
import { SAMPLE_DELPHI_PROJECTS } from '@/lib/delphi/presets';
import { parseTextDfm, serializeToDfm, syncPascalSourceWithForm } from '@/lib/delphi/dfmCodec';
import type {
  DelphiProject,
  ExtractedDfmResource,
  VclComponent,
  VclComponentType,
} from '@/lib/delphi/types';

function createDefaultComponent(
  type: VclComponentType,
  existing: VclComponent[],
  x: number,
  y: number
): VclComponent {
  const baseName = type.slice(1); // e.g. TButton -> Button
  let idx = 1;
  while (existing.some((c) => c.name.toLowerCase() === `${baseName.toLowerCase()}${idx}`)) {
    idx++;
  }
  const name = `${baseName}${idx}`;
  const id = `comp_${Date.now()}_${idx}`;

  const defaults: Record<VclComponentType, Partial<VclComponent>> = {
    TForm: { width: 520, height: 360 },
    TButton: { width: 112, height: 28, caption: name },
    TBitBtn: { width: 112, height: 30, caption: name },
    TSpeedButton: { width: 96, height: 28, caption: name },
    TLabel: { width: 96, height: 18, caption: name },
    TEdit: { width: 144, height: 24, text: name, color: '#FFFFFF' },
    TMemo: { width: 200, height: 104, lines: [name], color: '#FFFFFF' },
    TCheckBox: { width: 128, height: 20, caption: name, checked: false },
    TRadioButton: { width: 128, height: 20, caption: name, checked: false },
    TListBox: { width: 152, height: 112, items: ['Item 1', 'Item 2'], itemIndex: -1, color: '#FFFFFF' },
    TComboBox: { width: 152, height: 24, text: 'Opção 1', items: ['Opção 1', 'Opção 2'], color: '#FFFFFF' },
    TPanel: { width: 184, height: 88, caption: name, color: '#D4D0C8' },
    TGroupBox: { width: 184, height: 104, caption: name },
    TProgressBar: { width: 176, height: 22, min: 0, max: 100, position: 35 },
    TStringGrid: { width: 240, height: 120 },
    TTimer: { width: 32, height: 32, interval: 1000, enabled: true },
    TIBDatabase: { width: 32, height: 32, databaseName: 'localhost:C:\\Dados\\EMPRESA.GDB', connected: false },
    TIBTransaction: { width: 32, height: 32, active: false },
    TIBTable: { width: 32, height: 32, tableName: 'CLIENTES', active: false },
    TIBQuery: { width: 32, height: 32, sql: ['SELECT * FROM CLIENTES'], active: false },
    TIBDataSet: { width: 32, height: 32, sql: ['SELECT * FROM PRODUTOS'], active: false },
    TIBSQL: { width: 32, height: 32, sql: ['EXECUTE PROCEDURE SP_ATUALIZA'] },
    TIBStoredProc: { width: 32, height: 32, active: false },
    TIBUpdateSQL: { width: 32, height: 32, sql: ['UPDATE CLIENTES SET NOME = :NOME'] },
  };

  return {
    id,
    name,
    type,
    parentId: null,
    left: x,
    top: y,
    width: defaults[type].width ?? 112,
    height: defaults[type].height ?? 28,
    enabled: defaults[type].enabled ?? true,
    visible: true,
    tabOrder: existing.length,
    events: {},
    ...defaults[type],
  };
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
  const [project, setProject] = useState<DelphiProject>(SAMPLE_DELPHI_PROJECTS[0]);
  const [selectedId, setSelectedId] = useState<string | null>(
    SAMPLE_DELPHI_PROJECTS[0].components[5]?.id ?? null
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

  const startOrStopRun = useCallback(() => {
    setIsRunning((prev) => {
      if (!prev) {
        // Clone design state into live runtime state
        setRuntimeComponents(
          project.components.map((c) => ({
            ...c,
            items: c.items ? [...c.items] : undefined,
            lines: c.lines ? [...c.lines] : undefined,
            events: { ...c.events },
          }))
        );
        setRuntimeCaption(project.formCaption);
        setArmedComponent(null);
        setActiveTab('designer');
        return true;
      }
      return false;
    });
  }, [project]);

  const handleSelectProject = (nextProj: DelphiProject) => {
    setIsRunning(false);
    setProject(nextProj);
    setSelectedId(nextProj.components[0]?.id ?? null);
    setArmedComponent(null);
  };

  const handleNewBlankProject = () => {
    const blank: DelphiProject = {
      id: `custom-${Date.now()}`,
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

  const handleUpdateForm = (patch: Partial<DelphiProject>) => {
    setProject((prev) => {
      const updated = { ...prev, ...patch };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    });
  };

  const handleUpdateComponent = useCallback((id: string, patch: Partial<VclComponent>) => {
    setProject((prev) => {
      const updatedComps = prev.components.map((c) => (c.id === id ? { ...c, ...patch } : c));
      const updated = { ...prev, components: updatedComps };
      return {
        ...updated,
        pascalSource: patch.name !== undefined ? syncPascalSourceWithForm(updated) : prev.pascalSource,
      };
    });
  }, []);

  const handleDeleteComponent = useCallback((id: string) => {
    setProject((prev) => {
      const updatedComps = prev.components.filter((c) => c.id !== id);
      const updated = { ...prev, components: updatedComps };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    });
    setSelectedId((curr) => (curr === id ? null : curr));
  }, []);

  const handlePlaceComponent = (type: VclComponentType, x: number, y: number) => {
    setProject((prev) => {
      const created = createDefaultComponent(type, prev.components, x, y);
      const updated = { ...prev, components: [...prev.components, created] };
      setSelectedId(created.id);
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    });
    setArmedComponent(null);
  };

  const handleBindOrJumpEvent = (compId: string, eventKey: keyof VclComponent['events']) => {
    setProject((prev) => {
      const target = prev.components.find((c) => c.id === compId);
      if (!target) return prev;
      const suffix = eventKey.replace(/^On/, '');
      const handlerName = target.events[eventKey] || `${target.name}${suffix}`;
      const updatedComps = prev.components.map((c) =>
        c.id === compId ? { ...c, events: { ...c.events, [eventKey]: handlerName } } : c
      );
      const updated = { ...prev, components: updatedComps };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    });
    setActiveTab('code');
  };

  const handleApplyDfmText = (dfmText: string) => {
    const parsed = parseTextDfm(dfmText);
    setProject((prev) => {
      const updated: DelphiProject = {
        ...prev,
        formName: parsed.formName,
        formClass: parsed.formClass,
        formCaption: parsed.formCaption,
        formWidth: parsed.formWidth,
        formHeight: parsed.formHeight,
        formColor: parsed.formColor,
        components: parsed.components,
      };
      return { ...updated, pascalSource: syncPascalSourceWithForm(updated) };
    });
    setSelectedId(null);
  };

  const handleReconstructFromRea = (
    dfmResource: ExtractedDfmResource,
    sourceTargetName: string
  ) => {
    const parsed = parseTextDfm(dfmResource.dfmText);
    const unitName = `uReconstructed_${dfmResource.name.replace(/[^A-Za-z0-9_]/g, '')}`;
    const reconstructed: DelphiProject = {
      id: `rea-${Date.now()}`,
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
    setProject(reconstructed);
    setSelectedId(reconstructed.components[0]?.id ?? null);
    setActiveTab('designer');
    setBannerNotice(
      `Formulário ${dfmResource.name} (${parsed.components.length} componentes) reconstruído a partir de ${sourceTargetName}.`
    );
    setTimeout(() => setBannerNotice(null), 5000);
  };

  const handleExportFiles = () => {
    const dfmContent = serializeToDfm(project);
    downloadTextFile(`${project.unitName}.pas`, project.pascalSource);
    downloadTextFile(`${project.unitName}.dfm`, dfmContent);
  };

  // Global keyboard shortcuts (F9 Run/Stop, Delete selected component)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isEditingText = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === 'F9') {
        e.preventDefault();
        startOrStopRun();
      } else if (e.key === 'Delete' && !isEditingText && !isRunning && selectedId && activeTab === 'designer') {
        e.preventDefault();
        handleDeleteComponent(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startOrStopRun, isRunning, selectedId, activeTab, handleDeleteComponent]);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50">
      <TopHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isRunning={isRunning}
        onToggleRun={startOrStopRun}
      />

      {/* Mobile Tab Switcher (hidden on desktop where top nav links show) */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-1 overflow-x-auto">
        {(
          [
            { id: 'designer', label: 'Designer VCL' },
            { id: 'code', label: 'Código & DFM' },
            { id: 'rea', label: 'Engenharia Reversa' },
            { id: 'architecture', label: 'Arquitetura' },
          ] as { id: WorkspaceTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
              activeTab === item.id ? 'bg-blue-700 text-white' : 'text-slate-600 bg-slate-100'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Component Palette & Project Toolbar (Shown in Designer & Code views) */}
      {(activeTab === 'designer' || activeTab === 'code') && (
        <ComponentPalette
          activeProject={project}
          armedComponent={armedComponent}
          onArmComponent={setArmedComponent}
          onQuickAdd={(type) => handlePlaceComponent(type, 32, 32)}
          onSelectProject={handleSelectProject}
          onNewBlankProject={handleNewBlankProject}
          onExportFiles={handleExportFiles}
          isRunning={isRunning}
        />
      )}

      {bannerNotice && (
        <div className="bg-blue-50 border-b border-blue-200 px-6 py-2.5 text-xs text-blue-900 flex items-center justify-between gap-4">
          <span>{bannerNotice}</span>
          <button
            type="button"
            onClick={() => setBannerNotice(null)}
            className="text-blue-700 font-medium underline cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <AnimatePresence mode="wait">
          {activeTab === 'designer' && (
            <motion.div
              key="designer"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5 items-stretch"
            >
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
                onBindOrJumpEvent={handleBindOrJumpEvent}
                isRunning={isRunning}
                onStopRunning={() => setIsRunning(false)}
              />
            </motion.div>
          )}

          {activeTab === 'code' && (
            <motion.div
              key="code"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <CodeAndDfmView
                project={project}
                onUpdatePascalSource={(src) => setProject((p) => ({ ...p, pascalSource: src }))}
                onApplyDfmText={handleApplyDfmText}
              />
            </motion.div>
          )}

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
    </div>
  );
}
