import { COMPONENT_REGISTRY, KNOWN_VCL_TYPE_SET } from './componentRegistry';
import type { DelphiProject, VclComponent, VclComponentType } from './types';

const KNOWN_VCL_TYPES = KNOWN_VCL_TYPE_SET;

export function delphiColorToHex(color: string | undefined, fallback = '#D4D0C8'): string {
  if (!color) return fallback;
  const normalized = color.trim();
  if (normalized.startsWith('#')) return normalized;
  const map: Record<string, string> = {
    clBtnFace: '#D4D0C8',
    clWindow: '#FFFFFF',
    clWhite: '#FFFFFF',
    clBlack: '#000000',
    clSilver: '#C0C0C0',
    clGray: '#808080',
    clRed: '#DC2626',
    clMaroon: '#7F1D1D',
    clNavy: '#1E3A8A',
    clBlue: '#2563EB',
    clGreen: '#15803D',
    clLime: '#22C55E',
    clYellow: '#EAB308',
    clTeal: '#0F766E',
    clInfoBk: '#FEF9C3',
    clMenu: '#D4D0C8',
    clCream: '#FFFBEB',
    clSkyBlue: '#BAE6FD',
  };
  if (map[normalized]) return map[normalized];
  if (normalized.startsWith('$00')) {
    // Delphi $00BBGGRR
    const hex = normalized.slice(3);
    if (hex.length === 6) {
      const bb = hex.slice(0, 2);
      const gg = hex.slice(2, 4);
      const rr = hex.slice(4, 6);
      return `#${rr}${gg}${bb}`;
    }
  }
  return fallback;
}

export function hexToDelphiColor(hex: string | undefined): string {
  if (!hex) return 'clBtnFace';
  const upper = hex.toUpperCase();
  const reverse: Record<string, string> = {
    '#D4D0C8': 'clBtnFace',
    '#FFFFFF': 'clWindow',
    '#000000': 'clBlack',
    '#C0C0C0': 'clSilver',
    '#808080': 'clGray',
    '#1E3A8A': 'clNavy',
    '#2563EB': 'clBlue',
    '#DC2626': 'clRed',
    '#15803D': 'clGreen',
  };
  if (reverse[upper]) return reverse[upper];
  if (upper.startsWith('#') && upper.length === 7) {
    const rr = upper.slice(1, 3);
    const gg = upper.slice(3, 5);
    const bb = upper.slice(5, 7);
    return `$00${bb}${gg}${rr}`;
  }
  return 'clBtnFace';
}

function unquoteDelphiString(raw: string): string {
  // Handle Delphi string literals like 'Hello''s' + #13#10 + 'World'
  const s = raw.trim();
  let result = '';
  let inStr = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "'") {
      if (inStr && s[i + 1] === "'") {
        result += "'";
        i++;
      } else {
        inStr = !inStr;
      }
    } else if (inStr) {
      result += ch;
    } else if (ch === '#') {
      let num = '';
      let j = i + 1;
      while (j < s.length && /[0-9]/.test(s[j])) {
        num += s[j];
        j++;
      }
      if (num) {
        result += String.fromCharCode(Number(num));
        i = j - 1;
      }
    }
  }
  return result;
}

