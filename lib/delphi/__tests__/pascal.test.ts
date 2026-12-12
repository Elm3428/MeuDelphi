import { describe, expect, it } from 'vitest';
import { SAMPLE_DELPHI_PROJECTS } from '@/lib/delphi/presets';
import { executePascalEvent } from '@/lib/delphi/pascalRuntime';
import type { VclComponent } from '@/lib/delphi/types';

function makeComponents(): VclComponent[] {
  return [
    {
      id: 'edt1',
      name: 'Edit1',
      type: 'TEdit',
      parentId: null,
      left: 10,
      top: 10,
      width: 120,
      height: 24,
      text: '',
      enabled: true,
      visible: true,
      tabOrder: 0,
      events: {},
    },
    {
      id: 'memo1',
      name: 'Memo1',
      type: 'TMemo',
      parentId: null,
      left: 10,
      top: 44,
      width: 200,
      height: 100,
      lines: [],
      enabled: true,
      visible: true,
      tabOrder: 1,
      events: {},
    },
    {
      id: 'btn1',
      name: 'Button1',
      type: 'TButton',
      parentId: null,
      left: 10,
      top: 150,
      width: 100,
      height: 28,
      caption: 'Run',
      enabled: true,
      visible: true,
      tabOrder: 2,
      events: { OnClick: 'Button1Click' },
    },
  ];
}

function runHandler(body: string, extraHeader = '') {
  const src = `unit uTest;
interface
type
  TForm1 = class(TForm)
    Edit1: TEdit;
    Memo1: TMemo;
    Button1: TButton;
    procedure Button1Click(Sender: TObject);
  end;
implementation
procedure TForm1.Button1Click(Sender: TObject);
${extraHeader}begin
${body}
end;
end.`;
  return executePascalEvent(src, 'Button1Click', makeComponents(), 'Button1', {
    formCaption: 'Form1',
    setFormCaption: () => {},
  });
}

