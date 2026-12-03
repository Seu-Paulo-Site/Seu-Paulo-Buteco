import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import '@/app/globals.css';

// Fontes da marca em WOFF2 com o recorte latino (157 KB em TTF -> 40 KB), as mesmas letras.
// A Cheap Pine é condensada e aparece sempre em caixa alta. A reserva automática do
// Next calcula a largura pelas minúsculas, e os títulos quebravam em outro ponto
// enquanto ela baixava. A reserva agora é calibrada pelas maiúsculas (Cheap Pine
// Reserva, em globals.css).
const cheapPine = localFont({
  src: './assets/fonts/primeira.woff2',
  variable: '--font-cheap-pine',
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Cheap Pine Reserva', 'Arial Narrow', 'sans-serif'],
});

// A Nitti é monoespaçada (0,6 em por letra). A reserva automática do Next é a Arial,
// que quebra as linhas em outro ponto: a página pintava com ela e "pulava" quando a
// Nitti chegava. A reserva agora é uma monoespaçada de mesma largura (Nitti Reserva,
// declarada em globals.css), então o texto não muda de lugar na troca.
const nitti = localFont({
  src: './assets/fonts/segunda.woff2',
  variable: '--font-nitti',
  display: 'swap',
  adjustFontFallback: false,
  fallback: ['Nitti Reserva', 'ui-monospace', 'monospace'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://seupaulobuteco.com.br'),
  title: {
    default: 'Seu Paulo Buteco — Boteco em Betim/MG',
    template: '%s · Seu Paulo Buteco',
  },
  description:
    'Um mineiro e dois paulistas, comida boa, cerveja gelada e muita resenha. Duas casas em Betim/MG: o Seu Paulo, na Angola, e o Seu Paulo 2. Veja o cardápio, os horários e como chegar.',
  keywords: [
    'boteco',
    'bar em Betim',
    'Seu Paulo Buteco',
    'porções',
    'caipirinha',
    'chope gelado',
    'Angola Betim MG',
  ],
  openGraph: {
    title: 'Seu Paulo Buteco — Boteco em Betim/MG',
    description:
      'Comida boa, cerveja gelada e muita resenha. O melhor de Minas com o tempero de São Paulo.',
    url: '/',
    siteName: 'Seu Paulo Buteco',
    locale: 'pt_BR',
    type: 'website',
    images: [{ url: '/hero.jpg', width: 2400, height: 1350, alt: 'Chope gelado no copo do Seu Paulo Buteco' }],
  },
  icons: {
    icon: '/mark.png',
    apple: '/mark.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#121010',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${cheapPine.variable} ${nitti.variable}`}>
      <body className="min-h-screen bg-ink text-cream antialiased">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-full focus:bg-brand focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-cream"
        >
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