export function parseTextDfm(dfmText: string): {
  formName: string;
  formClass: string;
  formCaption: string;
  formWidth: number;
  formHeight: number;
  formColor: string;
  components: VclComponent[];
} {
  const lines = dfmText.split(/\r?\n/);
  let formName = 'Form1';
  let formClass = 'TForm1';
  let formCaption = 'Form1';
  let formWidth = 560;
  let formHeight = 380;
  let formColor = '#D4D0C8';
  const components: VclComponent[] = [];

  interface Frame {
    isRoot: boolean;
    comp?: Partial<VclComponent>;
    id: string;
  }

  const stack: Frame[] = [];
  let inListProp: string | null = null;
  let listItems: string[] = [];
  let inCollection = false;
  let collectionItemDepth = 0;
  let tabOrderCounter = 0;

  for (let idx = 0; idx < lines.length; idx++) {
    let line = lines[idx].trim();
    if (!line) continue;

    // Ignorar blocos de coleção (Columns = < item ... end >) sem corromper a pilha de objetos
    if (inCollection) {
      if (/^item\b/i.test(line)) {
        collectionItemDepth++;
      } else if (/^end\b/i.test(line)) {
        collectionItemDepth = Math.max(0, collectionItemDepth - 1);
        if (line.endsWith('>') && collectionItemDepth === 0) {
          inCollection = false;
        }
      } else if (line.endsWith('>') && collectionItemDepth === 0) {
        inCollection = false;
      }
      continue;
    }

    if (inListProp) {
      if (line.endsWith(')')) {
        const beforeParen = line.slice(0, -1).trim();
        if (beforeParen.startsWith("'") || beforeParen.startsWith('#')) {
          listItems.push(unquoteDelphiString(beforeParen));
        }
        const top = stack[stack.length - 1];
        if (top && !top.isRoot && top.comp) {
          if (inListProp === 'Items.Strings') top.comp.items = [...listItems];
          if (inListProp === 'Lines.Strings') top.comp.lines = [...listItems];
          if (inListProp === 'SQL.Strings' || inListProp === 'SelectSQL.Strings') {
            top.comp.sql = [...listItems];
          }
        }
        inListProp = null;
        listItems = [];
      } else if (line.startsWith("'") || line.startsWith('#')) {
        listItems.push(unquoteDelphiString(line));
      }
      continue;
    }

    const objMatch = line.match(/^(?:object|inherited|inline)\s+([A-Za-z_]\w*)\s*:\s*([A-Za-z_]\w*)/i);
    if (objMatch) {
      const objName = objMatch[1];
      const objClass = objMatch[2];
      if (stack.length === 0) {
        formName = objName;
        formClass = objClass;
        stack.push({ isRoot: true, id: 'root' });
      } else {
        const parentFrame = stack[stack.length - 1];
        const parentId = parentFrame.isRoot ? null : parentFrame.id;
        const mappedType: VclComponentType = KNOWN_VCL_TYPES.has(objClass)
          ? (objClass as VclComponentType)
          : 'TPanel';
        const id = `comp_${objName}_${components.length + 1}`;
        const newComp: VclComponent = {
          id,
          name: objName,
          type: mappedType,
          parentId,
          left: 16,
          top: 16,
          width: 100,
          height: 28,
          enabled: true,
          visible: true,
          tabOrder: tabOrderCounter++,
          events: {},
        };
        // Inserir em pré-ordem (pai antes dos filhos)
        components.push(newComp);
        stack.push({
          isRoot: false,
          id,
          comp: newComp,
        });
      }
      continue;
    }

    if (/^end$/i.test(line)) {
      stack.pop();
      continue;
    }

    // Continuação de string multi-linha ('abc' + \n 'def')
    while (line.endsWith('+') && idx + 1 < lines.length) {
      idx++;
      line = line + ' ' + lines[idx].trim();
    }

    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim();

    if (val === '(') {
      inListProp = key;
      listItems = [];
      continue;
    }

    if (val === '<') {
      inCollection = true;
      collectionItemDepth = 0;
      continue;
    }
    if (val === '<>') {
      continue;
    }

    const current = stack[stack.length - 1];
    if (!current) continue;

    if (current.isRoot) {
      if (key === 'Caption') formCaption = unquoteDelphiString(val);
      if (key === 'Width' || key === 'ClientWidth') formWidth = Math.max(120, Number(val) || 560);
      if (key === 'Height' || key === 'ClientHeight') formHeight = Math.max(120, Number(val) || 380);
      if (key === 'Color') formColor = delphiColorToHex(val, '#D4D0C8');
    } else if (current.comp) {
      const c = current.comp;
      switch (key) {
        case 'Left':
          c.left = Number(val) || 0;
          break;
        case 'Top':
          c.top = Number(val) || 0;
          break;
        case 'Width':
          c.width = Math.max(16, Number(val) || 80);
          break;
        case 'Height':
          c.height = Math.max(16, Number(val) || 24);
          break;
        case 'Caption':
          c.caption = unquoteDelphiString(val);
          break;
        case 'Text':
          c.text = unquoteDelphiString(val);
          break;
        case 'Color':
          c.color = delphiColorToHex(val, '#FFFFFF');
          break;
        case 'Enabled':
          c.enabled = val.toLowerCase() === 'true';
          break;
        case 'Visible':
          c.visible = val.toLowerCase() === 'true';
          break;
        case 'Checked':
          c.checked = val.toLowerCase() === 'true';
          break;
        case 'ReadOnly':
          c.readOnly = val.toLowerCase() === 'true';
          break;
        case 'Max':
          c.max = Number(val) || 100;
          break;
        case 'Min':
          c.min = Number(val) || 0;
          break;
        case 'Position':
          c.position = Number(val) || 0;
          break;
        case 'Interval':
          c.interval = Number(val) || 1000;
          break;
        case 'DatabaseName':
          c.databaseName = unquoteDelphiString(val);
          break;
        case 'ConnectionName':
          c.connectionName = unquoteDelphiString(val);
          break;
        case 'DriverName':
          c.driverName = unquoteDelphiString(val);
          break;
        case 'SQLConnection':
          c.sqlConnection = val.trim();
          break;
        case 'StoredProcName':
          c.storedProcName = unquoteDelphiString(val);
          break;
        case 'CommandText':
          c.sql = unquoteDelphiString(val).split('\n');
          break;
        case 'TableName':
          c.tableName = unquoteDelphiString(val);
          break;
        case 'Connected':
          c.connected = val.toLowerCase() === 'true';
          break;
        case 'Active':
          c.active = val.toLowerCase() === 'true';
          break;
        case 'DataSet':
          c.dataSet = val.trim();
          break;
        case 'AutoEdit':
          c.autoEdit = val.toLowerCase() === 'true';
          break;
        case 'ProviderName':
          c.providerName = unquoteDelphiString(val);
          break;
        case 'FileName':
        case 'SourceXmlFile':
        case 'XMLDataFile':
          c.fileName = unquoteDelphiString(val);
          break;
        case 'DataSource':
          c.dataSource = val.trim();
          break;
        case 'DataField':
          c.dataField = unquoteDelphiString(val);
          break;
        case 'TabOrder':
          c.tabOrder = Number(val) || 0;
          break;
        case 'ItemIndex':
          c.itemIndex = Number(val);
          break;
        case 'Font.Size':
          c.font = { name: c.font?.name || 'MS Sans Serif', size: Number(val) || 8, color: c.font?.color || '#000000', ...c.font };
          c.font.size = Number(val) || 8;
          break;
        case 'Font.Height': {
          const px = Math.abs(Number(val) || 11);
          const pt = Math.max(6, Math.round((px * 72) / 96));
          c.font = { name: c.font?.name || 'MS Sans Serif', size: pt, color: c.font?.color || '#000000', ...c.font };
          c.font.size = pt;
          break;
        }
        case 'Font.Color':
          c.font = { name: c.font?.name || 'MS Sans Serif', size: c.font?.size || 8, color: delphiColorToHex(val, '#000000') };
          break;
        case 'OnClick':
          c.events = { ...c.events, OnClick: val };
          break;
        case 'OnChange':
          c.events = { ...c.events, OnChange: val };
          break;
        case 'OnDblClick':
          c.events = { ...c.events, OnDblClick: val };
          break;
        case 'OnTimer':
          c.events = { ...c.events, OnTimer: val };
          break;
        case 'AfterOpen':
          c.events = { ...c.events, AfterOpen: val };
          break;
        case 'BeforeConnect':
          c.events = { ...c.events, BeforeConnect: val };
          break;
        case 'OnDataChange':
          c.events = { ...c.events, OnDataChange: val };
          break;
        case 'OnStateChange':
          c.events = { ...c.events, OnStateChange: val };
          break;
      }
    }
  }

  return { formName, formClass, formCaption, formWidth, formHeight, formColor, components };
}

