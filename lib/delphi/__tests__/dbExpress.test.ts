import { describe, expect, it } from 'vitest';
import {
  COMPONENT_REGISTRY,
  PALETTE_CATEGORIES,
  createDefaultComponent,
} from '@/lib/delphi/componentRegistry';
import {
  parseTextDfm,
  serializeToDfm,
  syncPascalSourceWithForm,
} from '@/lib/delphi/dfmCodec';
import { executePascalEvent } from '@/lib/delphi/pascalRuntime';
import type { DelphiProject } from '@/lib/delphi/types';

describe('dbExpress palette & runtime support', () => {
  it('inclui a aba dbExpress com os 6 componentes Delphi 7 registrados', () => {
    expect(PALETTE_CATEGORIES).toContain('dbExpress');

    const expectedTypes = [
      'TSQLConnection',
      'TSQLDataSet',
      'TSQLQuery',
      'TSQLStoredProc',
      'TSQLTable',
      'TSQLMonitor',
    ] as const;

    for (const type of expectedTypes) {
      const def = COMPONENT_REGISTRY[type];
      expect(def).toBeDefined();
      expect(def.paletteCategory).toBe('dbExpress');
      expect(def.unitName).toBe('SqlExpr.pas');
      expect(def.isNonVisual).toBe(true);
    }
  });

  it('cria valores padrão, faz round-trip no DFM e inclui SqlExpr na unit Pascal', () => {
    const conn = createDefaultComponent('TSQLConnection', [], 24, 24);
    conn.connectionName = 'IBConnection';
    conn.driverName = 'Interbase';
    conn.databaseName = 'localhost:C:\\Dados\\EMPRESA.GDB';
    conn.events.BeforeConnect = 'SQLConnection1BeforeConnect';

    const sqlDs = createDefaultComponent('TSQLDataSet', [conn], 64, 24);
    sqlDs.sqlConnection = conn.name;
    sqlDs.sql = ['SELECT CODIGO, NOME FROM CLIENTES'];

    const sqlQuery = createDefaultComponent('TSQLQuery', [conn, sqlDs], 104, 24);
    sqlQuery.sqlConnection = conn.name;
    sqlQuery.sql = ['SELECT * FROM CLIENTES', 'ORDER BY NOME'];
    sqlQuery.events.AfterOpen = 'SQLQuery1AfterOpen';

    const sqlProc = createDefaultComponent('TSQLStoredProc', [conn, sqlDs, sqlQuery], 144, 24);
    sqlProc.sqlConnection = conn.name;
    sqlProc.storedProcName = 'SP_ATUALIZA_CLIENTE';

    const sqlTable = createDefaultComponent(
      'TSQLTable',
      [conn, sqlDs, sqlQuery, sqlProc],
      184,
      24
    );
    sqlTable.sqlConnection = conn.name;
    sqlTable.tableName = 'CLIENTES';

    const sqlMon = createDefaultComponent(
      'TSQLMonitor',
      [conn, sqlDs, sqlQuery, sqlProc, sqlTable],
      224,
      24
    );
    sqlMon.sqlConnection = conn.name;
    sqlMon.fileName = 'dbxtrace.log';

    const project: DelphiProject = {
      id: 'test-dbexpress',
      projectName: 'DbExpressTest.dpr',
      unitName: 'uDbExpressTest',
      formName: 'Form1',
      formClass: 'TForm1',
      formCaption: 'dbExpress Test',
      formWidth: 560,
      formHeight: 360,
      formColor: '#D4D0C8',
      components: [conn, sqlDs, sqlQuery, sqlProc, sqlTable, sqlMon],
      pascalSource: '',
    };

    const dfm = serializeToDfm(project);
    expect(dfm).toContain('object SQLConnection1: TSQLConnection');
    expect(dfm).toContain("ConnectionName = 'IBConnection'");
    expect(dfm).toContain("DriverName = 'Interbase'");
    expect(dfm).toContain('BeforeConnect = SQLConnection1BeforeConnect');
    expect(dfm).toContain("CommandText = 'SELECT CODIGO, NOME FROM CLIENTES'");
    expect(dfm).toContain('SQLConnection = SQLConnection1');
    expect(dfm).toContain("StoredProcName = 'SP_ATUALIZA_CLIENTE'");
    expect(dfm).toContain("TableName = 'CLIENTES'");
    expect(dfm).toContain("FileName = 'dbxtrace.log'");

    const parsed = parseTextDfm(dfm);
    expect(parsed.components).toHaveLength(6);

    const parsedConn = parsed.components.find((c) => c.name === 'SQLConnection1');
    const parsedDs = parsed.components.find((c) => c.name === 'SQLDataSet1');
    const parsedQuery = parsed.components.find((c) => c.name === 'SQLQuery1');
    const parsedProc = parsed.components.find((c) => c.name === 'SQLStoredProc1');
    const parsedTable = parsed.components.find((c) => c.name === 'SQLTable1');
    const parsedMon = parsed.components.find((c) => c.name === 'SQLMonitor1');

    expect(parsedConn?.connectionName).toBe('IBConnection');
    expect(parsedConn?.driverName).toBe('Interbase');
    expect(parsedConn?.databaseName).toBe('localhost:C:\\Dados\\EMPRESA.GDB');
    expect(parsedConn?.events.BeforeConnect).toBe('SQLConnection1BeforeConnect');
    expect(parsedDs?.sql).toEqual(['SELECT CODIGO, NOME FROM CLIENTES']);
    expect(parsedDs?.sqlConnection).toBe('SQLConnection1');
    expect(parsedQuery?.sql).toEqual(['SELECT * FROM CLIENTES', 'ORDER BY NOME']);
    expect(parsedQuery?.events.AfterOpen).toBe('SQLQuery1AfterOpen');
    expect(parsedProc?.storedProcName).toBe('SP_ATUALIZA_CLIENTE');
    expect(parsedTable?.tableName).toBe('CLIENTES');
    expect(parsedMon?.fileName).toBe('dbxtrace.log');

    const pascal = syncPascalSourceWithForm(project);
    expect(pascal).toContain('DB, SqlExpr');
    expect(pascal).toContain('SQLConnection1: TSQLConnection;');
    expect(pascal).toContain('SQLQuery1: TSQLQuery;');
  });

  it('executa Open/Close e CommandText dos componentes dbExpress no interpretador Pascal', () => {
    const conn = createDefaultComponent('TSQLConnection', [], 24, 24);
    const sqlDs = createDefaultComponent('TSQLDataSet', [conn], 64, 24);
    sqlDs.sqlConnection = conn.name;
    const sqlQuery = createDefaultComponent('TSQLQuery', [conn, sqlDs], 104, 24);
    sqlQuery.sqlConnection = conn.name;
    sqlQuery.sql = [];
    const btn = createDefaultComponent('TButton', [conn, sqlDs, sqlQuery], 24, 80);
    btn.events.OnClick = 'Button1Click';

    const pascal = `unit Unit1;
interface
type
  TForm1 = class(TForm)
    SQLConnection1: TSQLConnection;
    SQLDataSet1: TSQLDataSet;
    SQLQuery1: TSQLQuery;
    Button1: TButton;
    procedure Button1Click(Sender: TObject);
  end;
implementation
procedure TForm1.Button1Click(Sender: TObject);
begin
  SQLConnection1.Open;
  SQLDataSet1.CommandText := 'SELECT * FROM CLIENTES WHERE CODIGO = 1';
  SQLDataSet1.Open;
  SQLQuery1.SQL.Clear;
  SQLQuery1.SQL.Add('SELECT NOME FROM CLIENTES');
  SQLQuery1.Open;
  if SQLConnection1.Connected and SQLDataSet1.Active and SQLQuery1.Active then
    ShowMessage('dbExpress conectado: ' + SQLDataSet1.CommandText);
end;
end.`;

    const res = executePascalEvent(
      pascal,
      'Button1Click',
      [conn, sqlDs, sqlQuery, btn],
      'Button1',
      {
        formCaption: 'Form1',
        setFormCaption: () => {},
      }
    );

    expect(res.error).toBeUndefined();
    expect(res.messages).toEqual([
      'dbExpress conectado: SELECT * FROM CLIENTES WHERE CODIGO = 1',
    ]);
    expect(res.updatedComponents.find((c) => c.name === 'SQLConnection1')?.connected).toBe(true);
    expect(res.updatedComponents.find((c) => c.name === 'SQLDataSet1')?.active).toBe(true);
    expect(res.updatedComponents.find((c) => c.name === 'SQLQuery1')?.active).toBe(true);
    expect(res.updatedComponents.find((c) => c.name === 'SQLQuery1')?.sql).toEqual([
      'SELECT NOME FROM CLIENTES',
    ]);
  });
});
