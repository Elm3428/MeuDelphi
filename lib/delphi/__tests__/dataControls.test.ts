import { describe, expect, it } from 'vitest';
import {
  COMPONENT_REGISTRY,
  PALETTE_CATEGORIES,
  createDefaultComponent,
} from '@/lib/delphi/componentRegistry';
import { parseTextDfm, serializeToDfm } from '@/lib/delphi/dfmCodec';
import { executePascalEvent } from '@/lib/delphi/pascalRuntime';
import type { DelphiProject } from '@/lib/delphi/types';

describe('Data Controls palette & runtime support', () => {
  it('inclui a aba Data Controls com os 10 componentes visuais registrados', () => {
    expect(PALETTE_CATEGORIES).toContain('Data Controls');

    const expectedTypes = [
      'TDBGrid',
      'TDBNavigator',
      'TDBText',
      'TDBEdit',
      'TDBMemo',
      'TDBCheckBox',
      'TDBListBox',
      'TDBComboBox',
      'TDBLookupComboBox',
      'TDBRadioGroup',
    ] as const;

    for (const type of expectedTypes) {
      const def = COMPONENT_REGISTRY[type];
      expect(def).toBeDefined();
      expect(def.paletteCategory).toBe('Data Controls');
      expect(def.isNonVisual).toBe(false);
    }
  });

  it('serializa e analisa DataSource, DataField e ReadOnly no DFM', () => {
    const ds = createDefaultComponent('TDataSource', [], 16, 16);
    const grid = createDefaultComponent('TDBGrid', [ds], 16, 64);
    grid.dataSource = ds.name;
    grid.readOnly = true;

    const dbEdit = createDefaultComponent('TDBEdit', [ds, grid], 16, 216);
    dbEdit.dataSource = ds.name;
    dbEdit.dataField = 'NOME';

    const dbNav = createDefaultComponent('TDBNavigator', [ds, grid, dbEdit], 16, 256);
    dbNav.dataSource = ds.name;

    const project: DelphiProject = {
      id: 'test-data-controls',
      projectName: 'DataControlsTest.dpr',
      unitName: 'uDataControlsTest',
      formName: 'Form1',
      formClass: 'TForm1',
      formCaption: 'Data Controls Test',
      formWidth: 560,
      formHeight: 360,
      formColor: '#D4D0C8',
      components: [ds, grid, dbEdit, dbNav],
      pascalSource: '',
    };

    const dfm = serializeToDfm(project);
    expect(dfm).toContain('object DBGrid1: TDBGrid');
    expect(dfm).toContain('DataSource = DataSource1');
    expect(dfm).toContain('ReadOnly = True');
    expect(dfm).toContain("DataField = 'NOME'");
    expect(dfm).toContain('object DBNavigator1: TDBNavigator');

    const parsed = parseTextDfm(dfm);
    const parsedGrid = parsed.components.find((c) => c.name === 'DBGrid1');
    const parsedEdit = parsed.components.find((c) => c.name === 'DBEdit1');

    expect(parsedGrid?.dataSource).toBe('DataSource1');
    expect(parsedGrid?.readOnly).toBe(true);
    expect(parsedEdit?.dataSource).toBe('DataSource1');
    expect(parsedEdit?.dataField).toBe('NOME');
  });

  it('lê e altera DataSource, DataField e Clear em controles TDB* via Object Pascal', () => {
    const dbEdit = createDefaultComponent('TDBEdit', [], 16, 16);
    dbEdit.dataSource = 'DataSource1';
    dbEdit.dataField = 'CIDADE';
    dbEdit.text = 'Campinas';

    const btn = createDefaultComponent('TButton', [dbEdit], 16, 64);
    btn.events.OnClick = 'Button1Click';

    const pascal = `unit Unit1;
interface
type
  TForm1 = class(TForm)
    DBEdit1: TDBEdit;
    Button1: TButton;
    procedure Button1Click(Sender: TObject);
  end;
implementation
procedure TForm1.Button1Click(Sender: TObject);
begin
  ShowMessage(DBEdit1.DataSource + ':' + DBEdit1.DataField);
  DBEdit1.DataField := 'NOME';
  DBEdit1.Clear;
end;
end.`;

    const res = executePascalEvent(pascal, 'Button1Click', [dbEdit, btn], 'Button1', {
      formCaption: 'Form1',
      setFormCaption: () => {},
    });

    expect(res.error).toBeUndefined();
    expect(res.messages).toEqual(['DataSource1:CIDADE']);
    const updatedEdit = res.updatedComponents.find((c) => c.name === 'DBEdit1');
    expect(updatedEdit?.dataField).toBe('NOME');
    expect(updatedEdit?.text).toBe('');
  });
});
