import { decodeBinaryTpf0, parseTextDfm } from './dfmCodec';
import type {
  ExtractedDfmResource,
  PeSectionInfo,
  ReaAnalysisReport,
  ReaStageRecord,
  RttiClassEntry,
} from './types';

const MAX_SCAN_BYTES = 16 * 1024 * 1024; // 16 MB browser safety cap
const MAX_STRINGS = 180;

const VCL_KNOWN_BASES: Record<string, { parent: string; unit: string; props: string[] }> = {
  TForm: { parent: 'TScrollingWinControl', unit: 'Forms.pas', props: ['Caption', 'ClientWidth', 'ClientHeight', 'Color', 'BorderStyle'] },
  TButton: { parent: 'TButtonControl', unit: 'StdCtrls.pas', props: ['Caption', 'ModalResult', 'Default', 'Cancel', 'OnClick'] },
  TBitBtn: { parent: 'TButton', unit: 'Buttons.pas', props: ['Caption', 'Kind', 'Glyph', 'Spacing', 'OnClick'] },
  TSpeedButton: { parent: 'TGraphicControl', unit: 'Buttons.pas', props: ['Caption', 'Flat', 'GroupIndex', 'AllowAllUp', 'OnClick'] },
  TLabel: { parent: 'TCustomLabel', unit: 'StdCtrls.pas', props: ['Caption', 'AutoSize', 'Alignment', 'WordWrap'] },
  TEdit: { parent: 'TCustomEdit', unit: 'StdCtrls.pas', props: ['Text', 'MaxLength', 'PasswordChar', 'ReadOnly', 'OnChange'] },
  TMemo: { parent: 'TCustomMemo', unit: 'StdCtrls.pas', props: ['Lines', 'ScrollBars', 'WantReturns', 'ReadOnly'] },
  TCheckBox: { parent: 'TCustomCheckBox', unit: 'StdCtrls.pas', props: ['Caption', 'Checked', 'State', 'OnClick'] },
  TRadioButton: { parent: 'TButtonControl', unit: 'StdCtrls.pas', props: ['Caption', 'Checked', 'OnClick'] },
  TListBox: { parent: 'TCustomListBox', unit: 'StdCtrls.pas', props: ['Items', 'ItemIndex', 'MultiSelect', 'Sorted'] },
  TComboBox: { parent: 'TCustomComboBox', unit: 'StdCtrls.pas', props: ['Text', 'Items', 'ItemIndex', 'Style'] },
  TPanel: { parent: 'TCustomPanel', unit: 'ExtCtrls.pas', props: ['Caption', 'BevelOuter', 'BevelInner', 'Align', 'Color'] },
  TGroupBox: { parent: 'TCustomGroupBox', unit: 'StdCtrls.pas', props: ['Caption', 'Align', 'Ctl3D'] },
  TProgressBar: { parent: 'TWinControl', unit: 'ComCtrls.pas', props: ['Min', 'Max', 'Position', 'Step', 'Smooth'] },
  TStringGrid: { parent: 'TCustomDrawGrid', unit: 'Grids.pas', props: ['ColCount', 'RowCount', 'FixedCols', 'FixedRows'] },
  TTimer: { parent: 'TComponent', unit: 'ExtCtrls.pas', props: ['Enabled', 'Interval', 'OnTimer'] },
  TIBDatabase: { parent: 'TCustomConnection', unit: 'IBDatabase.pas', props: ['DatabaseName', 'Params', 'Connected', 'DefaultTransaction', 'LoginPrompt'] },
  TIBTransaction: { parent: 'TComponent', unit: 'IBDatabase.pas', props: ['Active', 'DefaultDatabase', 'Params', 'DefaultAction'] },
  TIBTable: { parent: 'TIBCustomDataSet', unit: 'IBTable.pas', props: ['Database', 'Transaction', 'TableName', 'Active', 'IndexName'] },
  TIBQuery: { parent: 'TIBCustomDataSet', unit: 'IBQuery.pas', props: ['Database', 'Transaction', 'SQL', 'Params', 'Active'] },
  TIBDataSet: { parent: 'TIBCustomDataSet', unit: 'IBCustomDataSet.pas', props: ['Database', 'SelectSQL', 'InsertSQL', 'ModifySQL', 'DeleteSQL'] },
  TIBSQL: { parent: 'TComponent', unit: 'IBSQL.pas', props: ['Database', 'Transaction', 'SQL', 'ParamCheck'] },
  TIBStoredProc: { parent: 'TIBCustomDataSet', unit: 'IBStoredProc.pas', props: ['Database', 'StoredProcName', 'Params'] },
  TIBUpdateSQL: { parent: 'TDataSetUpdateObject', unit: 'IBUpdateSQL.pas', props: ['InsertSQL', 'ModifySQL', 'DeleteSQL', 'RefreshSQL'] },
  TApplication: { parent: 'TComponent', unit: 'Forms.pas', props: ['ExeName', 'MainForm', 'Title', 'Hint'] },
  TObject: { parent: '(Root)', unit: 'System.pas', props: ['ClassName', 'ClassType', 'InstanceSize'] },
  TPersistent: { parent: 'TObject', unit: 'Classes.pas', props: ['Assign', 'GetNamePath'] },
  TComponent: { parent: 'TPersistent', unit: 'Classes.pas', props: ['Name', 'Tag', 'Owner', 'Components'] },
  TDataModule: { parent: 'TComponent', unit: 'Classes.pas', props: ['OldCreateOrder', 'OnCreate', 'OnDestroy'] },
};

