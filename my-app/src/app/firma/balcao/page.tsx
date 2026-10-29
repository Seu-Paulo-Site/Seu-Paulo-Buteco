import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';
import { tabletAtual, usuarioAtual } from '@/firma/lib/auth';
import { primeiroNome } from '@/firma/lib/formatos';
import Balcao from './_balcao/Balcao';

export const metadata: Metadata = { title: 'Balcão' };
// Tablet fixo no balcão: sem zoom acidental com o dedo.
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 1, userScalable: false, themeColor: '#121010' };

export default async function PaginaBalcao() {
  const tablet = await tabletAtual();
  if (!tablet) redirect('/firma/balcao/parear');
  const u = await usuarioAtual();
  if (!u || (u.papel !== 'atendente' && u.papel !== 'admin')) redirect('/firma/balcao/entrar');
  return <Balcao tablet={tablet.nome} atendente={primeiroNome(u.nome)} />;
}
