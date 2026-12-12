'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { executePascalEvent } from '@/lib/delphi/pascalRuntime';
import type { ClienteRegistro, LocalInterBaseConfig } from '@/lib/delphi/localInterbase';
import type { VclComponent } from '@/lib/delphi/types';

interface UseRuntimeOptions {
  pascalSource: string;
  isRunning: boolean;
  runtimeComponents: VclComponent[];
  runtimeCaption: string;
  onSetRuntimeComponents: (comps: VclComponent[]) => void;
  onSetRuntimeCaption: (caption: string) => void;
  onStopRunning: () => void;
  localDbConfig?: LocalInterBaseConfig;
  onLocalDbVerifiedChange?: (verified: boolean) => void;
}

function formatClienteItem(row: ClienteRegistro): string {
  return row.cidade ? `${row.codigo} - ${row.nome} (${row.cidade})` : `${row.codigo} - ${row.nome}`;
}

function getCompText(comps: VclComponent[], name: string): string {
  const found = comps.find((c) => c.name.toLowerCase() === name.toLowerCase());
  return (found?.text ?? found?.caption ?? '').trim();
}

function patchComponents(
  comps: VclComponent[],
  updates: Record<string, Partial<VclComponent>>
): VclComponent[] {
  return comps.map((c) => {
    const patch = updates[c.name.toLowerCase()];
    return patch ? { ...c, ...patch } : c;
  });
}

function appendMemoLine(comps: VclComponent[], line: string): VclComponent[] {
  return comps.map((c) =>
    c.name.toLowerCase() === 'memosql'
      ? { ...c, lines: [...(c.lines ?? []), line] }
      : c
  );
}

