'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Check, Code2, Copy, FileCode, FolderTree, RefreshCw } from 'lucide-react';
import { PanelHeader } from '@/components/ui/PanelHeader';
import { parseTextDfm, serializeToDfm } from '@/lib/delphi/dfmCodec';
import type { DelphiProject } from '@/lib/delphi/types';

export type EditorFileKind = 'pas' | 'dfm' | 'dpr';

interface CodeAndDfmViewProps {
  project: DelphiProject;
  onUpdatePascalSource: (source: string) => void;
  onApplyDfmText: (dfmText: string) => void;
  activeFile?: EditorFileKind;
  onChangeFile?: (file: EditorFileKind) => void;
  hideSidebar?: boolean;
}

type SyntaxKind = 'plain' | 'keyword' | 'type' | 'string' | 'comment' | 'number';

interface SyntaxToken {
  text: string;
  kind: SyntaxKind;
}

const PASCAL_KEYWORDS = new Set([
  'unit',
  'program',
  'interface',
  'implementation',
  'uses',
  'type',
  'var',
  'const',
  'class',
  'private',
  'public',
  'protected',
  'published',
  'procedure',
  'function',
  'begin',
  'end',
  'if',
  'then',
  'else',
  'for',
  'to',
  'downto',
  'do',
  'while',
  'repeat',
  'until',
  'case',
  'of',
  'try',
  'except',
  'finally',
  'exit',
  'break',
  'continue',
  'and',
  'or',
  'xor',
  'not',
  'div',
  'mod',
  'true',
  'false',
  'nil',
  'object',
  'inherited',
  'inline',
  'item',
]);

const PASCAL_TYPES = new Set([
  'tform',
  'tobject',
  'tbutton',
  'tbitbtn',
  'tspeedbutton',
  'tlabel',
  'tedit',
  'tmemo',
  'tcheckbox',
  'tradiobutton',
  'tlistbox',
  'tcombobox',
  'tpanel',
  'tgroupbox',
  'tprogressbar',
  'tstringgrid',
  'ttimer',
  'tibdatabase',
  'tibtransaction',
  'tibtable',
  'tibquery',
  'tibdataset',
  'tibsql',
  'tibstoredproc',
  'tibupdatesql',
  'string',
  'integer',
  'double',
  'boolean',
  'real',
  'sender',
  'self',
  'result',
]);

function tokenizeLineSyntax(text: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;
  let plainBuf = '';

  const flushPlain = () => {
    if (plainBuf) {
      tokens.push({ text: plainBuf, kind: 'plain' });
      plainBuf = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // Comentário //
    if (ch === '/' && text[i + 1] === '/') {
      flushPlain();
      tokens.push({ text: text.slice(i), kind: 'comment' });
      break;
    }

    // Comentário { ... } ou diretiva {$R *.dfm}
    if (ch === '{') {
      flushPlain();
      const close = text.indexOf('}', i + 1);
      const end = close === -1 ? text.length : close + 1;
      tokens.push({ text: text.slice(i, end), kind: 'comment' });
      i = end;
      continue;
    }

    // Comentário (* ... *)
    if (ch === '(' && text[i + 1] === '*') {
      flushPlain();
      const close = text.indexOf('*)', i + 2);
      const end = close === -1 ? text.length : close + 2;
      tokens.push({ text: text.slice(i, end), kind: 'comment' });
      i = end;
      continue;
    }

    // String '...'
    if (ch === "'") {
      flushPlain();
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === "'") {
          if (text[j + 1] === "'") j += 2;
          else {
            j++;
            break;
          }
        } else {
          j++;
        }
      }
      tokens.push({ text: text.slice(i, j), kind: 'string' });
      i = j;
      continue;
    }

    // Hexadecimal $FF ou char #13
    if ((ch === '$' || ch === '#') && /[0-9A-Fa-f$]/.test(text[i + 1] ?? '')) {
      flushPlain();
      let j = i + 1;
      while (j < text.length && /[0-9A-Fa-f$]/.test(text[j])) j++;
      tokens.push({
        text: text.slice(i, j),
        kind: ch === '#' ? 'string' : 'number',
      });
      i = j;
      continue;
    }

    // Número inteiro/real
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(text[i - 1]))) {
      flushPlain();
      let j = i + 1;
      while (j < text.length && /[0-9.]/.test(text[j])) j++;
      tokens.push({ text: text.slice(i, j), kind: 'number' });
      i = j;
      continue;
    }

    // Identificador / Palavra-chave
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < text.length && /[A-Za-z0-9_]/.test(text[j])) j++;
      const word = text.slice(i, j);
      const lower = word.toLowerCase();
      if (PASCAL_KEYWORDS.has(lower)) {
        flushPlain();
        tokens.push({ text: word, kind: 'keyword' });
      } else if (PASCAL_TYPES.has(lower)) {
        flushPlain();
        tokens.push({ text: word, kind: 'type' });
      } else {
        plainBuf += word;
      }
      i = j;
      continue;
    }

    plainBuf += ch;
    i++;
  }

  flushPlain();
  return tokens;
}

