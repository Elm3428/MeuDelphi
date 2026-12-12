import { describe, expect, it } from 'vitest';
import { syncPascalSourceWithForm } from '@/lib/delphi/dfmCodec';
import type { DelphiProject } from '@/lib/delphi/types';

function makeProject(pascalSource: string): DelphiProject {
  return {
    id: 'test-proj',
    projectName: 'Test.dpr',
    unitName: 'uTest',
    formName: 'Form1',
    formClass: 'TForm1',
    formCaption: 'Test',
    formWidth: 500,
    formHeight: 350,
    formColor: '#D4D0C8',
    components: [
      {
        id: 'c1',
        name: 'Edit1',
        type: 'TEdit',
        parentId: null,
        left: 16,
        top: 16,
        width: 120,
        height: 24,
        text: 'Olá',
        enabled: true,
        visible: true,
        tabOrder: 0,
        events: {},
      },
      {
        id: 'c2',
        name: 'BtnOk',
        type: 'TButton',
        parentId: null,
        left: 16,
        top: 56,
        width: 100,
        height: 28,
        caption: 'OK',
        enabled: true,
        visible: true,
        tabOrder: 1,
        events: { OnClick: 'BtnOkClick' },
      },
    ],
    pascalSource,
  };
}

describe('syncPascalSourceWithForm (Fase 1.1)', () => {
  it('preserva código manual, uses extras, variáveis globais e funções auxiliares ao adicionar componente', () => {
    const baseSource = `unit uTest;

interface

uses
  Windows, SysUtils, Classes, Forms, Controls, StdCtrls, MinhaUnitExtra;

type
  TForm1 = class(TForm)
    Edit1: TEdit;
    BtnOk: TButton;
    procedure BtnOkClick(Sender: TObject);
  private
    FCounter: Integer;
  public
    function Somar(A, B: Integer): Integer;
  end;

var
  Form1: TForm1;
  GlobalFlag: Boolean;

implementation

{$R *.dfm}

function HelperLocal(const S: String): String;
begin
  Result := Trim(S);
end;

procedure TForm1.BtnOkClick(Sender: TObject);
begin
  // Comentário manual importante
  Edit1.Text := HelperLocal(Edit1.Text);
end;

end.`;

    const proj = makeProject(baseSource);
    proj.components.push({
      id: 'c3',
      name: 'Label1',
      type: 'TLabel',
      parentId: null,
      left: 16,
      top: 96,
      width: 80,
      height: 18,
      caption: 'Status',
      enabled: true,
      visible: true,
      tabOrder: 2,
      events: {},
    });

    const synced = syncPascalSourceWithForm(proj);
    expect(synced).toContain('MinhaUnitExtra');
    expect(synced).toContain('GlobalFlag: Boolean;');
    expect(synced).toContain('FCounter: Integer;');
    expect(synced).toContain('function HelperLocal(const S: String): String;');
    expect(synced).toContain('// Comentário manual importante');
    expect(synced).toContain('Label1: TLabel;');
  });

  it('renomeia campo e referências Nome.Prop fora de strings/comentários', () => {
    const baseSource = `unit uTest;

interface

uses
  Windows, StdCtrls, Forms;

type
  TForm1 = class(TForm)
    Edit1: TEdit;
    BtnOk: TButton;
    procedure BtnOkClick(Sender: TObject);
  private
  public
  end;

var
  Form1: TForm1;

implementation

{$R *.dfm}

procedure TForm1.BtnOkClick(Sender: TObject);
begin
  { Edit1.Text dentro de comentário não muda }
  ShowMessage('Edit1.Text literal não muda');
  Edit1.Text := 'Novo valor';
end;

end.`;

    const proj = makeProject(baseSource);
    proj.components[0].name = 'EditNome';

    const synced = syncPascalSourceWithForm(proj, {
      rename: { oldName: 'Edit1', newName: 'EditNome' },
    });

    expect(synced).toContain('    EditNome: TEdit;');
    expect(synced).toContain("EditNome.Text := 'Novo valor';");
    expect(synced).toContain("ShowMessage('Edit1.Text literal não muda');");
    expect(synced).toContain('{ Edit1.Text dentro de comentário não muda }');
  });

  it('remove somente o campo ao excluir componente, preservando handler existente', () => {
    const baseSource = `unit uTest;

interface

uses
  Windows, StdCtrls, Forms;

type
  TForm1 = class(TForm)
    Edit1: TEdit;
    BtnOk: TButton;
    procedure BtnOkClick(Sender: TObject);
  private
  public
  end;

var
  Form1: TForm1;

implementation

{$R *.dfm}

procedure TForm1.BtnOkClick(Sender: TObject);
begin
  ShowMessage('Handler preservado');
end;

end.`;

    const proj = makeProject(baseSource);
    proj.components = proj.components.filter((c) => c.name !== 'BtnOk');

    const synced = syncPascalSourceWithForm(proj, { deletedNames: ['BtnOk'] });
    expect(synced).not.toContain('BtnOk: TButton;');
    expect(synced).toContain('Edit1: TEdit;');
    expect(synced).toContain("ShowMessage('Handler preservado');");
  });
});
