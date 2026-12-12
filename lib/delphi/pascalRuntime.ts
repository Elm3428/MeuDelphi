import type { VclComponent } from './types';

export interface RuntimeExecutionResult {
  updatedComponents: VclComponent[];
  messages: string[];
  shouldClose: boolean;
  error?: string;
}

type PascalValue = string | number | boolean;

function stripComments(src: string): string {
  // Remove { ... }, (* ... *), and // ... comments outside strings
  let out = '';
  let inStr = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === "'") {
      inStr = !inStr;
      out += ch;
      continue;
    }
    if (!inStr) {
      if (ch === '{') {
        const end = src.indexOf('}', i + 1);
        if (end !== -1) {
          i = end;
          continue;
        }
      }
      if (ch === '(' && src[i + 1] === '*') {
        const end = src.indexOf('*)', i + 2);
        if (end !== -1) {
          i = end + 1;
          continue;
        }
      }
      if (ch === '/' && src[i + 1] === '/') {
        const end = src.indexOf('\n', i + 2);
        if (end !== -1) {
          i = end - 1;
          continue;
        } else {
          break;
        }
      }
    }
    out += ch;
  }
  return out;
}

export function extractProcedureBody(pascalSource: string, procName: string): string | null {
  const clean = stripComments(pascalSource);
  const regex = new RegExp(`procedure\\s+(?:\\w+\\.)?${procName}\\s*\\([^)]*\\)\\s*;`, 'i');
  const match = regex.exec(clean);
  if (!match) return null;

  let idx = match.index + match[0].length;
  const rest = clean.slice(idx);

  // Skip optional var declarations before main begin
  const beginMatch = /\bbegin\b/i.exec(rest);
  if (!beginMatch) return null;

  idx += beginMatch.index + 5; // after 'begin'
  let depth = 1;
  let inStr = false;
  let bodyStart = idx;

  for (let i = idx; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === "'") {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;

    // Check word boundaries for begin / case / end
    if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(clean[i - 1]))) {
      const wordMatch = /^[A-Za-z_][A-Za-z0-9_]*/.exec(clean.slice(i));
      if (wordMatch) {
        const w = wordMatch[0].toLowerCase();
        if (w === 'begin' || w === 'case') {
          depth++;
          i += w.length - 1;
        } else if (w === 'end') {
          depth--;
          if (depth === 0) {
            return clean.slice(bodyStart, i).trim();
          }
          i += w.length - 1;
        }
      }
    }
  }
  return null;
}

function splitTopLevelStatements(block: string): string[] {
  const stmts: string[] = [];
  let current = '';
  let inStr = false;
  let parenDepth = 0;
  let beginDepth = 0;

  for (let i = 0; i < block.length; i++) {
    const ch = block[i];
    if (ch === "'") {
      inStr = !inStr;
      current += ch;
      continue;
    }
    if (!inStr) {
      if (ch === '(') parenDepth++;
      else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);

      if (/[A-Za-z_]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(block[i - 1]))) {
        const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(block.slice(i));
        if (m) {
          const w = m[0].toLowerCase();
          if (w === 'begin') beginDepth++;
          else if (w === 'end') beginDepth = Math.max(0, beginDepth - 1);
        }
      }

      if (ch === ';' && parenDepth === 0 && beginDepth === 0) {
        if (current.trim()) stmts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) stmts.push(current.trim());
  return stmts;
}

