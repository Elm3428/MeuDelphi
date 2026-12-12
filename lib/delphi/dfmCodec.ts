import type { DelphiProject, VclComponent, VclComponentType } from './types';

const KNOWN_VCL_TYPES: Set<string> = new Set([
  'TForm',
  'TButton',
  'TBitBtn',
  'TSpeedButton',
  'TLabel',
  'TEdit',
  'TMemo',
  'TCheckBox',
  'TRadioButton',
  'TListBox',
  'TComboBox',
  'TPanel',
  'TGroupBox',
  'TProgressBar',
  'TStringGrid',
  'TTimer',
  'TIBDatabase',
  'TIBTransaction',
  'TIBTable',
  'TIBQuery',
  'TIBDataSet',
  'TIBSQL',
  'TIBStoredProc',
  'TIBUpdateSQL',
]);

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
  let tabOrderCounter = 0;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx].trim();
    if (!line) continue;

    if (inListProp) {
      if (line.endsWith(')')) {
        const beforeParen = line.slice(0, -1).trim();
        if (beforeParen.startsWith("'")) {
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
      } else if (line.startsWith("'")) {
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
        stack.push({
          isRoot: false,
          id,
          comp: {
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
          },
        });
      }
      continue;
    }

    if (/^end$/i.test(line)) {
      const popped = stack.pop();
      if (popped && !popped.isRoot && popped.comp) {
        components.push(popped.comp as VclComponent);
      }
      continue;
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

    const current = stack[stack.length - 1];
    if (!current) continue;

    if (current.isRoot) {
      if (key === 'Caption') formCaption = unquoteDelphiString(val);
      if (key === 'Width' || key === 'ClientWidth') formWidth = Math.max(260, Number(val) || 560);
      if (key === 'Height' || key === 'ClientHeight') formHeight = Math.max(200, Number(val) || 380);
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
        case 'TableName':
          c.tableName = unquoteDelphiString(val);
          break;
        case 'Connected':
          c.connected = val.toLowerCase() === 'true';
          break;
        case 'Active':
          c.active = val.toLowerCase() === 'true';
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
      }
    }
  }

  return { formName, formClass, formCaption, formWidth, formHeight, formColor, components };
}

/**
 * Real Binary TPF0 DFM Decoder (Delphi 4-7 Binary Resource Stream)
 * TPF0 signature = 0x54 0x50 0x46 0x30
 */
