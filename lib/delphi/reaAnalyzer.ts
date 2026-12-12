import { COMPONENT_REGISTRY } from './componentRegistry';
import { decodeBinaryTpf0, parseTextDfm } from './dfmCodec';
import type {
  ExtractedDfmResource,
  PeSectionInfo,
  ReaAnalysisReport,
  ReaStageRecord,
  RttiClassEntry,
} from './types';

const MAX_SCAN_BYTES = 16 * 1024 * 1024; // Limite de segurança de 16 MB no navegador
const MAX_STRINGS = 180;

const VCL_KNOWN_BASES: Record<string, { parent: string; unit: string; props: string[] }> = {
  ...Object.fromEntries(
    Object.values(COMPONENT_REGISTRY).map((def) => [
      def.type,
      { parent: def.parentClass, unit: def.unitName, props: def.publishedProps },
    ])
  ),
  TApplication: { parent: 'TComponent', unit: 'Forms.pas', props: ['ExeName', 'MainForm', 'Title', 'Hint'] },
  TObject: { parent: '(Root)', unit: 'System.pas', props: ['ClassName', 'ClassType', 'InstanceSize'] },
  TPersistent: { parent: 'TObject', unit: 'Classes.pas', props: ['Assign', 'GetNamePath'] },
  TComponent: { parent: 'TPersistent', unit: 'Classes.pas', props: ['Name', 'Tag', 'Owner', 'Components'] },
  TDataModule: { parent: 'TComponent', unit: 'Classes.pas', props: ['OldCreateOrder', 'OnCreate', 'OnDestroy'] },
};

interface RawSectionSpan {
  virtualAddress: number;
  virtualSize: number;
  rawOffset: number;
  rawSize: number;
}

interface ExtractedStringItem {
  offset: string;
  value: string;
  encoding: 'ascii' | 'utf16' | 'pascal';
}

function formatHex(num: number, pad = 8): string {
  return '0x' + (num >>> 0).toString(16).toUpperCase().padStart(pad, '0');
}

async function computeSha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const hashBuf = await globalThis.crypto.subtle.digest('SHA-256', buffer);
    const hashBytes = new Uint8Array(hashBuf);
    return Array.from(hashBytes)
      .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
      .join('');
  }
  return 'Indisponível (Web Crypto subtle ausente)';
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

function rvaToFileOffset(rva: number, spans: RawSectionSpan[], maxBytes: number): number | null {
  if (rva === 0) return null;
  for (const sec of spans) {
    const spanSize = Math.max(sec.virtualSize, sec.rawSize);
    if (rva >= sec.virtualAddress && rva < sec.virtualAddress + spanSize) {
      const fileOffset = sec.rawOffset + (rva - sec.virtualAddress);
      if (fileOffset >= 0 && fileOffset < maxBytes) {
        return fileOffset;
      }
      return null;
    }
  }
  // RVA nos cabeçalhos antes da primeira seção
  if (rva < maxBytes) return rva;
  return null;
}

function readAsciiZ(bytes: Uint8Array, offset: number, maxLen = 256): string {
  let out = '';
  const end = Math.min(bytes.length, offset + maxLen);
  for (let i = offset; i < end; i++) {
    const b = bytes[i];
    if (b === 0) break;
    if (b >= 32 && b <= 126) {
      out += String.fromCharCode(b);
    } else {
      return '';
    }
  }
  return out;
}

