'use client';

import React from 'react';
import { BookOpen, Cpu, FileCode2, Layers, Workflow } from 'lucide-react';
import { PanelHeader } from '@/components/ui/PanelHeader';

export default function DelphiArchitectureRef() {
  return (
    <div className="space-y-5">
      <section className="bg-ide-surface border border-ide-border rounded-lg overflow-hidden shadow-lg shadow-black/15">
        <PanelHeader
          title="Referência Estrutural — Borland Delphi 7"
          icon={<BookOpen className="w-3.5 h-3.5" />}
          subtitle="PE32 · BPL · TPF0 · RTTI"
        />
        <div className="p-6 space-y-2">
          <h1 className="text-xl font-bold text-ide-text">
            Anatomia do Borland Delphi 7 — Resultados da Engenharia Reversa
          </h1>
          <p className="text-sm text-ide-muted max-w-3xl leading-relaxed">
            Mapeamento estrutural obtido a partir da inspeção de{' '}
            <span className="font-mono text-ide-text">delphi32.exe</span>,{' '}
            <span className="font-mono text-ide-text">vcl70.bpl</span>,{' '}
            <span className="font-mono text-ide-text">rtl70.bpl</span> e recursos binários{' '}
            <span className="font-mono text-ide-accent">TPF0</span>, explicando como cada
            funcionalidade do IDE e da VCL opera internamente e como foi reconstruída neste aplicativo.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <article className="bg-ide-surface border border-ide-border rounded-lg p-5 space-y-3 shadow-md shadow-black/10 hover:border-ide-border-strong transition-colors">
          <div className="flex items-center gap-2.5 text-ide-text">
            <span className="w-7 h-7 rounded-md bg-ide-accent/15 border border-ide-accent/30 flex items-center justify-center shrink-0">
              <Layers className="w-4 h-4 text-ide-accent" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold">01. Arquitetura Modular via Pacotes BPL</h2>
          </div>
          <p className="text-sm text-ide-muted leading-relaxed">
            O executável <span className="font-mono text-ide-text">delphi32.exe</span> atua como um
            shell enxuto (~536 KB) que carrega bibliotecas dinâmicas especializadas (
            <span className="font-mono text-ide-text">.bpl</span> — Borland Package Library) via
            tabela de importação Win32:
          </p>
          <ul className="space-y-1.5 text-xs font-mono text-[#E6EDF3] bg-[#0D1117] border border-ide-border rounded-md p-3.5 leading-relaxed">
            <li>
              <span className="text-[#79C0FF]">rtl70.bpl</span> — TObject, TStream, RTTI (TypInfo), SysUtils
            </li>
            <li>
              <span className="text-[#79C0FF]">vcl70.bpl</span> — TApplication, TForm, TWinControl, StdCtrls
            </li>
            <li>
              <span className="text-[#79C0FF]">coreide70.bpl</span> — Object Inspector, Code Editor, Project Manager
            </li>
            <li>
              <span className="text-[#79C0FF]">dcc70.dll</span> — Compilador Object Pascal x86 in-process
            </li>
          </ul>
        </article>

        <article className="bg-ide-surface border border-ide-border rounded-lg p-5 space-y-3 shadow-md shadow-black/10 hover:border-ide-border-strong transition-colors">
          <div className="flex items-center gap-2.5 text-ide-text">
            <span className="w-7 h-7 rounded-md bg-ide-accent/15 border border-ide-accent/30 flex items-center justify-center shrink-0">
              <FileCode2 className="w-4 h-4 text-ide-accent" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold">02. Formato Binário DFM (Assinatura TPF0)</h2>
          </div>
          <p className="text-sm text-ide-muted leading-relaxed">
            Ao compilar um projeto, o Delphi serializa cada formulário visual na seção{' '}
            <span className="font-mono text-ide-text">.rsrc</span> (tipo{' '}
            <span className="font-mono text-ide-text">RCDATA</span>) usando o stream binário{' '}
            <span className="font-mono text-ide-accent">TPF0</span> (bytes{' '}
            <span className="font-mono text-ide-text">54 50 46 30</span>), lido em runtime por{' '}
            <span className="font-mono text-ide-text">TReader.ReadComponent</span>.
          </p>
          <ul className="space-y-1.5 text-xs font-mono text-[#E6EDF3] bg-[#0D1117] border border-ide-border rounded-md p-3.5 leading-relaxed">
            <li>
              <span className="text-[#F59E0B]">0x02..0x04</span> — vaInt8, vaInt16, vaInt32 (Left, Top, Width, Height)
            </li>
            <li>
              <span className="text-[#F59E0B]">0x06 / 0x0C / 0x14</span> — vaString, vaLString, vaUTF8String (Caption, Text)
            </li>
            <li>
              <span className="text-[#F59E0B]">0x07</span> — vaIdent (clBtnFace, OnClick = BtnSomarClick)
            </li>
            <li>
              <span className="text-[#F59E0B]">0x08 / 0x09</span> — vaFalse / vaTrue (Enabled, Checked, Visible)
            </li>
          </ul>
        </article>

        <article className="bg-ide-surface border border-ide-border rounded-lg p-5 space-y-3 shadow-md shadow-black/10 hover:border-ide-border-strong transition-colors">
          <div className="flex items-center gap-2.5 text-ide-text">
            <span className="w-7 h-7 rounded-md bg-ide-blue/15 border border-ide-blue/30 flex items-center justify-center shrink-0">
              <Cpu className="w-4 h-4 text-ide-blue" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold">03. RTTI Publicada & Object Inspector</h2>
          </div>
          <p className="text-sm text-ide-muted leading-relaxed">
            O Object Inspector não possui conhecimento fixo de todos os componentes: ele consulta a
            tabela de RTTI (Run-Time Type Information) gerada na seção{' '}
            <span className="font-mono text-ide-text">DATA</span> para tudo que está sob a diretiva{' '}
            <span className="font-mono text-ide-accent">published</span> da classe.
          </p>
          <div className="text-xs font-mono text-[#E6EDF3] bg-[#0D1117] border border-ide-border rounded-md p-3.5 leading-relaxed">
            TObject → TPersistent → TComponent → TControl → TWinControl →{' '}
            <span className="text-[#F59E0B]">TForm / TButton / TEdit</span>
          </div>
        </article>

        <article className="bg-ide-surface border border-ide-border rounded-lg p-5 space-y-3 shadow-md shadow-black/10 hover:border-ide-border-strong transition-colors">
          <div className="flex items-center gap-2.5 text-ide-text">
            <span className="w-7 h-7 rounded-md bg-ide-blue/15 border border-ide-blue/30 flex items-center justify-center shrink-0">
              <Workflow className="w-4 h-4 text-ide-blue" aria-hidden="true" />
            </span>
            <h2 className="text-base font-semibold">04. Despacho de Eventos & Method Pointers</h2>
          </div>
          <p className="text-sm text-ide-muted leading-relaxed">
            Um evento como <span className="font-mono text-ide-text">OnClick</span> é um{' '}
            <span className="font-mono text-ide-accent">TMethod</span> (ponteiro de 8 bytes:{' '}
            <span className="font-mono text-ide-text">Code</span> apontando para a procedure x86 e{' '}
            <span className="font-mono text-ide-text">Data</span> apontando para a instância{' '}
            <span className="font-mono text-ide-text">Self</span> do Form). Quando o Windows envia{' '}
            <span className="font-mono text-ide-text">WM_COMMAND</span>, o{' '}
            <span className="font-mono text-ide-text">WndProc</span> da VCL invoca o handler Object
            Pascal vinculado.
          </p>
          <div className="text-xs font-mono text-[#E6EDF3] bg-[#0D1117] border border-ide-border rounded-md p-3.5 leading-relaxed">
            WM_COMMAND → TWinControl.WndProc →{' '}
            <span className="text-[#79C0FF]">TMethod(Code, Data)</span> → Handler(Self)
          </div>
        </article>
      </div>
    </div>
  );
}
