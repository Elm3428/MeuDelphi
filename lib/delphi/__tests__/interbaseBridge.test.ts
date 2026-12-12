import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  InterBaseValidationError,
  formatInterBaseError,
  isAllowedInterBaseHost,
  resolveInterBaseOptions,
  stripLocalServerPrefix,
} from '@/lib/server/interbaseBridge';

describe('interbaseBridge validation and formatting', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.INTERBASE_HOST;
    delete process.env.INTERBASE_PORT;
    delete process.env.INTERBASE_DATABASE;
    delete process.env.INTERBASE_USER;
    delete process.env.INTERBASE_PASSWORD;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('permite apenas hosts locais por padrão e bloqueia hosts remotos arbitrários', () => {
    expect(isAllowedInterBaseHost('127.0.0.1')).toBe(true);
    expect(isAllowedInterBaseHost('localhost')).toBe(true);
    expect(isAllowedInterBaseHost('::1')).toBe(true);
    expect(isAllowedInterBaseHost('169.254.169.254')).toBe(false);
    expect(isAllowedInterBaseHost('db.externo.exemplo.com')).toBe(false);

    expect(() =>
      resolveInterBaseOptions({
        host: '192.168.1.99',
        database: 'C:\\Dados\\EMPRESA.GDB',
        password: 'secret',
      })
    ).toThrow(InterBaseValidationError);
  });

  it('remove prefixo localhost: sem danificar letra de unidade Windows', () => {
    expect(stripLocalServerPrefix('localhost:C:\\Dados\\EMPRESA.GDB')).toBe(
      'C:\\Dados\\EMPRESA.GDB'
    );
    expect(stripLocalServerPrefix('127.0.0.1/3050:C:\\Dados\\EMPRESA.GDB')).toBe(
      'C:\\Dados\\EMPRESA.GDB'
    );
    expect(stripLocalServerPrefix('C:\\Dados\\EMPRESA.GDB')).toBe('C:\\Dados\\EMPRESA.GDB');
  });

  it('usa INTERBASE_DATABASE do ambiente quando o apelido Global é informado', () => {
    process.env.INTERBASE_DATABASE = 'C:\\Bancos\\GLOBAL.GDB';
    process.env.INTERBASE_PASSWORD = 'env-password';

    const resolved = resolveInterBaseOptions({
      host: '127.0.0.1',
      database: 'Global',
    });

    expect(resolved.database).toBe('C:\\Bancos\\GLOBAL.GDB');
    expect(resolved.password).toBe('env-password');
    expect(resolved.port).toBe(3050);
  });

  it('exige senha explícita ou via variável de ambiente sem senha padrão em código', () => {
    expect(() =>
      resolveInterBaseOptions({
        host: '127.0.0.1',
        database: 'C:\\Dados\\EMPRESA.GDB',
      })
    ).toThrow(InterBaseValidationError);
  });

  it('formata erros comuns do InterBase com orientações claras em português', () => {
    expect(formatInterBaseError(new Error('connect ECONNREFUSED 127.0.0.1:3050'))).toContain(
      'porta 3050'
    );
    expect(formatInterBaseError({ gdscode: 335544344, message: 'I/O error' }, 'Global')).toContain(
      'Properties'
    );
    expect(formatInterBaseError({ gdscode: 335544569, message: 'Table unknown' })).toContain(
      'Criar Tabela CLIENTES'
    );
  });
});
