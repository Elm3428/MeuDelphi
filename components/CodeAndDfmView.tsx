'use client';

import React, { useMemo, useState } from 'react';
import { Check, Copy, RefreshCw } from 'lucide-react';
import type { DelphiProject } from '@/lib/delphi/types';
import { parseTextDfm, serializeToDfm } from '@/lib/delphi/dfmCodec';

interface CodeAndDfmViewProps {
  project: DelphiProject;
  onUpdatePascalSource: (source: string) => void;
  onApplyDfmText: (dfmText: string) => void;
}

export default function CodeAndDfmView({
  project,
  onUpdatePascalSource,
  onApplyDfmText,
}: CodeAndDfmViewProps) {
  const generatedDfm = useMemo(() => serializeToDfm(project), [project]);
  const [dfmDraft, setDfmDraft] = useState<string>(generatedDfm);
  const [activeFile, setActiveFile] = useState<'pas' | 'dfm' | 'dpr'>('pas');
  const [copied, setCopied] = useState(false);
  const [dfmStatus, setDfmStatus] = useState<string | null>(null);

  const dprSource = useMemo(
    () => `program ${project.projectName.replace('.dpr', '')};

uses
  Forms,
  ${project.unitName} in '${project.unitName}.pas' {${project.formName}};

{$R *.res}

begin
  Application.Initialize;
  Application.Title := '${project.formCaption}';
  Application.CreateForm(${project.formClass}, ${project.formName});
  Application.Run;
end.`,
    [project]
  );

  const currentText =
    activeFile === 'pas' ? project.pascalSource : activeFile === 'dfm' ? dfmDraft : dprSource;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(currentText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleApplyDfm = () => {
    const parsed = parseTextDfm(dfmDraft);
    if (parsed.components.length === 0 && !dfmDraft.trim().toLowerCase().startsWith('object')) {
      setDfmStatus('Erro de sintaxe: o texto DFM precisa iniciar com "object Nome: Classe".');
      return;
    }
    onApplyDfmText(dfmDraft);
    setDfmStatus(`DFM aplicado ao Form Designer (${parsed.components.length} componentes).`);
    setTimeout(() => setDfmStatus(null), 3000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 min-h-[580px]">
      {/* Project Manager Tree */}
      <aside className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
        <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-900">
          Project Manager
        </div>
        <div className="p-2.5 space-y-1 text-xs">
          <div className="font-mono font-semibold text-slate-800 px-2 py-1">
            {project.projectName}
          </div>
          <button
            type="button"
            onClick={() => setActiveFile('dpr')}
            className={`w-full text-left px-3 py-1.5 rounded font-mono transition-colors cursor-pointer ${
              activeFile === 'dpr'
                ? 'bg-blue-50 text-blue-800 font-semibold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {project.projectName} (Source)
          </button>
          <button
            type="button"
            onClick={() => setActiveFile('pas')}
            className={`w-full text-left px-3 py-1.5 rounded font-mono transition-colors cursor-pointer ${
              activeFile === 'pas'
                ? 'bg-blue-50 text-blue-800 font-semibold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {project.unitName}.pas
          </button>
          <button
            type="button"
            onClick={() => {
              setDfmDraft(generatedDfm);
              setActiveFile('dfm');
            }}
            className={`w-full text-left px-3 py-1.5 rounded font-mono transition-colors cursor-pointer ${
              activeFile === 'dfm'
                ? 'bg-blue-50 text-blue-800 font-semibold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {project.unitName}.dfm
          </button>
        </div>

        <div className="mt-auto p-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600 space-y-1.5">
          <div className="font-semibold text-slate-800">Funções Suportadas (F9)</div>
          <p className="leading-relaxed">
            Use <span className="font-mono">ShowMessage</span>, <span className="font-mono">IntToStr</span>,{' '}
            <span className="font-mono">StrToFloatDef</span>, <span className="font-mono">Items.Add</span>,{' '}
            <span className="font-mono">Lines.Add</span>, <span className="font-mono">if/else</span> e{' '}
            <span className="font-mono">for..to</span> diretamente nos handlers Pascal.
          </p>
        </div>
      </aside>

      {/* Editor Area */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono font-semibold text-slate-900">
              {activeFile === 'pas'
                ? `${project.unitName}.pas`
                : activeFile === 'dfm'
                ? `${project.unitName}.dfm (Text Resource)`
                : project.projectName}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-slate-500">
              {activeFile === 'dpr' ? 'Somente leitura (gerado)' : 'Editável em tempo real'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {activeFile === 'dfm' && (
              <>
                <button
                  type="button"
                  onClick={() => setDfmDraft(generatedDfm)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Recarregar do Form</span>
                </button>
                <button
                  type="button"
                  onClick={handleApplyDfm}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-blue-700 text-white rounded hover:bg-blue-800 cursor-pointer"
                >
                  <span>Aplicar DFM no Designer</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-green-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        </div>

        {dfmStatus && (
          <div className="px-4 py-2 bg-blue-50 border-b border-blue-200 text-xs text-blue-900">
            {dfmStatus}
          </div>
        )}

        <textarea
          value={currentText}
          readOnly={activeFile === 'dpr'}
          spellCheck={false}
          onChange={(e) => {
            if (activeFile === 'pas') onUpdatePascalSource(e.target.value);
            if (activeFile === 'dfm') setDfmDraft(e.target.value);
          }}
          className="flex-1 w-full p-4 font-mono text-xs leading-6 text-slate-900 bg-white focus:outline-none resize-none"
        />
      </section>
    </div>
  );
}
