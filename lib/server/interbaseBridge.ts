import Firebird from 'node-firebird';

export interface InterBaseConnectionInput {
  host?: string;
  port?: number;
  database?: string;
  user?: string;
  password?: string;
}

export interface ClienteRow {
  codigo: number;
  nome: string;
  cidade: string;
}

export interface InterBaseStatusInfo {
  hasEnvDatabase: boolean;
  hasEnvPassword: boolean;
  envHost: string;
  envPort: number;
  envUser: string;
  envDatabaseHint: string;
  isLocalHost: boolean;
}

export class InterBaseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InterBaseValidationError';
  }
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

export function isAllowedInterBaseHost(rawHost: string): boolean {
  const normalized = rawHost.trim().toLowerCase();
  if (!normalized) return false;
  if (LOOPBACK_HOSTS.has(normalized)) return true;
  const envHost = process.env.INTERBASE_HOST?.trim().toLowerCase();
  return Boolean(envHost && normalized === envHost);
}

/**
 * Normaliza entradas estilo Delphi IBX (ex.: "localhost:C:\Dados\EMPRESA.GDB"
 * ou "127.0.0.1/3050:C:\Dados\EMPRESA.GDB") sem remover a letra de unidade "C:\".
 */
export function stripLocalServerPrefix(rawDatabase: string): string {
  const trimmed = rawDatabase.trim();
  const match = trimmed.match(/^(?:localhost|127\.0\.0\.1|\[::1\]|::1)(?:\/\d+)?:\s*(.+)$/i);
  return match ? match[1].trim() : trimmed;
}

function maskDatabaseHint(dbPath: string): string {
  const trimmed = dbPath.trim();
  if (!trimmed) return '';
  const parts = trimmed.split(/[\\/]/);
  const file = parts[parts.length - 1] || trimmed;
  return parts.length > 1 ? `.../${file}` : file;
}

export function getServerInterBaseDefaults(): InterBaseStatusInfo {
  const envHost = process.env.INTERBASE_HOST?.trim() || '127.0.0.1';
  const parsedPort = Number(process.env.INTERBASE_PORT || 3050);
  const envPort = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 3050;
  const envUser = process.env.INTERBASE_USER?.trim() || 'SYSDBA';
  const envDb = process.env.INTERBASE_DATABASE?.trim() || '';
  const envPass = process.env.INTERBASE_PASSWORD || '';

  return {
    hasEnvDatabase: Boolean(envDb),
    hasEnvPassword: Boolean(envPass),
    envHost,
    envPort,
    envUser,
    envDatabaseHint: envDb ? maskDatabaseHint(envDb) : '',
    isLocalHost: LOOPBACK_HOSTS.has(envHost.toLowerCase()),
  };
}

export function resolveInterBaseOptions(input: InterBaseConnectionInput): {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
} {
  const host = (input.host ?? process.env.INTERBASE_HOST ?? '127.0.0.1').trim();
  if (!isAllowedInterBaseHost(host)) {
    throw new InterBaseValidationError(
      'Por segurança, este aplicativo aceita apenas conexões com o InterBase local (127.0.0.1 ou localhost).'
    );
  }

  const rawPort = input.port ?? (process.env.INTERBASE_PORT ? Number(process.env.INTERBASE_PORT) : 3050);
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new InterBaseValidationError('A porta TCP do InterBase deve ser um número entre 1 e 65535.');
  }

  const envDb = process.env.INTERBASE_DATABASE?.trim() || '';
  const cleanedInputDb = input.database ? stripLocalServerPrefix(input.database) : '';
  const isGlobalAliasOnly = cleanedInputDb.toLowerCase() === 'global';
  const database = isGlobalAliasOnly && envDb ? envDb : cleanedInputDb || envDb;

  if (!database) {
    throw new InterBaseValidationError(
      'Informe o caminho completo do arquivo .GDB no servidor local (ex.: C:\\Dados\\EMPRESA.GDB) ou configure INTERBASE_DATABASE no .env.local.'
    );
  }

  if (database.length > 500 || /[\r\n\0]/.test(database)) {
    throw new InterBaseValidationError('Caminho do banco de dados inválido.');
  }

  const user = (input.user ?? process.env.INTERBASE_USER ?? 'SYSDBA').trim();
  if (!user || user.length > 64 || /[\r\n\0]/.test(user)) {
    throw new InterBaseValidationError('Usuário do InterBase inválido.');
  }

  const password =
    typeof input.password === 'string' && input.password.length > 0
      ? input.password
      : process.env.INTERBASE_PASSWORD || '';

  if (!password) {
    throw new InterBaseValidationError(
      'Informe a senha do InterBase na configuração local ou defina INTERBASE_PASSWORD no arquivo .env.local.'
    );
  }

  if (password.length > 128 || /[\r\n\0]/.test(password)) {
    throw new InterBaseValidationError('Senha do InterBase inválida.');
  }

  return { host, port, database, user, password };
}

