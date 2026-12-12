import { PascalError, type Token } from './lexer';

export type Expr =
  | { kind: 'literal'; value: string | number | boolean | null; line: number; col: number }
  | { kind: 'ident'; name: string; line: number; col: number }
  | { kind: 'array'; items: Expr[]; line: number; col: number }
  | { kind: 'unary'; op: 'not' | '-' | '+'; expr: Expr; line: number; col: number }
  | { kind: 'binary'; op: string; left: Expr; right: Expr; line: number; col: number }
  | { kind: 'member'; target: Expr; prop: string; line: number; col: number }
  | { kind: 'index'; target: Expr; index: Expr; line: number; col: number }
  | { kind: 'call'; callee: Expr; args: Expr[]; line: number; col: number };

export interface CaseLabel {
  from: Expr;
  to?: Expr;
}

export interface CaseBranch {
  labels: CaseLabel[];
  body: Stmt;
}

export type Stmt =
  | { kind: 'empty'; line: number; col: number }
  | { kind: 'block'; stmts: Stmt[]; line: number; col: number }
  | { kind: 'assign'; target: Expr; value: Expr; line: number; col: number }
  | { kind: 'exprStmt'; expr: Expr; line: number; col: number }
  | { kind: 'if'; cond: Expr; thenBranch: Stmt; elseBranch?: Stmt; line: number; col: number }
  | {
      kind: 'for';
      varName: string;
      start: Expr;
      end: Expr;
      downto: boolean;
      body: Stmt;
      line: number;
      col: number;
    }
  | { kind: 'while'; cond: Expr; body: Stmt; line: number; col: number }
  | { kind: 'repeat'; stmts: Stmt[]; until: Expr; line: number; col: number }
  | {
      kind: 'case';
      expr: Expr;
      branches: CaseBranch[];
      elseStmts?: Stmt[];
      line: number;
      col: number;
    }
  | {
      kind: 'try';
      tryStmts: Stmt[];
      handlerKind: 'except' | 'finally';
      handlerStmts: Stmt[];
      line: number;
      col: number;
    }
  | { kind: 'exit'; line: number; col: number }
  | { kind: 'break'; line: number; col: number }
  | { kind: 'continue'; line: number; col: number };

