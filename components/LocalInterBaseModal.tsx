'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Info,
  Loader2,
  RefreshCw,
  Server,
  Table2,
  X,
  AlertTriangle,
} from 'lucide-react';
import type {
  ClienteRegistro,
  LocalInterBaseConfig,
  ServerInterBaseStatus,
} from '@/lib/delphi/localInterbase';

interface LocalInterBaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: LocalInterBaseConfig;
  onChangeConfig: (next: LocalInterBaseConfig) => void;
  serverStatus: ServerInterBaseStatus | null;
  onSyncServerStatus: () => Promise<void>;
  onConnectionVerified?: (verified: boolean) => void;
}

export default function LocalInterBaseModal({
  isOpen,
  onClose,
  config,
  onChangeConfig,
  serverStatus,
  onSyncServerStatus,
  onConnectionVerified,
}: LocalInterBaseModalProps) {
  const [busyAction, setBusyAction] = useState<'test' | 'table' | 'list' | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [rows, setRows] = useState<ClienteRegistro[] | null>(null);

  useEffect(() => {
    if (isOpen) {
      void onSyncServerStatus();
    }
  }, [isOpen, onSyncServerStatus]);

  if (!isOpen) return null;

  const callApi = async (
    action: 'test' | 'ensure_table' | 'list_clientes'
  ): Promise<Record<string, unknown>> => {
    const res = await fetch('/api/interbase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        connection: {
          host: config.host,
          port: config.port,
          database: config.database,
          user: config.user,
          password: config.password,
        },
      }),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok || !data.ok) {
      throw new Error(String(data.error || 'Falha ao comunicar com o InterBase local.'));
    }
    return data;
  };

  const handleTest = async () => {
    setBusyAction('test');
    setFeedback(null);
    try {
      const data = await callApi('test');
      const hasTable = Boolean(data.clientesTableExists);
      onConnectionVerified?.(true);
      onChangeConfig({ ...config, enabled: true });
      setFeedback({
        kind: 'success',
        text: hasTable
          ? `Conectado em ${data.database}! A tabela CLIENTES já existe e está pronta para gravar.`
          : `Conectado em ${data.database}! A tabela CLIENTES ainda não foi criada — clique em "Criar Tabela CLIENTES".`,
      });
    } catch (err) {
      onConnectionVerified?.(false);
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao conectar ao InterBase local.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateTable = async () => {
    setBusyAction('table');
    setFeedback(null);
    try {
      const data = await callApi('ensure_table');
      onConnectionVerified?.(true);
      setFeedback({
        kind: 'success',
        text: data.created
          ? 'Tabela CLIENTES (CODIGO, NOME, CIDADE) criada e confirmada (COMMIT) no InterBase!'
          : 'A tabela CLIENTES já existe no banco de dados selecionado.',
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao criar a tabela CLIENTES.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleList = async () => {
    setBusyAction('list');
    setFeedback(null);
    try {
      const data = await callApi('list_clientes');
      const list = Array.isArray(data.rows) ? (data.rows as ClienteRegistro[]) : [];
      setRows(list);
      onConnectionVerified?.(true);
      setFeedback({
        kind: 'success',
        text: `Consulta executada no InterBase: ${list.length} registro(s) encontrado(s) na tabela CLIENTES.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erro ao consultar a tabela CLIENTES.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="local-ib-title"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-xl bg-ide-surface border border-ide-border-strong shadow-2xl rounded-[3px] flex flex-col max-h-[90vh] overflow-hidden text-ide-text">
        {/* Titlebar Win32 */}
        <div className="h-8 px-3 bg-gradient-to-r from-[#0A246A] to-[#2B5CB8] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Database className="w-4 h-4 shrink-0" />
            <h2 id="local-ib-title" className="text-xs font-bold truncate">
              Conexão Local InterBase (Windows / TCP 3050)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar configuração do InterBase Local"
            className="w-5 h-5 bg-[#D4D0C8] text-slate-900 win98-bevel-out flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Explicação clara sobre execução local */}
          <div className="p-3 rounded-[2px] bg-ide-elevated border border-ide-border flex items-start gap-2.5">
            <Info className="w-4 h-4 text-ide-blue shrink-0 mt-0.5" />
            <div className="space-y-1 text-ide-muted leading-relaxed">
              <p className="text-ide-text font-semibold">
                Como gravar de verdade no InterBase da sua máquina:
              </p>
              <p>
                1. Baixe/execute este projeto na sua máquina Windows usando o arquivo{' '}
                <code className="px-1 py-0.5 bg-ide-surface border border-ide-border font-mono text-[11px] text-ide-text">
                  iniciar-local.bat
                </code>{' '}
                (em{' '}
                <code className="px-1 py-0.5 bg-ide-surface border border-ide-border font-mono text-[11px] text-ide-text">
                  http://localhost:3000
                </code>
                ).
              </p>
              <p>
                2. No <strong>IBConsole</strong>, clique com o botão direito no banco{' '}
                <strong>Global</strong> &rarr; <strong>Properties</strong> e copie o campo{' '}
                <em>Filename</em> (ex.:{' '}
                <code className="font-mono text-[11px] text-ide-text">
                  C:\Dados\EMPRESA.GDB
                </code>
                ).
              </p>
            </div>
          </div>

          {/* Toggle modo real */}
          <label className="flex items-center justify-between gap-3 p-3 rounded-[2px] border border-ide-border bg-ide-elevated/60 cursor-pointer">
            <div>
              <div className="font-semibold text-ide-text flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-ide-accent" />
                <span>Usar InterBase Local real ao clicar Executar (F9)</span>
              </div>
              <p className="text-[11px] text-ide-muted mt-0.5">
                Quando ativo, <strong>Conectar</strong>, <strong>Gravar Dados</strong> e{' '}
                <strong>Commit CLIENTES</strong> gravam e consultam diretamente o banco local.
              </p>
            </div>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => onChangeConfig({ ...config, enabled: e.target.checked })}
              className="w-4 h-4 accent-[#0A246A] cursor-pointer shrink-0"
            />
          </label>

          {/* Campos de conexão */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium mb-1 text-ide-text">Servidor Local</label>
              <select
                value={config.host}
                onChange={(e) => onChangeConfig({ ...config, host: e.target.value })}
                className="w-full h-8 px-2 bg-ide-surface border border-ide-border rounded-[2px] font-mono text-xs"
              >
                <option value="127.0.0.1">127.0.0.1 (Local Server)</option>
                <option value="localhost">localhost</option>
              </select>
            </div>

            <div>
              <label className="block font-medium mb-1 text-ide-text">Porta TCP</label>
              <input
                type="number"
                min={1}
                max={65535}
                value={config.port}
                onChange={(e) =>
                  onChangeConfig({ ...config, port: Number(e.target.value) || 3050 })
                }
                className="w-full h-8 px-2 bg-ide-surface border border-ide-border rounded-[2px] font-mono text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium mb-1 text-ide-text">
                Caminho completo do arquivo .GDB (ou variável INTERBASE_DATABASE)
              </label>
              <input
                type="text"
                value={config.database}
                onChange={(e) => onChangeConfig({ ...config, database: e.target.value })}
                placeholder="Ex.: C:\Dados\EMPRESA.GDB"
                className="w-full h-8 px-2 bg-ide-surface border border-ide-border rounded-[2px] font-mono text-xs"
              />
              {serverStatus?.hasEnvDatabase && (
                <p className="text-[11px] text-ide-muted mt-1">
                  Detectado em <code className="font-mono">.env.local</code>:{' '}
                  <code className="font-mono text-ide-text">{serverStatus.envDatabaseHint}</code>
                </p>
              )}
            </div>

            <div>
              <label className="block font-medium mb-1 text-ide-text">Usuário</label>
              <input
                type="text"
                value={config.user}
                onChange={(e) => onChangeConfig({ ...config, user: e.target.value })}
                placeholder="SYSDBA"
                className="w-full h-8 px-2 bg-ide-surface border border-ide-border rounded-[2px] font-mono text-xs"
              />
            </div>

            <div>
              <label className="block font-medium mb-1 text-ide-text">
                Senha {serverStatus?.hasEnvPassword ? '(opcional — já definida no .env.local)' : ''}
              </label>
              <input
                type="password"
                value={config.password}
                onChange={(e) => onChangeConfig({ ...config, password: e.target.value })}
                placeholder={
                  serverStatus?.hasEnvPassword
                    ? 'Usando INTERBASE_PASSWORD do servidor'
                    : 'Senha do SYSDBA (apenas em memória)'
                }
                className="w-full h-8 px-2 bg-ide-surface border border-ide-border rounded-[2px] font-mono text-xs"
              />
            </div>
          </div>

          {/* Botões de diagnóstico e criação de tabela */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 h-8 px-3 bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold rounded-[2px] cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'test' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Testar Conexão</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleCreateTable}
              className="inline-flex items-center gap-1.5 h-8 px-3 bg-ide-elevated border border-ide-border-strong hover:bg-ide-surface text-ide-text font-medium rounded-[2px] cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'table' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Table2 className="w-3.5 h-3.5 text-ide-blue" />
              )}
              <span>Criar Tabela CLIENTES</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleList}
              className="inline-flex items-center gap-1.5 h-8 px-3 bg-ide-elevated border border-ide-border-strong hover:bg-ide-surface text-ide-text font-medium rounded-[2px] cursor-pointer disabled:opacity-50"
            >
              {busyAction === 'list' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-ide-accent" />
              )}
              <span>Listar CLIENTES</span>
            </button>
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-[2px] border flex items-start gap-2 text-xs ${
                feedback.kind === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                  : 'bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-300'
              }`}
            >
              {feedback.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed break-words">{feedback.text}</span>
            </div>
          )}

          {rows && (
            <div className="border border-ide-border rounded-[2px] overflow-hidden">
              <div className="px-2.5 py-1.5 bg-ide-elevated border-b border-ide-border font-semibold text-[11px] flex items-center justify-between">
                <span>Registros atuais em CLIENTES</span>
                <span className="font-mono text-ide-muted">{rows.length} linha(s)</span>
              </div>
              {rows.length === 0 ? (
                <p className="p-3 text-ide-muted text-[11px]">
                  Tabela vazia no momento. Execute (F9) e clique em Gravar Dados para inserir.
                </p>
              ) : (
                <div className="max-h-40 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-[11px] font-mono">
                    <thead className="bg-ide-elevated/70 border-b border-ide-border text-ide-muted">
                      <tr>
                        <th className="px-2.5 py-1">CODIGO</th>
                        <th className="px-2.5 py-1">NOME</th>
                        <th className="px-2.5 py-1">CIDADE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.codigo} className="border-b border-ide-border/60 last:border-0">
                          <td className="px-2.5 py-1 font-semibold">{r.codigo}</td>
                          <td className="px-2.5 py-1">{r.nome}</td>
                          <td className="px-2.5 py-1">{r.cidade}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-ide-elevated border-t border-ide-border flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-ide-surface border border-ide-border-strong hover:bg-ide-elevated text-xs font-medium rounded-[2px] cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