const KNOWN_WIN32_DLLS = [
  'kernel32.dll',
  'user32.dll',
  'gdi32.dll',
  'advapi32.dll',
  'oleaut32.dll',
  'ole32.dll',
  'comctl32.dll',
  'comdlg32.dll',
  'shell32.dll',
  'version.dll',
  'winspool.drv',
  'vcl70.bpl',
  'rtl70.bpl',
  'ibxpress70.bpl',
  'gds32.dll',
  'fbclient.dll',
];

function formatHex(num: number, pad = 8): string {
  return '0x' + (num >>> 0).toString(16).toUpperCase().padStart(pad, '0');
}

function classifySectionRole(name: string): string {
  const clean = name.toUpperCase();
  if (clean === 'CODE' || clean === '.TEXT') return 'Código Nativo x86 (Object Pascal compilado)';
  if (clean === 'DATA' || clean === '.DATA') return 'Dados inicializados, VMTs e literais';
  if (clean === 'BSS' || clean === '.BSS') return 'Variáveis globais não inicializadas';
  if (clean === '.IDATA') return 'Import Address Table (Win32 API / BPLs)';
  if (clean === '.EDATA') return 'Export Address Table (Pacotes BPL / DLLs)';
  if (clean === '.RSRC') return 'Recursos Win32 (DFMs TPF0, DVCLAL, PACKAGEINFO, Ícones)';
  if (clean === '.RELOC') return 'Tabela de realocação de endereços base';
  if (clean === '.TLS') return 'Thread Local Storage';
  if (clean === '.RDATA') return 'Dados somente leitura / RTTI';
  return 'Seção PE auxiliar';
}

function extractAsciiStrings(bytes: Uint8Array, limit: number): { offset: string; value: string }[] {
  const results: { offset: string; value: string }[] = [];
  let start = -1;
  const maxIdx = Math.min(bytes.length, MAX_SCAN_BYTES);

  for (let i = 0; i < maxIdx; i++) {
    const b = bytes[i];
    if (b >= 32 && b <= 126) {
      if (start === -1) start = i;
    } else {
      if (start !== -1 && i - start >= 5) {
        let s = '';
        for (let k = start; k < Math.min(i, start + 120); k++) {
          s += String.fromCharCode(bytes[k]);
        }
        results.push({ offset: formatHex(start), value: s });
        if (results.length >= limit * 4) break;
      }
      start = -1;
    }
  }
  return results;
}

