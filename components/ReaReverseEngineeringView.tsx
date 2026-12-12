'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Binary,
  CheckCircle2,
  Cpu,
  FileCode,
  FolderOpen,
  HelpCircle,
  ScanSearch,
  Search,
  Table2,
  Upload,
} from 'lucide-react';
import type { ExtractedDfmResource, ReaAnalysisReport, ReaStageStatus } from '@/lib/delphi/types';
import { DELPHI7_BINARY_TARGETS } from '@/lib/delphi/presets';
import { analyzeUploadedArtifact } from '@/lib/delphi/reaAnalyzer';
import { PanelHeader } from '@/components/ui/PanelHeader';
import { PillTabs, type PillTabItem } from '@/components/ui/PillTabs';

interface ReaReverseEngineeringViewProps {
  onReconstructForm: (dfmResource: ExtractedDfmResource, sourceTargetName: string) => void;
}

type InspectorSubTab = 'sections' | 'dfm' | 'rtti' | 'strings';

function statusBadge(status: ReaStageStatus) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-ide-green/15 border border-ide-green/35 text-[11px] font-semibold text-ide-green shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Verificado</span>
      </span>
    );
  }
  if (status === 'partial' || status === 'truncated') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-ide-amber/15 border border-ide-amber/35 text-[11px] font-semibold text-ide-amber shrink-0">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{status === 'truncated' ? 'Truncado' : 'Parcial'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-ide-elevated border border-ide-border text-[11px] font-semibold text-ide-muted shrink-0">
      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Indeterminado</span>
    </span>
  );
}