export function formatInterBaseError(err: unknown, databaseName?: string): string {
  if (err instanceof InterBaseValidationError) {
    return err.message;
  }

  const rawMsg =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message: unknown }).message)
      : String(err ?? 'Erro desconhecido');

  const gdsCode =
    typeof err === 'object' && err !== null && 'gdscode' in err
      ? Number((err as { gdscode: unknown }).gdscode)
      : undefined;

  const lower = rawMsg.toLowerCase();

  if (lower.includes('econnrefused') || lower.includes('connect etimedout')) {
    return 'Não foi possível conectar ao servidor InterBase na porta 3050. Verifique se o serviço do InterBase/Firebird está iniciado no Windows.';
  }

  if (gdsCode === 335544472 || lower.includes('user name and password are not defined')) {
    return 'Usuário ou senha do InterBase recusados pelo servidor local.';
  }

  if (
    gdsCode === 335544344 ||
    lower.includes('i/o error') ||
    lower.includes('error while trying to open file')
  ) {
    if (databaseName && databaseName.trim().toLowerCase() === 'global') {
      return 'O nome "Global" é apenas o apelido exibido no IBConsole. Clique com o botão direito em Global > Properties no IBConsole para copiar o caminho completo do arquivo .GDB (ex.: C:\\Dados\\EMPRESA.GDB).';
    }
    return `Arquivo de banco de dados não encontrado pelo servidor InterBase (${databaseName || 'caminho inválido'}). Confirme o caminho completo do .GDB no disco.`;
  }

  if (
    gdsCode === 335544569 ||
    lower.includes('table unknown') ||
    (lower.includes('clientes') && lower.includes('not defined'))
  ) {
    return 'A tabela CLIENTES ainda não existe nesse banco. Clique em "Criar Tabela CLIENTES" na configuração local antes de gravar.';
  }

  if (gdsCode === 335544665 || lower.includes('violation of primary or unique key')) {
    return 'Já existe um registro na tabela CLIENTES com esse Código. Informe outro código.';
  }

  return `Erro do InterBase: ${rawMsg}`;
}

async function withDatabase<T>(
  input: InterBaseConnectionInput,
  fn: (db: Firebird.Database, resolved: ReturnType<typeof resolveInterBaseOptions>) => Promise<T>
): Promise<T> {
  const resolved = resolveInterBaseOptions(input);
  const db = await new Promise<Firebird.Database>((resolve, reject) => {
    Firebird.attach(
      {
        host: resolved.host,
        port: resolved.port,
        database: resolved.database,
        user: resolved.user,
        password: resolved.password,
        lowercase_keys: false,
        wireCrypt: Firebird.WIRE_CRYPT_DISABLE,
      },
      (err, attached) => {
        if (err || !attached) {
          reject(err || new Error('Falha ao abrir conexão com o InterBase.'));
          return;
        }
        resolve(attached);
      }
    );
  });

  try {
    return await fn(db, resolved);
  } finally {
    await new Promise<void>((resolve) => {
      db.detach(() => resolve());
    });
  }
}

function queryDb(
  db: Firebird.Database,
  sql: string,
  params: (string | number)[]
): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve((rows as Record<string, unknown>[]) ?? []);
    });
  });
}

function runInTransaction<T>(
  db: Firebird.Database,
  fn: (tx: Firebird.Transaction) => Promise<T>
): Promise<T> {
  return new Promise((resolve, reject) => {
    db.transaction(Firebird.ISOLATION_READ_COMMITTED, async (txErr, tx) => {
      if (txErr || !tx) {
        reject(txErr || new Error('Falha ao iniciar transação no InterBase.'));
        return;
      }

      try {
        const result = await fn(tx);
        tx.commit((commitErr) => {
          if (commitErr) {
            reject(commitErr);
            return;
          }
          resolve(result);
        });
      } catch (err) {
        tx.rollback(() => reject(err));
      }
    });
  });
}

