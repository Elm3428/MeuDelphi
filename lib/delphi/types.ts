export type VclComponentType =
  | 'TForm'
  | 'TButton'
  | 'TBitBtn'
  | 'TSpeedButton'
  | 'TLabel'
  | 'TEdit'
  | 'TMemo'
  | 'TCheckBox'
  | 'TRadioButton'
  | 'TListBox'
  | 'TComboBox'
  | 'TPanel'
  | 'TGroupBox'
  | 'TProgressBar'
  | 'TStringGrid'
  | 'TTimer'
  | 'TDataSource'
  | 'TClientDataSet'
  | 'TDataSetProvider'
  | 'TXMLTransform'
  | 'TXMLTransformProvider'
  | 'TXMLTransformClient'
  | 'TDBGrid'
  | 'TDBNavigator'
  | 'TDBText'
  | 'TDBEdit'
  | 'TDBMemo'
  | 'TDBCheckBox'
  | 'TDBListBox'
  | 'TDBComboBox'
  | 'TDBLookupComboBox'
  | 'TDBRadioGroup'
  | 'TSQLConnection'
  | 'TSQLDataSet'
  | 'TSQLQuery'
  | 'TSQLStoredProc'
  | 'TSQLTable'
  | 'TSQLMonitor'
  | 'TIBDatabase'
  | 'TIBTransaction'
  | 'TIBTable'
  | 'TIBQuery'
  | 'TIBDataSet'
  | 'TIBSQL'
  | 'TIBStoredProc'
  | 'TIBUpdateSQL';

export type PaletteCategory =
  | 'Standard'
  | 'Additional'
  | 'Win32'
  | 'System'
  | 'Data Access'
  | 'Data Controls'
  | 'dbExpress'
  | 'InterBase';

export interface VclFontConfig {
  name: string;
  size: number;
  color: string;
  bold?: boolean;
  italic?: boolean;
}

export interface VclComponent {
  id: string;
  name: string;
  type: VclComponentType;
  parentId: string | null;
  left: number;
  top: number;
  width: number;
  height: number;
  caption?: string;
  text?: string;
  color?: string;
  enabled: boolean;
  visible: boolean;
  checked?: boolean;
  items?: string[];
  lines?: string[];
  itemIndex?: number;
  max?: number;
  min?: number;
  position?: number;
  interval?: number;
  tag?: number;
  readOnly?: boolean;
  tabOrder: number;
  databaseName?: string;
  tableName?: string;
  sql?: string[];
  connected?: boolean;
  active?: boolean;
  dataSet?: string;
  autoEdit?: boolean;
  providerName?: string;
  fileName?: string;
  dataSource?: string;
  dataField?: string;
  connectionName?: string;
  driverName?: string;
  sqlConnection?: string;
  storedProcName?: string;
  font?: VclFontConfig;
  events: {
    OnClick?: string;
    OnChange?: string;
    OnDblClick?: string;
    OnCreate?: string;
    OnTimer?: string;
    AfterOpen?: string;
    BeforeConnect?: string;
    OnDataChange?: string;
    OnStateChange?: string;
  };
}

export interface DelphiProject {
  id: string;
  projectName: string;
  unitName: string;
  formName: string;
  formClass: string;
  formCaption: string;
  formWidth: number;
  formHeight: number;
  formColor: string;
  components: VclComponent[];
  pascalSource: string;
}

export type ReaStageStatus = 'pass' | 'partial' | 'unknown' | 'truncated';

export interface ReaStageRecord {
  id: string;
  stage: string;
  label: string;
  status: ReaStageStatus;
  summary: string;
  evidenceCount: number;
  evidenceRefs: string[];
  obligations: string[];
}

export interface PeSectionInfo {
  name: string;
  virtualAddress: string;
  virtualSize: number;
  rawOffset: string;
  rawSize: number;
  characteristics: string[];
  role: string;
}

export interface RttiClassEntry {
  className: string;
  parentClass: string;
  unitName: string;
  offset: string;
  methodsCount: number | null;
  properties: string[];
  verified: boolean;
  detectionSource?: 'dfm' | 'heuristic' | 'preset';
}

export interface ExtractedDfmResource {
  name: string;
  offset: string;
  format: 'TPF0 Binary' | 'DFM Text';
  sizeBytes: number;
  dfmText: string;
  rootFormClass: string;
  componentCount: number;
}

export interface ReaAnalysisReport {
  targetName: string;
  targetType: 'PE32 Executable' | 'BPL Package' | 'DFM Form Resource' | 'Object Pascal Unit';
  fileSizeBytes: number;
  sha256: string;
  isIllustrativeExample?: boolean;
  compilerSignature: string;
  architecture: string;
  imageBase: string;
  entryPointRva: string;
  isBorlandDelphi7: boolean;
  classificationNotes: string;
  limits: {
    maxBytesScanned: number;
    maxStringsExtracted: number;
    truncated: boolean;
  };
  stages: ReaStageRecord[];
  sections: PeSectionInfo[];
  rttiClasses: RttiClassEntry[];
  imports: { dll: string; symbols: string[] }[];
  stringsSample: { offset: string; value: string; category: 'VCL' | 'Win32' | 'UI' | 'RTL' }[];
  extractedForms: ExtractedDfmResource[];
  hexPreview: { offset: string; hex: string; ascii: string }[];
  unknowns: string[];
}
