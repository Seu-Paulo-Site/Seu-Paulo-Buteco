import type { Metadata } from 'next';
import './firma.css';

export const metadata: Metadata = {
  title: {
    default: 'Seu Paulo Empresas',
    template: '%s · Seu Paulo Empresas',
  },
  description: 'O almoço da firma no Seu Paulo Buteco, sem folha de papel: QR no balcão, assinatura na tela e o fechamento do mês num clique.',
  // Área logada e dados de empresas: fora dos buscadores.
  robots: { index: false, follow: false },
};

export default function LayoutFirma({ children }: { children: React.ReactNode }) {
  return <div className="firma">{children}</div>;
}