/**
 * Real Binary TPF0 DFM Decoder (Delphi 4-7 Binary Resource Stream)
 * TPF0 signature = 0x54 0x50 0x46 0x30
 */
function decodeExtended80(bytes: Uint8Array, offset: number): number {
  // IEEE 754 80-bit extended (little-endian): 8 bytes significand + 2 bytes sign/exponent
  const view = new DataView(bytes.buffer, bytes.byteOffset + offset, 10);
  const low = view.getUint32(0, true);
  const high = view.getUint32(4, true);
  const expSign = view.getUint16(8, true);
  const sign = (expSign & 0x8000) !== 0 ? -1 : 1;
  const exp = expSign & 0x7fff;
  if (exp === 0 && low === 0 && high === 0) return 0;
  if (exp === 0x7fff) return sign * Infinity;
  const mantissa = high * 4294967296 + low;
  const val = sign * mantissa * Math.pow(2, exp - 16383 - 63);
  return Number.isFinite(val) ? Number(val.toPrecision(12)) : 0;
}

export function decodeBinaryTpf0(
  bytes: Uint8Array,
  startOffset: number
): { dfmText: string; bytesConsumed: number; truncated: boolean } | null {
  if (
    startOffset + 6 >= bytes.length ||
    bytes[startOffset] !== 0x54 ||
    bytes[startOffset + 1] !== 0x50 ||
    bytes[startOffset + 2] !== 0x46 ||
    bytes[startOffset + 3] !== 0x30
  ) {
    return null;
  }

  let pos = startOffset + 4;
  const maxPos = bytes.length;
  let truncated = false;
  const decoder = new TextDecoder('latin1');
  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
  const utf16Decoder = new TextDecoder('utf-16le', { fatal: false });
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const lines: string[] = [];

  const readShortStr = (): string | null => {
    if (pos >= maxPos) {
      truncated = true;
      return null;
    }
    const len = bytes[pos++];
    if (pos + len > maxPos) {
      truncated = true;
      return null;
    }
    const str = decoder.decode(bytes.subarray(pos, pos + len));
    pos += len;
    return str;
  };

  const readInt32 = (): number => {
    if (pos + 4 > maxPos) {
      truncated = true;
      return 0;
    }
    const v = view.getInt32(pos, true);
    pos += 4;
    return v;
  };

  const escapeStr = (s: string): string => `'${s.replace(/'/g, "''")}'`;

  const readValue = (propName: string, indent: string): boolean => {
    if (pos >= maxPos) {
      truncated = true;
      return false;
    }
    const vaType = bytes[pos++];
    switch (vaType) {
      case 0: // vaNull
        lines.push(`${indent}${propName} = nil`);
        return true;
      case 1: {
        // vaList
        lines.push(`${indent}${propName} = (`);
        while (pos < maxPos && bytes[pos] !== 0) {
          const itemType = bytes[pos++];
          if (itemType === 6) {
            const s = readShortStr() ?? '';
            lines.push(`${indent}  ${escapeStr(s)}`);
          } else if (itemType === 12) {
            const len = readInt32();
            if (len < 0 || pos + len > maxPos) {
              truncated = true;
              break;
            }
            const s = decoder.decode(bytes.subarray(pos, pos + len));
            pos += len;
            lines.push(`${indent}  ${escapeStr(s)}`);
          } else if (itemType === 18) {
            const charCount = readInt32();
            const byteLen = Math.max(0, charCount * 2);
            if (pos + byteLen > maxPos) {
              truncated = true;
              break;
            }
            const s = utf16Decoder.decode(bytes.subarray(pos, pos + byteLen));
            pos += byteLen;
            lines.push(`${indent}  ${escapeStr(s)}`);
          } else if (itemType === 20) {
            const len = readInt32();
            if (len < 0 || pos + len > maxPos) {
              truncated = true;
              break;
            }
            const s = utf8Decoder.decode(bytes.subarray(pos, pos + len));
            pos += len;
            lines.push(`${indent}  ${escapeStr(s)}`);
          } else {
            break;
          }
        }
        if (pos < maxPos && bytes[pos] === 0) pos++;
        else if (pos >= maxPos) truncated = true;
        lines.push(`${indent})`);
        return true;
      }
      case 2: {
        // vaInt8
        if (pos >= maxPos) {
          truncated = true;
          return false;
        }
        const val = view.getInt8(pos);
        pos += 1;
        lines.push(`${indent}${propName} = ${val}`);
        return true;
      }
      case 3: {
        // vaInt16
        if (pos + 2 > maxPos) {
          truncated = true;
          return false;
        }
        const val = view.getInt16(pos, true);
        pos += 2;
        lines.push(`${indent}${propName} = ${val}`);
        return true;
      }
      case 4: {
        // vaInt32
        const val = readInt32();
        lines.push(`${indent}${propName} = ${val}`);
        return true;
      }
      case 5: {
        // vaExtended (10 bytes IEEE 80-bit)
        if (pos + 10 > maxPos) {
          truncated = true;
          return false;
        }
        const val = decodeExtended80(bytes, pos);
        pos += 10;
        lines.push(`${indent}${propName} = ${val}`);
        return true;
      }
      case 6: {
        // vaString
        const s = readShortStr() ?? '';
        lines.push(`${indent}${propName} = ${escapeStr(s)}`);
        return true;
      }
      case 7: {
        // vaIdent
        const s = readShortStr() ?? '';
        lines.push(`${indent}${propName} = ${s}`);
        return true;
      }
      case 8:
        lines.push(`${indent}${propName} = False`);
        return true;
      case 9:
        lines.push(`${indent}${propName} = True`);
        return true;
      case 10: {
        // vaBinary
        const len = readInt32();
        if (len < 0 || pos + len > maxPos) {
          truncated = true;
          pos = maxPos;
        } else {
          pos += len;
        }
        lines.push(`${indent}${propName} = {}`);
        return true;
      }
      case 11: {
        // vaSet
        const items: string[] = [];
        while (pos < maxPos) {
          const item = readShortStr();
          if (!item) break;
          items.push(item);
        }
        lines.push(`${indent}${propName} = [${items.join(', ')}]`);
        return true;
      }
      case 12: {
        // vaLString
        const len = readInt32();
        if (len < 0 || pos + len > maxPos) {
          truncated = true;
          return false;
        }
        const s = decoder.decode(bytes.subarray(pos, pos + len));
        pos += len;
        lines.push(`${indent}${propName} = ${escapeStr(s)}`);
        return true;
      }
      case 13:
        lines.push(`${indent}${propName} = nil`);
        return true;
      case 14: {
        // vaCollection: itens são listas de propriedades terminadas por 0, coleção termina com 0
        if (pos < maxPos && bytes[pos] === 0) {
          pos++;
          lines.push(`${indent}${propName} = <>`);
          return true;
        }
        lines.push(`${indent}${propName} = <`);
        let itemGuard = 0;
        while (pos < maxPos && bytes[pos] !== 0 && itemGuard < 512) {
          itemGuard++;
          // Prefixo opcional de índice do item (vaInt8/16/32)
          const maybeIdxType = bytes[pos];
          if (maybeIdxType === 2 && pos + 2 <= maxPos) pos += 2;
          else if (maybeIdxType === 3 && pos + 3 <= maxPos) pos += 3;
          else if (maybeIdxType === 4 && pos + 5 <= maxPos) pos += 5;

          lines.push(`${indent}  item`);
          let propGuard = 0;
          while (pos < maxPos && bytes[pos] !== 0 && propGuard < 256) {
            propGuard++;
            const itemProp = readShortStr();
            if (!itemProp) break;
            if (!readValue(itemProp, `${indent}    `)) break;
          }
          if (pos < maxPos && bytes[pos] === 0) pos++;
          else if (pos >= maxPos) truncated = true;
          lines.push(`${indent}  end`);
        }
        if (pos < maxPos && bytes[pos] === 0) pos++;
        else if (pos >= maxPos) truncated = true;
        lines.push(`${indent}>`);
        return true;
      }
      case 15: {
        // vaSingle (4 bytes IEEE float32)
        if (pos + 4 > maxPos) {
          truncated = true;
          return false;
        }
        const val = Number(view.getFloat32(pos, true).toPrecision(7));
        pos += 4;
        lines.push(`${indent}${propName} = ${val}`);
        return true;
      }
      case 16: {
        // vaCurrency (8 bytes int64 / 10000)
        if (pos + 8 > maxPos) {
          truncated = true;
          return false;
        }
        const raw = view.getBigInt64(pos, true);
        pos += 8;
        lines.push(`${indent}${propName} = ${Number(raw) / 10000}`);
        return true;
      }
      case 17: {
        // vaDate (8 bytes float64 TDateTime)
        if (pos + 8 > maxPos) {
          truncated = true;
          return false;
        }
        const val = view.getFloat64(pos, true);
        pos += 8;
        lines.push(`${indent}${propName} = ${Number.isFinite(val) ? val : 0}`);
        return true;
      }
      case 18: {
        // vaWString (UTF-16LE)
        const charCount = readInt32();
        const byteLen = Math.max(0, charCount * 2);
        if (pos + byteLen > maxPos) {
          truncated = true;
          return false;
        }
        const s = utf16Decoder.decode(bytes.subarray(pos, pos + byteLen));
        pos += byteLen;
        lines.push(`${indent}${propName} = ${escapeStr(s)}`);
        return true;
      }
      case 19: {
        // vaInt64
        if (pos + 8 > maxPos) {
          truncated = true;
          return false;
        }
        const val = view.getBigInt64(pos, true);
        pos += 8;
        lines.push(`${indent}${propName} = ${val.toString()}`);
        return true;
      }
      case 20: {
        // vaUTF8String
        const len = readInt32();
        if (len < 0 || pos + len > maxPos) {
          truncated = true;
          return false;
        }
        const s = utf8Decoder.decode(bytes.subarray(pos, pos + len));
        pos += len;
        lines.push(`${indent}${propName} = ${escapeStr(s)}`);
        return true;
      }
      default:
        return false;
    }
  };

  const readObject = (depth: number): boolean => {
    if (pos >= maxPos || depth > 16) {
      if (pos >= maxPos) truncated = true;
      return false;
    }
    const indent = '  '.repeat(depth);

    // Optional FilerFlags prefix (0xF0..0xFF)
    if ((bytes[pos] & 0xf0) === 0xf0) {
      const flags = bytes[pos++];
      if (flags & 0x02) {
        if (pos >= maxPos) {
          truncated = true;
          return false;
        }
        const valType = bytes[pos++];
        if (valType === 2) pos += 1;
        else if (valType === 3) pos += 2;
        else if (valType === 4) pos += 4;
      }
    }

    const className = readShortStr();
    const objName = readShortStr();
    if (!className || !objName || !/^[A-Za-z_]\w*$/.test(className) || !/^[A-Za-z_]\w*$/.test(objName)) {
      return false;
    }

    lines.push(`${indent}object ${objName}: ${className}`);

    // Properties loop
    let safety = 0;
    while (pos < maxPos && bytes[pos] !== 0 && safety < 512) {
      safety++;
      const propName = readShortStr();
      if (!propName || !/^[A-Za-z_.0-9]+$/.test(propName)) break;
      if (!readValue(propName, `${indent}  `)) break;
    }
    if (pos < maxPos && bytes[pos] === 0) pos++;
    else if (pos >= maxPos) truncated = true;

    // Children loop
    safety = 0;
    while (pos < maxPos && bytes[pos] !== 0 && safety < 256) {
      safety++;
      if (!readObject(depth + 1)) break;
    }
    if (pos < maxPos && bytes[pos] === 0) pos++;
    else if (pos >= maxPos) truncated = true;

    lines.push(`${indent}end`);
    return true;
  };

  const ok = readObject(0);
  if (!ok || lines.length < 3) return null;

  return {
    dfmText: lines.join('\n'),
    bytesConsumed: pos - startOffset,
    truncated,
  };
}

