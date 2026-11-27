import type { Metadata, Viewport } from 'next';
import { Lexend, Source_Sans_3 } from 'next/font/google';
import { THEME_BOOT_SCRIPT } from '@/components/theme/theme-script';
import { getRequestLocale } from '@/lib/request-locale';
import './globals.css';

// Both are variable fonts: loading the axis (not individual weights) keeps one file per subset.
const heading = Lexend({ subsets: ['latin', 'latin-ext'], variable: '--font-heading', display: 'swap' });
const body = Source_Sans_3({ subsets: ['latin', 'latin-ext'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  title: { default: 'Visão Sistêmica', template: '%s · Visão Sistêmica' },
  description: 'Agenda, clientes e fechamentos da Visão Sistêmica — Clínica Psicológica.',
  icons: { icon: '/branding/visao-sistemica-logo.png' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f7f7' },
    { media: '(prefers-color-scheme: dark)', color: '#0d181d' },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getRequestLocale();
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className={`${heading.variable} ${body.variable}`}>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lg">
          {locale === 'pt-BR' ? 'Pular para o conteúdo' : 'Skip to content'}
        </a>
        {children}
      </body>
    </html>
  );
}