function queryTx(
  tx: Firebird.Transaction,
  sql: string,
  params: (string | number)[]
): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    tx.query(sql, params, (err, rows) => {
      if (err) {
        reject(err);
        return;
      }
      resolve((rows as Record<string, unknown>[]) ?? []);
    });
  });
}

function normalizeRow(raw: Record<string, unknown>): ClienteRow {
  const codigo = Number(raw.CODIGO ?? raw.codigo ?? 0);
  const nome = String(raw.NOME ?? raw.nome ?? '').trimEnd();
  const cidade = String(raw.CIDADE ?? raw.cidade ?? '').trimEnd();
  return { codigo, nome, cidade };
}

export async function testInterBaseConnection(input: InterBaseConnectionInput): Promise<{
  connected: true;
  host: string;
  port: number;
  database: string;
  clientesTableExists: boolean;
}> {
  return withDatabase(input, async (db, resolved) => {
    const rows = await queryDb(
      db,
      'SELECT COUNT(*) AS CNT FROM RDB$RELATIONS WHERE TRIM(RDB$RELATION_NAME) = ?',
      ['CLIENTES']
    );
    const cnt = Number(rows[0]?.CNT ?? rows[0]?.cnt ?? 0);
    return {
      connected: true,
      host: resolved.host,
      port: resolved.port,
      database: resolved.database,
      clientesTableExists: cnt > 0,
    };
  });
}

export async function ensureClientesTable(input: InterBaseConnectionInput): Promise<{
  created: boolean;
  alreadyExisted: boolean;
}> {
  return withDatabase(input, async (db) => {
    const check = await queryDb(
      db,
      'SELECT COUNT(*) AS CNT FROM RDB$RELATIONS WHERE TRIM(RDB$RELATION_NAME) = ?',
      ['CLIENTES']
    );
    const cnt = Number(check[0]?.CNT ?? check[0]?.cnt ?? 0);
    if (cnt > 0) {
      return { created: false, alreadyExisted: true };
    }

    await runInTransaction(db, async (tx) => {
      await queryTx(
        tx,
        'CREATE TABLE CLIENTES (CODIGO INTEGER NOT NULL PRIMARY KEY, NOME VARCHAR(100) NOT NULL, CIDADE VARCHAR(80))',
        []
      );
    });

    return { created: true, alreadyExisted: false };
  });
}

export async function listClientes(input: InterBaseConnectionInput): Promise<ClienteRow[]> {
  return withDatabase(input, async (db) => {
    return runInTransaction(db, async (tx) => {
      const rows = await queryTx(
        tx,
        'SELECT CODIGO, NOME, CIDADE FROM CLIENTES ORDER BY CODIGO',
        []
      );
      return rows.map(normalizeRow);
    });
  });
}

export async function insertCliente(
  input: InterBaseConnectionInput,
  cliente: { codigo: number; nome: string; cidade: string }
): Promise<{ inserted: ClienteRow; rows: ClienteRow[] }> {
  const codigo = Number(cliente.codigo);
  const nome = String(cliente.nome ?? '').trim();
  const cidade = String(cliente.cidade ?? '').trim();

  if (!Number.isInteger(codigo) || codigo <= 0) {
    throw new InterBaseValidationError('O Código deve ser um número inteiro maior que zero.');
  }
  if (!nome || nome.length > 100) {
    throw new InterBaseValidationError('Informe um Nome válido (1 a 100 caracteres).');
  }
  if (cidade.length > 80) {
    throw new InterBaseValidationError('A Cidade deve ter no máximo 80 caracteres.');
  }

  return withDatabase(input, async (db) => {
    return runInTransaction(db, async (tx) => {
      await queryTx(
        tx,
        'INSERT INTO CLIENTES (CODIGO, NOME, CIDADE) VALUES (?, ?, ?)',
        [codigo, nome, cidade]
      );
      const rows = await queryTx(
        tx,
        'SELECT CODIGO, NOME, CIDADE FROM CLIENTES ORDER BY CODIGO',
        []
      );
      return {
        inserted: { codigo, nome, cidade },
        rows: rows.map(normalizeRow),
      };
    });
  });
}
