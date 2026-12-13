import { describe, expect, it } from 'vitest';
import {
  COMPONENT_REGISTRY,
  PALETTE_CATEGORIES,
  createDefaultComponent,
} from '@/lib/delphi/componentRegistry';
import { parseTextDfm, serializeToDfm } from '@/lib/delphi/dfmCodec';
import { executePascalEvent } from '@/lib/delphi/pascalRuntime';
import type { DelphiProject } from '@/lib/delphi/types';

describe('Data Access palette & runtime support', () => {
  it('inclui a aba Data Access com os 6 componentes Delphi 7 registrados', () => {
    expect(PALETTE_CATEGORIES).toContain('Data Access');

    const expectedTypes = [
      'TDataSource',
      'TClientDataSet',
      'TDataSetProvider',
      'TXMLTransform',
      'TXMLTransformProvider',
      'TXMLTransformClient',
    ] as const;

    for (const type of expectedTypes) {
      const def = COMPONENT_REGISTRY[type];
      expect(def).toBeDefined();
      expect(def.paletteCategory).toBe('Data Access');
      expect(def.isNonVisual).toBe(true);
    }
  });

  it('cria valores padrão válidos e faz round-trip no DFM', () => {
    const ds = createDefaultComponent('TDataSource', [], 24, 24);
    ds.dataSet = 'ClientDataSet1';
    ds.events.OnDataChange = 'DataSource1DataChange';

    const cds = createDefaultComponent('TClientDataSet', [ds], 64, 24);
    cds.providerName = 'DataSetProvider1';
    cds.fileName = 'clientes.xml';

    const dsp = createDefaultComponent('TDataSetProvider', [ds, cds], 104, 24);
    dsp.dataSet = 'IBQuery1';

    const xml = createDefaultComponent('TXMLTransform', [ds, cds, dsp], 144, 24);
    xml.fileName = 'origem.xml';

    const project: DelphiProject = {
      id: 'test-data-access',
      projectName: 'DataAccessTest.dpr',
      unitName: 'uDataAccessTest',
      formName: 'Form1',
      formClass: 'TForm1',
      formCaption: 'Data Access Test',
      formWidth: 520,
      formHeight: 340,
      formColor: '#D4D0C8',
      components: [ds, cds, dsp, xml],
      pascalSource: '',
    };

    const dfm = serializeToDfm(project);
    expect(dfm).toContain('object DataSource1: TDataSource');
    expect(dfm).toContain('DataSet = ClientDataSet1');
    expect(dfm).toContain('AutoEdit = True');
    expect(dfm).toContain('OnDataChange = DataSource1DataChange');
    expect(dfm).toContain("ProviderName = 'DataSetProvider1'");
    expect(dfm).toContain("FileName = 'clientes.xml'");
    expect(dfm).toContain("SourceXmlFile = 'origem.xml'");

    const parsed = parseTextDfm(dfm);
    expect(parsed.components).toHaveLength(4);
    const parsedDs = parsed.components.find((c) => c.name === 'DataSource1');
    const parsedCds = parsed.components.find((c) => c.name === 'ClientDataSet1');
    const parsedXml = parsed.components.find((c) => c.name === 'XMLTransform1');

    expect(parsedDs?.dataSet).toBe('ClientDataSet1');
    expect(parsedDs?.autoEdit).toBe(true);
    expect(parsedDs?.events.OnDataChange).toBe('DataSource1DataChange');
    expect(parsedCds?.providerName).toBe('DataSetProvider1');
    expect(parsedCds?.fileName).toBe('clientes.xml');
    expect(parsedXml?.fileName).toBe('origem.xml');
  });

  it('suporta DataSource.DataSet.Open e ClientDataSet.Open no interpretador Pascal', () => {
    const cds = createDefaultComponent('TClientDataSet', [], 24, 24);
    const ds = createDefaultComponent('TDataSource', [cds], 64, 24);
    ds.dataSet = cds.name;
    const btn = createDefaultComponent('TButton', [cds, ds], 24, 80);
    btn.events.OnClick = 'Button1Click';

    const pascal = `unit Unit1;
interface
type
  TForm1 = class(TForm)
    ClientDataSet1: TClientDataSet;
    DataSource1: TDataSource;
    Button1: TButton;
    procedure Button1Click(Sender: TObject);
  end;
implementation
procedure TForm1.Button1Click(Sender: TObject);
begin
  DataSource1.DataSet.Open;
  if ClientDataSet1.Active then
    ShowMessage('DataSet aberto via DataSource');
end;
end.`;

    const res = executePascalEvent(pascal, 'Button1Click', [cds, ds, btn], 'Button1', {
      formCaption: 'Form1',
      setFormCaption: () => {},
    });

    expect(res.error).toBeUndefined();
    expect(res.messages).toEqual(['DataSet aberto via DataSource']);
    expect(res.updatedComponents.find((c) => c.name === 'ClientDataSet1')?.active).toBe(true);
  });
});