describe('Interpretador Object Pascal (Fase 2)', () => {
  it('avalia precedência aritmética e lógica corretamente', () => {
    const res = runHandler(`
      if (2 + 3 * 4 = 14) and (10 - 2 - 3 = 5) and (7 div 2 = 3) and (7 mod 3 = 1) and ((1 = 1) and (2 = 2)) then
        Edit1.Text := 'OK'
      else
        Edit1.Text := 'FAIL';
    `);
    expect(res.error).toBeUndefined();
    expect(res.updatedComponents.find((c) => c.name === 'Edit1')?.text).toBe('OK');
  });

  it('associa else ao if mais interno (dangling else)', () => {
    const res = runHandler(`
      Edit1.Text := 'INICIAL';
      if 1 = 2 then
        if 1 = 1 then
          Edit1.Text := 'A'
        else
          Edit1.Text := 'B';
    `);
    expect(res.error).toBeUndefined();
    expect(res.updatedComponents.find((c) => c.name === 'Edit1')?.text).toBe('INICIAL');
  });

  it('executa while, repeat..until, for, case..of..else, Break, Continue e Exit', () => {
    const res = runHandler(
      `
      I := 0;
      Sum := 0;
      while I < 10 do
      begin
        Inc(I);
        if I = 3 then Continue;
        if I > 5 then Break;
        Sum := Sum + I;
      end;
      case Sum of
        12: Edit1.Text := 'SUM12';
        else Edit1.Text := 'OUTRO';
      end;
      repeat
        Memo1.Lines.Add('R');
        Dec(Sum, 6);
      until Sum <= 0;
      Sender.Caption := 'Done';
      Exit;
      Edit1.Text := 'NAO_EXECUTA';
    `,
      'var\n  I, Sum: Integer;\n'
    );
    expect(res.error).toBeUndefined();
    expect(res.updatedComponents.find((c) => c.name === 'Edit1')?.text).toBe('SUM12');
    expect(res.updatedComponents.find((c) => c.name === 'Memo1')?.lines).toEqual(['R', 'R']);
    expect(res.updatedComponents.find((c) => c.name === 'Button1')?.caption).toBe('Done');
  });

  it('executa try..except e try..finally e captura divisão por zero', () => {
    const resDirectDiv = runHandler(`
      Edit1.Text := FloatToStr(5 / 0);
    `);
    expect(resDirectDiv.error).toContain('Divisão por zero');

    const resTry = runHandler(
      `
      try
        X := 5 / 0;
      except
        Edit1.Text := 'CAPTURADO';
      end;
      try
        Memo1.Lines.Add('TRY');
      finally
        Memo1.Lines.Add('FINALLY');
      end;
    `,
      'var\n  X: Double;\n'
    );
    expect(resTry.error).toBeUndefined();
    expect(resTry.updatedComponents.find((c) => c.name === 'Edit1')?.text).toBe('CAPTURADO');
    expect(resTry.updatedComponents.find((c) => c.name === 'Memo1')?.lines).toEqual([
      'TRY',
      'FINALLY',
    ]);
  });

  it('suporta builtins Copy, Pos, Abs, Round, Trunc, Sqr, Sqrt, Format, SameText e ShowMessage', () => {
    const res = runHandler(`
      Edit1.Text := Copy('Delphi7', 1, 6) + '-' + IntToStr(Pos('7', 'Delphi7'));
      Memo1.Lines.Add(Format('%s=%d:%.2f', ['Val', Round(3.6), Sqrt(9)]));
      if SameText('delphi', 'DELPHI') and (Abs(-4) = 4) and (Trunc(3.9) = 3) and (Sqr(3) = 9) then
        ShowMessage('OK_' + IntToStr($0A));
    `);
    expect(res.error).toBeUndefined();
    expect(res.updatedComponents.find((c) => c.name === 'Edit1')?.text).toBe('Delphi-7');
    expect(res.updatedComponents.find((c) => c.name === 'Memo1')?.lines).toEqual(['Val=4:3.00']);
    expect(res.messages).toEqual(['OK_10']);
  });

  it('interrompe laço infinito com erro claro e reporta linha/coluna em comando desconhecido', () => {
    const resLoop = runHandler(`
      while True do
        Edit1.Text := 'loop';
    `);
    expect(resLoop.error).toContain('possível laço infinito');

    const resGoto = runHandler(`
      goto Fim;
    `);
    expect(resGoto.error).toMatch(/Linha \d+, coluna \d+/);
    expect(resGoto.error).toContain('goto');
  });

  it('executa fluxo completo de conexão InterBase (Local/Global, Nome do Banco e IBX)', () => {
    const ibProj = SAMPLE_DELPHI_PROJECTS.find((p) => p.id === 'interbase-ibx');
    expect(ibProj).toBeDefined();
    if (!ibProj) return;

    const formMeta = { formCaption: ibProj.formCaption, setFormCaption: () => {} };

    const resGlobal = executePascalEvent(
      ibProj.pascalSource,
      'RbGlobalClick',
      ibProj.components,
      'RbGlobal',
      formMeta
    );
    expect(resGlobal.error).toBeUndefined();
    expect(resGlobal.updatedComponents.find((c) => c.name === 'RbGlobal')?.checked).toBe(true);
    expect(resGlobal.updatedComponents.find((c) => c.name === 'RbLocal')?.checked).toBe(false);
    expect(resGlobal.updatedComponents.find((c) => c.name === 'EditNomeBanco')?.text).toContain(
      'SERVIDOR:'
    );

    const resConnect = executePascalEvent(
      ibProj.pascalSource,
      'BtnConectarClick',
      resGlobal.updatedComponents,
      'BtnConectar',
      formMeta
    );
    expect(resConnect.error).toBeUndefined();
    expect(resConnect.updatedComponents.find((c) => c.name === 'IBDatabase1')?.connected).toBe(true);
    expect(resConnect.updatedComponents.find((c) => c.name === 'IBTransaction1')?.active).toBe(true);
    expect(resConnect.updatedComponents.find((c) => c.name === 'IBQuery1')?.active).toBe(true);
    expect(
      resConnect.updatedComponents.find((c) => c.name === 'LblStatusConexao')?.caption
    ).toContain('Conectado (Global)');

    const resDisconnect = executePascalEvent(
      ibProj.pascalSource,
      'BtnDesconectarClick',
      resConnect.updatedComponents,
      'BtnDesconectar',
      formMeta
    );
    expect(resDisconnect.error).toBeUndefined();
    expect(resDisconnect.updatedComponents.find((c) => c.name === 'IBDatabase1')?.connected).toBe(
      false
    );
  });

  it('executa gravação de registro na tabela CLIENTES com INSERT + QuotedStr + Commit', () => {
    const crudProj = SAMPLE_DELPHI_PROJECTS.find((p) => p.id === 'interbase-gravar-clientes');
    expect(crudProj).toBeDefined();
    if (!crudProj) return;

    const formMeta = { formCaption: crudProj.formCaption, setFormCaption: () => {} };

    const resSave = executePascalEvent(
      crudProj.pascalSource,
      'BtnGravarClick',
      crudProj.components,
      'BtnGravar',
      formMeta
    );
    expect(resSave.error).toBeUndefined();
    expect(resSave.updatedComponents.find((c) => c.name === 'IBDatabase1')?.connected).toBe(true);
    expect(resSave.updatedComponents.find((c) => c.name === 'ListBoxClientes')?.items).toEqual([
      '1 - João da Silva (Campinas)',
    ]);
    expect(resSave.updatedComponents.find((c) => c.name === 'EditCodigo')?.text).toBe('2');
    expect(resSave.updatedComponents.find((c) => c.name === 'EditNome')?.text).toBe('');
    expect(
      resSave.updatedComponents.find((c) => c.name === 'MemoSQL')?.lines?.join('\n')
    ).toContain("INSERT INTO CLIENTES (CODIGO, NOME, CIDADE) VALUES (1, 'João da Silva', 'Campinas');");

    const resCommit = executePascalEvent(
      crudProj.pascalSource,
      'BtnCommitGlobalClick',
      resSave.updatedComponents,
      'BtnCommitGlobal',
      formMeta
    );
    expect(resCommit.error).toBeUndefined();
    expect(resCommit.updatedComponents.find((c) => c.name === 'RbGlobal')?.checked).toBe(true);
    expect(resCommit.updatedComponents.find((c) => c.name === 'RbLocal')?.checked).toBe(false);
    expect(resCommit.updatedComponents.find((c) => c.name === 'EditNomeBanco')?.text).toBe(
      'Global'
    );
    expect(resCommit.updatedComponents.find((c) => c.name === 'IBDatabase1')?.databaseName).toBe(
      'Global'
    );
    expect(resCommit.updatedComponents.find((c) => c.name === 'IBDatabase1')?.connected).toBe(true);
    expect(resCommit.updatedComponents.find((c) => c.name === 'IBTransaction1')?.active).toBe(
      false
    );
    expect(
      resCommit.updatedComponents.find((c) => c.name === 'MemoSQL')?.lines?.join('\n')
    ).toContain('Tabela CLIENTES confirmada em Global');
    expect(resCommit.messages).toContain('Commit realizado na tabela CLIENTES do banco Global!');
  });
});