export interface ParsedProcedure {
  name: string;
  localVars: string[];
  body: Stmt[];
}

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[], startIndex = 0) {
    this.tokens = tokens;
    this.pos = startIndex;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private consume(): Token {
    const t = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos++;
    return t;
  }

  private match(lowerOrValue: string, kind?: Token['kind']): boolean {
    const t = this.peek();
    if (t.lower === lowerOrValue && (!kind || t.kind === kind)) {
      this.consume();
      return true;
    }
    return false;
  }

  private expect(lowerOrValue: string, message?: string): Token {
    const t = this.peek();
    if (t.lower !== lowerOrValue) {
      throw new PascalError(
        message ?? `esperado '${lowerOrValue}', encontrado '${t.value || 'fim do arquivo'}'`,
        t.line,
        t.col
      );
    }
    return this.consume();
  }

  parseProcedureBody(): { localVars: string[]; body: Stmt[] } {
    const localVars: string[] = [];

    // Bloco opcional de variáveis locais antes do begin
    if (this.match('var', 'keyword')) {
      while (this.peek().kind !== 'eof' && this.peek().lower !== 'begin') {
        const names: string[] = [];
        const first = this.peek();
        if (first.kind !== 'ident') {
          throw new PascalError(
            `esperado identificador de variável em 'var', encontrado '${first.value}'`,
            first.line,
            first.col
          );
        }
        names.push(this.consume().value);
        while (this.match(',')) {
          const nxt = this.peek();
          if (nxt.kind !== 'ident') {
            throw new PascalError(
              `esperado identificador após ',' em 'var', encontrado '${nxt.value}'`,
              nxt.line,
              nxt.col
            );
          }
          names.push(this.consume().value);
        }
        this.expect(':', "esperado ':' após declaração de variável");
        // Consome o tipo (ex.: Integer, String, array[0..9] of Integer) até ';'
        while (this.peek().kind !== 'eof' && this.peek().value !== ';') {
          this.consume();
        }
        this.expect(';', "esperado ';' após tipo da variável");
        localVars.push(...names);
      }
    }

    this.expect('begin', "esperado 'begin' para iniciar o corpo da procedure");
    const body = this.parseStatementList(['end']);
    this.expect('end', "esperado 'end' para fechar a procedure");
    this.match(';');

    return { localVars, body };
  }

  private parseStatementList(stopWords: string[]): Stmt[] {
    const list: Stmt[] = [];
    const stops = new Set(stopWords);

    while (this.peek().kind !== 'eof' && !stops.has(this.peek().lower)) {
      if (this.match(';')) {
        continue;
      }
      const stmt = this.parseStatement();
      list.push(stmt);
      // Em Pascal, ';' separa comandos dentro de blocos, mas é opcional antes de end/else/until/except/finally
      if (this.peek().value === ';') {
        this.consume();
      } else if (!stops.has(this.peek().lower) && this.peek().lower !== 'else') {
        const t = this.peek();
        throw new PascalError(
          `esperado ';' ou '${stopWords[0]}', encontrado '${t.value || 'fim do arquivo'}'`,
          t.line,
          t.col
        );
      }
    }
    return list;
  }

  private parseStatement(): Stmt {
    const t = this.peek();

    if (t.kind === 'keyword') {
      switch (t.lower) {
        case 'begin':
          return this.parseBlock();
        case 'if':
          return this.parseIf();
        case 'for':
          return this.parseFor();
        case 'while':
          return this.parseWhile();
        case 'repeat':
          return this.parseRepeat();
        case 'case':
          return this.parseCase();
        case 'try':
          return this.parseTry();
        case 'exit':
          this.consume();
          return { kind: 'exit', line: t.line, col: t.col };
        case 'break':
          this.consume();
          return { kind: 'break', line: t.line, col: t.col };
        case 'continue':
          this.consume();
          return { kind: 'continue', line: t.line, col: t.col };
        default:
          throw new PascalError(`comando '${t.value}' não suportado`, t.line, t.col);
      }
    }

    if (t.value === ';') {
      return { kind: 'empty', line: t.line, col: t.col };
    }

    if (t.kind === 'ident') {
      if (t.lower === 'goto') {
        throw new PascalError(`comando 'goto' não suportado`, t.line, t.col);
      }
      const lhs = this.parsePostfix();
      if (this.match(':=')) {
        const rhs = this.parseExpr();
        return { kind: 'assign', target: lhs, value: rhs, line: t.line, col: t.col };
      }
      return { kind: 'exprStmt', expr: lhs, line: t.line, col: t.col };
    }

    throw new PascalError(`comando inválido '${t.value || 'fim do arquivo'}'`, t.line, t.col);
  }

  private parseBlock(): Stmt {
    const t = this.expect('begin');
    const stmts = this.parseStatementList(['end']);
    this.expect('end', "esperado 'end' para fechar bloco 'begin'");
    return { kind: 'block', stmts, line: t.line, col: t.col };
  }

  private parseIf(): Stmt {
    const t = this.expect('if');
    const cond = this.parseExpr();
    this.expect('then', "esperado 'then' após condição do 'if'");
    const thenBranch = this.parseStatement();
    let elseBranch: Stmt | undefined;
    // O 'else' sempre associa ao 'if' mais interno
    if (this.match('else', 'keyword')) {
      elseBranch = this.parseStatement();
    }
    return { kind: 'if', cond, thenBranch, elseBranch, line: t.line, col: t.col };
  }

  private parseFor(): Stmt {
    const t = this.expect('for');
    const varTok = this.peek();
    if (varTok.kind !== 'ident') {
      throw new PascalError(`esperado variável de controle após 'for'`, varTok.line, varTok.col);
    }
    this.consume();
    this.expect(':=', "esperado ':=' no laço 'for'");
    const start = this.parseExpr();
    let downto = false;
    if (this.match('to', 'keyword')) {
      downto = false;
    } else if (this.match('downto', 'keyword')) {
      downto = true;
    } else {
      const cur = this.peek();
      throw new PascalError(`esperado 'to' ou 'downto', encontrado '${cur.value}'`, cur.line, cur.col);
    }
    const end = this.parseExpr();
    this.expect('do', "esperado 'do' no laço 'for'");
    const body = this.parseStatement();
    return {
      kind: 'for',
      varName: varTok.value,
      start,
      end,
      downto,
      body,
      line: t.line,
      col: t.col,
    };
  }

  private parseWhile(): Stmt {
    const t = this.expect('while');
    const cond = this.parseExpr();
    this.expect('do', "esperado 'do' após condição do 'while'");
    const body = this.parseStatement();
    return { kind: 'while', cond, body, line: t.line, col: t.col };
  }

  private parseRepeat(): Stmt {
    const t = this.expect('repeat');
    const stmts = this.parseStatementList(['until']);
    this.expect('until', "esperado 'until' para fechar bloco 'repeat'");
    const until = this.parseExpr();
    return { kind: 'repeat', stmts, until, line: t.line, col: t.col };
  }

  private parseCase(): Stmt {
    const t = this.expect('case');
    const expr = this.parseExpr();
    this.expect('of', "esperado 'of' após expressão do 'case'");

    const branches: CaseBranch[] = [];
    let elseStmts: Stmt[] | undefined;

    while (this.peek().kind !== 'eof' && this.peek().lower !== 'end' && this.peek().lower !== 'else') {
      if (this.match(';')) continue;
      const labels: CaseLabel[] = [];
      do {
        const from = this.parseExpr();
        let to: Expr | undefined;
        if (this.match('..')) {
          to = this.parseExpr();
        }
        labels.push({ from, to });
      } while (this.match(','));

      this.expect(':', "esperado ':' após rótulo do 'case'");
      const body = this.parseStatement();
      this.match(';');
      branches.push({ labels, body });
    }

    if (this.match('else', 'keyword')) {
      elseStmts = this.parseStatementList(['end']);
    }

    this.expect('end', "esperado 'end' para fechar 'case'");
    return { kind: 'case', expr, branches, elseStmts, line: t.line, col: t.col };
  }

  private parseTry(): Stmt {
    const t = this.expect('try');
    const tryStmts = this.parseStatementList(['except', 'finally']);
    let handlerKind: 'except' | 'finally';
    if (this.match('except', 'keyword')) {
      handlerKind = 'except';
    } else if (this.match('finally', 'keyword')) {
      handlerKind = 'finally';
    } else {
      const cur = this.peek();
      throw new PascalError(
        `esperado 'except' ou 'finally' após 'try', encontrado '${cur.value || 'fim do arquivo'}'`,
        cur.line,
        cur.col
      );
    }

    const handlerStmts: Stmt[] = [];
    while (this.peek().kind !== 'eof' && this.peek().lower !== 'end') {
      if (this.match(';')) continue;
      if (handlerKind === 'except' && this.match('on', 'keyword')) {
        // Suporte a 'on E: Exception do Stmt'
        if (this.peek().kind === 'ident') this.consume();
        if (this.match(':') && this.peek().kind === 'ident') this.consume();
        this.expect('do', "esperado 'do' após cláusula 'on'");
        handlerStmts.push(this.parseStatement());
        this.match(';');
      } else {
        const list = this.parseStatementList(['end']);
        handlerStmts.push(...list);
        break;
      }
    }

    this.expect('end', "esperado 'end' para fechar bloco 'try'");
    return { kind: 'try', tryStmts, handlerKind, handlerStmts, line: t.line, col: t.col };
  }

  // Precedência Object Pascal:
  // 1. Relacional: = <> < > <= >=
  // 2. Aditivo: + - or xor
  // 3. Multiplicativo: * / div mod and
  // 4. Unário: not + -
  // 5. Primário / Postfix: . [] ()

  private parseExpr(): Expr {
    return this.parseComparison();
  }

  private parseComparison(): Expr {
    let left = this.parseAdditive();
    while (
      this.peek().kind === 'op' &&
      ['=', '<>', '<', '>', '<=', '>='].includes(this.peek().lower)
    ) {
      const op = this.consume();
      const right = this.parseAdditive();
      left = { kind: 'binary', op: op.lower, left, right, line: op.line, col: op.col };
    }
    return left;
  }

  private parseAdditive(): Expr {
    let left = this.parseMultiplicative();
    while (
      (this.peek().kind === 'op' && (this.peek().lower === '+' || this.peek().lower === '-')) ||
      (this.peek().kind === 'keyword' && (this.peek().lower === 'or' || this.peek().lower === 'xor'))
    ) {
      const op = this.consume();
      const right = this.parseMultiplicative();
      left = { kind: 'binary', op: op.lower, left, right, line: op.line, col: op.col };
    }
    return left;
  }

  private parseMultiplicative(): Expr {
    let left = this.parseUnary();
    while (
      (this.peek().kind === 'op' && (this.peek().lower === '*' || this.peek().lower === '/')) ||
      (this.peek().kind === 'keyword' &&
        (this.peek().lower === 'div' || this.peek().lower === 'mod' || this.peek().lower === 'and'))
    ) {
      const op = this.consume();
      const right = this.parseUnary();
      left = { kind: 'binary', op: op.lower, left, right, line: op.line, col: op.col };
    }
    return left;
  }

  private parseUnary(): Expr {
    const t = this.peek();
    if (
      (t.kind === 'keyword' && t.lower === 'not') ||
      (t.kind === 'op' && (t.lower === '-' || t.lower === '+'))
    ) {
      this.consume();
      const expr = this.parseUnary();
      return { kind: 'unary', op: t.lower as 'not' | '-' | '+', expr, line: t.line, col: t.col };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (true) {
      const t = this.peek();
      if (t.value === '.') {
        this.consume();
        const propTok = this.peek();
        if (propTok.kind !== 'ident') {
          throw new PascalError(`esperado nome de propriedade após '.'`, propTok.line, propTok.col);
        }
        this.consume();
        expr = { kind: 'member', target: expr, prop: propTok.value, line: t.line, col: t.col };
      } else if (t.value === '[') {
        this.consume();
        const index = this.parseExpr();
        this.expect(']', "esperado ']'");
        expr = { kind: 'index', target: expr, index, line: t.line, col: t.col };
      } else if (t.value === '(') {
        this.consume();
        const args: Expr[] = [];
        if (this.peek().value !== ')') {
          do {
            args.push(this.parseExpr());
          } while (this.match(','));
        }
        this.expect(')', "esperado ')' após argumentos");
        expr = { kind: 'call', callee: expr, args, line: t.line, col: t.col };
      } else {
        break;
      }
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const t = this.peek();

    if (t.kind === 'number') {
      this.consume();
      return { kind: 'literal', value: t.numValue ?? 0, line: t.line, col: t.col };
    }
    if (t.kind === 'string') {
      this.consume();
      return { kind: 'literal', value: t.value, line: t.line, col: t.col };
    }
    if (t.kind === 'keyword' && t.lower === 'true') {
      this.consume();
      return { kind: 'literal', value: true, line: t.line, col: t.col };
    }
    if (t.kind === 'keyword' && t.lower === 'false') {
      this.consume();
      return { kind: 'literal', value: false, line: t.line, col: t.col };
    }
    if (t.kind === 'keyword' && t.lower === 'nil') {
      this.consume();
      return { kind: 'literal', value: null, line: t.line, col: t.col };
    }
    if (t.kind === 'ident') {
      this.consume();
      return { kind: 'ident', name: t.value, line: t.line, col: t.col };
    }
    if (t.value === '(') {
      this.consume();
      const inner = this.parseExpr();
      this.expect(')', "esperado ')'");
      return inner;
    }
    if (t.value === '[') {
      this.consume();
      const items: Expr[] = [];
      if (this.peek().value !== ']') {
        do {
          items.push(this.parseExpr());
        } while (this.match(','));
      }
      this.expect(']', "esperado ']'");
      return { kind: 'array', items, line: t.line, col: t.col };
    }

    throw new PascalError(
      `expressão inesperada próxima a '${t.value || 'fim do arquivo'}'`,
      t.line,
      t.col
    );
  }
}

export function findAndParseProcedure(tokens: Token[], procName: string): ParsedProcedure | null {
  const targetLower = procName.toLowerCase();

  // Preferir localizar na seção implementation se existir no arquivo
  let searchStart = 0;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].kind === 'keyword' && tokens[i].lower === 'implementation') {
      searchStart = i + 1;
      break;
    }
  }

  const scanFrom = (startIdx: number): ParsedProcedure | null => {
    for (let i = startIdx; i < tokens.length; i++) {
      if (tokens[i].kind === 'keyword' && tokens[i].lower === 'procedure') {
        let j = i + 1;
        // Aceita procedure TForm1.Foo(...) ou procedure Foo(...)
        if (
          tokens[j]?.kind === 'ident' &&
          tokens[j + 1]?.value === '.' &&
          tokens[j + 2]?.kind === 'ident'
        ) {
          j += 2;
        }
        const nameTok = tokens[j];
        if (!nameTok || nameTok.kind !== 'ident' || nameTok.lower !== targetLower) {
          continue;
        }
        j++;
        // Parâmetros opcionais (...)
        if (tokens[j]?.value === '(') {
          let depth = 1;
          j++;
          while (j < tokens.length && depth > 0) {
            if (tokens[j].value === '(') depth++;
            else if (tokens[j].value === ')') depth--;
            j++;
          }
        }
        if (tokens[j]?.value !== ';') {
          continue;
        }
        j++; // pula ';'

        // Verifica se é implementação real (tem var ou begin antes de outro cabeçalho de seção)
        if (tokens[j]?.lower === 'var' || tokens[j]?.lower === 'begin') {
          const parser = new Parser(tokens, j);
          const { localVars, body } = parser.parseProcedureBody();
          return { name: nameTok.value, localVars, body };
        }
      }
    }
    return null;
  };

  return scanFrom(searchStart) ?? (searchStart > 0 ? scanFrom(0) : null);
}
