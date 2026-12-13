import type { VclComponent } from '../types';
import { PascalError, tokenizePascal } from './lexer';
import { findAndParseProcedure, type Expr, type Stmt } from './parser';

export interface RuntimeExecutionResult {
  updatedComponents: VclComponent[];
  messages: string[];
  shouldClose: boolean;
  error?: string;
}

type PascalVal = string | number | boolean | null | PascalVal[];

class ControlSignal {
  constructor(public readonly kind: 'exit' | 'break' | 'continue') {}
}

const MAX_STEPS = 100_000;

function formatPascalString(fmt: string, rawArgs: PascalVal[]): string {
  // Desempacota array literal Format('...', [a, b]) ou múltiplos argumentos
  const args =
    rawArgs.length === 1 && Array.isArray(rawArgs[0]) ? rawArgs[0] : rawArgs;
  let argIdx = 0;

  return fmt.replace(/%([.\d]*)(s|d|f|%)/gi, (full, spec: string, conv: string) => {
    const c = conv.toLowerCase();
    if (c === '%') return '%';
    const val = args[argIdx++];
    if (val === undefined || val === null) return '';

    if (c === 's') return String(val);
    if (c === 'd') return String(Math.trunc(Number(val) || 0));
    if (c === 'f') {
      const num = Number(val) || 0;
      const dotMatch = /\.(\d+)/.exec(spec);
      const precision = dotMatch ? Math.min(10, Number(dotMatch[1])) : 2;
      return num.toFixed(precision);
    }
    return full;
  });
}

function resolveMemberChain(expr: Expr): string[] | null {
  if (expr.kind === 'ident') return [expr.name];
  if (expr.kind === 'member') {
    const base = resolveMemberChain(expr.target);
    return base ? [...base, expr.prop] : null;
  }
  return null;
}

