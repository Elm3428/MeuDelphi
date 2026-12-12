import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Public_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-display',
});

const publicSans = Public_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Delphi 7 REA Studio — Engenharia Reversa & IDE VCL',
  description:
    'Ambiente interativo de engenharia reversa do Borland Delphi 7 baseado na arquitetura REA, com designer visual VCL, inspetor de objetos, editor Object Pascal e decodificador PE/DFM.',
  openGraph: {
    title: 'Delphi 7 REA Studio — Engenharia Reversa & IDE VCL',
    description:
      'Inspecione binários Delphi 7 (PE, TPF0 DFM, RTTI) e reconstrua aplicações VCL interativas no navegador.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Delphi 7 REA Studio — Engenharia Reversa & IDE VCL',
    description:
      'Inspecione binários Delphi 7 (PE, TPF0 DFM, RTTI) e reconstrua aplicações VCL interativas no navegador.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${plusJakarta.variable} ${publicSans.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-ide-bg text-ide-text font-sans antialiased selection:bg-ide-accent selection:text-ide-accent-fg"
      >
        {children}
      </body>
    </html>
  );
}