function parsePeImports(
  bytes: Uint8Array,
  view: DataView,
  spans: RawSectionSpan[],
  importDirRva: number,
  isPe64: boolean
): { dll: string; symbols: string[] }[] {
  const result: { dll: string; symbols: string[] }[] = [];
  const startOff = rvaToFileOffset(importDirRva, spans, bytes.length);
  if (startOff === null) return result;

  const thunkStep = isPe64 ? 8 : 4;

  for (let d = 0; d < 256; d++) {
    const descOff = startOff + d * 20;
    if (descOff + 20 > bytes.length) break;

    const originalFirstThunk = view.getUint32(descOff, true);
    const timeDateStamp = view.getUint32(descOff + 4, true);
    const forwarderChain = view.getUint32(descOff + 8, true);
    const nameRva = view.getUint32(descOff + 12, true);
    const firstThunk = view.getUint32(descOff + 16, true);

    if (
      originalFirstThunk === 0 &&
      timeDateStamp === 0 &&
      forwarderChain === 0 &&
      nameRva === 0 &&
      firstThunk === 0
    ) {
      break;
    }

    const dllNameOff = rvaToFileOffset(nameRva, spans, bytes.length);
    if (dllNameOff === null) continue;
    const dllName = readAsciiZ(bytes, dllNameOff, 128);
    if (!dllName) continue;

    const symbols: string[] = [];
    const tableRva = originalFirstThunk !== 0 ? originalFirstThunk : firstThunk;
    const tableOff = rvaToFileOffset(tableRva, spans, bytes.length);

    if (tableOff !== null) {
      for (let t = 0; t < 1024; t++) {
        const entryOff = tableOff + t * thunkStep;
        if (entryOff + thunkStep > bytes.length) break;

        if (isPe64) {
          const low = view.getUint32(entryOff, true);
          const high = view.getUint32(entryOff + 4, true);
          if (low === 0 && high === 0) break;
          if ((high & 0x80000000) !== 0) {
            symbols.push(`Ordinal #${low & 0xffff}`);
          } else if (high === 0) {
            const hintNameOff = rvaToFileOffset(low, spans, bytes.length);
            if (hintNameOff !== null && hintNameOff + 2 < bytes.length) {
              const fnName = readAsciiZ(bytes, hintNameOff + 2, 160);
              if (fnName) symbols.push(fnName);
            }
          }
        } else {
          const thunk = view.getUint32(entryOff, true);
          if (thunk === 0) break;
          if ((thunk & 0x80000000) !== 0) {
            symbols.push(`Ordinal #${thunk & 0xffff}`);
          } else {
            const hintNameOff = rvaToFileOffset(thunk, spans, bytes.length);
            if (hintNameOff !== null && hintNameOff + 2 < bytes.length) {
              const fnName = readAsciiZ(bytes, hintNameOff + 2, 160);
              if (fnName) symbols.push(fnName);
            }
          }
        }
      }
    }

    result.push({
      dll: dllName,
      symbols: symbols.length > 0 ? symbols : ['(IAT sem nomes de símbolos legíveis no disco)'],
    });
  }

  return result;
}