export function serializeToDfm(project: DelphiProject): string {
  const lines: string[] = [];
  lines.push(`object ${project.formName}: ${project.formClass}`);
  lines.push(`  Left = 240`);
  lines.push(`  Top = 140`);
  lines.push(`  Width = ${project.formWidth}`);
  lines.push(`  Height = ${project.formHeight}`);
  lines.push(`  Caption = '${project.formCaption.replace(/'/g, "''")}'`);
  lines.push(`  Color = ${hexToDelphiColor(project.formColor)}`);
  lines.push(`  Font.Charset = DEFAULT_CHARSET`);
  lines.push(`  Font.Color = clWindowText`);
  lines.push(`  Font.Height = -11`);
  lines.push(`  Font.Name = 'MS Sans Serif'`);
  lines.push(`  Font.Style = []`);
  lines.push(`  OldCreateOrder = False`);
  lines.push(`  PixelsPerInch = 96`);
  lines.push(`  TextHeight = 13`);

  const renderChildren = (parentId: string | null, indent: string) => {
    const children = project.components.filter((c) => c.parentId === parentId);
    for (const c of children) {
      lines.push(`${indent}object ${c.name}: ${c.type}`);
      lines.push(`${indent}  Left = ${Math.round(c.left)}`);
      lines.push(`${indent}  Top = ${Math.round(c.top)}`);
      const isNonVisual = Boolean(COMPONENT_REGISTRY[c.type]?.isNonVisual);
      if (!isNonVisual) {
        lines.push(`${indent}  Width = ${Math.round(c.width)}`);
        lines.push(`${indent}  Height = ${Math.round(c.height)}`);
      }
      if (c.caption !== undefined) {
        lines.push(`${indent}  Caption = '${c.caption.replace(/'/g, "''")}'`);
      }
      if (c.text !== undefined) {
        lines.push(`${indent}  Text = '${c.text.replace(/'/g, "''")}'`);
      }
      if (c.color) {
        lines.push(`${indent}  Color = ${hexToDelphiColor(c.color)}`);
      }
      if (!c.enabled) lines.push(`${indent}  Enabled = False`);
      if (!c.visible) lines.push(`${indent}  Visible = False`);
      if (c.checked !== undefined) {
        lines.push(`${indent}  Checked = ${c.checked ? 'True' : 'False'}`);
      }
      if (c.min !== undefined) lines.push(`${indent}  Min = ${c.min}`);
      if (c.max !== undefined) lines.push(`${indent}  Max = ${c.max}`);
      if (c.position !== undefined) lines.push(`${indent}  Position = ${c.position}`);
      if (c.interval !== undefined) lines.push(`${indent}  Interval = ${c.interval}`);
      if (c.databaseName !== undefined) {
        lines.push(`${indent}  DatabaseName = '${c.databaseName.replace(/'/g, "''")}'`);
      }
      if (c.connectionName !== undefined) {
        lines.push(`${indent}  ConnectionName = '${c.connectionName.replace(/'/g, "''")}'`);
      }
      if (c.driverName !== undefined) {
        lines.push(`${indent}  DriverName = '${c.driverName.replace(/'/g, "''")}'`);
      }
      if (c.sqlConnection) {
        lines.push(`${indent}  SQLConnection = ${c.sqlConnection}`);
      }
      if (c.storedProcName !== undefined) {
        lines.push(`${indent}  StoredProcName = '${c.storedProcName.replace(/'/g, "''")}'`);
      }
      if (c.tableName !== undefined) {
        lines.push(`${indent}  TableName = '${c.tableName.replace(/'/g, "''")}'`);
      }
      if (c.connected !== undefined) {
        lines.push(`${indent}  Connected = ${c.connected ? 'True' : 'False'}`);
      }
      if (c.active !== undefined) {
        lines.push(`${indent}  Active = ${c.active ? 'True' : 'False'}`);
      }
      if (c.dataSet) {
        lines.push(`${indent}  DataSet = ${c.dataSet}`);
      }
      if (c.autoEdit !== undefined) {
        lines.push(`${indent}  AutoEdit = ${c.autoEdit ? 'True' : 'False'}`);
      }
      if (c.providerName) {
        lines.push(`${indent}  ProviderName = '${c.providerName.replace(/'/g, "''")}'`);
      }
      if (c.fileName) {
        const fileKey =
          c.type === 'TXMLTransform'
            ? 'SourceXmlFile'
            : c.type === 'TXMLTransformProvider'
            ? 'XMLDataFile'
            : 'FileName';
        lines.push(`${indent}  ${fileKey} = '${c.fileName.replace(/'/g, "''")}'`);
      }
      if (c.dataSource) {
        lines.push(`${indent}  DataSource = ${c.dataSource}`);
      }
      if (c.dataField) {
        lines.push(`${indent}  DataField = '${c.dataField.replace(/'/g, "''")}'`);
      }
      if (c.readOnly) {
        lines.push(`${indent}  ReadOnly = True`);
      }
      if (c.type !== 'TLabel' && !isNonVisual) {
        lines.push(`${indent}  TabOrder = ${c.tabOrder}`);
      }
      if (c.items && c.items.length > 0) {
        lines.push(`${indent}  Items.Strings = (`);
        for (const item of c.items) {
          lines.push(`${indent}    '${item.replace(/'/g, "''")}'`);
        }
        lines.push(`${indent}  )`);
      }
      if (c.lines && c.lines.length > 0) {
        lines.push(`${indent}  Lines.Strings = (`);
        for (const l of c.lines) {
          lines.push(`${indent}    '${l.replace(/'/g, "''")}'`);
        }
        lines.push(`${indent}  )`);
      }
      if (c.sql && c.sql.length > 0) {
        if (c.type === 'TSQLDataSet') {
          const encodedCmd = c.sql
            .map((s) => `'${s.replace(/'/g, "''")}'`)
            .join(' + #10 + ');
          lines.push(`${indent}  CommandText = ${encodedCmd}`);
        } else {
          lines.push(`${indent}  SQL.Strings = (`);
          for (const s of c.sql) {
            lines.push(`${indent}    '${s.replace(/'/g, "''")}'`);
          }
          lines.push(`${indent}  )`);
        }
      }
      if (c.events.OnClick) lines.push(`${indent}  OnClick = ${c.events.OnClick}`);
      if (c.events.OnChange) lines.push(`${indent}  OnChange = ${c.events.OnChange}`);
      if (c.events.OnDblClick) lines.push(`${indent}  OnDblClick = ${c.events.OnDblClick}`);
      if (c.events.OnTimer) lines.push(`${indent}  OnTimer = ${c.events.OnTimer}`);
      if (c.events.AfterOpen) lines.push(`${indent}  AfterOpen = ${c.events.AfterOpen}`);
      if (c.events.BeforeConnect) lines.push(`${indent}  BeforeConnect = ${c.events.BeforeConnect}`);
      if (c.events.OnDataChange) lines.push(`${indent}  OnDataChange = ${c.events.OnDataChange}`);
      if (c.events.OnStateChange) lines.push(`${indent}  OnStateChange = ${c.events.OnStateChange}`);

      renderChildren(c.id, `${indent}  `);
      lines.push(`${indent}end`);
    }
  };

  renderChildren(null, '  ');
  lines.push('end');
  return lines.join('\n');
}

