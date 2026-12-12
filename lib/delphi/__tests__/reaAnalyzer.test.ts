import { describe, expect, it } from 'vitest';
import { analyzeUploadedArtifact } from '@/lib/delphi/reaAnalyzer';

function buildMinimalPeWithImports(dllName: string, funcName: string, extraMarker?: string): ArrayBuffer {
  const buf = new Uint8Array(1024);
  const dv = new DataView(buf.buffer);

  // MZ + e_lfanew = 0x80
  buf[0] = 0x4d;
  buf[1] = 0x5a;
  dv.setUint32(0x3c, 0x80, true);

  // PE\0\0 @ 0x80
  dv.setUint32(0x80, 0x00004550, true);
  dv.setUint16(0x84, 0x014c, true); // i386
  dv.setUint16(0x86, 1, true); // 1 section
  dv.setUint16(0x94, 0xe0, true); // SizeOfOptionalHeader = 224

  // Optional Header @ 0x98
  const opt = 0x98;
  dv.setUint16(opt, 0x10b, true); // PE32
  dv.setUint32(opt + 16, 0x1000, true); // EntryPoint
  dv.setUint32(opt + 28, 0x00400000, true); // ImageBase
  dv.setUint32(opt + 92, 16, true); // NumberOfRvaAndSizes
  dv.setUint32(opt + 104, 0x2000, true); // DataDirectory[1].VirtualAddress (Import)
  dv.setUint32(opt + 108, 40, true); // DataDirectory[1].Size

  // Section header ".idata" @ 0x178
  const secOff = opt + 0xe0;
  const secName = '.idata';
  for (let i = 0; i < secName.length; i++) buf[secOff + i] = secName.charCodeAt(i);
  dv.setUint32(secOff + 8, 0x200, true); // VirtualSize
  dv.setUint32(secOff + 12, 0x2000, true); // VirtualAddress
  dv.setUint32(secOff + 16, 0x200, true); // RawSize
  dv.setUint32(secOff + 20, 0x200, true); // RawOffset
  dv.setUint32(secOff + 36, 0xc0000040, true);

  // IMAGE_IMPORT_DESCRIPTOR @ file offset 0x200 (RVA 0x2000)
  dv.setUint32(0x200 + 0, 0x2040, true); // OriginalFirstThunk
  dv.setUint32(0x200 + 12, 0x2060, true); // Name RVA
  dv.setUint32(0x200 + 16, 0x2040, true); // FirstThunk

  // ILT @ 0x240 (RVA 0x2040) -> points to Hint/Name @ 0x280 (RVA 0x2080)
  dv.setUint32(0x240, 0x2080, true);

  // DLL Name @ 0x260
  for (let i = 0; i < dllName.length; i++) buf[0x260 + i] = dllName.charCodeAt(i);

  // Hint(2) + Function Name @ 0x280
  for (let i = 0; i < funcName.length; i++) buf[0x282 + i] = funcName.charCodeAt(i);

  if (extraMarker) {
    for (let i = 0; i < extraMarker.length; i++) buf[0x320 + i] = extraMarker.charCodeAt(i);
  }

  return buf.buffer;
}

describe('Analisador REA PE/DFM (Fase 4)', () => {
  it('calcula SHA-256 real e extrai Import Directory real via RVA->FileOffset', async () => {
    const peBuf = buildMinimalPeWithImports('vcl70.bpl', '@Forms@TApplication@Run');
    const report = await analyzeUploadedArtifact('app_delphi7.exe', peBuf);

    expect(report.sha256).toMatch(/^[0-9A-F]{64}$/);
    expect(report.isBorlandDelphi7).toBe(true);
    expect(report.imports).toEqual([
      { dll: 'vcl70.bpl', symbols: ['@Forms@TApplication@Run'] },
    ]);
  });

  it('não marca como Delphi 7 confirmado quando há apenas marcador genérico Borland', async () => {
    const peBuf = buildMinimalPeWithImports('kernel32.dll', 'ExitProcess', 'Borland Delphi');
    const report = await analyzeUploadedArtifact('generico.exe', peBuf);

    expect(report.isBorlandDelphi7).toBe(false);
    expect(report.compilerSignature).toContain('versão não confirmada');
    expect(report.imports[0].dll).toBe('kernel32.dll');
    expect(report.imports[0].symbols).toEqual(['ExitProcess']);
  });
});
