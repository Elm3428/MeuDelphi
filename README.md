# Delphi 7 REA Studio

Simulador educativo da IDE do **Borland Delphi 7** combinado com um painel de **engenharia reversa de binários PE32/DFM (pipeline REA)**. Toda a execução, decodificação e análise rodam localmente no navegador (client-side), sem chamadas de rede ou envio de binários para servidores externos.

## Funcionalidades Principais

- **Designer Visual VCL & Paleta InterBase (IBX)**: posicionamento e redimensionamento com grade de 8 px, renderização aninhada de filhos relativa ao container pai (`TPanel`, `TGroupBox`), e componentes não visuais (`TTimer`, `TIBDatabase`, `TIBTransaction`, `TIBTable`, `TIBQuery`, `TIBDataSet`, `TIBSQL`, `TIBStoredProc`, `TIBUpdateSQL`).
- **Object Inspector**: validação de identificadores Pascal (`^[A-Za-z_]\w*$`) e nomes duplicados com commit em `Enter`/`blur`, além de edição numérica com rascunho livre e clamp ao confirmar.
- **Editor Object Pascal + Interpretador AST (`F9`)**:
  - Sincronização incremental da unit `.pas` (preserva código manual, `uses` extras, variáveis globais, funções auxiliares e handlers órfãos).
  - Tokenizer, parser recursivo-descendente e avaliador AST com limite de 100.000 passos contra laços infinitos e mensagens de erro com linha e coluna em PT-BR.
- **Codec DFM / TPF0**:
  - Round-trip de DFM textual com suporte a strings multi-linha (`'abc' +`), `Font.Height`, `ClientWidth`/`ClientHeight` e blocos de coleção `item..end`.
  - Decodificador binário `TPF0` com suporte a `vaExtended` (80 bits), `vaSingle`, `vaCurrency`, `vaDate`, `vaWString`, `vaUTF8String`, `vaInt64`, `vaCollection` e detecção explícita de truncamento.
  - Persistência automática no `localStorage` (debounce de 500 ms) e importação/exportação de arquivos `.pas` e `.dfm`.
- **Pipeline REA (Engenharia Reversa)**:
  - Cálculo real de **SHA-256** via Web Crypto (`crypto.subtle.digest`).
  - Parser da **Import Directory (IAT/ILT)** via resolução `RVA -> FileOffset` na tabela de seções PE32/PE32+.
  - Varredura completa de strings (ASCII, ShortStrings Pascal e UTF-16LE), identificação rigorosa de Delphi 7 (`vcl70.bpl` / `rtl70.bpl` ou `PACKAGEINFO` + `DVCLAL`) e distinção explícita entre evidências DFM e heurísticas de strings.
  - Presets `delphi32.exe` e `vcl70.bpl` marcados claramente como **Exemplo ilustrativo**.

### Como Rodar Localmente (Windows + InterBase Real)

Este aplicativo pode rodar tanto no modo de simulação em memória quanto **conectado diretamente ao seu InterBase local (TCP `127.0.0.1:3050`)** na sua própria máquina Windows:

1. Extraia/baixe a pasta do projeto no seu computador (necessário **Node.js 20+** instalado).
2. Dê duplo clique em **`iniciar-local.bat`** (ou rode `npm install && npm run dev` no terminal).
3. Acesse **`http://localhost:3000`**.
4. Clique no botão **InterBase Local** no topo da tela:
   - No **IBConsole**, clique com o botão direito no banco **Global** &rarr; **Properties** e copie o campo *Filename* (caminho completo do arquivo `.GDB`, ex.: `C:\Dados\EMPRESA.GDB`).
   - Cole o caminho do `.GDB`, informe usuário (`SYSDBA`) e senha (ou configure em `.env.local`).
   - Clique em **Testar Conexão** e, se precisar, em **Criar Tabela CLIENTES**.
   - Deixe **Usar InterBase Local real ao clicar Executar (F9)** marcado.
5. Ao pressionar **F9 (Executar)**, os botões **Conectar**, **Gravar Dados** (`INSERT` + `COMMIT`) e **Commit CLIENTES** passam a gravar e ler diretamente do seu banco InterBase local.

### Comandos de Desenvolvimento

```bash
npm install
npm run dev       # Servidor local em http://localhost:3000
npm test          # Executa a suíte de testes unitários com Vitest
npm run lint      # Verifica regras ESLint
npx tsc --noEmit  # Checagem estrita de tipos TypeScript
npm run build     # Build de produção Next.js
```