export interface SyncPascalOptions {
  rename?: { oldName: string; newName: string };
  deletedNames?: string[];
}

function replaceIdentifierOutsideStrings(
  source: string,
  oldName: string,
  newName: string
): string {
  // Substitui OldName.Prop por NewName.Prop apenas fora de strings '...' e comentários
  const escaped = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const idRegex = new RegExp(`^\\b${escaped}\\b(?=\\s*\\.)`, 'i');
  let out = '';
  let i = 0;

  while (i < source.length) {
    const ch = source[i];
    if (ch === "'") {
      const start = i++;
      while (i < source.length) {
        if (source[i] === "'") {
          if (source[i + 1] === "'") i += 2;
          else {
            i++;
            break;
          }
        } else {
          i++;
        }
      }
      out += source.slice(start, i);
    } else if (ch === '{') {
      const end = source.indexOf('}', i + 1);
      if (end === -1) {
        out += source.slice(i);
        break;
      }
      out += source.slice(i, end + 1);
      i = end + 1;
    } else if (ch === '(' && source[i + 1] === '*') {
      const end = source.indexOf('*)', i + 2);
      if (end === -1) {
        out += source.slice(i);
        break;
      }
      out += source.slice(i, end + 2);
      i = end + 2;
    } else if (ch === '/' && source[i + 1] === '/') {
      const end = source.indexOf('\n', i + 2);
      if (end === -1) {
        out += source.slice(i);
        break;
      }
      out += source.slice(i, end);
      i = end;
    } else if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(source[i - 1]))) {
      const match = idRegex.exec(source.slice(i));
      if (match) {
        out += newName;
        i += match[0].length;
      } else {
        out += ch;
        i++;
      }
    } else {
      out += ch;
      i++;
    }
  }
  return out;
}