function extractAllStrings(bytes: Uint8Array): ExtractedStringItem[] {
  const results: ExtractedStringItem[] = [];
  const seen = new Set<string>();
  const len = bytes.length;

  // 1. Varredura completa de strings ASCII no buffer inteiro (sem parada antecipada)
  let start = -1;
  for (let i = 0; i <= len; i++) {
    const b = i < len ? bytes[i] : 0;
    if (b >= 32 && b <= 126) {
      if (start === -1) start = i;
    } else {
      if (start !== -1 && i - start >= 5) {
        let s = '';
        for (let k = start; k < Math.min(i, start + 140); k++) {
          s += String.fromCharCode(bytes[k]);
        }
        if (!seen.has(s)) {
          seen.add(s);
          results.push({ offset: formatHex(start), value: s, encoding: 'ascii' });
        }
      }
      start = -1;
    }
  }

  // 2. Varredura de ShortStrings Pascal (byte de tamanho seguido de identificador/marcador)
  for (let i = 0; i < len - 6; i++) {
    const pLen = bytes[i];
    if (pLen >= 5 && pLen <= 64 && i + 1 + pLen <= len) {
      // Exige prefixo delimitador ou não-ASCII antes para evitar falsos positivos no meio de texto
      const prev = i > 0 ? bytes[i - 1] : 0;
      if (prev >= 32 && prev <= 126) continue;
      let valid = true;
      let str = '';
      for (let k = 0; k < pLen; k++) {
        const ch = bytes[i + 1 + k];
        if (ch < 32 || ch > 126) {
          valid = false;
          break;
        }
        str += String.fromCharCode(ch);
      }
      if (valid && /^[A-Za-z_@][A-Za-z0-9_.$@:\\/ -]{4,}$/.test(str) && !seen.has(str)) {
        seen.add(str);
        results.push({ offset: formatHex(i), value: str, encoding: 'pascal' });
      }
    }
  }

  // 3. Varredura de strings UTF-16LE (comum em recursos Win32 .rsrc)
  for (let parity = 0; parity <= 1; parity++) {
    let uStart = -1;
    let chars: string[] = [];
    for (let i = parity; i + 1 < len; i += 2) {
      const lo = bytes[i];
      const hi = bytes[i + 1];
      if (hi === 0 && lo >= 32 && lo <= 126) {
        if (uStart === -1) uStart = i;
        chars.push(String.fromCharCode(lo));
      } else {
        if (uStart !== -1 && chars.length >= 5) {
          const s = chars.slice(0, 140).join('');
          if (!seen.has(s)) {
            seen.add(s);
            results.push({ offset: formatHex(uStart), value: s, encoding: 'utf16' });
          }
        }
        uStart = -1;
        chars = [];
      }
    }
    if (uStart !== -1 && chars.length >= 5) {
      const s = chars.slice(0, 140).join('');
      if (!seen.has(s)) {
        seen.add(s);
        results.push({ offset: formatHex(uStart), value: s, encoding: 'utf16' });
      }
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

export async function analyzeUploadedArtifact(
  fileName: string,
  buffer: ArrayBuffer
): Promise<ReaAnalysisReport> {
  const rawBytes = new Uint8Array(buffer);
  const truncated = rawBytes.length > MAX_SCAN_BYTES;
  const bytes = truncated ? rawBytes.subarray(0, MAX_SCAN_BYTES) : rawBytes;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lowerName = fileName.toLowerCase();

  const sha256 = await computeSha256Hex(buffer);

  const isPe = bytes.length > 0x40 && bytes[0] === 0x4d && bytes[1] === 0x5a; // MZ
  const isTpf0 =
    bytes.length > 4 &&
    bytes[0] === 0x54 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x30;

  const textSample = new TextDecoder('utf-8', { fatal: false }).decode(
    bytes.subarray(0, Math.min(bytes.length, 512 * 1024))
  );
  const isTextDfm = !isPe && !isTpf0 && /^\s*object\s+\w+\s*:\s*\w+/im.test(textSample);
  const isPas = !isPe && !isTpf0 && !isTextDfm && /\bunit\s+\w+\s*;/i.test(textSample);

  const sections: PeSectionInfo[] = [];
  const rawSpans: RawSectionSpan[] = [];
  let imageBase = '0x00400000';
  let entryPointRva = '0x00000000';
  let architecture = 'x86 (IA-32 Win32)';
  let isValidPeHeader = false;
  let importDirRva = 0;
  let isPe64 = false;

  if (isPe) {
    const peOffset = view.getUint32(0x3c, true);
    if (peOffset > 0 && peOffset + 0x18 < bytes.length) {
      const sig = view.getUint32(peOffset, true);
      if (sig === 0x00004550) {
        isValidPeHeader = true;
        const machine = view.getUint16(peOffset + 4, true);
        architecture =
          machine === 0x014c
            ? 'x86 (I386 / Win32)'
            : machine === 0x8664
            ? 'x64 (AMD64)'
            : `Machine 0x${machine.toString(16)}`;
        const numSections = Math.min(view.getUint16(peOffset + 6, true), 64);
        const optHeaderSize = view.getUint16(peOffset + 20, true);
        const optStart = peOffset + 24;
        if (optStart + 32 < bytes.length) {
          const magic = view.getUint16(optStart, true);
          if (magic === 0x10b) {
            isPe64 = false;
            entryPointRva = formatHex(view.getUint32(optStart + 16, true));
            imageBase = formatHex(view.getUint32(optStart + 28, true));
            if (optStart + 112 <= bytes.length) {
              const numDirs = view.getUint32(optStart + 92, true);
              if (numDirs > 1) {
                importDirRva = view.getUint32(optStart + 104, true);
              }
            }
          } else if (magic === 0x20b) {
            isPe64 = true;
            entryPointRva = formatHex(view.getUint32(optStart + 16, true));
            const baseLo = view.getUint32(optStart + 24, true);
            const baseHi = view.getUint32(optStart + 28, true);
            imageBase =
              baseHi > 0
                ? '0x' + baseHi.toString(16).toUpperCase().padStart(8, '0') + baseLo.toString(16).toUpperCase().padStart(8, '0')
                : formatHex(baseLo);
            if (optStart + 128 <= bytes.length) {
              const numDirs = view.getUint32(optStart + 108, true);
              if (numDirs > 1) {
                importDirRva = view.getUint32(optStart + 120, true);
              }
            }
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
          rawSpans.push({
            virtualAddress: virtualAddr,
            virtualSize,
            rawOffset,
            rawSize,
          });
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

  // Parse real PE Import Directory (IAT/ILT)
  const imports =
    isValidPeHeader && importDirRva > 0
      ? parsePeImports(bytes, view, rawSpans, importDirRva, isPe64)
      : [];

  // Scan for TPF0 binary DFM blocks across scanned buffer
  const extractedForms: ExtractedDfmResource[] = [];
  let anyDfmTruncated = false;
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
          if (decoded.truncated) anyDfmTruncated = true;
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

  // Varredura completa de strings (ASCII, Pascal ShortString e UTF-16LE)
  const allStrings = extractAllStrings(bytes);
  const stringsSample: ReaAnalysisReport['stringsSample'] = [];
  const heuristicVclClasses = new Map<string, string>();
  const dfmVclClasses = new Map<string, string>();

  let hasBorlandMarker = false;
  let hasDvclal = false;
  let hasPackageInfo = false;
  let hasDelphi7BplString = false;

  for (const item of allStrings) {
    const v = item.value;
    const vl = v.toLowerCase();

    if (vl.includes('borland') || vl.includes('delphi') || vl.includes('inprise')) {
      hasBorlandMarker = true;
    }
    if (v.includes('DVCLAL')) hasDvclal = true;
    if (v.includes('PACKAGEINFO')) hasPackageInfo = true;
    if (vl.includes('vcl70.bpl') || vl.includes('rtl70.bpl')) {
      hasDelphi7BplString = true;
    }

    // Heurística de nomes de classes VCL em strings
    const vclMatch = v.match(/\b(T[A-Z][A-Za-z0-9_]{2,28})\b/);
    if (vclMatch) {
      const cls = vclMatch[1];
      if (
        VCL_KNOWN_BASES[cls] ||
        /^T(Form|Frame|DataModule|Button|Label|Edit|Memo|Panel|Grid|Timer|Menu|Action)/.test(cls)
      ) {
        if (!heuristicVclClasses.has(cls)) {
          heuristicVclClasses.set(cls, item.offset);
        }
      }
    }

    if (stringsSample.length < MAX_STRINGS) {
      let category: 'VCL' | 'Win32' | 'UI' | 'RTL' = 'UI';
      if (
        vl.includes('.dll') ||
        vl.includes('.bpl') ||
        /^(Get|Set|Create|Show|Destroy|Send|Post|Load|Free)[A-Z]/.test(v)
      ) {
        category = 'Win32';
      } else if (/^T[A-Z]/.test(v) || v.includes('OnClick') || v.includes('TPF0') || v.includes('DVCLAL')) {
        category = 'VCL';
      } else if (
        vl.includes('sysutils') ||
        vl.includes('classes') ||
        vl.includes('borland') ||
        vl.includes('exception')
      ) {
        category = 'RTL';
      }
      stringsSample.push({ offset: item.offset, value: v, category });
    }
  }

  // Classes extraídas diretamente de recursos DFM (evidência direta)
  for (const dfm of extractedForms) {
    const matches = dfm.dfmText.matchAll(/object\s+\w+\s*:\s*([A-Za-z_]\w*)/g);
    for (const m of matches) {
      if (!dfmVclClasses.has(m[1])) {
        dfmVclClasses.set(m[1], dfm.offset);
      }
    }
  }

  const rttiClasses: RttiClassEntry[] = [];
  for (const [cls, offset] of dfmVclClasses.entries()) {
    const known = VCL_KNOWN_BASES[cls];
    rttiClasses.push({
      className: cls,
      parentClass: known?.parent ?? 'TComponent / Desconhecido',
      unitName: known?.unit ?? 'Unit de Aplicação (.pas)',
      offset,
      methodsCount: null,
      properties: known?.props ?? ['Name', 'Tag'],
      verified: true,
      detectionSource: 'dfm',
    });
  }
  for (const [cls, offset] of heuristicVclClasses.entries()) {
    if (dfmVclClasses.has(cls)) continue;
    const known = VCL_KNOWN_BASES[cls];
    rttiClasses.push({
      className: cls,
      parentClass: known?.parent ?? 'TComponent / Desconhecido',
      unitName: known?.unit ?? 'Unit de Aplicação (.pas)',
      offset,
      methodsCount: null,
      properties: known?.props ?? ['Name', 'Tag'],
      verified: false,
      detectionSource: 'heuristic',
    });
  }
  const cappedRttiClasses = rttiClasses.slice(0, 60);
  const heuristicClassCount = cappedRttiClasses.filter((c) => c.detectionSource === 'heuristic').length;
  const dfmClassCount = cappedRttiClasses.filter((c) => c.detectionSource === 'dfm').length;

  // Regra estrita de confirmação Borland Delphi 7
  const hasDelphi7Import = imports.some((imp) => {
    const dll = imp.dll.toLowerCase();
    return dll === 'vcl70.bpl' || dll === 'rtl70.bpl';
  });
  const isBorlandDelphi7 =
    hasDelphi7Import || hasDelphi7BplString || (hasDvclal && hasPackageInfo);

  const hasWeakDelphiSignals =
    hasBorlandMarker ||
    hasDvclal ||
    hasPackageInfo ||
    extractedForms.length > 0 ||
    sections.some((s) => s.name === 'CODE');

  const targetType: ReaAnalysisReport['targetType'] = lowerName.endsWith('.bpl')
    ? 'BPL Package'
    : isTextDfm || isTpf0
    ? 'DFM Form Resource'
    : isPas
    ? 'Object Pascal Unit'
    : 'PE32 Executable';

  const compilerSignature = isBorlandDelphi7
    ? 'Borland Delphi 7 (RTL70 / VCL70)'
    : hasWeakDelphiSignals
    ? 'Compatível com família Delphi (versão não confirmada)'
    : isPe
    ? 'Binário PE32 (Sem assinatura Delphi identificada)'
    : isTextDfm || isTpf0
    ? 'Recurso de Formulário Delphi (.DFM)'
    : 'Código-fonte Object Pascal (.PAS)';

  const classificationNotes = isBorlandDelphi7
    ? 'Evidência forte de Delphi 7 confirmada (vcl70.bpl/rtl70.bpl ou par PACKAGEINFO + DVCLAL).'
    : hasWeakDelphiSignals
    ? 'Compatível com família Delphi (versão não confirmada): sinais genéricos encontrados sem vcl70.bpl/rtl70.bpl ou par PACKAGEINFO + DVCLAL.'
    : 'Artefato inspecionado sem marcadores diretos de compilador Borland Delphi.';

  const unknowns: string[] = [];
  if (isPe && !isValidPeHeader) {
    unknowns.push('Cabeçalho PE corrompido ou ofuscado por packer.');
  }
  if (isValidPeHeader && importDirRva > 0 && imports.length === 0) {
    unknowns.push('Import Directory RVA presente, porém sem descritores legíveis na seção física (possível packer/seção virtual).');
  }
  if (isPe && extractedForms.length === 0) {
    unknowns.push('Nenhum recurso TPF0 descomprimido encontrado (pode usar UPX/ASPack ou ser aplicação console sem VCL Forms).');
  }
  if (heuristicClassCount > 0) {
    unknowns.push(`${heuristicClassCount} classe(s) detectada(s) apenas por heurística de strings (tabelas VMT/RTTI binárias não foram parseadas).`);
  }
  if (truncated) {
    unknowns.push(`Arquivo truncado no limite seguro de ${MAX_SCAN_BYTES / (1024 * 1024)} MB do navegador.`);
  }
  if (anyDfmTruncated) {
    unknowns.push('Um ou mais streams binários TPF0 foram truncados ao atingir o fim do buffer.');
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
      obligations: ['Confirmar cabeçalho de entrada e assinatura explícita do compilador'],
    },
    {
      id: 'static-analysis',
      stage: 'static-analysis',
      label: 'Análise Estática PE & IAT Real',
      status: isPe ? (sections.length > 0 ? 'pass' : 'partial') : 'pass',
      summary: isPe
        ? `${sections.length} seções PE mapeadas (${sections.map((s) => s.name).join(', ')}), ${imports.length} DLL(s) extraídas da Import Directory.`
        : `Artefato textual/recurso analisado diretamente sem encapsulamento PE.`,
      evidenceCount: sections.length + imports.length,
      evidenceRefs: [
        ...sections.slice(0, 4).map((s) => `Seção ${s.name} @ ${s.virtualAddress} (${s.rawSize} B)`),
        ...imports.slice(0, 3).map((imp) => `IAT: ${imp.dll} (${imp.symbols.length} símbolo(s))`),
      ],
      obligations: ['Resolver RVA -> FileOffset na Import Directory sem fabricar símbolos'],
    },
    {
      id: 'dfm-tpf0-decode',
      stage: 'dfm-tpf0-decode',
      label: 'Decodificação DFM (TPF0)',
      status: anyDfmTruncated
        ? 'truncated'
        : extractedForms.length > 0
        ? 'pass'
        : isPas
        ? 'partial'
        : 'unknown',
      summary:
        extractedForms.length > 0
          ? `${extractedForms.length} formulário(s) DFM decodificado(s) com ${extractedForms.reduce((acc, f) => acc + f.componentCount, 0)} componente(s) VCL.`
          : 'Nenhum stream TPF0 ou DFM textual localizado neste artefato.',
      evidenceCount: extractedForms.length,
      evidenceRefs: extractedForms.map((f) => `${f.name}:${f.rootFormClass} @ ${f.offset} (${f.format})`),
      obligations: ['Extrair árvore de propriedades visuais e marcar truncamentos'],
    },
    {
      id: 'rtti-vmt-map',
      stage: 'rtti-vmt-map',
      label: 'Mapeamento de Classes VCL',
      status: dfmClassCount > 0 ? 'pass' : heuristicClassCount > 0 ? 'partial' : 'unknown',
      summary:
        cappedRttiClasses.length === 0
          ? 'Nenhuma classe VCL identificada por DFM ou heurística de strings.'
          : `${dfmClassCount} classe(s) extraída(s) de DFM(s) e ${heuristicClassCount} classes detectadas por heurística de strings (VMT binária não parseada).`,
      evidenceCount: cappedRttiClasses.length,
      evidenceRefs: cappedRttiClasses
        .slice(0, 5)
        .map(
          (r) =>
            `${r.className} < ${r.parentClass} @ ${r.offset} (${
              r.detectionSource === 'dfm' ? 'DFM' : 'Heurística de strings'
            })`
        ),
      obligations: ['Sinalizar classes heurísticas sem fabricar contagem de métodos'],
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
    sha256,
    isIllustrativeExample: false,
    compilerSignature,
    architecture,
    imageBase,
    entryPointRva,
    isBorlandDelphi7,
    classificationNotes,
    limits: {
      maxBytesScanned: MAX_SCAN_BYTES,
      maxStringsExtracted: MAX_STRINGS,
      truncated,
    },
    stages,
    sections,
    rttiClasses: cappedRttiClasses,
    imports,
    stringsSample,
    extractedForms,
    hexPreview: buildHexPreview(bytes),
    unknowns,
  };
}