function splitArgs(argStr: string): string[] {
  const args: string[] = [];
  let cur = '';
  let inStr = false;
  let depth = 0;
  for (let i = 0; i < argStr.length; i++) {
    const ch = argStr[i];
    if (ch === "'") {
      inStr = !inStr;
      cur += ch;
    } else if (!inStr) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        args.push(cur.trim());
        cur = '';
        continue;
      }
      cur += ch;
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

export function executePascalEvent(
  pascalSource: string,
  handlerName: string,
  components: VclComponent[],
  senderName: string,
  formMeta: { formCaption: string; setFormCaption: (c: string) => void }
): RuntimeExecutionResult {
  const body = extractProcedureBody(pascalSource, handlerName);
  if (body === null) {
    return {
      updatedComponents: components,
      messages: [],
      shouldClose: false,
      error: `Procedimento "${handlerName}" não encontrado na Unit Pascal.`,
    };
  }

  const comps: VclComponent[] = components.map((c) => ({
    ...c,
    items: c.items ? [...c.items] : undefined,
    lines: c.lines ? [...c.lines] : undefined,
    events: { ...c.events },
  }));
  const vars: Record<string, PascalValue> = {};
  const messages: string[] = [];
  let shouldClose = false;

  const findComp = (name: string): VclComponent | undefined => {
    const n = name.toLowerCase();
    if (n === 'sender') return comps.find((c) => c.name.toLowerCase() === senderName.toLowerCase());
    return comps.find((c) => c.name.toLowerCase() === n);
  };

  const getProp = (target: string, prop: string): PascalValue => {
    const p = prop.toLowerCase();
    if (target.toLowerCase() === 'form1' || target.toLowerCase() === 'self') {
      if (p === 'caption') return formMeta.formCaption;
      return '';
    }
    const c = findComp(target);
    if (!c) return '';
    if (p === 'caption') return c.caption ?? '';
    if (p === 'text') return c.text ?? '';
    if (p === 'checked') return Boolean(c.checked);
    if (p === 'enabled') return c.enabled;
    if (p === 'visible') return c.visible;
    if (p === 'position') return c.position ?? 0;
    if (p === 'max') return c.max ?? 100;
    if (p === 'min') return c.min ?? 0;
    if (p === 'itemindex') return c.itemIndex ?? -1;
    if (p === 'items.count') return c.items?.length ?? 0;
    if (p === 'lines.count') return c.lines?.length ?? 0;
    if (p === 'lines.text') return (c.lines ?? []).join('\n');
    if (p === 'sql.text') return (c.sql ?? []).join('\n');
    if (p === 'sql.count') return c.sql?.length ?? 0;
    if (p === 'databasename') return c.databaseName ?? '';
    if (p === 'tablename') return c.tableName ?? '';
    if (p === 'connected') return Boolean(c.connected);
    if (p === 'active') return Boolean(c.active);
    if (p === 'recordcount') return c.active ? Math.max(1, c.sql?.length ?? 3) : 0;
    if (p === 'tag') return c.tag ?? 0;
    if (p === 'color') return c.color ?? '#D4D0C8';
    return '';
  };

  const setProp = (target: string, prop: string, value: PascalValue) => {
    const p = prop.toLowerCase();
    if (target.toLowerCase() === 'form1' || target.toLowerCase() === 'self') {
      if (p === 'caption') formMeta.setFormCaption(String(value));
      return;
    }
    const c = findComp(target);
    if (!c) return;
    if (p === 'caption') c.caption = String(value);
    else if (p === 'text') c.text = String(value);
    else if (p === 'checked') c.checked = Boolean(value);
    else if (p === 'enabled') c.enabled = Boolean(value);
    else if (p === 'visible') c.visible = Boolean(value);
    else if (p === 'position') c.position = Math.max(c.min ?? 0, Math.min(c.max ?? 100, Number(value) || 0));
    else if (p === 'max') c.max = Number(value) || 100;
    else if (p === 'itemindex') c.itemIndex = Number(value);
    else if (p === 'tag') c.tag = Number(value) || 0;
    else if (p === 'color') c.color = String(value);
    else if (p === 'interval') c.interval = Number(value) || 1000;
    else if (p === 'databasename') c.databaseName = String(value);
    else if (p === 'tablename') c.tableName = String(value);
    else if (p === 'connected') c.connected = Boolean(value);
    else if (p === 'active') c.active = Boolean(value);
    else if (p === 'sql.text') c.sql = String(value).split('\n');
  };

  const evalExpr = (raw: string): PascalValue => {
    const expr = raw.trim();
    if (!expr) return '';

    // Boolean literals
    if (/^true$/i.test(expr)) return true;
    if (/^false$/i.test(expr)) return false;

    // Numeric literal
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);

    // Single string literal
    if (expr.startsWith("'") && expr.endsWith("'")) {
      let onlyOne = true;
      for (let i = 1; i < expr.length - 1; i++) {
        if (expr[i] === "'") {
          if (expr[i + 1] === "'") i++;
          else {
            onlyOne = false;
            break;
          }
        }
      }
      if (onlyOne) {
        return expr.slice(1, -1).replace(/''/g, "'");
      }
    }

    // Strip wrapping parens if balanced
    if (expr.startsWith('(') && expr.endsWith(')')) {
      let depth = 0;
      let inStr = false;
      let wrapsAll = true;
      for (let i = 0; i < expr.length; i++) {
        if (expr[i] === "'") inStr = !inStr;
        else if (!inStr) {
          if (expr[i] === '(') depth++;
          else if (expr[i] === ')') {
            depth--;
            if (depth === 0 && i < expr.length - 1) {
              wrapsAll = false;
              break;
            }
          }
        }
      }
      if (wrapsAll) return evalExpr(expr.slice(1, -1));
    }

    // Binary comparison operators (lowest precedence)
    const compOps = ['<>', '<=', '>=', '=', '<', '>'];
    for (const op of compOps) {
      let inStr = false;
      let depth = 0;
      for (let i = 0; i <= expr.length - op.length; i++) {
        const ch = expr[i];
        if (ch === "'") inStr = !inStr;
        else if (!inStr) {
          if (ch === '(') depth++;
          else if (ch === ')') depth--;
          else if (depth === 0 && expr.slice(i, i + op.length) === op) {
            // Avoid matching <= or >= on < or >
            if ((op === '<' || op === '>') && (expr[i + 1] === '=' || expr[i + 1] === '>')) continue;
            const left = evalExpr(expr.slice(0, i));
            const right = evalExpr(expr.slice(i + op.length));
            if (op === '=') return left == right;
            if (op === '<>') return left != right;
            if (op === '<') return Number(left) < Number(right);
            if (op === '>') return Number(left) > Number(right);
            if (op === '<=') return Number(left) <= Number(right);
            if (op === '>=') return Number(left) >= Number(right);
          }
        }
      }
    }

    // Addition / Subtraction / Concatenation
    {
      let inStr = false;
      let depth = 0;
      for (let i = expr.length - 1; i > 0; i--) {
        const ch = expr[i];
        if (ch === "'") inStr = !inStr;
        else if (!inStr) {
          if (ch === ')') depth++;
          else if (ch === '(') depth--;
          else if (depth === 0 && (ch === '+' || ch === '-')) {
            const prev = expr.slice(0, i).trim();
            if (!prev || /[+\-*/=(<>]$/.test(prev)) continue;
            const left = evalExpr(prev);
            const right = evalExpr(expr.slice(i + 1));
            if (ch === '+') {
              if (typeof left === 'string' || typeof right === 'string') {
                return String(left) + String(right);
              }
              return Number(left) + Number(right);
            }
            return Number(left) - Number(right);
          }
        }
      }
    }

    // Multiplication / Division
    {
      let inStr = false;
      let depth = 0;
      for (let i = expr.length - 1; i > 0; i--) {
        const ch = expr[i];
        if (ch === "'") inStr = !inStr;
        else if (!inStr) {
          if (ch === ')') depth++;
          else if (ch === '(') depth--;
          else if (depth === 0 && (ch === '*' || ch === '/')) {
            const left = Number(evalExpr(expr.slice(0, i)));
            const right = Number(evalExpr(expr.slice(i + 1)));
            if (ch === '*') return left * right;
            return right === 0 ? 0 : left / right;
          }
        }
      }
    }

    // Function calls: FuncName(args)
    const fnMatch = /^([A-Za-z_][A-Za-z0-9_.]*)\s*\(([\s\S]*)\)$/.exec(expr);
    if (fnMatch) {
      const fnName = fnMatch[1].toLowerCase();
      const args = splitArgs(fnMatch[2]).map(evalExpr);
      if (fnName === 'inttostr' || fnName === 'floattostr') return String(args[0] ?? '0');
      if (fnName === 'strtoint') return parseInt(String(args[0] ?? '0'), 10) || 0;
      if (fnName === 'strtointdef') return parseInt(String(args[0] ?? ''), 10) || Number(args[1] ?? 0);
      if (fnName === 'strtofloat' || fnName === 'strtofloatdef') {
        const n = parseFloat(String(args[0] ?? '').replace(',', '.'));
        return Number.isNaN(n) ? Number(args[1] ?? 0) : n;
      }
      if (fnName === 'formatfloat') {
        const num = Number(args[1] ?? 0);
        return Number.isInteger(num) ? String(num) : num.toFixed(2);
      }
      if (fnName === 'uppercase') return String(args[0] ?? '').toUpperCase();
      if (fnName === 'lowercase') return String(args[0] ?? '').toLowerCase();
      if (fnName === 'trim') return String(args[0] ?? '').trim();
      if (fnName === 'length') return String(args[0] ?? '').length;
      if (fnName === 'random') return Math.floor(Math.random() * (Number(args[0]) || 100));
      if (fnName === 'datetimetostr' || fnName === 'timetostr') {
        return new Date().toLocaleTimeString('pt-BR');
      }
      if (fnName === 'now') return new Date().toLocaleTimeString('pt-BR');
    }

    // Indexed items: ListBox1.Items[ListBox1.ItemIndex]
    const idxMatch = /^([A-Za-z_]\w*)\.(Items|Lines)\[(.+)\]$/i.exec(expr);
    if (idxMatch) {
      const comp = findComp(idxMatch[1]);
      const idx = Number(evalExpr(idxMatch[3]));
      const arr = idxMatch[2].toLowerCase() === 'items' ? comp?.items : comp?.lines;
      return arr?.[idx] ?? '';
    }

    // Property access: Obj.Prop or Obj.Sub.Prop
    const dotIdx = expr.indexOf('.');
    if (dotIdx !== -1) {
      const target = expr.slice(0, dotIdx);
      const prop = expr.slice(dotIdx + 1);
      return getProp(target, prop);
    }

    // Local variable
    const key = expr.toLowerCase();
    if (key in vars) return vars[key];
    if (key === 'clred') return '#DC2626';
    if (key === 'clblue') return '#2563EB';
    if (key === 'clgreen') return '#15803D';
    if (key === 'clnavy') return '#1E3A8A';
    if (key === 'clbtnface') return '#D4D0C8';
    if (key === 'clwhite' || key === 'clwindow') return '#FFFFFF';
    if (key === 'clyellow') return '#EAB308';

    return '';
  };

  const runBlock = (block: string, depth = 0) => {
    if (depth > 25) return;
    let trimmed = block.trim();
    if (/^begin\b/i.test(trimmed) && /\bend$/i.test(trimmed)) {
      trimmed = trimmed.replace(/^begin\b/i, '').replace(/\bend$/i, '').trim();
    }
    const statements = splitTopLevelStatements(trimmed);
    for (const stmt of statements) {
      runStatement(stmt, depth + 1);
    }
  };

  const runStatement = (stmt: string, depth = 0) => {
    if (depth > 25) return;
    const s = stmt.trim();
    if (!s) return;

    // if cond then ... [else ...]
    if (/^if\b/i.test(s)) {
      const thenMatch = /\bthen\b/i.exec(s);
      if (thenMatch) {
        const condExpr = s.slice(2, thenMatch.index).trim();
        const afterThen = s.slice(thenMatch.index + 5).trim();
        // Find top-level else
        let elseIdx = -1;
        let inStr = false;
        let bd = 0;
        for (let i = 0; i < afterThen.length; i++) {
          if (afterThen[i] === "'") inStr = !inStr;
          else if (!inStr && /[A-Za-z_]/.test(afterThen[i])) {
            const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(afterThen.slice(i));
            if (m) {
              const w = m[0].toLowerCase();
              if (w === 'begin') bd++;
              else if (w === 'end') bd = Math.max(0, bd - 1);
              else if (w === 'else' && bd === 0) {
                elseIdx = i;
                break;
              }
              i += w.length - 1;
            }
          }
        }
        const condVal = Boolean(evalExpr(condExpr));
        if (elseIdx !== -1) {
          const thenBranch = afterThen.slice(0, elseIdx).trim();
          const elseBranch = afterThen.slice(elseIdx + 4).trim();
          runBlock(condVal ? thenBranch : elseBranch, depth + 1);
        } else if (condVal) {
          runBlock(afterThen, depth + 1);
        }
        return;
      }
    }

    // for i := a to b do ...
    const forMatch = /^for\s+([A-Za-z_]\w*)\s*:=\s*(.+?)\s+to\s+(.+?)\s+do\s+([\s\S]+)$/i.exec(s);
    if (forMatch) {
      const varName = forMatch[1].toLowerCase();
      const startVal = Number(evalExpr(forMatch[2]));
      const endVal = Math.min(startVal + 200, Number(evalExpr(forMatch[3])));
      for (let i = startVal; i <= endVal; i++) {
        vars[varName] = i;
        runBlock(forMatch[4], depth + 1);
      }
      return;
    }

    // begin ... end
    if (/^begin\b/i.test(s)) {
      runBlock(s, depth + 1);
      return;
    }

    // Assignment :=
    const assignIdx = (() => {
      let inStr = false;
      for (let i = 0; i < s.length - 1; i++) {
        if (s[i] === "'") inStr = !inStr;
        else if (!inStr && s[i] === ':' && s[i + 1] === '=') return i;
      }
      return -1;
    })();

    if (assignIdx !== -1) {
      const lhs = s.slice(0, assignIdx).trim();
      const rhs = s.slice(assignIdx + 2).trim();
      const val = evalExpr(rhs);
      const dotIdx = lhs.indexOf('.');
      if (dotIdx !== -1) {
        setProp(lhs.slice(0, dotIdx), lhs.slice(dotIdx + 1), val);
      } else {
        vars[lhs.toLowerCase()] = val;
      }
      return;
    }

    // Procedure calls
    if (/^close$/i.test(s)) {
      shouldClose = true;
      return;
    }

    const callMatch = /^([A-Za-z_][A-Za-z0-9_.]*)\s*(?:\(([\s\S]*)\))?$/.exec(s);
    if (callMatch) {
      const fn = callMatch[1].toLowerCase();
      const rawArgs = callMatch[2] ?? '';
      const args = rawArgs ? splitArgs(rawArgs) : [];

      if (fn === 'showmessage') {
        messages.push(String(evalExpr(args[0] ?? "''")));
      } else if (fn === 'inc') {
        const target = args[0]?.trim();
        const step = args[1] ? Number(evalExpr(args[1])) : 1;
        if (target?.includes('.')) {
          const [obj, prop] = target.split('.');
          setProp(obj, prop, Number(getProp(obj, prop)) + step);
        } else if (target) {
          vars[target.toLowerCase()] = Number(vars[target.toLowerCase()] ?? 0) + step;
        }
      } else if (fn === 'dec') {
        const target = args[0]?.trim();
        const step = args[1] ? Number(evalExpr(args[1])) : 1;
        if (target?.includes('.')) {
          const [obj, prop] = target.split('.');
          setProp(obj, prop, Number(getProp(obj, prop)) - step);
        } else if (target) {
          vars[target.toLowerCase()] = Number(vars[target.toLowerCase()] ?? 0) - step;
        }
      } else if (fn.endsWith('.items.add')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          comp.items = [...(comp.items ?? []), String(evalExpr(args[0] ?? "''"))];
        }
      } else if (fn.endsWith('.items.clear')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          comp.items = [];
          comp.itemIndex = -1;
        }
      } else if (fn.endsWith('.items.delete')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        const delIdx = Number(evalExpr(args[0] ?? '-1'));
        if (comp && comp.items && delIdx >= 0 && delIdx < comp.items.length) {
          comp.items.splice(delIdx, 1);
        }
      } else if (fn.endsWith('.lines.add')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          comp.lines = [...(comp.lines ?? []), String(evalExpr(args[0] ?? "''"))];
        }
      } else if (fn.endsWith('.lines.clear')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          comp.lines = [];
        }
      } else if (fn.endsWith('.sql.add')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          comp.sql = [...(comp.sql ?? []), String(evalExpr(args[0] ?? "''"))];
        }
      } else if (fn.endsWith('.sql.clear')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          comp.sql = [];
        }
      } else if (fn.endsWith('.open')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          if (comp.type === 'TIBDatabase') comp.connected = true;
          else comp.active = true;
        }
      } else if (fn.endsWith('.close')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          if (comp.type === 'TIBDatabase') comp.connected = false;
          else comp.active = false;
        }
      } else if (fn.endsWith('.execsql') || fn.endsWith('.execproc')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) comp.active = true;
      } else if (fn.endsWith('.starttransaction')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) comp.active = true;
      } else if (fn.endsWith('.commit') || fn.endsWith('.rollback')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) comp.active = false;
      } else if (fn.endsWith('.clear')) {
        const objName = fn.split('.')[0];
        const comp = findComp(objName);
        if (comp) {
          if (comp.type === 'TEdit' || comp.type === 'TComboBox') comp.text = '';
          if (comp.type === 'TMemo') comp.lines = [];
          if (comp.type === 'TListBox') comp.items = [];
        }
      } else if (fn.endsWith('.setfocus')) {
        // No-op in virtual DOM runtime
      }
    }
  };

  try {
    runBlock(body);
  } catch (err) {
    return {
      updatedComponents: comps,
      messages,
      shouldClose,
      error: err instanceof Error ? err.message : 'Erro de execução Object Pascal',
    };
  }

  return {
    updatedComponents: comps,
    messages,
    shouldClose,
  };
}
