'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Binary,
  CheckCircle2,
  FileCode,
  HelpCircle,
  Search,
  Upload,
} from 'lucide-react';
import type { ExtractedDfmResource, ReaAnalysisReport, ReaStageStatus } from '@/lib/delphi/types';
import { DELPHI7_BINARY_TARGETS } from '@/lib/delphi/presets';
import { analyzeUploadedArtifact } from '@/lib/delphi/reaAnalyzer';

interface ReaReverseEngineeringViewProps {
  onReconstructForm: (dfmResource: ExtractedDfmResource, sourceTargetName: string) => void;
}

type InspectorSubTab = 'sections' | 'dfm' | 'rtti' | 'strings';

function statusBadge(status: ReaStageStatus) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>Verificado</span>
      </span>
    );
  }
  if (status === 'partial' || status === 'truncated') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <AlertTriangle className="w-3.5 h-3.5" />
        <span>{status === 'truncated' ? 'Truncado' : 'Parcial'}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
      <HelpCircle className="w-3.5 h-3.5" />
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const report: ReaAnalysisReport = customReport ?? DELPHI7_BINARY_TARGETS[selectedPresetKey];

  const filteredStrings = useMemo(() => {
    const q = stringFilter.trim().toLowerCase();
    if (!q) return report.stringsSample;
    return report.stringsSample.filter(
      (s) => s.value.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
    );
  }, [report.stringsSample, stringFilter]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const buf = await file.arrayBuffer();
      const result = analyzeUploadedArtifact(file.name, buf);
      setCustomReport(result);
      setSubTab(result.extractedForms.length > 0 ? 'dfm' : 'sections');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Falha ao ler arquivo binário.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-lg font-bold text-slate-900">
            Pipeline REA — Engenharia Reversa do Delphi 7
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Inspecione cabeçalhos PE32, seções Borland, tabelas RTTI e streams binários{' '}
            <span className="font-mono text-slate-800">TPF0</span> com registro explícito de evidências e
            limites, seguindo o contrato do repositório REA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <select
            aria-label="Selecionar alvo Delphi 7 pré-analisado"
            value={customReport ? '__custom__' : selectedPresetKey}
            onChange={(e) => {
              if (e.target.value !== '__custom__') {
                setCustomReport(null);
                setSelectedPresetKey(e.target.value);
              }
            }}
            className="text-xs font-medium bg-slate-50 border border-slate-200 rounded px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="delphi32.exe">delphi32.exe (IDE Principal)</option>
            <option value="vcl70.bpl">vcl70.bpl (Pacote VCL Core)</option>
            {customReport && (
              <option value="__custom__">Arquivo local: {customReport.targetName}</option>
            )}
          </select>

          <input
            ref={fileInputRef}
            type="file"
            accept=".exe,.dll,.bpl,.dfm,.pas,.dpr"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Analisar .EXE / .BPL / .DFM</span>
          </button>
        </div>
      </section>

      {uploadError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
          {uploadError}
        </div>
      )}

      {/* Artifact Summary Strip (clean hairline grid, no pill sandwiches) */}
      <section className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Alvo Inspecionado</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 truncate" title={report.targetName}>
            {report.targetName}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
            {report.targetType} · {(report.fileSizeBytes / 1024).toFixed(1)} KB
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Assinatura de Compilador</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 truncate" title={report.compilerSignature}>
            {report.compilerSignature}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">{report.architecture}</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Endereçamento PE32</div>
          <div className="mt-1 text-sm font-mono font-semibold text-slate-900 tabular-nums">
            Base {report.imageBase}
          </div>
          <div className="mt-0.5 text-xs font-mono text-slate-500 tabular-nums">
            Entry RVA {report.entryPointRva} · Hash {report.sha256Prefix}
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Artefatos Extraídos</div>
          <div className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
            {report.extractedForms.length} DFM(s) · {report.rttiClasses.length} classes VCL
          </div>
          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
            Limite de leitura: {(report.limits.maxBytesScanned / (1024 * 1024)).toFixed(0)} MB
          </div>
        </div>
      </section>

      {/* Main Two-Column Investigation Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6 items-start">
        {/* Left: REA Reconstruction Ledger */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">
              Livro-Razão de Evidências REA
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Estágios sequenciais com preservação de lacunas e obrigações
            </p>
          </div>

          <div className="divide-y divide-slate-200">
            {report.stages.map((st, idx) => (
              <div key={st.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    {idx + 1}. {st.label}
                  </span>
                  {statusBadge(st.status)}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{st.summary}</p>
                {st.evidenceRefs.length > 0 && (
                  <ul className="space-y-1 pt-1">
                    {st.evidenceRefs.map((ref, rIdx) => (
                      <li
                        key={rIdx}
                        className="text-[11px] font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded px-2 py-1 break-all"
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
            <div className="p-4 bg-amber-50 border-t border-amber-200 space-y-1.5">
              <div className="text-xs font-semibold text-amber-900">
                Lacunas & Limites Declarados
              </div>
              {report.unknowns.map((u, i) => (
                <p key={i} className="text-xs text-amber-800 leading-relaxed">
                  {u}
                </p>
              ))}
            </div>
          )}
        </section>

        {/* Right: Detailed Artifact Inspection Tabs */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
              {(
                [
                  { id: 'dfm', label: `DFMs Extraídos (${report.extractedForms.length})` },
                  { id: 'sections', label: `Seções PE & Imports (${report.sections.length})` },
                  { id: 'rtti', label: `RTTI & Classes VCL (${report.rttiClasses.length})` },
                  { id: 'strings', label: 'Strings & Hex' },
                ] as { id: InspectorSubTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    subTab === t.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4">
            {subTab === 'dfm' && (
              <div className="space-y-4">
                {report.extractedForms.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <FileCode className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="text-sm font-medium text-slate-800">
                      Nenhum formulário DFM/TPF0 encontrado neste alvo
                    </div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Pacotes de biblioteca pura (como <span className="font-mono">vcl70.bpl</span>) ou
                      executáveis compactados podem não expor recursos TPF0 diretos. Selecione{' '}
                      <span className="font-mono">delphi32.exe</span> ou carregue um arquivo{' '}
                      <span className="font-mono">.dfm</span> / <span className="font-mono">.exe</span> VCL.
                    </p>
                  </div>
                ) : (
                  report.extractedForms.map((form, i) => (
                    <div
                      key={`${form.name}-${i}`}
                      className="border border-slate-200 rounded-lg overflow-hidden"
                    >
                      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-900 font-mono">
                            {form.name}: {form.rootFormClass}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                            {form.format} · Offset {form.offset} · {form.sizeBytes} bytes ·{' '}
                            {form.componentCount} componentes
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onReconstructForm(form, report.targetName)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-700 text-white rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Reconstruir no Delphi 7 Studio</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <pre className="p-4 text-xs font-mono text-slate-800 bg-white overflow-x-auto max-h-80 leading-5">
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
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    Tabela de Seções PE32
                  </h3>
                  {report.sections.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Artefato não é um executável PE32 (sem cabeçalho MZ/PE).
                    </p>
                  ) : (
                    <div className="border border-slate-200 rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="px-3 py-2 font-semibold">Seção</th>
                            <th className="px-3 py-2 font-semibold">Virtual Addr</th>
                            <th className="px-3 py-2 font-semibold text-right">Raw Size</th>
                            <th className="px-3 py-2 font-semibold">Flags</th>
                            <th className="px-3 py-2 font-semibold">Papel no Delphi 7</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {report.sections.map((sec) => (
                            <tr key={sec.name} className="hover:bg-slate-50">
                              <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                                {sec.name}
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-700 tabular-nums">
                                {sec.virtualAddress}
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-700 text-right tabular-nums">
                                {sec.rawSize.toLocaleString('pt-BR')} B
                              </td>
                              <td className="px-3 py-2 font-mono text-slate-600">
                                {sec.characteristics.join(' · ')}
                              </td>
                              <td className="px-3 py-2 text-slate-700">{sec.role}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-2">
                    Dependências & Imports Win32 / BPL
                  </h3>
                  {report.imports.length === 0 ? (
                    <p className="text-xs text-slate-500">Nenhuma tabela de importação Win32 identificada.</p>
                  ) : (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                      {report.imports.map((imp) => (
                        <div key={imp.dll} className="p-3 flex flex-col sm:flex-row sm:items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900 sm:w-40 shrink-0">
                            {imp.dll}
                          </span>
                          <span className="font-mono text-xs text-slate-600 break-all">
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
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                {report.rttiClasses.length === 0 ? (
                  <div className="p-6 text-xs text-slate-500 text-center">
                    Nenhuma assinatura RTTI VCL detectada neste arquivo.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="px-3 py-2 font-semibold">Classe</th>
                        <th className="px-3 py-2 font-semibold">Herança</th>
                        <th className="px-3 py-2 font-semibold">Unit Fonte</th>
                        <th className="px-3 py-2 font-semibold">Offset</th>
                        <th className="px-3 py-2 font-semibold">Propriedades Publicadas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {report.rttiClasses.map((cls) => (
                        <tr key={cls.className} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono font-semibold text-blue-800">
                            {cls.className}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700">{cls.parentClass}</td>
                          <td className="px-3 py-2 font-mono text-slate-600">{cls.unitName}</td>
                          <td className="px-3 py-2 font-mono text-slate-600 tabular-nums">
                            {cls.offset}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700">
                            {cls.properties.join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {subTab === 'strings' && (
              <div className="space-y-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Strings Extraídas ({filteredStrings.length})
                    </h3>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Filtrar strings ou categoria..."
                        value={stringFilter}
                        onChange={(e) => setStringFilter(e.target.value)}
                        className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg max-h-60 overflow-y-auto divide-y divide-slate-200">
                    {filteredStrings.map((st, idx) => (
                      <div
                        key={`${st.offset}-${idx}`}
                        className="px-3 py-1.5 flex items-center gap-3 text-xs font-mono"
                      >
                        <span className="text-slate-400 shrink-0 tabular-nums">{st.offset}</span>
                        <span className="text-slate-500 w-12 shrink-0">{st.category}</span>
                        <span className="text-slate-900 break-all">{st.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Binary className="w-3.5 h-3.5 text-slate-600" />
                    <h3 className="text-xs font-semibold text-slate-900">
                      Prévia Hexadecimal (Cabeçalho Inicial)
                    </h3>
                  </div>
                  <div className="border border-slate-200 rounded-lg overflow-x-auto bg-slate-900 text-slate-100 p-3 font-mono text-xs leading-5">
                    {report.hexPreview.map((row) => (
                      <div key={row.offset} className="whitespace-pre">
                        <span className="text-slate-400">{row.offset}  </span>
                        <span className="text-blue-300">{row.hex}  </span>
                        <span className="text-slate-300">{row.ascii}</span>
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
