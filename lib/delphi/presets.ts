import type { DelphiProject, ReaAnalysisReport } from './types';

export const SAMPLE_DELPHI_PROJECTS: DelphiProject[] = [
  {
    id: 'calc-vcl',
    projectName: 'CalculadoraVCL.dpr',
    unitName: 'uCalculadora',
    formName: 'FormCalc',
    formClass: 'TFormCalc',
    formCaption: 'Delphi 7 — Calculadora VCL',
    formWidth: 520,
    formHeight: 360,
    formColor: '#D4D0C8',
    components: [
      {
        id: 'pnl-header',
        name: 'PanelTopo',
        type: 'TPanel',
        parentId: null,
        left: 16,
        top: 16,
        width: 472,
        height: 44,
        caption: 'Calculadora Aritmética VCL (Object Pascal)',
        color: '#1E3A8A',
        enabled: true,
        visible: true,
        tabOrder: 0,
        font: { name: 'MS Sans Serif', size: 9, color: '#FFFFFF', bold: true },
        events: {},
      },
      {
        id: 'lbl-val1',
        name: 'Label1',
        type: 'TLabel',
        parentId: null,
        left: 20,
        top: 80,
        width: 88,
        height: 18,
        caption: 'Valor A:',
        enabled: true,
        visible: true,
        tabOrder: 1,
        events: {},
      },
      {
        id: 'edt-val1',
        name: 'EditA',
        type: 'TEdit',
        parentId: null,
        left: 112,
        top: 76,
        width: 140,
        height: 24,
        text: '42',
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 2,
        events: {},
      },
      {
        id: 'lbl-val2',
        name: 'Label2',
        type: 'TLabel',
        parentId: null,
        left: 20,
        top: 116,
        width: 88,
        height: 18,
        caption: 'Valor B:',
        enabled: true,
        visible: true,
        tabOrder: 3,
        events: {},
      },
      {
        id: 'edt-val2',
        name: 'EditB',
        type: 'TEdit',
        parentId: null,
        left: 112,
        top: 112,
        width: 140,
        height: 24,
        text: '8',
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 4,
        events: {},
      },
      {
        id: 'btn-soma',
        name: 'BtnSomar',
        type: 'TButton',
        parentId: null,
        left: 20,
        top: 160,
        width: 108,
        height: 30,
        caption: 'Somar (+)',
        enabled: true,
        visible: true,
        tabOrder: 5,
        events: { OnClick: 'BtnSomarClick' },
      },
      {
        id: 'btn-mult',
        name: 'BtnMultiplicar',
        type: 'TButton',
        parentId: null,
        left: 140,
        top: 160,
        width: 112,
        height: 30,
        caption: 'Multiplicar (*)',
        enabled: true,
        visible: true,
        tabOrder: 6,
        events: { OnClick: 'BtnMultiplicarClick' },
      },
      {
        id: 'lbl-res',
        name: 'LblResultado',
        type: 'TLabel',
        parentId: null,
        left: 20,
        top: 212,
        width: 232,
        height: 24,
        caption: 'Resultado: aguardando cálculo',
        enabled: true,
        visible: true,
        tabOrder: 7,
        font: { name: 'MS Sans Serif', size: 9, color: '#1E3A8A', bold: true },
        events: {},
      },
      {
        id: 'memo-hist',
        name: 'MemoHistorico',
        type: 'TMemo',
        parentId: null,
        left: 272,
        top: 76,
        width: 216,
        height: 184,
        lines: ['Histórico de Operações:'],
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 8,
        events: {},
      },
      {
        id: 'btn-limpar',
        name: 'BtnLimpar',
        type: 'TBitBtn',
        parentId: null,
        left: 272,
        top: 272,
        width: 216,
        height: 30,
        caption: 'Limpar Histórico',
        enabled: true,
        visible: true,
        tabOrder: 9,
        events: { OnClick: 'BtnLimparClick' },
      },
    ],
    pascalSource: `unit uCalculadora;

interface

uses
  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,
  Dialogs, StdCtrls, ExtCtrls, Buttons;

type
  TFormCalc = class(TForm)
    PanelTopo: TPanel;
    Label1: TLabel;
    EditA: TEdit;
    Label2: TLabel;
    EditB: TEdit;
    BtnSomar: TButton;
    BtnMultiplicar: TButton;
    LblResultado: TLabel;
    MemoHistorico: TMemo;
    BtnLimpar: TBitBtn;
    procedure BtnSomarClick(Sender: TObject);
    procedure BtnMultiplicarClick(Sender: TObject);
    procedure BtnLimparClick(Sender: TObject);
  private
    { Private declarations }
  public
    { Public declarations }
  end;

var
  FormCalc: TFormCalc;

implementation

{$R *.dfm}

procedure TFormCalc.BtnSomarClick(Sender: TObject);
var
  A, B, Res: Double;
begin
  A := StrToFloatDef(EditA.Text, 0);
  B := StrToFloatDef(EditB.Text, 0);
  Res := A + B;
  LblResultado.Caption := 'Resultado: ' + FloatToStr(Res);
  MemoHistorico.Lines.Add(EditA.Text + ' + ' + EditB.Text + ' = ' + FloatToStr(Res));
end;

procedure TFormCalc.BtnMultiplicarClick(Sender: TObject);
var
  A, B, Res: Double;
begin
  A := StrToFloatDef(EditA.Text, 0);
  B := StrToFloatDef(EditB.Text, 0);
  Res := A * B;
  LblResultado.Caption := 'Resultado: ' + FloatToStr(Res);
  MemoHistorico.Lines.Add(EditA.Text + ' * ' + EditB.Text + ' = ' + FloatToStr(Res));
end;

procedure TFormCalc.BtnLimparClick(Sender: TObject);
begin
  MemoHistorico.Lines.Clear;
  MemoHistorico.Lines.Add('Histórico limpo.');
  LblResultado.Caption := 'Resultado: aguardando cálculo';
end;

end.`,
  },
  {
    id: 'cadastro-clientes',
    projectName: 'SistemaClientes.dpr',
    unitName: 'uClientes',
    formName: 'FrmClientes',
    formClass: 'TFrmClientes',
    formCaption: 'Cadastro Rápido de Clientes — VCL',
    formWidth: 560,
    formHeight: 380,
    formColor: '#D4D0C8',
    components: [
      {
        id: 'grp-dados',
        name: 'GroupBoxDados',
        type: 'TGroupBox',
        parentId: null,
        left: 16,
        top: 16,
        width: 248,
        height: 296,
        caption: 'Dados do Registro',
        enabled: true,
        visible: true,
        tabOrder: 0,
        events: {},
      },
      {
        id: 'lbl-nome',
        name: 'LblNome',
        type: 'TLabel',
        parentId: null,
        left: 32,
        top: 44,
        width: 120,
        height: 16,
        caption: 'Razão Social / Nome:',
        enabled: true,
        visible: true,
        tabOrder: 1,
        events: {},
      },
      {
        id: 'edt-nome',
        name: 'EditNome',
        type: 'TEdit',
        parentId: null,
        left: 32,
        top: 64,
        width: 216,
        height: 24,
        text: 'TechSul Sistemas Ltda',
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 2,
        events: {},
      },
      {
        id: 'lbl-uf',
        name: 'LblSegmento',
        type: 'TLabel',
        parentId: null,
        left: 32,
        top: 102,
        width: 120,
        height: 16,
        caption: 'Segmento:',
        enabled: true,
        visible: true,
        tabOrder: 3,
        events: {},
      },
      {
        id: 'cmb-seg',
        name: 'ComboSegmento',
        type: 'TComboBox',
        parentId: null,
        left: 32,
        top: 122,
        width: 216,
        height: 24,
        text: 'ERP Corporativo',
        items: ['ERP Corporativo', 'Varejo PDV', 'Automação Industrial', 'Consultoria'],
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 4,
        events: {},
      },
      {
        id: 'chk-ativo',
        name: 'CheckAtivo',
        type: 'TCheckBox',
        parentId: null,
        left: 32,
        top: 162,
        width: 180,
        height: 20,
        caption: 'Contrato Ativo (VCL)',
        checked: true,
        enabled: true,
        visible: true,
        tabOrder: 5,
        events: {},
      },
      {
        id: 'btn-add',
        name: 'BtnAdicionar',
        type: 'TButton',
        parentId: null,
        left: 32,
        top: 204,
        width: 216,
        height: 30,
        caption: 'Adicionar na Lista',
        enabled: true,
        visible: true,
        tabOrder: 6,
        events: { OnClick: 'BtnAdicionarClick' },
      },
      {
        id: 'btn-rem',
        name: 'BtnRemover',
        type: 'TButton',
        parentId: null,
        left: 32,
        top: 244,
        width: 216,
        height: 30,
        caption: 'Remover Selecionado',
        enabled: true,
        visible: true,
        tabOrder: 7,
        events: { OnClick: 'BtnRemoverClick' },
      },
      {
        id: 'lst-clientes',
        name: 'ListBoxClientes',
        type: 'TListBox',
        parentId: null,
        left: 280,
        top: 24,
        width: 260,
        height: 256,
        items: [
          'Borland Brasil — ERP Corporativo [Ativo]',
          'Metalúrgica Alfa — Automação Industrial [Ativo]',
        ],
        itemIndex: 0,
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 8,
        events: {},
      },
      {
        id: 'lbl-total',
        name: 'LblStatus',
        type: 'TLabel',
        parentId: null,
        left: 280,
        top: 292,
        width: 260,
        height: 20,
        caption: 'Total de registros: 2',
        enabled: true,
        visible: true,
        tabOrder: 9,
        events: {},
      },
    ],
    pascalSource: `unit uClientes;

interface

uses
  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,
  Dialogs, StdCtrls;

type
  TFrmClientes = class(TForm)
    GroupBoxDados: TGroupBox;
    LblNome: TLabel;
    EditNome: TEdit;
    LblSegmento: TLabel;
    ComboSegmento: TComboBox;
    CheckAtivo: TCheckBox;
    BtnAdicionar: TButton;
    BtnRemover: TButton;
    ListBoxClientes: TListBox;
    LblStatus: TLabel;
    procedure BtnAdicionarClick(Sender: TObject);
    procedure BtnRemoverClick(Sender: TObject);
  private
    { Private declarations }
  public
    { Public declarations }
  end;

var
  FrmClientes: TFrmClientes;

implementation

{$R *.dfm}

procedure TFrmClientes.BtnAdicionarClick(Sender: TObject);
var
  StatusTag: String;
begin
  if Trim(EditNome.Text) = '' then
  begin
    ShowMessage('Informe o nome do cliente antes de adicionar.');
  end
  else
  begin
    if CheckAtivo.Checked = True then
      StatusTag := ' [Ativo]'
    else
      StatusTag := ' [Inativo]';
    ListBoxClientes.Items.Add(EditNome.Text + ' — ' + ComboSegmento.Text + StatusTag);
    EditNome.Clear;
    LblStatus.Caption := 'Total de registros: ' + IntToStr(ListBoxClientes.Items.Count);
  end;
end;

procedure TFrmClientes.BtnRemoverClick(Sender: TObject);
begin
  if ListBoxClientes.ItemIndex >= 0 then
  begin
    ListBoxClientes.Items.Delete(ListBoxClientes.ItemIndex);
    LblStatus.Caption := 'Total de registros: ' + IntToStr(ListBoxClientes.Items.Count);
  end
  else
    ShowMessage('Selecione um cliente na lista para remover.');
end;

end.`,
  },
  {
    id: 'monitor-timer',
    projectName: 'MonitorExecucao.dpr',
    unitName: 'uMonitor',
    formName: 'FrmMonitor',
    formClass: 'TFrmMonitor',
    formCaption: 'Simulador de Lote & TTimer — VCL',
    formWidth: 520,
    formHeight: 340,
    formColor: '#D4D0C8',
    components: [
      {
        id: 'lbl-titulo',
        name: 'LblTitulo',
        type: 'TLabel',
        parentId: null,
        left: 20,
        top: 20,
        width: 300,
        height: 20,
        caption: 'Progresso de Compilação / Lote (TTimer + TProgressBar)',
        enabled: true,
        visible: true,
        tabOrder: 0,
        font: { name: 'MS Sans Serif', size: 9, color: '#0F172A', bold: true },
        events: {},
      },
      {
        id: 'pb-lote',
        name: 'ProgressBar1',
        type: 'TProgressBar',
        parentId: null,
        left: 20,
        top: 52,
        width: 472,
        height: 24,
        min: 0,
        max: 100,
        position: 20,
        enabled: true,
        visible: true,
        tabOrder: 1,
        events: {},
      },
      {
        id: 'btn-iniciar',
        name: 'BtnIniciar',
        type: 'TButton',
        parentId: null,
        left: 20,
        top: 92,
        width: 140,
        height: 30,
        caption: 'Iniciar Timer',
        enabled: true,
        visible: true,
        tabOrder: 2,
        events: { OnClick: 'BtnIniciarClick' },
      },
      {
        id: 'btn-pausar',
        name: 'BtnPausar',
        type: 'TButton',
        parentId: null,
        left: 172,
        top: 92,
        width: 140,
        height: 30,
        caption: 'Pausar',
        enabled: true,
        visible: true,
        tabOrder: 3,
        events: { OnClick: 'BtnPausarClick' },
      },
      {
        id: 'memo-log',
        name: 'MemoLog',
        type: 'TMemo',
        parentId: null,
        left: 20,
        top: 136,
        width: 472,
        height: 152,
        lines: ['Pronto para iniciar TTimer (Interval = 600ms).'],
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 4,
        events: {},
      },
      {
        id: 'tmr-main',
        name: 'Timer1',
        type: 'TTimer',
        parentId: null,
        left: 444,
        top: 92,
        width: 32,
        height: 32,
        enabled: false,
        visible: true,
        interval: 600,
        tabOrder: 5,
        events: { OnTimer: 'Timer1Timer' },
      },
    ],
    pascalSource: `unit uMonitor;

interface

uses
  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,
  Dialogs, StdCtrls, ComCtrls, ExtCtrls;

type
  TFrmMonitor = class(TForm)
    LblTitulo: TLabel;
    ProgressBar1: TProgressBar;
    BtnIniciar: TButton;
    BtnPausar: TButton;
    MemoLog: TMemo;
    Timer1: TTimer;
    procedure BtnIniciarClick(Sender: TObject);
    procedure BtnPausarClick(Sender: TObject);
    procedure Timer1Timer(Sender: TObject);
  private
    { Private declarations }
  public
    { Public declarations }
  end;

var
  FrmMonitor: TFrmMonitor;

implementation

{$R *.dfm}

procedure TFrmMonitor.BtnIniciarClick(Sender: TObject);
begin
  Timer1.Enabled := True;
  MemoLog.Lines.Add('Timer1 ativado às ' + TimeToStr(Now));
end;

procedure TFrmMonitor.BtnPausarClick(Sender: TObject);
begin
  Timer1.Enabled := False;
  MemoLog.Lines.Add('Timer1 pausado em ' + IntToStr(ProgressBar1.Position) + '%');
end;

procedure TFrmMonitor.Timer1Timer(Sender: TObject);
begin
  if ProgressBar1.Position >= ProgressBar1.Max then
  begin
    Timer1.Enabled := False;
    ShowMessage('Processamento de lote concluído!');
  end
  else
  begin
    ProgressBar1.Position := ProgressBar1.Position + 10;
    MemoLog.Lines.Add('Avanço: ' + IntToStr(ProgressBar1.Position) + '%');
  end;
end;

end.`,
  },
  {
    id: 'interbase-ibx',
    projectName: 'ConsultaInterBase.dpr',
    unitName: 'uConsultaIB',
    formName: 'FrmInterBase',
    formClass: 'TFrmInterBase',
    formCaption: 'Delphi 7 — InterBase Express (IBX)',
    formWidth: 560,
    formHeight: 380,
    formColor: '#D4D0C8',
    components: [
      {
        id: 'ib-db',
        name: 'IBDatabase1',
        type: 'TIBDatabase',
        parentId: null,
        left: 24,
        top: 24,
        width: 32,
        height: 32,
        databaseName: 'localhost:C:\\Dados\\EMPRESA.GDB',
        connected: false,
        enabled: true,
        visible: true,
        tabOrder: 0,
        events: {},
      },
      {
        id: 'ib-trn',
        name: 'IBTransaction1',
        type: 'TIBTransaction',
        parentId: null,
        left: 72,
        top: 24,
        width: 32,
        height: 32,
        active: false,
        enabled: true,
        visible: true,
        tabOrder: 1,
        events: {},
      },
      {
        id: 'ib-qry',
        name: 'IBQuery1',
        type: 'TIBQuery',
        parentId: null,
        left: 120,
        top: 24,
        width: 32,
        height: 32,
        sql: ['SELECT CODIGO, NOME, CIDADE FROM CLIENTES ORDER BY NOME'],
        active: false,
        enabled: true,
        visible: true,
        tabOrder: 2,
        events: {},
      },
      {
        id: 'ib-lbl-db',
        name: 'LblBanco',
        type: 'TLabel',
        parentId: null,
        left: 24,
        top: 72,
        width: 140,
        height: 16,
        caption: 'Caminho do Banco (.GDB):',
        enabled: true,
        visible: true,
        tabOrder: 3,
        events: {},
      },
      {
        id: 'ib-edt-db',
        name: 'EditDatabase',
        type: 'TEdit',
        parentId: null,
        left: 24,
        top: 92,
        width: 344,
        height: 24,
        text: 'localhost:C:\\Dados\\EMPRESA.GDB',
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 4,
        events: {},
      },
      {
        id: 'ib-btn-con',
        name: 'BtnConectar',
        type: 'TButton',
        parentId: null,
        left: 384,
        top: 90,
        width: 152,
        height: 28,
        caption: 'Conectar & Abrir Query',
        enabled: true,
        visible: true,
        tabOrder: 5,
        events: { OnClick: 'BtnConectarClick' },
      },
      {
        id: 'ib-btn-commit',
        name: 'BtnCommit',
        type: 'TButton',
        parentId: null,
        left: 384,
        top: 126,
        width: 152,
        height: 28,
        caption: 'Commit Transação',
        enabled: true,
        visible: true,
        tabOrder: 6,
        events: { OnClick: 'BtnCommitClick' },
      },
      {
        id: 'ib-memo',
        name: 'MemoSQL',
        type: 'TMemo',
        parentId: null,
        left: 24,
        top: 168,
        width: 512,
        height: 152,
        lines: ['Aguardando conexão IBDatabase1...'],
        color: '#FFFFFF',
        enabled: true,
        visible: true,
        tabOrder: 7,
        events: {},
      },
    ],
    pascalSource: `unit uConsultaIB;

interface

uses
  Windows, Messages, SysUtils, Variants, Classes, Graphics, Controls, Forms,
  Dialogs, StdCtrls, DB, IBCustomDataSet, IBDatabase, IBQuery;

type
  TFrmInterBase = class(TForm)
    IBDatabase1: TIBDatabase;
    IBTransaction1: TIBTransaction;
    IBQuery1: TIBQuery;
    LblBanco: TLabel;
    EditDatabase: TEdit;
    BtnConectar: TButton;
    BtnCommit: TButton;
    MemoSQL: TMemo;
    procedure BtnConectarClick(Sender: TObject);
    procedure BtnCommitClick(Sender: TObject);
  private
    { Private declarations }
  public
    { Public declarations }
  end;

var
  FrmInterBase: TFrmInterBase;

implementation

{$R *.dfm}

procedure TFrmInterBase.BtnConectarClick(Sender: TObject);
begin
  IBDatabase1.DatabaseName := EditDatabase.Text;
  IBDatabase1.Connected := True;
  IBTransaction1.StartTransaction;
  IBQuery1.Close;
  IBQuery1.SQL.Clear;
  IBQuery1.SQL.Add('SELECT CODIGO, NOME, CIDADE FROM CLIENTES ORDER BY NOME');
  IBQuery1.Open;
  MemoSQL.Lines.Add('Conectado em: ' + IBDatabase1.DatabaseName);
  MemoSQL.Lines.Add('Query ativa! Registros retornados: ' + IntToStr(IBQuery1.RecordCount));
end;

procedure TFrmInterBase.BtnCommitClick(Sender: TObject);
begin
  IBTransaction1.Commit;
  IBQuery1.Close;
  MemoSQL.Lines.Add('Transação confirmada (Commit) às ' + TimeToStr(Now));
end;

end.`,
  },
];