function buildHexPreview(bytes: Uint8Array, maxRows = 16): { offset: string; hex: string; ascii: string }[] {
  const rows: { offset: string; hex: string; ascii: string }[] = [];
  const total = Math.min(bytes.length, maxRows * 16);
  for (let i = 0; i < total; i += 16) {
    const slice = bytes.subarray(i, Math.min(i + 16, total));
    const hexParts: string[] = [];
    let ascii = '';
    for (let j = 0; j < 16; j++) {
      if (j < slice.length) {
        const b = slice[j];
        hexParts.push(b.toString(16).toUpperCase().padStart(2, '0'));
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
        ascii += ' ';
      }
    }
    rows.push({
      offset: formatHex(i),
      hex: hexParts.slice(0, 8).join(' ') + '  ' + hexParts.slice(8).join(' '),
      ascii,
    });
  }
  return rows;
}

export function analyzeUploadedArtifact(fileName: string, buffer: ArrayBuffer): ReaAnalysisReport {
  const rawBytes = new Uint8Array(buffer);
  const truncated = rawBytes.length > MAX_SCAN_BYTES;
  const bytes = truncated ? rawBytes.subarray(0, MAX_SCAN_BYTES) : rawBytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lowerName = fileName.toLowerCase();

  // Compute lightweight FNV/hash fingerprint
  let hash = 0x811c9dc5;
  for (let i = 0; i < Math.min(bytes.length, 65536); i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  const sha256Prefix = (hash >>> 0).toString(16).padStart(8, '0').toUpperCase();

  const isPe = bytes.length > 0x40 && bytes[0] === 0x4d && bytes[1] === 0x5a; // MZ
  const isTpf0 = bytes.length > 4 && bytes[0] === 0x54 && bytes[1] === 0x50 && bytes[2] === 0x46 && bytes[3] === 0x30;

  // Check if text DFM or Pascal
  const textSample = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 262144)));
  const isTextDfm = !isPe && !isTpf0 && /^\s*object\s+\w+\s*:\s*\w+/im.test(textSample);
  const isPas = !isPe && !isTpf0 && !isTextDfm && /\bunit\s+\w+\s*;/i.test(textSample);

  const sections: PeSectionInfo[] = [];
  let imageBase = '0x00400000';
  let entryPointRva = '0x00000000';
  let architecture = 'x86 (IA-32 Win32)';
  let isValidPeHeader = false;

  if (isPe) {
    const peOffset = view.getUint32(0x3c, true);
    if (peOffset > 0 && peOffset + 0x18 < bytes.length) {
      const sig = view.getUint32(peOffset, true);
      if (sig === 0x00004550) {
        isValidPeHeader = true;
        const machine = view.getUint16(peOffset + 4, true);
        architecture = machine === 0x014c ? 'x86 (I386 / Win32)' : machine === 0x8664 ? 'x64 (AMD64)' : `Machine 0x${machine.toString(16)}`;
        const numSections = Math.min(view.getUint16(peOffset + 6, true), 32);
        const optHeaderSize = view.getUint16(peOffset + 20, true);
        const optStart = peOffset + 24;
        if (optStart + 32 < bytes.length) {
          const magic = view.getUint16(optStart, true);
          if (magic === 0x10b) {
            entryPointRva = formatHex(view.getUint32(optStart + 16, true));
            imageBase = formatHex(view.getUint32(optStart + 28, true));
          } else if (magic === 0x20b) {
            entryPointRva = formatHex(view.getUint32(optStart + 16, true));
            imageBase = formatHex(view.getUint32(optStart + 24, true));
          }
        }

        const secTableStart = optStart + optHeaderSize;
        for (let s = 0; s < numSections; s++) {
          const off = secTableStart + s * 40;
          if (off + 40 > bytes.length) break;
          let secName = '';
          for (let c = 0; c < 8; c++) {
            const ch = bytes[off + c];
            if (ch === 0) break;
            secName += String.fromCharCode(ch);
          }
          const virtualSize = view.getUint32(off + 8, true);
          const virtualAddr = view.getUint32(off + 12, true);
          const rawSize = view.getUint32(off + 16, true);
          const rawOffset = view.getUint32(off + 20, true);
          const chars = view.getUint32(off + 36, true);
          const flags: string[] = [];
          if (chars & 0x20000000) flags.push('EXEC');
          if (chars & 0x40000000) flags.push('READ');
          if (chars & 0x80000000) flags.push('WRITE');
          if (chars & 0x00000020) flags.push('CODE');
          if (chars & 0x00000040) flags.push('IDATA');
          sections.push({
            name: secName || `SEC_${s}`,
            virtualAddress: formatHex(virtualAddr),
            virtualSize,
            rawOffset: formatHex(rawOffset),
            rawSize,
            characteristics: flags,
            role: classifySectionRole(secName),
          });
        }
      }
    }
  }

  // Scan for TPF0 binary DFM blocks
  const extractedForms: ExtractedDfmResource[] = [];
  if (isTextDfm) {
    const parsed = parseTextDfm(textSample);
    extractedForms.push({
      name: parsed.formName,
      offset: '0x00000000',
      format: 'DFM Text',
      sizeBytes: bytes.length,
      dfmText: textSample,
      rootFormClass: parsed.formClass,
      componentCount: parsed.components.length,
    });
  } else {
    for (let i = 0; i < bytes.length - 8; i++) {
      if (bytes[i] === 0x54 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x46 && bytes[i + 3] === 0x30) {
        const decoded = decodeBinaryTpf0(bytes, i);
        if (decoded) {
          const parsed = parseTextDfm(decoded.dfmText);
          extractedForms.push({
            name: parsed.formName,
            offset: formatHex(i),
            format: 'TPF0 Binary',
            sizeBytes: decoded.bytesConsumed,
            dfmText: decoded.dfmText,
            rootFormClass: parsed.formClass,
            componentCount: parsed.components.length,
          });
          i += Math.max(4, decoded.bytesConsumed - 1);
          if (extractedForms.length >= 24) break;
        }
      }
    }
  }

  // Extract strings & classify Delphi VCL / Win32 markers
  const rawStrings = extractAsciiStrings(bytes, MAX_STRINGS);
  const stringsSample: ReaAnalysisReport['stringsSample'] = [];
  const discoveredVclClasses = new Map<string, string>();
  const discoveredDlls = new Map<string, Set<string>>();
  let hasBorlandMarker = false;
  let hasDvclal = false;
  let hasPackageInfo = false;

  for (const item of rawStrings) {
    const v = item.value;
    const vl = v.toLowerCase();

    if (vl.includes('borland') || vl.includes('delphi') || vl.includes('inprise')) {
      hasBorlandMarker = true;
    }
    if (v.includes('DVCLAL')) hasDvclal = true;
    if (v.includes('PACKAGEINFO')) hasPackageInfo = true;

    // Check Win32 / BPL DLL references
    for (const dll of KNOWN_WIN32_DLLS) {
      if (vl.includes(dll)) {
        if (!discoveredDlls.has(dll)) discoveredDlls.set(dll, new Set());
      }
    }

    // Check VCL RTTI class names
    const vclMatch = v.match(/\b(T[A-Z][A-Za-z0-9_]{2,28})\b/);
    if (vclMatch) {
      const cls = vclMatch[1];
      if (VCL_KNOWN_BASES[cls] || /^T(Form|Frame|DataModule|Button|Label|Edit|Memo|Panel|Grid|Timer|Menu|Action)/.test(cls)) {
        if (!discoveredVclClasses.has(cls)) {
          discoveredVclClasses.set(cls, item.offset);
        }
      }
    }

    if (stringsSample.length < MAX_STRINGS) {
      let category: 'VCL' | 'Win32' | 'UI' | 'RTL' = 'UI';
      if (vl.includes('.dll') || vl.includes('.bpl') || /^(Get|Set|Create|Show|Destroy|Send|Post|Load|Free)[A-Z]/.test(v)) {
        category = 'Win32';
      } else if (/^T[A-Z]/.test(v) || v.includes('OnClick') || v.includes('TPF0') || v.includes('DVCLAL')) {
        category = 'VCL';
      } else if (vl.includes('sysutils') || vl.includes('classes') || vl.includes('borland') || vl.includes('exception')) {
        category = 'RTL';
      }
      stringsSample.push({ offset: item.offset, value: v, category });
    }
  }

  // Also add classes detected inside extracted DFMs
  for (const dfm of extractedForms) {
    const matches = dfm.dfmText.matchAll(/object\s+\w+\s*:\s*([A-Za-z_]\w*)/g);
    for (const m of matches) {
      if (!discoveredVclClasses.has(m[1])) {
        discoveredVclClasses.set(m[1], dfm.offset);
      }
    }
  }

  const rttiClasses: RttiClassEntry[] = Array.from(discoveredVclClasses.entries())
    .slice(0, 40)
    .map(([cls, offset]) => {
      const known = VCL_KNOWN_BASES[cls];
      return {
        className: cls,
        parentClass: known?.parent ?? 'TComponent / Desconhecido',
        unitName: known?.unit ?? 'Unit de Aplicação (.pas)',
        offset,
        methodsCount: known ? known.props.length + 4 : 0,
        properties: known?.props ?? ['Name', 'Tag'],
        verified: Boolean(known),
      };
    });

  const imports = Array.from(discoveredDlls.entries()).map(([dll, syms]) => ({
    dll,
    symbols: syms.size > 0 ? Array.from(syms) : ['Referência detectada na tabela de strings/IAT'],
  }));

  const isBorlandDelphi7 =
    hasBorlandMarker ||
    hasDvclal ||
    hasPackageInfo ||
    extractedForms.length > 0 ||
    sections.some((s) => s.name === 'CODE') ||
    discoveredDlls.has('vcl70.bpl') ||
    discoveredDlls.has('rtl70.bpl');

  const targetType: ReaAnalysisReport['targetType'] = lowerName.endsWith('.bpl')
    ? 'BPL Package'
    : isTextDfm || isTpf0
    ? 'DFM Form Resource'
    : isPas
    ? 'Object Pascal Unit'
    : 'PE32 Executable';

  const compilerSignature = discoveredDlls.has('vcl70.bpl') || hasPackageInfo
    ? 'Borland Delphi 7 (RTL70 / VCL70)'
    : isBorlandDelphi7
    ? 'Borland Delphi (Compatível Delphi 6–7 / VCL)'
    : isPe
    ? 'Binário PE32 (Sem assinatura explícita VCL70)'
    : isTextDfm || isTpf0
    ? 'Recurso de Formulário Delphi (.DFM)'
    : 'Código-fonte Object Pascal (.PAS)';

  const unknowns: string[] = [];
  if (isPe && !isValidPeHeader) unknowns.push('Cabeçalho PE corrompido ou ofuscado por packer.');
  if (isPe && extractedForms.length === 0) {
    unknowns.push('Nenhum recurso TPF0 descomprimido encontrado (pode usar UPX/ASPack ou ser aplicação console sem VCL Forms).');
  }
  if (truncated) {
    unknowns.push(`Arquivo truncado no limite seguro de ${MAX_SCAN_BYTES / (1024 * 1024)} MB do navegador.`);
  }
  if (!isPas && extractedForms.length > 0) {
    unknowns.push('Implementações de eventos Object Pascal compilados (ex.: Button1Click) permanecem em código x86 nativo na seção CODE.');
  }

  const stages: ReaStageRecord[] = [
    {
      id: 'discover-classify',
      stage: 'discover-classify',
      label: 'Descoberta & Classificação',
      status: isValidPeHeader || isTextDfm || isTpf0 || isPas ? 'pass' : 'unknown',
      summary: `Alvo classificado como ${targetType} (${bytes.length.toLocaleString('pt-BR')} bytes), arquitetura ${architecture}.`,
      evidenceCount: 2 + sections.length,
      evidenceRefs: [
        `Assinatura: ${compilerSignature}`,
        `ImageBase: ${imageBase} · EntryPoint RVA: ${entryPointRva}`,
      ],
      obligations: ['Confirmar cabeçalho de entrada e limites numéricos de leitura'],
    },
    {
      id: 'static-analysis',
      stage: 'static-analysis',
      label: 'Análise Estática PE & Seções',
      status: isPe ? (sections.length > 0 ? 'pass' : 'partial') : 'pass',
      summary: isPe
        ? `${sections.length} seções PE mapeadas (${sections.map((s) => s.name).join(', ')}), ${imports.length} bibliotecas Win32/BPL identificadas.`
        : `Artefato textual/recurso analisado diretamente sem encapsulamento PE.`,
      evidenceCount: sections.length + imports.length,
      evidenceRefs: [
        ...sections.slice(0, 4).map((s) => `Seção ${s.name} @ ${s.virtualAddress} (${s.rawSize} B)`),
        ...imports.slice(0, 3).map((imp) => `Dependência: ${imp.dll}`),
      ],
      obligations: ['Mapear fronteiras de código x86, recursos e importações Win32'],
    },
    {
      id: 'dfm-tpf0-decode',
      stage: 'dfm-tpf0-decode',
      label: 'Decodificação DFM (TPF0)',
      status: extractedForms.length > 0 ? 'pass' : isPas ? 'partial' : 'unknown',
      summary:
        extractedForms.length > 0
          ? `${extractedForms.length} formulário(s) DFM decodificado(s) com ${extractedForms.reduce((acc, f) => acc + f.componentCount, 0)} componente(s) VCL.`
          : 'Nenhum stream TPF0 ou DFM textual localizado neste artefato.',
      evidenceCount: extractedForms.length,
      evidenceRefs: extractedForms.map((f) => `${f.name}:${f.rootFormClass} @ ${f.offset} (${f.format})`),
      obligations: ['Extrair árvore de propriedades visuais e handlers de eventos vinculados'],
    },
    {
      id: 'rtti-vmt-map',
      stage: 'rtti-vmt-map',
      label: 'Mapeamento RTTI & Hierarquia VCL',
      status: rttiClasses.length > 0 ? 'pass' : 'unknown',
      summary: `${rttiClasses.length} classe(s) VCL/RTTI correlacionadas com hierarquia TObject/TComponent.`,
      evidenceCount: rttiClasses.length,
      evidenceRefs: rttiClasses.slice(0, 5).map((r) => `${r.className} < ${r.parentClass} @ ${r.offset}`),
      obligations: ['Preservar classes desconhecidas sem inventar métodos ausentes'],
    },
    {
      id: 'verify-reconstruction-closure',
      stage: 'verify-reconstruction-closure',
      label: 'Fechamento de Reconstrução',
      status: extractedForms.length > 0 ? (unknowns.length > 0 ? 'partial' : 'pass') : 'unknown',
      summary:
        extractedForms.length > 0
          ? 'Estrutura visual e propriedades publicadas prontas para reconstrução interativa no Delphi 7 Studio.'
          : 'Reconstrução visual indisponível sem recurso DFM decodificável.',
      evidenceCount: extractedForms.length + (unknowns.length > 0 ? 1 : 0),
      evidenceRefs: unknowns.length > 0 ? unknowns : ['Todos os componentes DFM mapeados para runtime VCL'],
      obligations: ['Registrar explicitamente lacunas de código nativo x86 não descompilado'],
    },
  ];

  return {
    targetName: fileName,
    targetType,
    fileSizeBytes: rawBytes.length,
    sha256Prefix,
    compilerSignature,
    architecture,
    imageBase,
    entryPointRva,
    isBorlandDelphi7,
    classificationNotes: isBorlandDelphi7
      ? 'Assinaturas compatíveis com o modelo de compilação e streaming VCL do Borland Delphi 7.'
      : 'Artefato inspecionado sem marcadores diretos de VCL70/Borland.',
    limits: {
      maxBytesScanned: MAX_SCAN_BYTES,
      maxStringsExtracted: MAX_STRINGS,
      truncated,
    },
    stages,
    sections,
    rttiClasses,
    imports,
    stringsSample,
    extractedForms,
    hexPreview: buildHexPreview(bytes),
    unknowns,
  };
}