export function useRuntime({
  pascalSource,
  isRunning,
  runtimeComponents,
  runtimeCaption,
  onSetRuntimeComponents,
  onSetRuntimeCaption,
  onStopRunning,
  localDbConfig,
  onLocalDbVerifiedChange,
}: UseRuntimeOptions) {
  const [dialogQueue, setDialogQueue] = useState<string[]>([]);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);

  const latestCompsRef = useRef(runtimeComponents);
  const latestCaptionRef = useRef(runtimeCaption);
  const pascalSourceRef = useRef(pascalSource);
  const setRuntimeCompsRef = useRef(onSetRuntimeComponents);
  const setRuntimeCaptionRef = useRef(onSetRuntimeCaption);
  const stopRunningRef = useRef(onStopRunning);
  const localDbConfigRef = useRef(localDbConfig);
  const onVerifiedRef = useRef(onLocalDbVerifiedChange);

  useEffect(() => {
    latestCompsRef.current = runtimeComponents;
    latestCaptionRef.current = runtimeCaption;
    pascalSourceRef.current = pascalSource;
    setRuntimeCompsRef.current = onSetRuntimeComponents;
    setRuntimeCaptionRef.current = onSetRuntimeCaption;
    stopRunningRef.current = onStopRunning;
    localDbConfigRef.current = localDbConfig;
    onVerifiedRef.current = onLocalDbVerifiedChange;
  }, [
    runtimeComponents,
    runtimeCaption,
    pascalSource,
    onSetRuntimeComponents,
    onSetRuntimeCaption,
    onStopRunning,
    localDbConfig,
    onLocalDbVerifiedChange,
  ]);

  // Chave estável para evitar recriação de timers quando controles de formulário mudam
  const timersKey = isRunning
    ? runtimeComponents
        .filter((c) => c.type === 'TTimer' && c.enabled && c.events.OnTimer)
        .map((c) => `${c.id}:${Math.max(150, c.interval ?? 1000)}:${c.events.OnTimer}`)
        .sort()
        .join('|')
    : '';

  useEffect(() => {
    if (!isRunning || !timersKey) return;
    const timerDescriptors = timersKey.split('|').map((entry) => {
      const [id, intervalStr, handler] = entry.split(':');
      return { id, interval: Number(intervalStr) || 1000, handler };
    });

    const intervals = timerDescriptors.map((tmr) =>
      setInterval(() => {
        const currentComps = latestCompsRef.current;
        const stillActive = currentComps.find((x) => x.id === tmr.id);
        if (!stillActive || !stillActive.enabled || !stillActive.events.OnTimer) return;

        const res = executePascalEvent(
          pascalSourceRef.current,
          stillActive.events.OnTimer,
          currentComps,
          stillActive.name,
          {
            formCaption: latestCaptionRef.current,
            setFormCaption: setRuntimeCaptionRef.current,
          }
        );
        setRuntimeCompsRef.current(res.updatedComponents);
        if (res.messages.length > 0) {
          setDialogQueue((prev) => [...prev, ...res.messages]);
        }
        if (res.error) setRuntimeError(res.error);
        if (res.shouldClose) stopRunningRef.current();
      }, tmr.interval)
    );

    return () => {
      intervals.forEach(clearInterval);
    };
  }, [isRunning, timersKey]);

  const runRealInterBaseSync = useCallback(
    async (
      kind: 'connect' | 'insert' | 'commit_list',
      preComps: VclComponent[],
      postPascalComps: VclComponent[]
    ) => {
      const cfg = localDbConfigRef.current;
      if (!cfg?.enabled) return;

      const formBanco = getCompText(preComps, 'EditNomeBanco');
      const resolvedDatabase =
        !formBanco || formBanco.toLowerCase() === 'global' ? cfg.database : formBanco;

      const connection = {
        host: cfg.host,
        port: cfg.port,
        database: resolvedDatabase,
        user: cfg.user,
        password: cfg.password,
      };

      const postApi = async (payload: Record<string, unknown>) => {
        const response = await fetch('/api/interbase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = (await response.json()) as Record<string, unknown>;
        if (!response.ok || !data.ok) {
          throw new Error(String(data.error || 'Falha ao executar no InterBase local.'));
        }
        return data;
      };

      try {
        setRuntimeError(null);

        if (kind === 'connect') {
          const testData = await postApi({ action: 'test', connection });
          const hasTable = Boolean(testData.clientesTableExists);
          let rows: ClienteRegistro[] = [];
          if (hasTable) {
            const listData = await postApi({ action: 'list_clientes', connection });
            rows = Array.isArray(listData.rows) ? (listData.rows as ClienteRegistro[]) : [];
          }
          onVerifiedRef.current?.(true);

          let next = patchComponents(latestCompsRef.current, {
            ibdatabase1: { connected: true, databaseName: String(testData.database || resolvedDatabase) },
            ibtransaction1: { active: true },
            lblstatus: { caption: `Status: Conectado no InterBase real` },
            ...(hasTable ? { listboxclientes: { items: rows.map(formatClienteItem) } } : {}),
          });
          next = appendMemoLine(
            next,
            hasTable
              ? `-- InterBase real conectado: ${rows.length} registro(s) em CLIENTES.`
              : '-- Conectado! Crie a tabela CLIENTES em "InterBase Local" para gravar.'
          );
          setRuntimeCompsRef.current(next);
          return;
        }

        if (kind === 'insert') {
          const codigo = Number.parseInt(getCompText(preComps, 'EditCodigo'), 10);
          const nome = getCompText(preComps, 'EditNome');
          const cidade = getCompText(preComps, 'EditCidade');

          const insertData = await postApi({
            action: 'insert_cliente',
            connection,
            cliente: { codigo, nome, cidade },
          });
          const rows = Array.isArray(insertData.rows) ? (insertData.rows as ClienteRegistro[]) : [];
          onVerifiedRef.current?.(true);

          let next = patchComponents(latestCompsRef.current, {
            ibdatabase1: { connected: true },
            ibtransaction1: { active: false },
            listboxclientes: { items: rows.map(formatClienteItem) },
            lblstatus: { caption: `Status: Gravado no InterBase (cód. ${codigo})` },
          });
          next = appendMemoLine(
            next,
            `-- COMMIT real confirmado no InterBase (${rows.length} registro(s) na tabela CLIENTES).`
          );
          setRuntimeCompsRef.current(next);
          return;
        }

        if (kind === 'commit_list') {
          const listData = await postApi({ action: 'list_clientes', connection });
          const rows = Array.isArray(listData.rows) ? (listData.rows as ClienteRegistro[]) : [];
          onVerifiedRef.current?.(true);

          let next = patchComponents(latestCompsRef.current, {
            ibdatabase1: { connected: true },
            listboxclientes: { items: rows.map(formatClienteItem) },
            lblstatus: { caption: `Status: CLIENTES sincronizada (${rows.length})` },
          });
          next = appendMemoLine(
            next,
            `-- Leitura real do InterBase (Global): ${rows.length} registro(s) encontrado(s).`
          );
          setRuntimeCompsRef.current(next);
          setDialogQueue((prev) => [
            ...prev,
            `Commit e leitura confirmados no InterBase real! Total na tabela CLIENTES: ${rows.length} registro(s).`,
          ]);
        }
      } catch (err) {
        onVerifiedRef.current?.(false);
        const msg = err instanceof Error ? err.message : 'Erro ao comunicar com o InterBase local.';
        setRuntimeError(msg);

        if (kind === 'insert') {
          // Restaura campos do formulário se o INSERT real falhar
          const restoredEditCodigo = getCompText(preComps, 'EditCodigo');
          const restoredEditNome = getCompText(preComps, 'EditNome');
          const restoredEditCidade = getCompText(preComps, 'EditCidade');
          const preList = preComps.find((c) => c.name.toLowerCase() === 'listboxclientes')?.items;

          let next = patchComponents(postPascalComps, {
            editcodigo: { text: restoredEditCodigo },
            editnome: { text: restoredEditNome },
            editcidade: { text: restoredEditCidade },
            ...(preList ? { listboxclientes: { items: [...preList] } } : {}),
            lblstatus: { caption: 'Status: Erro no InterBase' },
          });
          next = appendMemoLine(next, `-- ERRO InterBase: ${msg}`);
          setRuntimeCompsRef.current(next);
          return;
        }

        let next = patchComponents(latestCompsRef.current, {
          ibdatabase1: { connected: false },
          ibtransaction1: { active: false },
          lblstatus: { caption: 'Status: Erro no InterBase' },
        });
        next = appendMemoLine(next, `-- ERRO InterBase: ${msg}`);
        setRuntimeCompsRef.current(next);
      }
    },
    []
  );

  const triggerRuntimeEvent = useCallback(
    (
      comp: VclComponent,
      eventKey: keyof VclComponent['events'],
      overrideComps?: VclComponent[]
    ) => {
      const handler = comp.events[eventKey];
      if (!handler) return;
      const preComps = overrideComps ?? latestCompsRef.current;

      const res = executePascalEvent(
        pascalSourceRef.current,
        handler,
        preComps,
        comp.name,
        {
          formCaption: latestCaptionRef.current,
          setFormCaption: setRuntimeCaptionRef.current,
        }
      );
      setRuntimeCompsRef.current(res.updatedComponents);

      const isRealIbActive = Boolean(localDbConfigRef.current?.enabled);
      const handlerLower = handler.toLowerCase();
      const compLower = comp.name.toLowerCase();

      const isConnectAction =
        handlerLower === 'btnconectarclick' || compLower === 'btnconectar';
      const isInsertAction =
        handlerLower === 'btngravarclick' || compLower === 'btngravar';
      const isCommitGlobalAction =
        handlerLower === 'btncommitglobalclick' || compLower === 'btncommitglobal';

      if (isRealIbActive && isCommitGlobalAction && !res.error) {
        // Suprime ShowMessage simulado até que a consulta real no InterBase confirme
        void runRealInterBaseSync('commit_list', preComps, res.updatedComponents);
      } else {
        if (res.messages.length > 0) {
          setDialogQueue((prev) => [...prev, ...res.messages]);
        }
        if (isRealIbActive && !res.error && res.messages.length === 0) {
          if (isConnectAction) {
            void runRealInterBaseSync('connect', preComps, res.updatedComponents);
          } else if (isInsertAction) {
            void runRealInterBaseSync('insert', preComps, res.updatedComponents);
          }
        }
      }

      if (res.error) setRuntimeError(res.error);
      if (res.shouldClose) stopRunningRef.current();
    },
    [runRealInterBaseSync]
  );

  const updateRuntimeField = useCallback((id: string, patch: Partial<VclComponent>) => {
    const target = latestCompsRef.current.find((c) => c.id === id);
    const isRadioCheck = target?.type === 'TRadioButton' && patch.checked === true;
    const next = latestCompsRef.current.map((c) => {
      if (c.id === id) return { ...c, ...patch };
      if (isRadioCheck && c.type === 'TRadioButton' && c.parentId === target.parentId) {
        return { ...c, checked: false };
      }
      return c;
    });
    setRuntimeCompsRef.current(next);
    return next;
  }, []);

  const dismissDialog = useCallback(() => {
    setDialogQueue((q) => q.slice(1));
  }, []);

  const dismissError = useCallback(() => {
    setRuntimeError(null);
  }, []);

  return {
    dialogQueue,
    runtimeError,
    triggerRuntimeEvent,
    updateRuntimeField,
    dismissDialog,
    dismissError,
  };
}