export function decodeBinaryTpf0(bytes: Uint8Array, startOffset: number): { dfmText: string; bytesConsumed: number } | null {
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
  const maxPos = Math.min(bytes.length, startOffset + 65536);
  const decoder = new TextDecoder('latin1');
  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
  const lines: string[] = [];

  const readShortStr = (): string | null => {
    if (pos >= maxPos) return null;
    const len = bytes[pos++];
    if (pos + len > maxPos) return null;
    const str = decoder.decode(bytes.subarray(pos, pos + len));
    pos += len;
    return str;
  };

  const readInt32 = (): number => {
    if (pos + 4 > maxPos) return 0;
    const v =
      bytes[pos] |
      (bytes[pos + 1] << 8) |
      (bytes[pos + 2] << 16) |
      (bytes[pos + 3] << 24);
    pos += 4;
    return v;
  };

  const escapeStr = (s: string): string => `'${s.replace(/'/g, "''")}'`;

  const readValue = (propName: string, indent: string): boolean => {
    if (pos >= maxPos) return false;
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
            const s = decoder.decode(bytes.subarray(pos, Math.min(maxPos, pos + len)));
            pos += Math.max(0, len);
            lines.push(`${indent}  ${escapeStr(s)}`);
          } else {
            break;
          }
        }
        if (pos < maxPos && bytes[pos] === 0) pos++;
        lines.push(`${indent})`);
        return true;
      }
      case 2: {
        // vaInt8
        if (pos >= maxPos) return false;
        const val = (bytes[pos] << 24) >> 24;
        pos += 1;
        lines.push(`${indent}${propName} = ${val}`);
        return true;
      }
      case 3: {
        // vaInt16
        if (pos + 2 > maxPos) return false;
        const raw = bytes[pos] | (bytes[pos + 1] << 8);
        const val = (raw << 16) >> 16;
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
        // vaExtended (10 bytes)
        pos += 10;
        lines.push(`${indent}${propName} = 0.0`);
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
        pos += Math.max(0, Math.min(len, maxPos - pos));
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
        if (len < 0 || pos + len > maxPos) return false;
        const s = decoder.decode(bytes.subarray(pos, pos + len));
        pos += len;
        lines.push(`${indent}${propName} = ${escapeStr(s)}`);
        return true;
      }
      case 13:
        lines.push(`${indent}${propName} = nil`);
        return true;
      case 14: {
        // vaCollection
        while (pos < maxPos && bytes[pos] !== 0) {
          pos++;
        }
        if (pos < maxPos) pos++;
        lines.push(`${indent}${propName} = <>`);
        return true;
      }
      case 15: {
        // vaSingle (4 bytes)
        pos += 4;
        lines.push(`${indent}${propName} = 0.0`);
        return true;
      }
      case 18: {
        // vaWString
        const charCount = readInt32();
        const byteLen = Math.max(0, charCount * 2);
        pos += Math.min(byteLen, maxPos - pos);
        lines.push(`${indent}${propName} = ''`);
        return true;
      }
      case 19:
      case 20: {
        // vaInt64 / vaUTF8String
        if (vaType === 19) {
          pos += 8;
          lines.push(`${indent}${propName} = 0`);
        } else {
          const len = readInt32();
          if (len < 0 || pos + len > maxPos) return false;
          const s = utf8Decoder.decode(bytes.subarray(pos, pos + len));
          pos += len;
          lines.push(`${indent}${propName} = ${escapeStr(s)}`);
        }
        return true;
      }
      default:
        return false;
    }
  };

  const readObject = (depth: number): boolean => {
    if (pos >= maxPos || depth > 12) return false;
    const indent = '  '.repeat(depth);

    // Optional FilerFlags prefix (0xF0..0xFF)
    if ((bytes[pos] & 0xf0) === 0xf0) {
      const flags = bytes[pos++];
      if (flags & 0x02) {
        // child position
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
    while (pos < maxPos && bytes[pos] !== 0 && safety < 256) {
      safety++;
      const propName = readShortStr();
      if (!propName || !/^[A-Za-z_.0-9]+$/.test(propName)) break;
      if (!readValue(propName, `${indent}  `)) break;
    }
    if (pos < maxPos && bytes[pos] === 0) pos++;

    // Children loop
    safety = 0;
    while (pos < maxPos && bytes[pos] !== 0 && safety < 128) {
      safety++;
      if (!readObject(depth + 1)) break;
    }
    if (pos < maxPos && bytes[pos] === 0) pos++;

    lines.push(`${indent}end`);
    return true;
  };

  const ok = readObject(0);
  if (!ok || lines.length < 3) return null;

  return {
    dfmText: lines.join('\n'),
    bytesConsumed: pos - startOffset,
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
      const isNonVisual =
        c.type === 'TTimer' || c.type.startsWith('TIB');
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
      if (c.tableName !== undefined) {
        lines.push(`${indent}  TableName = '${c.tableName.replace(/'/g, "''")}'`);
      }
      if (c.connected !== undefined) {
        lines.push(`${indent}  Connected = ${c.connected ? 'True' : 'False'}`);
      }
      if (c.active !== undefined) {
        lines.push(`${indent}  Active = ${c.active ? 'True' : 'False'}`);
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
        lines.push(`${indent}  SQL.Strings = (`);
        for (const s of c.sql) {
          lines.push(`${indent}    '${s.replace(/'/g, "''")}'`);
        }
        lines.push(`${indent}  )`);
      }
      if (c.events.OnClick) lines.push(`${indent}  OnClick = ${c.events.OnClick}`);
      if (c.events.OnChange) lines.push(`${indent}  OnChange = ${c.events.OnChange}`);
      if (c.events.OnDblClick) lines.push(`${indent}  OnDblClick = ${c.events.OnDblClick}`);
      if (c.events.OnTimer) lines.push(`${indent}  OnTimer = ${c.events.OnTimer}`);
      if (c.events.AfterOpen) lines.push(`${indent}  AfterOpen = ${c.events.AfterOpen}`);
      if (c.events.BeforeConnect) lines.push(`${indent}  BeforeConnect = ${c.events.BeforeConnect}`);

      renderChildren(c.id, `${indent}  `);
      lines.push(`${indent}end`);
    }
  };

  renderChildren(null, '  ');
  lines.push('end');
  return lines.join('\n');
}

export function syncPascalSourceWithForm(project: DelphiProject): string {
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

  // If existing pascalSource exists, keep existing implementation bodies where possible
  const existingBodies: Record<string, string> = {};
  if (project.pascalSource) {
    const procRegex = /procedure\s+\w+\.(\w+)\s*\([^)]*\)\s*;([\s\S]*?)(?=\nprocedure\s|\nend\.\s*$)/gi;
    let m: RegExpExecArray | null;
    while ((m = procRegex.exec(project.pascalSource)) !== null) {
      existingBodies[m[1]] = m[0];
    }
  }

  const implBlocks = Array.from(eventDecls)
    .map((fn) => {
      if (existingBodies[fn]) return existingBodies[fn];
      return `procedure ${project.formClass}.${fn}(Sender: TObject);\nbegin\n  ShowMessage('Evento ${fn} executado!');\nend;`;
    })
    .join('\n\n');

  const hasInterBase = project.components.some((c) => c.type.startsWith('TIB'));
  const usesList = hasInterBase
    ? `  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,\n  Dialogs, StdCtrls, ExtCtrls, ComCtrls, Buttons, Grids, DB, IBCustomDataSet,\n  IBDatabase, IBQuery, IBTable, IBSQL, IBStoredProc, IBUpdateSQL;`
    : `  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,\n  Dialogs, StdCtrls, ExtCtrls, ComCtrls, Buttons, Grids;`;

  return `unit ${project.unitName};

interface

uses
${usesList}

type
  ${project.formClass} = class(TForm)
${fieldsBlock}
${methodDecls ? methodDecls + '\n' : ''}  private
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