function buildFullPascalTemplate(project: DelphiProject): string {
  const fieldsBlock = project.components
    .map((c) => `    ${c.name}: ${c.type};`)
    .join('\n');

  const eventDecls = new Set<string>();
  for (const c of project.components) {
    Object.values(c.events).forEach((fn) => {
      if (fn) eventDecls.add(fn);
    });
  }

  const methodDecls = Array.from(eventDecls)
    .map((fn) => `    procedure ${fn}(Sender: TObject);`)
    .join('\n');

  const implBlocks = Array.from(eventDecls)
    .map(
      (fn) =>
        `procedure ${project.formClass}.${fn}(Sender: TObject);\nbegin\n  ShowMessage('Evento ${fn} executado!');\nend;`
    )
    .join('\n\n');

  const hasInterBase = project.components.some((c) => c.type.startsWith('TIB'));
  const hasDbExpress = project.components.some(
    (c) => COMPONENT_REGISTRY[c.type]?.paletteCategory === 'dbExpress'
  );
  const hasDataAccess = project.components.some(
    (c) => COMPONENT_REGISTRY[c.type]?.paletteCategory === 'Data Access'
  );
  const hasDataControls = project.components.some(
    (c) => COMPONENT_REGISTRY[c.type]?.paletteCategory === 'Data Controls'
  );
  const hasDbGrid = project.components.some((c) => c.type === 'TDBGrid');
  const extraUnits: string[] = [];
  if (hasInterBase || hasDataAccess || hasDataControls || hasDbExpress) extraUnits.push('DB');
  if (hasDataAccess) extraUnits.push('DBClient', 'Provider', 'XMLTransform');
  if (hasDataControls) extraUnits.push('DBCtrls');
  if (hasDbGrid) extraUnits.push('DBGrids');
  if (hasDbExpress) extraUnits.push('SqlExpr');
  if (hasInterBase) {
    extraUnits.push(
      'IBCustomDataSet',
      'IBDatabase',
      'IBQuery',
      'IBTable',
      'IBSQL',
      'IBStoredProc',
      'IBUpdateSQL'
    );
  }
  const usesList = `  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,\n  Dialogs, StdCtrls, ExtCtrls, ComCtrls, Buttons, Grids${
    extraUnits.length > 0 ? `,\n  ${extraUnits.join(', ')}` : ''
  };`;

  return `unit ${project.unitName};

interface

uses
${usesList}

type
  ${project.formClass} = class(TForm)
${fieldsBlock ? fieldsBlock + '\n' : ''}${methodDecls ? methodDecls + '\n' : ''}  private
    { Private declarations }
  public
    { Public declarations }
  end;

var
  ${project.formName}: ${project.formClass};

implementation

{$R *.dfm}

${implBlocks ? implBlocks + '\n\n' : ''}end.`;
}

