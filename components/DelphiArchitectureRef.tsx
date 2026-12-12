'use client';

import React from 'react';
import { Layers, Cpu, FileCode2, Workflow } from 'lucide-react';

export default function DelphiArchitectureRef() {
  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
        <h1 className="text-xl font-bold text-slate-900">
          Anatomia do Borland Delphi 7 — Resultados da Engenharia Reversa
        </h1>
        <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
          Mapeamento estrutural obtido a partir da inspeção de <span className="font-mono">delphi32.exe</span>,{' '}
          <span className="font-mono">vcl70.bpl</span>, <span className="font-mono">rtl70.bpl</span> e recursos
          binários <span className="font-mono">TPF0</span>, explicando como cada funcionalidade do IDE e da VCL
          opera internamente e como foi reconstruída neste aplicativo.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-900">
            <Layers className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold">01. Arquitetura Modular via Pacotes BPL</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            O executável <span className="font-mono">delphi32.exe</span> atua como um shell enxuto (~536 KB) que
            carrega bibliotecas dinâmicas especializadas (<span className="font-mono">.bpl</span> — Borland
            Package Library) via tabela de importação Win32:
          </p>
          <ul className="space-y-1.5 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-3">
            <li>rtl70.bpl — TObject, TStream, RTTI (TypInfo), SysUtils</li>
            <li>vcl70.bpl — TApplication, TForm, TWinControl, StdCtrls</li>
            <li>coreide70.bpl — Object Inspector, Code Editor, Project Manager</li>
            <li>dcc70.dll — Compilador Object Pascal x86 in-process</li>
          </ul>
        </article>

        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-900">
            <FileCode2 className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold">02. Formato Binário DFM (Assinatura TPF0)</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Ao compilar um projeto, o Delphi serializa cada formulário visual na seção{' '}
            <span className="font-mono">.rsrc</span> (tipo <span className="font-mono">RCDATA</span>) usando o
            stream binário <span className="font-mono">TPF0</span> (bytes{' '}
            <span className="font-mono">54 50 46 30</span>), lido em runtime por{' '}
            <span className="font-mono">TReader.ReadComponent</span>.
          </p>
          <ul className="space-y-1.5 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-3">
            <li>0x02..0x04 — vaInt8, vaInt16, vaInt32 (Left, Top, Width, Height)</li>
            <li>0x06 / 0x0C / 0x14 — vaString, vaLString, vaUTF8String (Caption, Text)</li>
            <li>0x07 — vaIdent (clBtnFace, OnClick = BtnSomarClick)</li>
            <li>0x08 / 0x09 — vaFalse / vaTrue (Enabled, Checked, Visible)</li>
          </ul>
        </article>

        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-900">
            <Cpu className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold">03. RTTI Publicada & Object Inspector</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            O Object Inspector não possui conhecimento fixo de todos os componentes: ele consulta a tabela de
            RTTI (Run-Time Type Information) gerada na seção <span className="font-mono">DATA</span> para tudo
            que está sob a diretiva <span className="font-mono">published</span> da classe.
          </p>
          <div className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded p-3">
            TObject → TPersistent → TComponent → TControl → TWinControl → TForm / TButton / TEdit
          </div>
        </article>

        <article className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex items-center gap-2 text-slate-900">
            <Workflow className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-semibold">04. Despacho de Eventos & Method Pointers</h2>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Um evento como <span className="font-mono">OnClick</span> é um{' '}
            <span className="font-mono">TMethod</span> (ponteiro de 8 bytes: <span className="font-mono">Code</span>{' '}
            apontando para a procedure x86 e <span className="font-mono">Data</span> apontando para a instância{' '}
            <span className="font-mono">Self</span> do Form). Quando o Windows envia{' '}
            <span className="font-mono">WM_COMMAND</span>, o <span className="font-mono">WndProc</span> da VCL
            invoca o handler Object Pascal vinculado.
          </p>
        </article>
      </div>
    </div>
  );
}
