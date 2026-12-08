import { count, eq } from 'drizzle-orm';
import { db } from '@/firma/db';
import { empresas } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import Painel from '@/firma/ui/Painel';

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const u = await exigir('admin');
  const [{ n }] = await db.select({ n: count() }).from(empresas).where(eq(empresas.status, 'em_analise'));
  return (
    <Painel
      contexto="Restaurante"
      usuario={u.nome}
      itens={[
        { href: '/firma/admin', nome: 'Painel', icone: 'painel' },
        { href: '/firma/admin/empresas', nome: 'Empresas', icone: 'empresas', selo: n },
        { href: '/firma/admin/cardapio', nome: 'Prato do dia', icone: 'cardapio' },
        { href: '/firma/admin/refeicoes', nome: 'Refeições', icone: 'refeicoes' },
        { href: '/firma/admin/fechamentos', nome: 'Fechamentos', icone: 'fechamento' },
        { href: '/firma/admin/equipe', nome: 'Balcão e equipe', icone: 'equipe' },
        { href: '/firma/admin/auditoria', nome: 'Auditoria', icone: 'auditoria' },
        { href: '/firma/admin/conta', nome: 'Minha conta', icone: 'conta' },
      ]}
    >
      {children}
    </Painel>
  );
}
