export interface LocalInterBaseConfig {
  enabled: boolean;
  host: string;
  port: number;
  database: string;
  user: string;
  /** Mantida apenas em memória na sessão (nunca gravada em localStorage). */
  password: string;
}

export interface ServerInterBaseStatus {
  hasEnvDatabase: boolean;
  hasEnvPassword: boolean;
  envHost: string;
  envPort: number;
  envUser: string;
  envDatabaseHint: string;
  isLocalHost: boolean;
}

export interface ClienteRegistro {
  codigo: number;
  nome: string;
  cidade: string;
}

export const DEFAULT_LOCAL_INTERBASE_CONFIG: LocalInterBaseConfig = {
  enabled: false,
  host: '127.0.0.1',
  port: 3050,
  database: 'C:\\Dados\\EMPRESA.GDB',
  user: 'SYSDBA',
  password: '',
};

export const LOCAL_IB_PREFS_STORAGE_KEY = 'delphi7_rea_local_ib_prefs_v1';

export function loadSavedLocalInterBasePrefs(): Partial<LocalInterBaseConfig> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_IB_PREFS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      enabled: Boolean(parsed.enabled),
      host: parsed.host === 'localhost' ? 'localhost' : '127.0.0.1',
      port: typeof parsed.port === 'number' && parsed.port > 0 && parsed.port <= 65535 ? parsed.port : 3050,
      database: typeof parsed.database === 'string' ? parsed.database : undefined,
      user: typeof parsed.user === 'string' ? parsed.user : 'SYSDBA',
    };
  } catch {
    return null;
  }
}

export function saveLocalInterBasePrefs(config: LocalInterBaseConfig): void {
  if (typeof window === 'undefined') return;
  try {
    // Nunca grava a senha em localStorage
    const safePayload = {
      enabled: config.enabled,
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
    };
    window.localStorage.setItem(LOCAL_IB_PREFS_STORAGE_KEY, JSON.stringify(safePayload));
  } catch {
    // Ignora quota/privacidade
  }
}