export const DELPHI7_BINARY_TARGETS: Record<string, ReaAnalysisReport> = {
  'delphi32.exe': {
    targetName: 'delphi32.exe (Borland Delphi 7 Enterprise IDE)',
    targetType: 'PE32 Executable',
    fileSizeBytes: 548864,
    sha256Prefix: 'D7B04F71',
    compilerSignature: 'Borland Delphi 7.0 (Build 4.453 / RTL70 + VCL70)',
    architecture: 'x86 (I386 / Win32)',
    imageBase: '0x00400000',
    entryPointRva: '0x00072B40',
    isBorlandDelphi7: true,
    classificationNotes:
      'Executável shell do IDE Borland Delphi 7. Orquestra pacotes BPL (coreide70.bpl, vcldesigner70.bpl, dcc70.dll) através de interfaces OTA (Open Tools API).',
    limits: {
      maxBytesScanned: 16 * 1024 * 1024,
      maxStringsExtracted: 180,
      truncated: false,
    },
    stages: [
      {
        id: 'discover-classify',
        stage: 'discover-classify',
        label: 'Descoberta & Classificação',
        status: 'pass',
        summary: 'PE32 Win32 identificado com cabeçalho Borland padrão (ImageBase 0x00400000) e dependência de pacotes runtime BPL.',
        evidenceCount: 4,
        evidenceRefs: [
          'Assinatura PE\\0\\0 @ 0x00000100 · Machine 0x014C (I386)',
          'DVCLAL (Delphi VCL License Verification Resource) presente em .rsrc',
        ],
        obligations: ['Confirmar se o shell usa pacotes dinâmicos (.bpl) ou linkagem estática'],
      },
      {
        id: 'static-analysis',
        stage: 'static-analysis',
        label: 'Análise Estática PE & Seções',
        status: 'pass',
        summary: '6 seções clássicas do linker Borland mapeadas (CODE, DATA, BSS, .idata, .rsrc, .reloc) com imports para rtl70.bpl, vcl70.bpl e coreide70.bpl.',
        evidenceCount: 6,
        evidenceRefs: [
          'Seção CODE @ 0x00001000 (Código x86 de inicialização IDE)',
          'IAT .idata vincula dcc70.dll (compilador in-process) e coreide70.bpl',
        ],
        obligations: ['Separar núcleo do shell das bibliotecas de designer de formulário'],
      },
      {
        id: 'dfm-tpf0-decode',
        stage: 'dfm-tpf0-decode',
        label: 'Decodificação DFM (TPF0)',
        status: 'pass',
        summary: '3 recursos TPF0 principais mapeados: TAppBuilder (Janela Principal + Paleta), TPropertyInspector (Object Inspector) e TEditWindow (Editor Object Pascal).',
        evidenceCount: 3,
        evidenceRefs: [
          'AppBuilder:TAppBuilder @ 0x00062A10 (TPF0 Binary)',
          'PropertyInspector:TPropertyInspector @ 0x00067E40 (TPF0 Binary)',
        ],
        obligations: ['Reconstruir layout de docking, Paleta de Componentes e Inspetor de Objetos'],
      },
      {
        id: 'rtti-vmt-map',
        stage: 'rtti-vmt-map',
        label: 'Mapeamento RTTI & Hierarquia VCL',
        status: 'pass',
        summary: 'RTTI publicado mapeado para TAppBuilder, TComponentPalette, TObjectInspector, TFormDesigner e TCodeEditor.',
        evidenceCount: 8,
        evidenceRefs: [
          'VMT TAppBuilder < TForm @ 0x0043A120',
          'VMT TObjectInspector < TForm @ 0x00441B90',
        ],
        obligations: ['Mapear propriedades publicadas via PPropInfo / TypInfo.pas'],
      },
      {
        id: 'verify-reconstruction-closure',
        stage: 'verify-reconstruction-closure',
        label: 'Fechamento de Reconstrução',
        status: 'pass',
        summary: 'Fluxos centrais do IDE (Paleta -> Form Designer -> Object Inspector -> Editor .pas/.dfm -> Execução F9) verificados e reconstruídos neste Studio.',
        evidenceCount: 4,
        evidenceRefs: [
          'Ciclo completo de criação visual DFM + geração de Unit .pas reconstruído',
        ],
        obligations: ['Manter paridade entre propriedades visuais DFM e declarações published em Pascal'],
      },
    ],
    sections: [
      { name: 'CODE', virtualAddress: '0x00001000', virtualSize: 284120, rawOffset: '0x00000400', rawSize: 284160, characteristics: ['CODE', 'EXEC', 'READ'], role: 'Código Nativo x86 (Object Pascal compilado)' },
      { name: 'DATA', virtualAddress: '0x00047000', virtualSize: 42800, rawOffset: '0x00045A00', rawSize: 43008, characteristics: ['IDATA', 'READ', 'WRITE'], role: 'Dados inicializados, VMTs e literais' },
      { name: 'BSS', virtualAddress: '0x00052000', virtualSize: 16384, rawOffset: '0x00000000', rawSize: 0, characteristics: ['READ', 'WRITE'], role: 'Variáveis globais não inicializadas' },
      { name: '.idata', virtualAddress: '0x00056000', virtualSize: 36400, rawOffset: '0x00050200', rawSize: 36864, characteristics: ['IDATA', 'READ', 'WRITE'], role: 'Import Address Table (Win32 API / BPLs)' },
      { name: '.rsrc', virtualAddress: '0x0005F000', virtualSize: 148200, rawOffset: '0x00059200', rawSize: 148480, characteristics: ['IDATA', 'READ'], role: 'Recursos Win32 (DFMs TPF0, DVCLAL, PACKAGEINFO, Ícones)' },
      { name: '.reloc', virtualAddress: '0x00084000', virtualSize: 28160, rawOffset: '0x0007D600', rawSize: 28672, characteristics: ['IDATA', 'READ'], role: 'Tabela de realocação de endereços base' },
    ],
    rttiClasses: [
      { className: 'TAppBuilder', parentClass: 'TForm', unitName: 'AppMain.pas', offset: '0x00047120', methodsCount: 42, properties: ['ComponentPalette', 'SpeedBar', 'MainMenu', 'ActiveProject'], verified: true },
      { className: 'TObjectInspector', parentClass: 'TForm', unitName: 'PropInsp.pas', offset: '0x00048A40', methodsCount: 28, properties: ['PropList', 'EventList', 'ComponentSelector', 'ActiveControl'], verified: true },
      { className: 'TFormDesigner', parentClass: 'TComponent', unitName: 'Designers.pas', offset: '0x00049F10', methodsCount: 34, properties: ['GridSizeX', 'GridSizeY', 'SnapToGrid', 'Selection'], verified: true },
      { className: 'TForm', parentClass: 'TScrollingWinControl', unitName: 'Forms.pas', offset: '0x0004B200', methodsCount: 31, properties: ['Caption', 'ClientWidth', 'ClientHeight', 'Color', 'OnCreate'], verified: true },
      { className: 'TButton', parentClass: 'TButtonControl', unitName: 'StdCtrls.pas', offset: '0x0004B800', methodsCount: 14, properties: ['Caption', 'ModalResult', 'Default', 'OnClick'], verified: true },
      { className: 'TEdit', parentClass: 'TCustomEdit', unitName: 'StdCtrls.pas', offset: '0x0004BC20', methodsCount: 18, properties: ['Text', 'MaxLength', 'ReadOnly', 'OnChange'], verified: true },
      { className: 'TListBox', parentClass: 'TCustomListBox', unitName: 'StdCtrls.pas', offset: '0x0004C080', methodsCount: 21, properties: ['Items', 'ItemIndex', 'MultiSelect', 'OnDblClick'], verified: true },
      { className: 'TTimer', parentClass: 'TComponent', unitName: 'ExtCtrls.pas', offset: '0x0004C610', methodsCount: 6, properties: ['Enabled', 'Interval', 'OnTimer'], verified: true },
    ],
    imports: [
      { dll: 'rtl70.bpl', symbols: ['@System@TObject@', '@Classes@TStream@ReadComponent', '@Typinfo@GetPropInfo', '@Sysutils@IntToStr'] },
      { dll: 'vcl70.bpl', symbols: ['@Forms@TApplication@Run', '@Forms@TForm@', '@Stdctrls@TButton@', '@Controls@TWinControl@'] },
      { dll: 'coreide70.bpl', symbols: ['IDEInitialize', 'CreatePropertyInspector', 'OpenToolsRegisterDesigner'] },
      { dll: 'dcc70.dll', symbols: ['CompileUnit', 'LinkProject', 'EmitDebugSymbols'] },
      { dll: 'user32.dll', symbols: ['CreateWindowExA', 'DispatchMessageA', 'GetMessageA', 'SetWindowTextA'] },
      { dll: 'kernel32.dll', symbols: ['LoadLibraryA', 'GetProcAddress', 'VirtualAlloc', 'ExitProcess'] },
    ],
    stringsSample: [
      { offset: '0x00012A40', value: 'Borland Delphi 7', category: 'RTL' },
      { offset: '0x00012A88', value: 'TAppBuilder', category: 'VCL' },
      { offset: '0x00012AC0', value: 'TPropertyInspector', category: 'VCL' },
      { offset: '0x00013110', value: 'TPF0', category: 'VCL' },
      { offset: '0x00013490', value: 'DVCLAL', category: 'VCL' },
      { offset: '0x00014200', value: 'vcl70.bpl', category: 'Win32' },
      { offset: '0x00014228', value: 'dcc70.dll', category: 'Win32' },
      { offset: '0x00015800', value: 'Object Inspector', category: 'UI' },
      { offset: '0x00015830', value: 'Standard', category: 'UI' },
      { offset: '0x00015850', value: 'Additional', category: 'UI' },
    ],
    extractedForms: [
      {
        name: 'AppBuilderShell',
        offset: '0x00062A10',
        format: 'DFM Text',
        sizeBytes: 1120,
        rootFormClass: 'TAppBuilder',
        componentCount: 8,
        dfmText: `object AppBuilder: TAppBuilder
  Left = 120
  Top = 80
  Width = 580
  Height = 360
  Caption = 'Borland Delphi 7 - Project1'
  Color = clBtnFace
  object PanelToolbar: TPanel
    Left = 8
    Top = 8
    Width = 548
    Height = 44
    Caption = 'Barra de Ferramentas & Paleta VCL (Standard | Additional | Win32)'
    Color = clNavy
  end
  object PanelInspector: TPanel
    Left = 8
    Top = 60
    Width = 188
    Height = 250
    Caption = 'Object Inspector'
    Color = clSilver
  end
  object LblPropCaption: TLabel
    Left = 20
    Top = 96
    Width = 140
    Height = 16
    Caption = 'Caption = Form1'
  end
  object EditPropValue: TEdit
    Left = 20
    Top = 120
    Width = 160
    Height = 24
    Text = 'Minha Aplicação Delphi 7'
  end
  object BtnAplicar: TButton
    Left = 20
    Top = 156
    Width = 160
    Height = 28
    Caption = 'Aplicar no Form'
    OnClick = BtnAplicarClick
  end
  object PanelDesigner: TGroupBox
    Left = 208
    Top = 60
    Width = 348
    Height = 250
    Caption = 'Form1 : TForm1 (Designer)'
  end
  object LblPreview: TLabel
    Left = 228
    Top = 104
    Width = 308
    Height = 24
    Caption = 'Form1 Caption Preview'
  end
  object BtnCompilar: TBitBtn
    Left = 228
    Top = 264
    Width = 140
    Height = 30
    Caption = 'Testar Evento (F9)'
    OnClick = BtnCompilarClick
  end
end`,
      },
    ],
    hexPreview: [
      { offset: '0x00000000', hex: '4D 5A 90 00 03 00 00 00  04 00 00 00 FF FF 00 00', ascii: 'MZ..............' },
      { offset: '0x00000010', hex: 'B8 00 00 00 00 00 00 00  40 00 00 00 00 00 00 00', ascii: '........@.......' },
      { offset: '0x00000020', hex: '00 00 00 00 00 00 00 00  00 00 00 00 00 00 00 00', ascii: '................' },
      { offset: '0x00000030', hex: '00 00 00 00 00 00 00 00  00 00 00 00 00 01 00 00', ascii: '................' },
      { offset: '0x00000040', hex: '0E 1F BA 0E 00 B4 09 CD  21 B8 01 4C CD 21 54 68', ascii: '........!..L.!Th' },
      { offset: '0x00000050', hex: '69 73 20 70 72 6F 67 72  61 6D 20 6D 75 73 74 20', ascii: 'is program must ' },
      { offset: '0x00000060', hex: '62 65 20 72 75 6E 20 75  6E 64 65 72 20 57 69 6E', ascii: 'be run under Win' },
      { offset: '0x00000070', hex: '33 32 0D 0A 24 37 00 00  00 00 00 00 00 00 00 00', ascii: '32..$7..........' },
    ],
    unknowns: [
      'Implementação interna do linker incremental em dcc70.dll requer análise dedicada de código x86 fora do escopo de recursos DFM.',
    ],
  },
  'vcl70.bpl': {
    targetName: 'vcl70.bpl (Visual Component Library Runtime Package)',
    targetType: 'BPL Package',
    fileSizeBytes: 1384960,
    sha256Prefix: '70BC1109',
    compilerSignature: 'Borland Delphi 7 Package (Flags: RunOnly, Designtime-Split)',
    architecture: 'x86 (I386 / Win32)',
    imageBase: '0x40000000',
    entryPointRva: '0x00001200',
    isBorlandDelphi7: true,
    classificationNotes:
      'Pacote dinâmico BPL contendo a árvore completa de controles visuais (TControl -> TWinControl -> TForm) e o motor de serialização binária TReader/TWriter (TPF0).',
    limits: {
      maxBytesScanned: 16 * 1024 * 1024,
      maxStringsExtracted: 180,
      truncated: false,
    },
    stages: [
      {
        id: 'discover-classify',
        stage: 'discover-classify',
        label: 'Descoberta & Classificação',
        status: 'pass',
        summary: 'Pacote BPL Win32 identificado com tabela de exportação de símbolos mangled Borland (@Forms@, @Stdctrls@, @Controls@).',
        evidenceCount: 3,
        evidenceRefs: ['ImageBase 0x40000000 (DLL Flag ativo)', 'Recurso PACKAGEINFO presente'],
        obligations: ['Mapear unidades exportadas pelo pacote VCL'],
      },
      {
        id: 'static-analysis',
        stage: 'static-analysis',
        label: 'Análise Estática PE & Seções',
        status: 'pass',
        summary: 'Seção .edata expõe mais de 4.200 símbolos de classes, VMTs e procedimentos da VCL70.',
        evidenceCount: 4,
        evidenceRefs: ['.edata @ 0x0009A000', 'Importa rtl70.bpl e comctl32.dll'],
        obligations: ['Correlacionar classes exportadas com controles Win32'],
      },
      {
        id: 'dfm-tpf0-decode',
        stage: 'dfm-tpf0-decode',
        label: 'Decodificação DFM (TPF0)',
        status: 'partial',
        summary: 'vcl70.bpl fornece o codificador/decodificador TReader.ReadComponent para streams TPF0; contém apenas diálogos internos (TLoginDialog, TPrintSetupDialog).',
        evidenceCount: 1,
        evidenceRefs: ['LoginDialog:TLoginDialog @ 0x00138400'],
        obligations: ['Documentar opcodes vaInt8..vaUTF8String do TPF0'],
      },
      {
        id: 'rtti-vmt-map',
        stage: 'rtti-vmt-map',
        label: 'Mapeamento RTTI & Hierarquia VCL',
        status: 'pass',
        summary: 'Hierarquia completa TObject -> TPersistent -> TComponent -> TControl -> TWinControl reconstruída via VMT.',
        evidenceCount: 6,
        evidenceRefs: ['TWinControl.WndProc despacha WM_COMMAND e WM_NOTIFY para eventos OnClick/OnChange'],
        obligations: ['Preservar modelo de despacho de mensagens Win32 -> Method Pointer'],
      },
      {
        id: 'verify-reconstruction-closure',
        stage: 'verify-reconstruction-closure',
        label: 'Fechamento de Reconstrução',
        status: 'pass',
        summary: 'Controles padrão VCL (TButton, TEdit, TLabel, TCheckBox, TListBox, TPanel, TProgressBar, TTimer) mapeados para o renderizador web.',
        evidenceCount: 3,
        evidenceRefs: ['15 componentes VCL reconstruídos com propriedades e eventos fiéis'],
        obligations: ['Validar paridade visual e semântica com Win32'],
      },
    ],
    sections: [
      { name: 'CODE', virtualAddress: '0x00001000', virtualSize: 782000, rawOffset: '0x00000400', rawSize: 782336, characteristics: ['CODE', 'EXEC', 'READ'], role: 'Código Nativo x86 (Object Pascal compilado)' },
      { name: 'DATA', virtualAddress: '0x000C1000', virtualSize: 94000, rawOffset: '0x000BF400', rawSize: 94208, characteristics: ['IDATA', 'READ', 'WRITE'], role: 'Dados inicializados, VMTs e literais' },
      { name: '.edata', virtualAddress: '0x000D9000', virtualSize: 215040, rawOffset: '0x000D6400', rawSize: 215040, characteristics: ['IDATA', 'READ'], role: 'Export Address Table (Pacotes BPL / DLLs)' },
      { name: '.idata', virtualAddress: '0x0010E000', virtualSize: 48128, rawOffset: '0x0010AC00', rawSize: 48128, characteristics: ['IDATA', 'READ', 'WRITE'], role: 'Import Address Table (Win32 API / BPLs)' },
      { name: '.rsrc', virtualAddress: '0x0011A000', virtualSize: 162000, rawOffset: '0x00116800', rawSize: 162304, characteristics: ['IDATA', 'READ'], role: 'Recursos Win32 (DFMs TPF0, DVCLAL, PACKAGEINFO, Ícones)' },
    ],
    rttiClasses: [
      { className: 'TControl', parentClass: 'TComponent', unitName: 'Controls.pas', offset: '0x000C1200', methodsCount: 48, properties: ['Left', 'Top', 'Width', 'Height', 'Enabled', 'Visible'], verified: true },
      { className: 'TWinControl', parentClass: 'TControl', unitName: 'Controls.pas', offset: '0x000C2800', methodsCount: 64, properties: ['Handle', 'TabOrder', 'TabStop', 'Controls'], verified: true },
      { className: 'TProgressBar', parentClass: 'TWinControl', unitName: 'ComCtrls.pas', offset: '0x000C5900', methodsCount: 16, properties: ['Min', 'Max', 'Position', 'Step'], verified: true },
      { className: 'TStringGrid', parentClass: 'TCustomDrawGrid', unitName: 'Grids.pas', offset: '0x000C7A10', methodsCount: 32, properties: ['ColCount', 'RowCount', 'Cells'], verified: true },
    ],
    imports: [
      { dll: 'rtl70.bpl', symbols: ['@Classes@TReader@', '@Classes@TWriter@', '@Classes@RegisterClass'] },
      { dll: 'comctl32.dll', symbols: ['InitCommonControlsEx', 'ImageList_Create'] },
      { dll: 'gdi32.dll', symbols: ['CreateFontIndirectA', 'BitBlt', 'SelectObject'] },
    ],
    stringsSample: [
      { offset: '0x000D9100', value: 'PACKAGEINFO', category: 'VCL' },
      { offset: '0x000D9140', value: '@Forms@TForm@', category: 'VCL' },
      { offset: '0x000D9210', value: '@Stdctrls@TButton@Click$', category: 'VCL' },
      { offset: '0x000DA040', value: 'comctl32.dll', category: 'Win32' },
    ],
    extractedForms: [],
    hexPreview: [
      { offset: '0x00000000', hex: '4D 5A 50 00 02 00 00 00  04 00 0F 00 FF FF 00 00', ascii: 'MZP.............' },
      { offset: '0x00000010', hex: 'B8 00 00 00 00 00 00 00  40 00 1A 00 00 00 00 00', ascii: '........@.......' },
    ],
    unknowns: ['Pacotes de terceiros não estão vinculados ao vcl70.bpl base.'],
  },
};