export default function ReaReverseEngineeringView({
  onReconstructForm,
}: ReaReverseEngineeringViewProps) {
  const [selectedPresetKey, setSelectedPresetKey] = useState<string>('delphi32.exe');
  const [customReport, setCustomReport] = useState<ReaAnalysisReport | null>(null);
  const [subTab, setSubTab] = useState<InspectorSubTab>('dfm');
  const [stringFilter, setStringFilter] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const report: ReaAnalysisReport = customReport ?? DELPHI7_BINARY_TARGETS[selectedPresetKey];

  const filteredStrings = useMemo(() => {
    const q = stringFilter.trim().toLowerCase();
    if (!q) return report.stringsSample;
    return report.stringsSample.filter(
      (s) => s.value.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [report.stringsSample, stringFilter]);

  const inspectorTabs: PillTabItem<InspectorSubTab>[] = [
    {
      id: 'dfm',
      label: 'DFMs Extraídos',
      icon: <FileCode className="w-3.5 h-3.5" />,
      count: report.extractedForms.length,
    },
    {
      id: 'sections',
      label: 'Seções PE & Imports',
      icon: <Table2 className="w-3.5 h-3.5" />,
      count: report.sections.length,
    },
    {
      id: 'rtti',
      label: 'RTTI & Classes VCL',
      icon: <Cpu className="w-3.5 h-3.5" />,
      count: report.rttiClasses.length,
    },
    {
      id: 'strings',
      label: 'Strings & Hex',
      icon: <Binary className="w-3.5 h-3.5" />,
    },
  ];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsAnalyzing(true);
    try {
      const buf = await file.arrayBuffer();
      const result = await analyzeUploadedArtifact(file.name, buf);
      setCustomReport(result);
      setSubTab(result.extractedForms.length > 0 ? 'dfm' : 'sections');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Falha ao ler arquivo binário.');
    } finally {
      setIsAnalyzing(false);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <section className="bg-ide-surface border border-ide-border rounded-lg overflow-hidden shadow-lg shadow-black/15">
        <PanelHeader
          title="Pipeline REA — Engenharia Reversa"
          icon={<ScanSearch className="w-3.5 h-3.5" />}
          subtitle={report.targetName}
        />
        <div className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-lg font-bold text-ide-text">
              Inspeção Estrutural PE32, RTTI & Recursos TPF0
            </h1>
            <p className="text-sm text-ide-muted max-w-2xl">
              Examine cabeçalhos PE32, seções Borland, classes RTTI e streams binários{' '}
              <span className="font-mono text-ide-accent">TPF0</span> com registro explícito de
              evidências e limites, seguindo o contrato do repositório REA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="relative flex items-center">
              <FolderOpen
                className="w-3.5 h-3.5 text-ide-accent absolute left-2.5 pointer-events-none"
                aria-hidden="true"
              />
              <select
                aria-label="Selecionar alvo Delphi 7 pré-analisado"
                value={customReport ? '__custom__' : selectedPresetKey}
                onChange={(e) => {
                  if (e.target.value !== '__custom__') {
                    setCustomReport(null);
                    setSelectedPresetKey(e.target.value);
                  }
                }}
                className="h-9 text-xs font-medium bg-ide-elevated border border-ide-border rounded-md pl-8 pr-3 text-ide-text focus:outline-none focus:border-ide-accent transition-colors cursor-pointer"
              >
                <option value="delphi32.exe">Exemplo ilustrativo: delphi32.exe (IDE)</option>
                <option value="vcl70.bpl">Exemplo ilustrativo: vcl70.bpl (VCL Core)</option>
                {customReport && (
                  <option value="__custom__">Arquivo local: {customReport.targetName}</option>
                )}
              </select>
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept=".exe,.dll,.bpl,.dfm,.pas,.dpr"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="h-9 inline-flex items-center gap-2 px-4 text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isAnalyzing ? 'Analisando binário...' : 'Analisar .EXE / .BPL / .DFM'}</span>
            </button>
          </div>
        </div>
      </section>

      {report.isIllustrativeExample && (
        <div className="px-4 py-2.5 bg-ide-amber/10 border border-ide-amber/30 rounded-lg text-xs text-ide-text flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-ide-amber shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-ide-amber font-semibold">Exemplo ilustrativo:</strong> Os
            dados exibidos para <span className="font-mono">{selectedPresetKey}</span> são
            demonstrativos da arquitetura Delphi 7. Carregue um arquivo real acima para inspeção
            PE32/TPF0 com SHA-256 e IAT reais.
          </span>
        </div>
      )}

      {uploadError && (
        <div className="px-4 py-3 bg-ide-red/12 border border-ide-red/35 rounded-lg text-xs text-ide-red flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* Artifact Summary Strip */}
      <section className="bg-ide-surface border border-ide-border rounded-lg grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-ide-border shadow-md shadow-black/10">
        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-ide-muted">
            Alvo Inspecionado
          </div>
          <div className="mt-1.5 text-sm font-semibold text-ide-text truncate" title={report.targetName}>
            {report.targetName}
          </div>
          <div className="mt-0.5 text-xs text-ide-muted font-mono tabular-nums">
            {report.targetType} · {(report.fileSizeBytes / 1024).toFixed(1)} KB
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-ide-muted">
            Assinatura de Compilador
          </div>
          <div
            className="mt-1.5 text-sm font-semibold text-ide-text truncate"
            title={report.compilerSignature}
          >
            {report.compilerSignature}
          </div>
          <div
            className="mt-0.5 text-xs text-ide-muted truncate"
            title={report.classificationNotes}
          >
            {report.architecture}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-ide-muted">
            Endereçamento & SHA-256
          </div>
          <div className="mt-1.5 text-sm font-mono font-semibold text-ide-text tabular-nums">
            Base {report.imageBase} · Entry {report.entryPointRva}
          </div>
          <div
            className="mt-0.5 text-xs font-mono text-ide-muted truncate tabular-nums"
            title={report.sha256}
          >
            SHA-256: {report.sha256.length === 64 ? `${report.sha256.slice(0, 16)}…` : report.sha256}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] uppercase tracking-wider font-semibold text-ide-muted">
            Artefatos Extraídos
          </div>
          <div className="mt-1.5 text-sm font-semibold text-ide-text tabular-nums">
            {report.extractedForms.length} DFM(s) · {report.rttiClasses.length} classes VCL
          </div>
          <div className="mt-0.5 text-xs text-ide-muted tabular-nums">
            Limite de leitura: {(report.limits.maxBytesScanned / (1024 * 1024)).toFixed(0)} MB
          </div>
        </div>
      </section>

      {/* Main Two-Column Investigation Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-5 items-start">
        {/* Left: REA Reconstruction Ledger */}
        <section className="bg-ide-surface border border-ide-border rounded-lg overflow-hidden shadow-lg shadow-black/15">
          <PanelHeader
            title="Livro-Razão de Evidências REA"
            icon={<ScanSearch className="w-3.5 h-3.5" />}
            subtitle={`${report.stages.length} estágios`}
          />

          <div className="px-3.5 py-2 bg-ide-bg/50 border-b border-ide-border text-[11px] text-ide-muted">
            Estágios sequenciais com preservação de lacunas e obrigações
          </div>

          <div className="divide-y divide-ide-border">
            {report.stages.map((st, idx) => (
              <div key={st.id} className="p-4 space-y-2 hover:bg-ide-elevated/35 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ide-text">
                    {idx + 1}. {st.label}
                  </span>
                  {statusBadge(st.status)}
                </div>
                <p className="text-xs text-ide-muted leading-relaxed">{st.summary}</p>
                {st.evidenceRefs.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {st.evidenceRefs.map((ref, rIdx) => (
                      <li
                        key={rIdx}
                        className="text-[11px] font-mono text-ide-text/90 bg-ide-code border border-ide-border rounded px-2 py-1 break-all"
                      >
                        {ref}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {report.unknowns.length > 0 && (
            <div className="p-4 bg-ide-amber/10 border-t border-ide-amber/30 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-ide-amber">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Lacunas & Limites Declarados</span>
              </div>
              {report.unknowns.map((u, i) => (
                <p key={i} className="text-xs text-ide-text/90 leading-relaxed">
                  {u}
                </p>
              ))}
            </div>
          )}
        </section>

        {/* Right: Detailed Artifact Inspection Tabs */}
        <section className="bg-ide-surface border border-ide-border rounded-lg overflow-hidden shadow-lg shadow-black/15">
          <div className="px-3.5 py-2.5 bg-ide-elevated border-b border-ide-border flex flex-wrap items-center justify-between gap-3">
            <PillTabs
              items={inspectorTabs}
              value={subTab}
              onChange={setSubTab}
              layoutId="rea-subtabs"
              ariaLabel="Sub-abas de inspeção do binário"
              className="overflow-x-auto max-w-full"
            />
          </div>

          <div className="p-4">
            {subTab === 'dfm' && (
              <div className="space-y-4">
                {report.extractedForms.length === 0 ? (
                  <div className="py-12 px-4 text-center space-y-2 bg-ide-bg/50 border border-dashed border-ide-border rounded-lg">
                    <FileCode className="w-8 h-8 text-ide-muted mx-auto" aria-hidden="true" />
                    <div className="text-sm font-medium text-ide-text">
                      Nenhum formulário DFM/TPF0 encontrado neste alvo
                    </div>
                    <p className="text-xs text-ide-muted max-w-md mx-auto leading-relaxed">
                      Pacotes de biblioteca pura (como <span className="font-mono">vcl70.bpl</span>) ou
                      executáveis compactados podem não expor recursos TPF0 diretos. Selecione{' '}
                      <span className="font-mono text-ide-text">delphi32.exe</span> ou carregue um arquivo{' '}
                      <span className="font-mono text-ide-text">.dfm</span> /{' '}
                      <span className="font-mono text-ide-text">.exe</span> VCL.
                    </p>
                  </div>
                ) : (
                  report.extractedForms.map((form, i) => (
                    <div
                      key={`${form.name}-${i}`}
                      className="border border-ide-border rounded-lg overflow-hidden bg-ide-bg"
                    >
                      <div className="px-4 py-3 bg-ide-elevated border-b border-ide-border flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-ide-text font-mono">
                            {form.name}: <span className="text-ide-accent">{form.rootFormClass}</span>
                          </div>
                          <div className="text-xs text-ide-muted mt-0.5 font-mono tabular-nums">
                            {form.format} · Offset {form.offset} · {form.sizeBytes} bytes ·{' '}
                            {form.componentCount} componentes
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onReconstructForm(form, report.targetName)}
                          className="h-8 inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Reconstruir no Delphi 7 Studio</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <pre className="p-4 text-xs font-mono text-[#E6EDF3] bg-[#0D1117] overflow-x-auto max-h-80 leading-5">
                        {form.dfmText}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            )}

            {subTab === 'sections' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ide-muted mb-2.5">
                    Tabela de Seções PE32
                  </h3>
                  {report.sections.length === 0 ? (
                    <p className="text-xs text-ide-muted">
                      Artefato não é um executável PE32 (sem cabeçalho MZ/PE).
                    </p>
                  ) : (
                    <div className="border border-ide-border rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-ide-elevated border-b border-ide-border text-ide-muted">
                            <th className="px-3 py-2 font-semibold">Seção</th>
                            <th className="px-3 py-2 font-semibold">Virtual Addr</th>
                            <th className="px-3 py-2 font-semibold text-right">Raw Size</th>
                            <th className="px-3 py-2 font-semibold">Flags</th>
                            <th className="px-3 py-2 font-semibold">Papel no Delphi 7</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ide-border">
                          {report.sections.map((sec) => (
                            <tr
                              key={sec.name}
                              className="even:bg-ide-elevated/35 hover:bg-ide-elevated/70 transition-colors"
                            >
                              <td className="px-3 py-2 font-mono font-semibold text-ide-accent">
                                {sec.name}
                              </td>
                              <td className="px-3 py-2 font-mono text-ide-text tabular-nums">
                                {sec.virtualAddress}
                              </td>
                              <td className="px-3 py-2 font-mono text-ide-text text-right tabular-nums">
                                {sec.rawSize.toLocaleString('pt-BR')} B
                              </td>
                              <td className="px-3 py-2 font-mono text-ide-muted">
                                {sec.characteristics.join(' · ')}
                              </td>
                              <td className="px-3 py-2 text-ide-text">{sec.role}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ide-muted mb-2.5">
                    Dependências & Imports Win32 / BPL
                  </h3>
                  {report.imports.length === 0 ? (
                    <p className="text-xs text-ide-muted">
                      Nenhuma tabela de importação Win32 identificada.
                    </p>
                  ) : (
                    <div className="divide-y divide-ide-border border border-ide-border rounded-lg bg-ide-bg/50">
                      {report.imports.map((imp) => (
                        <div
                          key={imp.dll}
                          className="p-3 flex flex-col sm:flex-row sm:items-center gap-2 hover:bg-ide-elevated/40 transition-colors"
                        >
                          <span className="font-mono text-xs font-semibold text-ide-blue sm:w-44 shrink-0">
                            {imp.dll}
                          </span>
                          <span className="font-mono text-xs text-ide-muted break-all">
                            {imp.symbols.join(' · ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {subTab === 'rtti' && (
              <div className="space-y-3">
                {report.rttiClasses.some((c) => c.detectionSource === 'heuristic') && (
                  <div className="px-3.5 py-2.5 bg-ide-amber/10 border border-ide-amber/30 rounded-md text-xs text-ide-text flex items-start gap-2">
                    <AlertTriangle
                      className="w-3.5 h-3.5 text-ide-amber shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      Atenção: entradas marcadas como{' '}
                      <strong className="text-ide-amber font-semibold">Heurística de strings</strong> são
                      classes detectadas por heurística de strings no binário (sem parsing direto de
                      tabelas VMT).
                    </span>
                  </div>
                )}
                <div className="border border-ide-border rounded-lg overflow-x-auto">
                  {report.rttiClasses.length === 0 ? (
                    <div className="p-8 text-xs text-ide-muted text-center">
                      Nenhuma classe VCL detectada neste arquivo.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-ide-elevated border-b border-ide-border text-ide-muted">
                          <th className="px-3 py-2 font-semibold">Classe</th>
                          <th className="px-3 py-2 font-semibold">Herança</th>
                          <th className="px-3 py-2 font-semibold">Origem</th>
                          <th className="px-3 py-2 font-semibold">Métodos VMT</th>
                          <th className="px-3 py-2 font-semibold">Offset</th>
                          <th className="px-3 py-2 font-semibold">Propriedades Publicadas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ide-border">
                        {report.rttiClasses.map((cls) => (
                          <tr
                            key={cls.className}
                            className="even:bg-ide-elevated/35 hover:bg-ide-elevated/70 transition-colors"
                          >
                            <td className="px-3 py-2 font-mono font-semibold text-ide-blue">
                              {cls.className}
                            </td>
                            <td className="px-3 py-2 font-mono text-ide-text">{cls.parentClass}</td>
                            <td className="px-3 py-2 text-ide-muted">
                              {cls.detectionSource === 'heuristic'
                                ? 'Heurística de strings'
                                : cls.detectionSource === 'dfm'
                                ? 'Recurso DFM'
                                : 'Exemplo ilustrativo'}
                            </td>
                            <td className="px-3 py-2 font-mono text-ide-muted tabular-nums">
                              {cls.methodsCount !== null ? cls.methodsCount : '—'}
                            </td>
                            <td className="px-3 py-2 font-mono text-ide-muted tabular-nums">
                              {cls.offset}
                            </td>
                            <td className="px-3 py-2 font-mono text-ide-text">
                              {cls.properties.join(', ')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {subTab === 'strings' && (
              <div className="space-y-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ide-muted">
                      Strings Extraídas ({filteredStrings.length})
                    </h3>
                    <div className="relative">
                      <Search
                        className="w-3.5 h-3.5 text-ide-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        placeholder="Filtrar strings ou categoria..."
                        value={stringFilter}
                        onChange={(e) => setStringFilter(e.target.value)}
                        className="pl-8 pr-3 py-1.5 text-xs border border-ide-border rounded-md bg-ide-bg text-ide-text placeholder:text-ide-muted focus:outline-none focus:border-ide-accent transition-colors"
                      />
                    </div>
                  </div>
                  <div className="border border-ide-border rounded-lg max-h-60 overflow-y-auto divide-y divide-ide-border bg-ide-bg/50">
                    {filteredStrings.map((st, idx) => (
                      <div
                        key={`${st.offset}-${idx}`}
                        className="px-3 py-1.5 flex items-center gap-3 text-xs font-mono hover:bg-ide-elevated/50 transition-colors"
                      >
                        <span className="text-ide-muted shrink-0 tabular-nums">{st.offset}</span>
                        <span className="text-ide-accent w-14 shrink-0">{st.category}</span>
                        <span className="text-ide-text break-all">{st.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Binary className="w-3.5 h-3.5 text-ide-accent" aria-hidden="true" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ide-muted">
                      Prévia Hexadecimal (Cabeçalho Inicial)
                    </h3>
                  </div>
                  <div className="border border-ide-border rounded-lg overflow-x-auto bg-[#0D1117] text-[#E6EDF3] p-3.5 font-mono text-xs leading-5">
                    {report.hexPreview.map((row) => (
                      <div key={row.offset} className="whitespace-pre">
                        <span className="text-[#8B98A9]">{row.offset}  </span>
                        <span className="text-[#79C0FF]">{row.hex}  </span>
                        <span className="text-[#E6EDF3]">{row.ascii}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