## Estrutura de Pastas

```text
app/
  page.tsx                       # Shell principal com useReducer, localStorage e importação .pas/.dfm
  api/interbase/route.ts         # Rota server-side (/api/interbase) para conexão TCP com InterBase
  layout.tsx / globals.css       # Layout raiz e estilos Tailwind CSS v4 + bevel Win98
components/
  designer/VclControlRenderer.tsx # Renderizador recursivo VCL/IBX (suporte a hierarquia pai/filho)
  LocalInterBaseModal.tsx        # Configuração, teste, criação da tabela CLIENTES e consulta real
  ComponentPalette.tsx           # Paleta de componentes, seletor de projetos, Import/Export .pas/.dfm
  FormDesigner.tsx               # Área visual do formulário e janela modal ShowMessage
  ObjectInspector.tsx            # Inspetor de propriedades e eventos com validação
  CodeAndDfmView.tsx             # Editor de Unit Object Pascal e visualização DFM
  ReaReverseEngineeringView.tsx  # Workbench de análise PE32/TPF0/RTTI/Strings
hooks/
  useRuntime.ts                  # Execução de eventos Pascal + ponte opcional com InterBase local
  useDragResize.ts               # Movimentação e redimensionamento na grade de 8 px
lib/
  server/interbaseBridge.ts      # Ponte node-firebird com validação loopback e SQL parametrizado
  delphi/
    localInterbase.ts            # Preferências locais (sem armazenar senha)
    componentRegistry.ts         # Registro único dos 24 componentes VCL/IBX suportados
    dfmCodec.ts                  # Parser/serializer DFM, decoder TPF0 e syncPascalSourceWithForm
    reaAnalyzer.ts               # Analisador PE32/TPF0/Strings/SHA-256
    presets.ts                   # Projetos de exemplo e relatórios ilustrativos REA
    pascal/                      # Interpretador Object Pascal (lexer.ts, parser.ts, interpreter.ts)
    __tests__/                   # Testes Vitest
iniciar-local.bat                # Inicializador rápido no Windows (http://localhost:3000)
```

## Subconjunto Object Pascal Suportado

- **Comentários e literais**: `{ ... }`, `(* ... *)`, `//`, strings com `''` e códigos `#13#10`/`#$0D`, inteiros, reais (notação científica) e hexadecimais (`$FF`).
- **Declarações**: bloco `var` local antes do `begin` e `procedure` com ou sem parênteses.
- **Estruturas de controle**: `begin..end`, `if..then..else` (associado ao `if` mais interno), `for..to/downto..do`, `while..do`, `repeat..until`, `case..of..else..end` (com faixas `..`), `try..except..end`, `try..finally..end`, `Exit`, `Break`, `Continue`.
- **Operadores**: precedência padrão Pascal (`not` > `* / div mod and` > `+ - or xor` > `= <> < > <= >=`), com erro explícito em divisão por zero.
- **Biblioteca padrão simulada**: `IntToStr`, `StrToInt`, `StrToIntDef`, `FloatToStr`, `StrToFloat`, `FormatFloat`, `Format` (`%s`, `%d`, `%f` com precisão), `Copy`, `Pos`, `UpperCase`, `LowerCase`, `Trim`, `Length`, `SameText`, `QuotedStr`, `Abs`, `Round`, `Trunc`, `Sqr`, `Sqrt`, `Inc`, `Dec`, `Random`, `Now`, `DateTimeToStr`, `TimeToStr`, `ShowMessage`, além de propriedades/métodos VCL e IBX (`Sender`, `Self`, `Items.Add`, `Lines.Add`, `SQL.Add`, etc.).

## Limitações Conhecidas

- O interpretador Object Pascal executa handlers de eventos do formulário (`procedure TFormX.Handler(Sender: TObject);`); chamadas entre units externas, ponteiros/WinAPI nativa e descompilação de código x86 da seção `CODE` não são emulados.
- Para conectar em um banco InterBase real da sua máquina, o app precisa estar rodando localmente na mesma rede/computador onde o serviço InterBase está escutando na porta `3050` (execução via `iniciar-local.bat`).
- Os arquivos `metadata.json` e `.env.example` preservam as definições de ambiente e variáveis locais (`INTERBASE_*`).
