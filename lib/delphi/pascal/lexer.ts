export type TokenKind =
  | 'ident'
  | 'number'
  | 'string'
  | 'keyword'
  | 'op'
  | 'punct'
  | 'eof';

export interface Token {
  kind: TokenKind;
  value: string;
  lower: string;
  numValue?: number;
  line: number;
  col: number;
}

export class PascalError extends Error {
  line: number;
  col: number;

  constructor(message: string, line: number, col: number) {
    super(line > 0 ? `Linha ${line}, coluna ${col}: ${message}` : message);
    this.name = 'PascalError';
    this.line = line;
    this.col = col;
  }
}

const KEYWORDS = new Set([
  'unit',
  'interface',
  'uses',
  'type',
  'class',
  'private',
  'public',
  'protected',
  'published',
  'implementation',
  'procedure',
  'function',
  'var',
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
  'on',
  'exit',
  'break',
  'continue',
  'not',
  'and',
  'or',
  'xor',
  'div',
  'mod',
  'true',
  'false',
  'nil',
  'goto',
  'with',
  'raise',
]);

export function tokenizePascal(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  let col = 1;

  const advance = (count = 1) => {
    for (let k = 0; k < count && i < source.length; k++) {
      if (source[i] === '\n') {
        line++;
        col = 1;
      } else {
        col++;
      }
      i++;
    }
  };

  while (i < source.length) {
    const ch = source[i];

    // Espaços em branco
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
      advance(1);
      continue;
    }

    // Comentário { ... }
    if (ch === '{') {
      const startLine = line;
      const startCol = col;
      advance(1);
      while (i < source.length && source[i] !== '}') {
        advance(1);
      }
      if (i >= source.length) {
        throw new PascalError('comentário "{" não fechado', startLine, startCol);
      }
      advance(1);
      continue;
    }

    // Comentário (* ... *)
    if (ch === '(' && source[i + 1] === '*') {
      const startLine = line;
      const startCol = col;
      advance(2);
      while (i < source.length && !(source[i] === '*' && source[i + 1] === ')')) {
        advance(1);
      }
      if (i >= source.length) {
        throw new PascalError('comentário "(*" não fechado', startLine, startCol);
      }
      advance(2);
      continue;
    }

    // Comentário de linha // ...
    if (ch === '/' && source[i + 1] === '/') {
      while (i < source.length && source[i] !== '\n') {
        advance(1);
      }
      continue;
    }

    // Literal de string '...' ou sequência #nn (ex.: 'Linha'#13#10'Fim')
    if (ch === "'" || ch === '#') {
      const startLine = line;
      const startCol = col;
      let strVal = '';
      while (i < source.length && (source[i] === "'" || source[i] === '#')) {
        if (source[i] === "'") {
          advance(1);
          let closed = false;
          while (i < source.length) {
            if (source[i] === "'") {
              if (source[i + 1] === "'") {
                strVal += "'";
                advance(2);
              } else {
                advance(1);
                closed = true;
                break;
              }
            } else if (source[i] === '\n' || source[i] === '\r') {
              throw new PascalError('string literal não fechada na linha', startLine, startCol);
            } else {
              strVal += source[i];
              advance(1);
            }
          }
          if (!closed) {
            throw new PascalError('string literal não fechada', startLine, startCol);
          }
        } else {
          // #nn ou #$hh
          advance(1);
          if (source[i] === '$') {
            advance(1);
            let hex = '';
            while (i < source.length && /[0-9a-fA-F]/.test(source[i])) {
              hex += source[i];
              advance(1);
            }
            if (!hex) {
              throw new PascalError('código de caractere hexadecimal inválido após "#$"', startLine, startCol);
            }
            strVal += String.fromCharCode(parseInt(hex, 16));
          } else {
            let dec = '';
            while (i < source.length && /[0-9]/.test(source[i])) {
              dec += source[i];
              advance(1);
            }
            if (!dec) {
              throw new PascalError('código de caractere inválido após "#"', startLine, startCol);
            }
            strVal += String.fromCharCode(parseInt(dec, 10));
          }
        }
      }
      tokens.push({
        kind: 'string',
        value: strVal,
        lower: strVal.toLowerCase(),
        line: startLine,
        col: startCol,
      });
      continue;
    }

    // Hexadecimal $FF
    if (ch === '$') {
      const startLine = line;
      const startCol = col;
      advance(1);
      let hex = '';
      while (i < source.length && /[0-9a-fA-F]/.test(source[i])) {
        hex += source[i];
        advance(1);
      }
      if (!hex) {
        throw new PascalError('literal hexadecimal inválido após "$"', startLine, startCol);
      }
      tokens.push({
        kind: 'number',
        value: '$' + hex,
        lower: '$' + hex.toLowerCase(),
        numValue: parseInt(hex, 16),
        line: startLine,
        col: startCol,
      });
      continue;
    }

    // Números inteiros ou reais
    if (/[0-9]/.test(ch)) {
      const startLine = line;
      const startCol = col;
      let raw = '';
      while (i < source.length && /[0-9]/.test(source[i])) {
        raw += source[i];
        advance(1);
      }
      // Ponto decimal (mas não '..' de range do case)
      if (source[i] === '.' && source[i + 1] !== '.' && /[0-9]/.test(source[i + 1] ?? '')) {
        raw += '.';
        advance(1);
        while (i < source.length && /[0-9]/.test(source[i])) {
          raw += source[i];
          advance(1);
        }
      }
      if ((source[i] === 'e' || source[i] === 'E') && /[0-9+-]/.test(source[i + 1] ?? '')) {
        raw += source[i];
        advance(1);
        if (source[i] === '+' || source[i] === '-') {
          raw += source[i];
          advance(1);
        }
        while (i < source.length && /[0-9]/.test(source[i])) {
          raw += source[i];
          advance(1);
        }
      }
      tokens.push({
        kind: 'number',
        value: raw,
        lower: raw,
        numValue: Number(raw),
        line: startLine,
        col: startCol,
      });
      continue;
    }

    // Identificadores e palavras-chave
    if (/[A-Za-z_]/.test(ch)) {
      const startLine = line;
      const startCol = col;
      let raw = '';
      while (i < source.length && /[A-Za-z0-9_]/.test(source[i])) {
        raw += source[i];
        advance(1);
      }
      const lower = raw.toLowerCase();
      tokens.push({
        kind: KEYWORDS.has(lower) ? 'keyword' : 'ident',
        value: raw,
        lower,
        line: startLine,
        col: startCol,
      });
      continue;
    }

    // Operadores compostos e pontuação
    const startLine = line;
    const startCol = col;
    const two = source.slice(i, i + 2);
    if (two === ':=' || two === '<>' || two === '<=' || two === '>=') {
      tokens.push({ kind: 'op', value: two, lower: two, line: startLine, col: startCol });
      advance(2);
      continue;
    }
    if (two === '..') {
      tokens.push({ kind: 'punct', value: '..', lower: '..', line: startLine, col: startCol });
      advance(2);
      continue;
    }

    if ('=<>+-*/'.includes(ch)) {
      tokens.push({ kind: 'op', value: ch, lower: ch, line: startLine, col: startCol });
      advance(1);
      continue;
    }

    if ('()[],.:;'.includes(ch)) {
      tokens.push({ kind: 'punct', value: ch, lower: ch, line: startLine, col: startCol });
      advance(1);
      continue;
    }

    throw new PascalError(`caractere inesperado '${ch}'`, startLine, startCol);
  }

  tokens.push({ kind: 'eof', value: '', lower: '', line, col });
  return tokens;
}