const TOKEN_CLASSES: Record<SyntaxKind, string> = {
  plain: 'text-[#1E293B] dark:text-[#E6EDF3]',
  keyword: 'text-[#000080] dark:text-[#F59E0B] font-bold',
  type: 'text-[#1D4ED8] dark:text-[#79C0FF]',
  string: 'text-[#0369A1] dark:text-[#A5D6FF]',
  comment: 'text-[#15803D] dark:text-[#8B949E] italic',
  number: 'text-[#7C3AED] dark:text-[#7EE787]',
};

export default function CodeAndDfmView({
  project,
  onUpdatePascalSource,
  onApplyDfmText,
  activeFile: controlledFile,
  onChangeFile,
  hideSidebar = false,
}: CodeAndDfmViewProps) {
  const generatedDfm = useMemo(() => serializeToDfm(project), [project]);
  const [dfmDraft, setDfmDraft] = useState<string>(generatedDfm);
  const [dfmProjectMarker, setDfmProjectMarker] = useState<string>(generatedDfm);
  const [internalFile, setInternalFile] = useState<EditorFileKind>('pas');
  const [copied, setCopied] = useState(false);
  const [dfmStatus, setDfmStatus] = useState<string | null>(null);

  const activeFile = controlledFile ?? internalFile;
  const setActiveFile = (next: EditorFileKind) => {
    if (onChangeFile) onChangeFile(next);
    else setInternalFile(next);
  };

  if (generatedDfm !== dfmProjectMarker && activeFile !== 'dfm') {
    setDfmProjectMarker(generatedDfm);
    setDfmDraft(generatedDfm);
  }

  const gutterRef = useRef<HTMLDivElement>(null);
  const preRef = useRef<HTMLPreElement>(null);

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

  const lines = useMemo(() => currentText.split(/\r?\n/), [currentText]);
  const highlightedLines = useMemo(() => lines.map((l) => tokenizeLineSyntax(l)), [lines]);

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

  const syncScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
    if (preRef.current) {
      preRef.current.scrollTop = scrollTop;
      preRef.current.scrollLeft = scrollLeft;
    }
  };

  const editorContent = (
    <section className="bg-ide-surface flex-1 flex flex-col overflow-hidden min-h-[420px]">
      <PanelHeader
        title={
          activeFile === 'pas'
            ? `${project.unitName}.pas`
            : activeFile === 'dfm'
            ? `${project.unitName}.dfm`
            : project.projectName
        }
        icon={<Code2 className="w-3.5 h-3.5" />}
        subtitle={
          activeFile === 'dpr' ? 'Somente leitura' : `${lines.length} linhas · Editável`
        }
        actions={
          <div className="flex items-center gap-1.5">
            {activeFile === 'dfm' && (
              <>
                <button
                  type="button"
                  onClick={() => setDfmDraft(generatedDfm)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-ide-surface border border-ide-border rounded hover:border-ide-border-strong text-ide-text cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span className="hidden sm:inline">Recarregar</span>
                </button>
                <button
                  type="button"
                  onClick={handleApplyDfm}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-ide-accent text-ide-accent-fg rounded hover:brightness-110 cursor-pointer transition-all"
                >
                  <span>Aplicar DFM</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium bg-ide-surface border border-ide-border rounded hover:border-ide-border-strong text-ide-text cursor-pointer transition-colors"
            >
              {copied ? (
                <Check className="w-3 h-3 text-ide-green" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
        }
      />

      {dfmStatus && (
        <div className="px-3 py-1.5 bg-ide-blue/12 border-b border-ide-blue/30 text-xs text-ide-text shrink-0">
          {dfmStatus}
        </div>
      )}

      {/* Editor Container */}
      <div className="relative flex-1 flex bg-ide-code overflow-hidden">
        {/* Coluna fixa de números de linha */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="w-12 shrink-0 py-3 pr-2.5 pl-2 bg-ide-gutter border-r border-ide-border text-right font-mono text-xs leading-6 text-ide-muted select-none overflow-hidden tabular-nums"
        >
          {lines.map((_, idx) => (
            <div key={idx}>{idx + 1}</div>
          ))}
        </div>

        {/* Camada de destaque de sintaxe + textarea transparente alinhados */}
        <div className="relative flex-1 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="absolute inset-0 m-0 p-3 font-mono text-xs leading-6 whitespace-pre overflow-hidden pointer-events-none"
          >
            {highlightedLines.map((lineTokens, lineIdx) => (
              <div key={lineIdx} className="min-h-[24px]">
                {lineTokens.length === 0 ? (
                  <span> </span>
                ) : (
                  lineTokens.map((tok, tokIdx) => (
                    <span key={tokIdx} className={TOKEN_CLASSES[tok.kind]}>
                      {tok.text}
                    </span>
                  ))
                )}
              </div>
            ))}
          </pre>

          <textarea
            aria-label="Editor de código Object Pascal / DFM"
            value={currentText}
            readOnly={activeFile === 'dpr'}
            spellCheck={false}
            wrap="off"
            onScroll={syncScroll}
            onChange={(e) => {
              if (activeFile === 'pas') onUpdatePascalSource(e.target.value);
              if (activeFile === 'dfm') setDfmDraft(e.target.value);
            }}
            className="relative z-10 w-full h-full p-3 font-mono text-xs leading-6 text-transparent caret-ide-accent bg-transparent focus:outline-none resize-none overflow-auto selection:bg-blue-500/25"
          />
        </div>
      </div>
    </section>
  );

  if (hideSidebar) {
    return editorContent;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-4 min-h-[540px]">
      <aside className="bg-ide-surface border border-ide-border rounded-lg overflow-hidden flex flex-col">
        <PanelHeader title="Project Manager" icon={<FolderTree className="w-3.5 h-3.5" />} />
        <div className="p-2.5 space-y-1 text-xs">
          <div className="font-mono font-semibold text-ide-text px-2 py-1 truncate">
            {project.projectName}
          </div>
          <button
            type="button"
            onClick={() => setActiveFile('dpr')}
            className={`w-full text-left px-3 py-1.5 rounded font-mono transition-colors cursor-pointer flex items-center gap-2 ${
              activeFile === 'dpr'
                ? 'bg-ide-accent text-ide-accent-fg font-semibold'
                : 'text-ide-muted hover:text-ide-text hover:bg-ide-elevated'
            }`}
          >
            <FileCode className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{project.projectName}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveFile('pas')}
            className={`w-full text-left px-3 py-1.5 rounded font-mono transition-colors cursor-pointer flex items-center gap-2 ${
              activeFile === 'pas'
                ? 'bg-ide-accent text-ide-accent-fg font-semibold'
                : 'text-ide-muted hover:text-ide-text hover:bg-ide-elevated'
            }`}
          >
            <Code2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{project.unitName}.pas</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDfmDraft(generatedDfm);
              setActiveFile('dfm');
            }}
            className={`w-full text-left px-3 py-1.5 rounded font-mono transition-colors cursor-pointer flex items-center gap-2 ${
              activeFile === 'dfm'
                ? 'bg-ide-accent text-ide-accent-fg font-semibold'
                : 'text-ide-muted hover:text-ide-text hover:bg-ide-elevated'
            }`}
          >
            <FileCode className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{project.unitName}.dfm</span>
          </button>
        </div>
      </aside>
      {editorContent}
    </div>
  );
}