export function executePascalEvent(
  pascalSource: string,
  handlerName: string,
  components: VclComponent[],
  senderName: string,
  formMeta: { formCaption: string; setFormCaption: (c: string) => void }
): RuntimeExecutionResult {
  let proc;
  try {
    const tokens = tokenizePascal(pascalSource);
    proc = findAndParseProcedure(tokens, handlerName);
  } catch (err) {
    return {
      updatedComponents: components,
      messages: [],
      shouldClose: false,
      error: err instanceof Error ? err.message : 'Erro de sintaxe Object Pascal',
    };
  }

  if (!proc) {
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
    sql: c.sql ? [...c.sql] : undefined,
    events: { ...c.events },
  }));

  const vars: Record<string, PascalVal> = {};
  for (const v of proc.localVars) {
    vars[v.toLowerCase()] = 0;
  }

  const messages: string[] = [];
  let shouldClose = false;
  let stepCount = 0;

  const bumpStep = (line: number, col: number) => {
    stepCount++;
    if (stepCount > MAX_STEPS) {
      throw new PascalError('Execução interrompida: possível laço infinito', line, col);
    }
  };

  const findComp = (name: string): VclComponent | undefined => {
    const n = name.toLowerCase();
    if (n === 'sender') return comps.find((c) => c.name.toLowerCase() === senderName.toLowerCase());
    return comps.find((c) => c.name.toLowerCase() === n);
  };

  const getProp = (target: string, prop: string): PascalVal => {
    const p = prop.toLowerCase();
    const tLower = target.toLowerCase();
    if (tLower === 'form1' || tLower === 'self' || tLower === 'application') {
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
    if (p === 'sql.text' || p === 'commandtext') return (c.sql ?? []).join('\n');
    if (p === 'sql.count') return c.sql?.length ?? 0;
    if (p === 'databasename') return c.databaseName ?? '';
    if (p === 'connectionname') return c.connectionName ?? '';
    if (p === 'drivername') return c.driverName ?? '';
    if (p === 'sqlconnection') return c.sqlConnection ?? '';
    if (p === 'storedprocname') return c.storedProcName ?? '';
    if (p === 'tablename') return c.tableName ?? '';
    if (p === 'connected') return Boolean(c.connected);
    if (p === 'active') return Boolean(c.active);
    if (p === 'dataset') return c.dataSet ?? '';
    if (p === 'dataset.active') {
      const linked = c.dataSet ? findComp(c.dataSet) : undefined;
      return Boolean(linked?.active);
    }
    if (p === 'autoedit') return c.autoEdit ?? true;
    if (p === 'providername') return c.providerName ?? '';
    if (p === 'filename' || p === 'sourcexmlfile' || p === 'xmldatafile') return c.fileName ?? '';
    if (p === 'datasource') return c.dataSource ?? '';
    if (p === 'datafield') return c.dataField ?? '';
    if (p === 'readonly') return Boolean(c.readOnly);
    if (p === 'recordcount') return c.active ? Math.max(1, c.sql?.length ?? 3) : 0;
    if (p === 'tag') return c.tag ?? 0;
    if (p === 'color') return c.color ?? '#D4D0C8';
    if (p === 'interval') return c.interval ?? 1000;
    return '';
  };

  const setProp = (target: string, prop: string, value: PascalVal) => {
    const p = prop.toLowerCase();
    const tLower = target.toLowerCase();
    if (tLower === 'form1' || tLower === 'self') {
      if (p === 'caption') formMeta.setFormCaption(String(value ?? ''));
      return;
    }
    const c = findComp(target);
    if (!c) return;
    if (p === 'caption') c.caption = String(value ?? '');
    else if (p === 'text') c.text = String(value ?? '');
    else if (p === 'checked') c.checked = Boolean(value);
    else if (p === 'enabled') c.enabled = Boolean(value);
    else if (p === 'visible') c.visible = Boolean(value);
    else if (p === 'position') {
      c.position = Math.max(c.min ?? 0, Math.min(c.max ?? 100, Number(value) || 0));
    } else if (p === 'max') c.max = Number(value) || 100;
    else if (p === 'min') c.min = Number(value) || 0;
    else if (p === 'itemindex') c.itemIndex = Number(value);
    else if (p === 'tag') c.tag = Number(value) || 0;
    else if (p === 'color') c.color = String(value ?? '#D4D0C8');
    else if (p === 'interval') c.interval = Number(value) || 1000;
    else if (p === 'databasename') c.databaseName = String(value ?? '');
    else if (p === 'connectionname') c.connectionName = String(value ?? '');
    else if (p === 'drivername') c.driverName = String(value ?? '');
    else if (p === 'sqlconnection') c.sqlConnection = String(value ?? '');
    else if (p === 'storedprocname') c.storedProcName = String(value ?? '');
    else if (p === 'tablename') c.tableName = String(value ?? '');
    else if (p === 'connected') c.connected = Boolean(value);
    else if (p === 'active') c.active = Boolean(value);
    else if (p === 'dataset') c.dataSet = String(value ?? '');
    else if (p === 'dataset.active') {
      const linked = c.dataSet ? findComp(c.dataSet) : undefined;
      if (linked) linked.active = Boolean(value);
    }
    else if (p === 'autoedit') c.autoEdit = Boolean(value);
    else if (p === 'providername') c.providerName = String(value ?? '');
    else if (p === 'filename' || p === 'sourcexmlfile' || p === 'xmldatafile') {
      c.fileName = String(value ?? '');
    }
    else if (p === 'datasource') c.dataSource = String(value ?? '');
    else if (p === 'datafield') c.dataField = String(value ?? '');
    else if (p === 'readonly') c.readOnly = Boolean(value);
    else if (p === 'sql.text' || p === 'commandtext') c.sql = String(value ?? '').split('\n');
    else if (p === 'lines.text') c.lines = String(value ?? '').split('\n');
  };

  const invokeBuiltin = (
    nameLower: string,
    rawArgs: Expr[],
    line: number,
    col: number
  ): PascalVal => {
    // Inc / Dec precisam inspecionar o L-value do primeiro argumento
    if (nameLower === 'inc' || nameLower === 'dec') {
      if (rawArgs.length < 1 || rawArgs.length > 2) {
        throw new PascalError(`'${nameLower}' espera 1 ou 2 argumentos`, line, col);
      }
      const step = rawArgs[1] ? Number(evalExpr(rawArgs[1])) : 1;
      const delta = nameLower === 'inc' ? step : -step;
      const targetExpr = rawArgs[0];
      const chain = resolveMemberChain(targetExpr);
      if (chain && chain.length === 1) {
        const key = chain[0].toLowerCase();
        const nextVal = (Number(vars[key] ?? 0) || 0) + delta;
        vars[key] = nextVal;
        return nextVal;
      }
      if (chain && chain.length >= 2) {
        const cur = Number(getProp(chain[0], chain.slice(1).join('.'))) || 0;
        const nextVal = cur + delta;
        setProp(chain[0], chain.slice(1).join('.'), nextVal);
        return nextVal;
      }
      throw new PascalError(`argumento inválido para '${nameLower}'`, line, col);
    }

    const args = rawArgs.map(evalExpr);

    switch (nameLower) {
      case 'showmessage':
        messages.push(String(args[0] ?? ''));
        return null;
      case 'close':
        shouldClose = true;
        return null;
      case 'inttostr':
        return String(Math.trunc(Number(args[0]) || 0));
      case 'floattostr':
        return String(Number(args[0]) || 0);
      case 'strtoint': {
        const parsed = Number.parseInt(String(args[0] ?? '').trim(), 10);
        if (Number.isNaN(parsed)) {
          throw new PascalError(`'${String(args[0])}' não é um inteiro válido`, line, col);
        }
        return parsed;
      }
      case 'strtointdef': {
        const parsed = Number.parseInt(String(args[0] ?? '').trim(), 10);
        return Number.isNaN(parsed) ? Number(args[1] ?? 0) : parsed;
      }
      case 'strtofloat': {
        const parsed = Number.parseFloat(String(args[0] ?? '').replace(',', '.'));
        if (Number.isNaN(parsed)) {
          throw new PascalError(`'${String(args[0])}' não é um número válido`, line, col);
        }
        return parsed;
      }
      case 'strtofloatdef': {
        const parsed = Number.parseFloat(String(args[0] ?? '').replace(',', '.'));
        return Number.isNaN(parsed) ? Number(args[1] ?? 0) : parsed;
      }
      case 'formatfloat': {
        const num = Number(args[1] ?? 0);
        const mask = String(args[0] ?? '');
        const dotIdx = mask.indexOf('.');
        const decimals = dotIdx >= 0 ? Math.max(0, mask.length - dotIdx - 1) : 2;
        return Number.isInteger(num) && dotIdx === -1 ? String(num) : num.toFixed(decimals);
      }
      case 'format':
        return formatPascalString(String(args[0] ?? ''), args.slice(1));
      case 'uppercase':
        return String(args[0] ?? '').toUpperCase();
      case 'lowercase':
        return String(args[0] ?? '').toLowerCase();
      case 'trim':
        return String(args[0] ?? '').trim();
      case 'quotedstr':
        return `'${String(args[0] ?? '').replace(/'/g, "''")}'`;
      case 'length': {
        const v = args[0];
        return Array.isArray(v) ? v.length : String(v ?? '').length;
      }
      case 'copy': {
        // Delphi Copy é 1-based: Copy('Delphi', 1, 3) -> 'Del'
        const str = String(args[0] ?? '');
        const idx = Math.max(1, Math.trunc(Number(args[1]) || 1));
        const cnt = Math.max(0, Math.trunc(Number(args[2]) || 0));
        return str.slice(idx - 1, idx - 1 + cnt);
      }
      case 'pos': {
        const sub = String(args[0] ?? '');
        const str = String(args[1] ?? '');
        const found = str.indexOf(sub);
        return found === -1 ? 0 : found + 1;
      }
      case 'sametext':
        return String(args[0] ?? '').toLowerCase() === String(args[1] ?? '').toLowerCase();
      case 'abs':
        return Math.abs(Number(args[0]) || 0);
      case 'round':
        return Math.round(Number(args[0]) || 0);
      case 'trunc':
        return Math.trunc(Number(args[0]) || 0);
      case 'sqr': {
        const n = Number(args[0]) || 0;
        return n * n;
      }
      case 'sqrt': {
        const n = Number(args[0]) || 0;
        if (n < 0) throw new PascalError('Sqrt de número negativo', line, col);
        return Math.sqrt(n);
      }
      case 'random':
        return args.length > 0
          ? Math.floor(Math.random() * Math.max(1, Math.trunc(Number(args[0]) || 1)))
          : Math.random();
      case 'now':
      case 'timetostr':
      case 'datetimetostr':
        return new Date().toLocaleTimeString('pt-BR');
      default:
        throw new PascalError(`função ou procedimento '${nameLower}' não reconhecido`, line, col);
    }
  };

  const invokeMemberCall = (
    chain: string[],
    rawArgs: Expr[],
    line: number,
    col: number
  ): PascalVal => {
    const objName = chain[0];
    const rest = chain.slice(1).join('.').toLowerCase();
    const comp = findComp(objName);
    const args = rawArgs.map(evalExpr);

    if (!comp) {
      throw new PascalError(`componente '${objName}' não encontrado`, line, col);
    }

    if (rest === 'items.add') {
      comp.items = [...(comp.items ?? []), String(args[0] ?? '')];
      return (comp.items.length - 1);
    }
    if (rest === 'items.clear') {
      comp.items = [];
      comp.itemIndex = -1;
      return null;
    }
    if (rest === 'items.delete') {
      const idx = Math.trunc(Number(args[0]) ?? -1);
      if (comp.items && idx >= 0 && idx < comp.items.length) {
        comp.items.splice(idx, 1);
      }
      return null;
    }
    if (rest === 'lines.add') {
      comp.lines = [...(comp.lines ?? []), String(args[0] ?? '')];
      return (comp.lines.length - 1);
    }
    if (rest === 'lines.clear') {
      comp.lines = [];
      return null;
    }
    if (rest === 'sql.add') {
      comp.sql = [...(comp.sql ?? []), String(args[0] ?? '')];
      return (comp.sql.length - 1);
    }
    if (rest === 'sql.clear') {
      comp.sql = [];
      return null;
    }
    if (rest === 'open' || rest === 'dataset.open') {
      if (rest === 'dataset.open' && comp.dataSet) {
        const linked = findComp(comp.dataSet);
        if (linked) linked.active = true;
      } else if (comp.type === 'TIBDatabase' || comp.type === 'TSQLConnection') {
        comp.connected = true;
      } else comp.active = true;
      return null;
    }
    if (rest === 'close' || rest === 'dataset.close') {
      if (rest === 'dataset.close' && comp.dataSet) {
        const linked = findComp(comp.dataSet);
        if (linked) linked.active = false;
      } else if (comp.type === 'TIBDatabase' || comp.type === 'TSQLConnection') {
        comp.connected = false;
      } else comp.active = false;
      return null;
    }
    if (rest === 'execsql' || rest === 'execproc' || rest === 'starttransaction') {
      comp.active = true;
      return null;
    }
    if (rest === 'commit' || rest === 'rollback') {
      comp.active = false;
      return null;
    }
    if (rest === 'clear') {
      if (
        comp.type === 'TEdit' ||
        comp.type === 'TComboBox' ||
        comp.type === 'TDBEdit' ||
        comp.type === 'TDBComboBox' ||
        comp.type === 'TDBLookupComboBox'
      ) {
        comp.text = '';
      }
      if (comp.type === 'TMemo' || comp.type === 'TDBMemo') comp.lines = [];
      if (comp.type === 'TListBox' || comp.type === 'TDBListBox') {
        comp.items = [];
        comp.itemIndex = -1;
      }
      return null;
    }
    if (rest === 'setfocus') {
      return null;
    }

    throw new PascalError(`método '${chain.join('.')}' não suportado`, line, col);
  };

  const evalExpr = (expr: Expr): PascalVal => {
    bumpStep(expr.line, expr.col);

    switch (expr.kind) {
      case 'literal':
        return expr.value;

      case 'array':
        return expr.items.map(evalExpr);

      case 'ident': {
        const lower = expr.name.toLowerCase();
        if (lower in vars) return vars[lower];
        if (lower === 'clred') return '#DC2626';
        if (lower === 'clblue') return '#2563EB';
        if (lower === 'clgreen') return '#15803D';
        if (lower === 'clnavy') return '#1E3A8A';
        if (lower === 'clbtnface') return '#D4D0C8';
        if (lower === 'clwhite' || lower === 'clwindow') return '#FFFFFF';
        if (lower === 'clyellow') return '#EAB308';
        if (lower === 'now') return new Date().toLocaleTimeString('pt-BR');
        if (lower === 'close') {
          shouldClose = true;
          return null;
        }
        // Permite referência sem parênteses a componente (ex: Sender)
        const comp = findComp(expr.name);
        if (comp) return comp.name;
        throw new PascalError(`identificador '${expr.name}' não declarado`, expr.line, expr.col);
      }

      case 'unary': {
        const v = evalExpr(expr.expr);
        if (expr.op === 'not') return !v;
        if (expr.op === '-') return -(Number(v) || 0);
        return +(Number(v) || 0);
      }

      case 'binary': {
        const l = evalExpr(expr.left);
        const r = evalExpr(expr.right);
        switch (expr.op) {
          case '+':
            if (typeof l === 'string' || typeof r === 'string') {
              return String(l ?? '') + String(r ?? '');
            }
            return Number(l) + Number(r);
          case '-':
            return Number(l) - Number(r);
          case '*':
            return Number(l) * Number(r);
          case '/': {
            const divisor = Number(r);
            if (divisor === 0) throw new PascalError('Divisão por zero', expr.line, expr.col);
            return Number(l) / divisor;
          }
          case 'div': {
            const divisor = Math.trunc(Number(r));
            if (divisor === 0) throw new PascalError('Divisão por zero', expr.line, expr.col);
            return Math.trunc(Number(l) / divisor);
          }
          case 'mod': {
            const divisor = Math.trunc(Number(r));
            if (divisor === 0) throw new PascalError('Divisão por zero', expr.line, expr.col);
            return Math.trunc(Number(l)) % divisor;
          }
          case 'and':
            return Boolean(l) && Boolean(r);
          case 'or':
            return Boolean(l) || Boolean(r);
          case 'xor':
            return Boolean(l) !== Boolean(r);
          case '=':
            return l == r;
          case '<>':
            return l != r;
          case '<':
            return Number(l) < Number(r);
          case '>':
            return Number(l) > Number(r);
          case '<=':
            return Number(l) <= Number(r);
          case '>=':
            return Number(l) >= Number(r);
          default:
            throw new PascalError(`operador '${expr.op}' não suportado`, expr.line, expr.col);
        }
      }

      case 'member': {
        const chain = resolveMemberChain(expr);
        if (!chain) {
          throw new PascalError('acesso de propriedade inválido', expr.line, expr.col);
        }
        const propLower = chain.slice(1).join('.').toLowerCase();
        // Métodos chamados sem parênteses como comando ou expressão (ex: Edit1.Clear, IBQuery1.Open)
        if (
          [
            'open',
            'close',
            'dataset.open',
            'dataset.close',
            'execsql',
            'execproc',
            'starttransaction',
            'commit',
            'rollback',
            'clear',
            'setfocus',
            'items.clear',
            'lines.clear',
            'sql.clear',
          ].includes(propLower)
        ) {
          return invokeMemberCall(chain, [], expr.line, expr.col);
        }
        return getProp(chain[0], chain.slice(1).join('.'));
      }

      case 'index': {
        const chain = resolveMemberChain(expr.target);
        const idx = Math.trunc(Number(evalExpr(expr.index)));
        if (chain && chain.length === 2) {
          const comp = findComp(chain[0]);
          const propLower = chain[1].toLowerCase();
          const list =
            propLower === 'items'
              ? comp?.items
              : propLower === 'lines'
              ? comp?.lines
              : propLower === 'sql'
              ? comp?.sql
              : undefined;
          return list?.[idx] ?? '';
        }
        const targetVal = evalExpr(expr.target);
        if (Array.isArray(targetVal)) return targetVal[idx] ?? null;
        if (typeof targetVal === 'string') return targetVal[idx - 1] ?? '';
        return '';
      }

      case 'call': {
        if (expr.callee.kind === 'ident') {
          return invokeBuiltin(expr.callee.name.toLowerCase(), expr.args, expr.line, expr.col);
        }
        const chain = resolveMemberChain(expr.callee);
        if (chain && chain.length >= 2) {
          return invokeMemberCall(chain, expr.args, expr.line, expr.col);
        }
        throw new PascalError('chamada de função inválida', expr.line, expr.col);
      }
    }
  };

  const execStmtList = (stmts: Stmt[]): ControlSignal | null => {
    for (const s of stmts) {
      const sig = execStmt(s);
      if (sig) return sig;
    }
    return null;
  };

  const execStmt = (stmt: Stmt): ControlSignal | null => {
    bumpStep(stmt.line, stmt.col);

    switch (stmt.kind) {
      case 'empty':
        return null;

      case 'block':
        return execStmtList(stmt.stmts);

      case 'exit':
        return new ControlSignal('exit');

      case 'break':
        return new ControlSignal('break');

      case 'continue':
        return new ControlSignal('continue');

      case 'assign': {
        const val = evalExpr(stmt.value);
        if (stmt.target.kind === 'ident') {
          vars[stmt.target.name.toLowerCase()] = val;
          return null;
        }
        const chain = resolveMemberChain(stmt.target);
        if (chain && chain.length >= 2) {
          setProp(chain[0], chain.slice(1).join('.'), val);
          return null;
        }
        throw new PascalError('alvo de atribuição inválido', stmt.line, stmt.col);
      }

      case 'exprStmt': {
        if (stmt.expr.kind === 'ident') {
          const lower = stmt.expr.name.toLowerCase();
          if (lower === 'close') {
            shouldClose = true;
            return null;
          }
          if (lower === 'exit') return new ControlSignal('exit');
          if (lower === 'break') return new ControlSignal('break');
          if (lower === 'continue') return new ControlSignal('continue');
        }
        evalExpr(stmt.expr);
        return null;
      }

      case 'if': {
        const cond = Boolean(evalExpr(stmt.cond));
        if (cond) return execStmt(stmt.thenBranch);
        if (stmt.elseBranch) return execStmt(stmt.elseBranch);
        return null;
      }

      case 'for': {
        const key = stmt.varName.toLowerCase();
        const startVal = Math.trunc(Number(evalExpr(stmt.start)));
        const endVal = Math.trunc(Number(evalExpr(stmt.end)));
        const step = stmt.downto ? -1 : 1;

        for (
          let cur = startVal;
          stmt.downto ? cur >= endVal : cur <= endVal;
          cur += step
        ) {
          bumpStep(stmt.line, stmt.col);
          vars[key] = cur;
          const sig = execStmt(stmt.body);
          if (sig?.kind === 'exit') return sig;
          if (sig?.kind === 'break') break;
          // 'continue' apenas avança para a próxima iteração
        }
        return null;
      }

      case 'while': {
        while (Boolean(evalExpr(stmt.cond))) {
          bumpStep(stmt.line, stmt.col);
          const sig = execStmt(stmt.body);
          if (sig?.kind === 'exit') return sig;
          if (sig?.kind === 'break') break;
        }
        return null;
      }

      case 'repeat': {
        do {
          bumpStep(stmt.line, stmt.col);
          const sig = execStmtList(stmt.stmts);
          if (sig?.kind === 'exit') return sig;
          if (sig?.kind === 'break') break;
          if (sig?.kind === 'continue') {
            if (Boolean(evalExpr(stmt.until))) break;
            continue;
          }
        } while (!Boolean(evalExpr(stmt.until)));
        return null;
      }

      case 'case': {
        const val = evalExpr(stmt.expr);
        for (const branch of stmt.branches) {
          let matched = false;
          for (const lbl of branch.labels) {
            const fromVal = evalExpr(lbl.from);
            if (lbl.to) {
              const toVal = evalExpr(lbl.to);
              if (Number(val) >= Number(fromVal) && Number(val) <= Number(toVal)) {
                matched = true;
                break;
              }
            } else if (val == fromVal) {
              matched = true;
              break;
            }
          }
          if (matched) {
            return execStmt(branch.body);
          }
        }
        if (stmt.elseStmts) {
          return execStmtList(stmt.elseStmts);
        }
        return null;
      }

      case 'try': {
        if (stmt.handlerKind === 'except') {
          try {
            return execStmtList(stmt.tryStmts);
          } catch (err) {
            // Não engole o limite de laço infinito
            if (
              err instanceof PascalError &&
              err.message.includes('possível laço infinito')
            ) {
              throw err;
            }
            return execStmtList(stmt.handlerStmts);
          }
        } else {
          let trySignal: ControlSignal | null = null;
          let tryError: unknown = null;
          try {
            trySignal = execStmtList(stmt.tryStmts);
          } catch (err) {
            tryError = err;
          }
          const finSig = execStmtList(stmt.handlerStmts);
          if (finSig) return finSig;
          if (tryError) throw tryError;
          return trySignal;
        }
      }
    }
  };

  try {
    const sig = execStmtList(proc.body);
    if (sig?.kind === 'break' || sig?.kind === 'continue') {
      throw new PascalError(
        `'${sig.kind}' utilizado fora de um laço`,
        proc.body[0]?.line ?? 1,
        proc.body[0]?.col ?? 1
      );
    }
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