export function syncPascalSourceWithForm(
  project: DelphiProject,
  options?: SyncPascalOptions
): string {
  const src = project.pascalSource;
  if (!src || !src.trim()) {
    return buildFullPascalTemplate(project);
  }

  const classHeaderRegex = new RegExp(
    `(^[ \\t]*${project.formClass.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*=\\s*class\\s*\\(\\s*TForm\\s*\\)[ \\t]*\\r?\\n)([\\s\\S]*?)(\\n[ \\t]*end;)`,
    'im'
  );
  const implMatch = /\bimplementation\b/i.exec(src);
  const finalEndMatch = /\bend\.\s*$/i.exec(src);
  const classMatch = classHeaderRegex.exec(src);

  if (!classMatch || !implMatch || !finalEndMatch) {
    return buildFullPascalTemplate(project);
  }

  let working = src;

  // 1. Renomeação incremental: apenas campo na seção published e referências Nome.Prop no código
  if (options?.rename && options.rename.oldName !== options.rename.newName) {
    const { oldName, newName } = options.rename;
    const escapedOld = oldName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const fieldRenameRegex = new RegExp(
      `^([ \\t]*)${escapedOld}(\\s*:\\s*[A-Za-z_]\\w*\\s*;)`,
      'im'
    );
    working = replaceIdentifierOutsideStrings(working, oldName, newName);
    working = working.replace(fieldRenameRegex, `$1${newName}$2`);
  }

  // Reavaliar seção da classe após possível renomeação
  const nextClassMatch = classHeaderRegex.exec(working);
  if (!nextClassMatch) {
    return buildFullPascalTemplate(project);
  }

  const classHeader = nextClassMatch[1];
  const classBody = nextClassMatch[2];
  const classEnd = nextClassMatch[3];
  const classBodyStart = nextClassMatch.index + classHeader.length;
  const classBodyEnd = classBodyStart + classBody.length;

  const bodyLines = classBody.split(/\r?\n/);
  const activeNamesLower = new Set(project.components.map((c) => c.name.toLowerCase()));
  const deletedLower = new Set((options?.deletedNames ?? []).map((n) => n.toLowerCase()));

  // Identifica o bloco published inicial (antes de private/protected/public/published)
  let sectionBoundaryIdx = bodyLines.findIndex((line) =>
    /^\s*(private|protected|public|published)\b/i.test(line)
  );
  if (sectionBoundaryIdx === -1) sectionBoundaryIdx = bodyLines.length;

  const keptLines: string[] = [];
  const declaredFieldNames = new Set<string>();
  const declaredMethods = new Set<string>();
  let lastFieldLineIdx = -1;

  for (let idx = 0; idx < bodyLines.length; idx++) {
    const line = bodyLines[idx];
    if (idx < sectionBoundaryIdx) {
      const fieldMatch = /^\s*([A-Za-z_]\w*)\s*:\s*([A-Za-z_]\w*)\s*;\s*$/.exec(line);
      if (fieldMatch) {
        const fNameLower = fieldMatch[1].toLowerCase();
        const fType = fieldMatch[2];
        const shouldRemove =
          deletedLower.has(fNameLower) ||
          (KNOWN_VCL_TYPES.has(fType) && !activeNamesLower.has(fNameLower));
        if (shouldRemove) {
          continue;
        }
        declaredFieldNames.add(fNameLower);
        lastFieldLineIdx = keptLines.length;
      }

      const procDeclMatch = /^\s*procedure\s+([A-Za-z_]\w*)\s*(?:\([^)]*\))?\s*;/i.exec(line);
      if (procDeclMatch) {
        declaredMethods.add(procDeclMatch[1].toLowerCase());
      }
    } else {
      const procDeclMatch = /^\s*procedure\s+([A-Za-z_]\w*)\s*(?:\([^)]*\))?\s*;/i.exec(line);
      if (procDeclMatch) {
        declaredMethods.add(procDeclMatch[1].toLowerCase());
      }
    }
    keptLines.push(line);
  }

  // Inserir apenas campos novos no topo (após último campo existente)
  const newFieldLines = project.components
    .filter((c) => !declaredFieldNames.has(c.name.toLowerCase()))
    .map((c) => `    ${c.name}: ${c.type};`);

  if (newFieldLines.length > 0) {
    const insertAt = lastFieldLineIdx >= 0 ? lastFieldLineIdx + 1 : 0;
    keptLines.splice(insertAt, 0, ...newFieldLines);
  }

  // Coletar handlers declarados nos componentes
  const eventDecls: string[] = [];
  const seenEvents = new Set<string>();
  for (const c of project.components) {
    for (const fn of Object.values(c.events)) {
      if (fn && !seenEvents.has(fn.toLowerCase())) {
        seenEvents.add(fn.toLowerCase());
        eventDecls.push(fn);
      }
    }
  }

  // Inserir apenas declarações de handlers novos antes de private/public/end
  const newMethodDecls = eventDecls
    .filter((fn) => !declaredMethods.has(fn.toLowerCase()))
    .map((fn) => `    procedure ${fn}(Sender: TObject);`);

  if (newMethodDecls.length > 0) {
    let boundary = keptLines.findIndex((line) =>
      /^\s*(private|protected|public|published)\b/i.test(line)
    );
    if (boundary === -1) boundary = keptLines.length;
    keptLines.splice(boundary, 0, ...newMethodDecls);
  }

  const updatedClassBody = keptLines.join('\n');
  working =
    working.slice(0, classBodyStart) + updatedClassBody + working.slice(classBodyEnd);

  // 2. Inserir esqueletos de handlers novos na seção implementation (sem apagar existentes)
  const nextImplMatch = /\bimplementation\b/i.exec(working);
  const nextFinalEndMatch = /\bend\.\s*$/i.exec(working);
  if (nextImplMatch && nextFinalEndMatch) {
    const implSection = working.slice(nextImplMatch.index, nextFinalEndMatch.index);
    const missingImpls = eventDecls.filter((fn) => {
      const escapedFn = fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\bprocedure\\s+(?:\\w+\\.)?${escapedFn}\\b`, 'i');
      return !regex.test(implSection);
    });

    if (missingImpls.length > 0) {
      const skeletons = missingImpls
        .map(
          (fn) =>
            `procedure ${project.formClass}.${fn}(Sender: TObject);\nbegin\n  ShowMessage('Evento ${fn} executado!');\nend;`
        )
        .join('\n\n');
      const beforeEnd = working.slice(0, nextFinalEndMatch.index).replace(/\s*$/, '\n\n');
      const endDot = working.slice(nextFinalEndMatch.index);
      working = `${beforeEnd}${skeletons}\n\n${endDot}`;
    }
  }

  return working;
}
