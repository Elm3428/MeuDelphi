import { describe, expect, it } from 'vitest';
import { decodeBinaryTpf0, parseTextDfm, serializeToDfm } from '@/lib/delphi/dfmCodec';
import { SAMPLE_DELPHI_PROJECTS } from '@/lib/delphi/presets';

function writeShortStr(buf: number[], str: string) {
  buf.push(str.length & 0xff);
  for (let i = 0; i < str.length; i++) {
    buf.push(str.charCodeAt(i) & 0xff);
  }
}

describe('Codec DFM & TPF0 (Fase 3)', () => {
  it('faz round-trip preservando componentes, ordem e parentId', () => {
    const base = SAMPLE_DELPHI_PROJECTS[1]; // CadastroClientes com GroupBox pai
    const dfm = serializeToDfm(base);
    const parsed = parseTextDfm(dfm);

    expect(parsed.formName).toBe(base.formName);
    expect(parsed.formClass).toBe(base.formClass);
    expect(parsed.components.map((c) => c.name)).toEqual(base.components.map((c) => c.name));

    const parentMap = new Map(parsed.components.map((c) => [c.id, c.name]));
    const parsedParents = parsed.components.map((c) =>
      c.parentId ? parentMap.get(c.parentId) ?? null : null
    );

    const origMap = new Map(base.components.map((c) => [c.id, c.name]));
    const origParents = base.components.map((c) =>
      c.parentId ? origMap.get(c.parentId) ?? null : null
    );
    expect(parsedParents).toEqual(origParents);
  });

  it('suporta strings multi-linha, Font.Height, ClientWidth/ClientHeight e blocos item..end', () => {
    const dfm = `object FrmTeste: TFrmTeste
  ClientWidth = 640
  ClientHeight = 480
  Caption = 'Teste'
  object Lbl1: TLabel
    Left = 8
    Top = 8
    Width = 200
    Height = 20
    Font.Height = -16
    Caption = 'Linha 1 ' +
      'Linha 2'
    Columns = <
      item
        Title = 'Coluna A'
      end>
  end
  object Btn1: TButton
    Left = 8
    Top = 40
    Width = 100
    Height = 28
    Caption = 'OK'
  end
end`;

    const parsed = parseTextDfm(dfm);
    expect(parsed.formWidth).toBe(640);
    expect(parsed.formHeight).toBe(480);
    expect(parsed.components).toHaveLength(2);
    expect(parsed.components[0].caption).toBe('Linha 1 Linha 2');
    expect(parsed.components[0].font?.size).toBe(12);
    expect(parsed.components[1].name).toBe('Btn1');
  });

  it('decodifica TPF0 com vaCurrency, vaDate, vaSingle, vaExtended, vaWString, vaCollection e >64KB', () => {
    const buf: number[] = [0x54, 0x50, 0x46, 0x30]; // TPF0
    writeShortStr(buf, 'TForm1');
    writeShortStr(buf, 'Form1');

    // vaSingle (15 = 0x0F): 1.5
    writeShortStr(buf, 'Zoom');
    buf.push(15);
    const f32 = new DataView(new ArrayBuffer(4));
    f32.setFloat32(0, 1.5, true);
    buf.push(...new Uint8Array(f32.buffer));

    // vaCurrency (16 = 0x10): 123.45 -> 1234500
    writeShortStr(buf, 'Preco');
    buf.push(16);
    const currView = new DataView(new ArrayBuffer(8));
    currView.setBigInt64(0, BigInt(1234500), true);
    buf.push(...new Uint8Array(currView.buffer));

    // vaDate (17 = 0x11): 38000.5
    writeShortStr(buf, 'Data');
    buf.push(17);
    const dateView = new DataView(new ArrayBuffer(8));
    dateView.setFloat64(0, 38000.5, true);
    buf.push(...new Uint8Array(dateView.buffer));

    // vaWString (18 = 0x12): 'Olá'
    writeShortStr(buf, 'Caption');
    buf.push(18);
    const wStr = 'Olá';
    const lenView = new DataView(new ArrayBuffer(4));
    lenView.setInt32(0, wStr.length, true);
    buf.push(...new Uint8Array(lenView.buffer));
    for (let i = 0; i < wStr.length; i++) {
      const code = wStr.charCodeAt(i);
      buf.push(code & 0xff, (code >> 8) & 0xff);
    }

    // vaCollection (14 = 0x0E)
    writeShortStr(buf, 'Columns');
    buf.push(14);
    writeShortStr(buf, 'FieldName');
    buf.push(6);
    writeShortStr(buf, 'CODIGO');
    buf.push(0); // fim item 0
    buf.push(0); // fim coleção

    // Fim propriedades + fim filhos
    buf.push(0, 0);

    const decoded = decodeBinaryTpf0(new Uint8Array(buf), 0);
    expect(decoded).not.toBeNull();
    expect(decoded?.truncated).toBe(false);
    expect(decoded?.dfmText).toContain('Zoom = 1.5');
    expect(decoded?.dfmText).toContain('Preco = 123.45');
    expect(decoded?.dfmText).toContain('Data = 38000.5');
    expect(decoded?.dfmText).toContain("Caption = 'Olá'");
    expect(decoded?.dfmText).toContain("FieldName = 'CODIGO'");

    // Verifica ausência de limite fixo de 64 KB + detecção de truncamento
    const bigBuf = new Uint8Array(70000);
    bigBuf.set([0x54, 0x50, 0x46, 0x30], 0);
    const largeStrPrefix = [6, 84, 70, 111, 114, 109, 49, 5, 70, 111, 114, 109, 49]; // TForm1, Form1
    bigBuf.set(largeStrPrefix, 4);
    // Propriedade Blob vaLString de 68000 bytes
    let p = 4 + largeStrPrefix.length;
    const propName = 'BigText';
    bigBuf[p++] = propName.length;
    for (let i = 0; i < propName.length; i++) bigBuf[p++] = propName.charCodeAt(i);
    bigBuf[p++] = 12; // vaLString
    const dv = new DataView(bigBuf.buffer);
    dv.setInt32(p, 68000, true);
    p += 4;
    for (let i = 0; i < 68000; i++) bigBuf[p + i] = 65; // 'A'
    bigBuf[p + 68000] = 0;
    bigBuf[p + 68001] = 0;

    const decodedLarge = decodeBinaryTpf0(bigBuf, 0);
    expect(decodedLarge).not.toBeNull();
    expect(decodedLarge?.truncated).toBe(false);
    expect(decodedLarge?.bytesConsumed).toBeGreaterThan(68000);

    const truncatedSlice = decodeBinaryTpf0(bigBuf.subarray(0, 1200), 0);
    expect(truncatedSlice).not.toBeNull();
    expect(truncatedSlice?.truncated).toBe(true);
  });
});
