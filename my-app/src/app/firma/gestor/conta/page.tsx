import type { Metadata } from 'next';
import { exigir } from '@/firma/lib/auth';
import MinhaConta from '@/firma/ui/MinhaConta';

export const metadata: Metadata = { title: 'Minha conta' };

export default async function Conta() {
  const u = await exigir('gestor');
  return <MinhaConta nome={u.nome} email={u.email} />;
}
