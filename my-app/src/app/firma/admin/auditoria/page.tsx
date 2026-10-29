import { and, desc, eq, like, sql } from 'drizzle-orm';
import type { Metadata } from 'next';
import { db } from '@/firma/db';
import { auditoria, empresas, tablets, usuarios } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import { dataHoraDe } from '@/firma/lib/tempo';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';

export const metadata: Metadata = { title: 'Auditoria' };

const GRUPOS = [
  { id: '', nome: 'Tudo' },
  { id: 'refeicao', nome: 'Refeições' },
  { id: 'checkin', nome: 'Recusas no balcão' },
  { id: 'funcionario', nome: 'Funcionários' },
  { id: 'empresa', nome: 'Empresas' },
  { id: 'fechamento', nome: 'Fechamentos' },
  { id: 'lgpd', nome: 'LGPD' },
  { id: 'tablet', nome: 'Tablets' },
  { id: 'login', nome: 'Logins' },
];

/** Nomes legíveis para as ações gravadas. */
const ACOES: Record<string, string> = {
  'refeicao.registrada': 'Refeição registrada',
  'refeicao.cancelada': 'Refeição cancelada',
  'refeicao.avaliada': 'Refeição avaliada',
  'checkin.recusado': 'Balcão recusou',
  'funcionario.cadastrado': 'Funcionário cadastrado',
  'funcionario.aprovado': 'Funcionário aprovado',
  'funcionario.recusado': 'Funcionário recusado',
  'funcionario.desativado': 'Funcionário desativado',
  'funcionario.reativar': 'Funcionário reativado',
  'funcionario.regra': 'Regra alterada',
  'funcionario.link_senha': 'Link de senha gerado',
  'empresa.cadastrada': 'Empresa cadastrada',
  'empresa.ativa': 'Empresa aprovada/ativada',
  'empresa.recusada': 'Empresa recusada',
  'empresa.desativada': 'Convênio pausado',
  'empresa.config': 'Configuração da empresa',
  'fechamento.gerado': 'Fechamento gerado',
  'fechamento.enviado': 'Fechamento enviado',
  'fechamento.pago': 'Fechamento pago',
  'fechamento.reaberto': 'Fechamento reaberto',
  'lgpd.exportacao': 'Dados exportados pelo titular',
  'lgpd.exclusao': 'Dados excluídos pelo titular',
  login: 'Login',
};

function resumo(d: Record<string, unknown> | null): string {
  if (!d) return '';
  const partes: string[] = [];
  if (d.metodo) partes.push(d.metodo === 'qr' ? 'QR' : String(d.metodo));
  if (d.offline) partes.push('offline');
  if (d.motivo) partes.push(String(d.motivo).replace(/_/g, ' '));
  if (d.data && typeof d.data === 'string') partes.push(d.data.split('-').reverse().join('/'));
  if (typeof d.valorRefeicaoCentavos === 'number') partes.push(`valor R$ ${(d.valorRefeicaoCentavos / 100).toFixed(2).replace('.', ',')}`);
  return partes.join(' · ');
}

export default async function Auditoria({ searchParams }: { searchParams: Promise<{ grupo?: string }> }) {
  await exigir('admin');
  const { grupo = '' } = await searchParams;
  const filtro = GRUPOS.some((g) => g.id === grupo) && grupo ? like(auditoria.acao, `${grupo}%`) : undefined;
  const linhas = await db
    .select({
      a: auditoria,
      ator: sql<string | null>`coalesce(${usuarios.nome}, NULL)`,
      empresa: empresas.nomeFantasia,
      tablet: tablets.nome,
    })
    .from(auditoria)
    .leftJoin(usuarios, eq(usuarios.id, auditoria.atorId))
    .leftJoin(empresas, eq(empresas.id, auditoria.empresaId))
    .leftJoin(tablets, eq(tablets.id, auditoria.tabletId))
    .where(and(filtro, sql`${auditoria.acao} <> 'seed'`))
    .orderBy(desc(auditoria.id))
    .limit(200);

  return (
    <>
      <Cabecalho titulo="Auditoria" descricao="Quem fez o quê, quando e em qual tablet. Sem CPF, sem foto: só o necessário para entender o que aconteceu." />
      <nav className="f-rolagem-x mb-6 flex gap-2" aria-label="Filtrar">
        {GRUPOS.map((g) => (
          <a key={g.id} href={g.id ? `?grupo=${g.id}` : '?'} aria-current={grupo === g.id ? 'page' : undefined} className={`f-chip h-9 px-4 ${grupo === g.id ? 'bg-cream text-ink' : 'hover:bg-cream/15'}`}>
            {g.nome}
          </a>
        ))}
      </nav>
      {linhas.length === 0 ? (
        <Vazio titulo="Nada registrado ainda." />
      ) : (
        <div className="f-card overflow-x-auto p-0 pt-5">
          <table className="f-tabela min-w-[820px] text-sm">
            <thead>
              <tr>
                <th>Quando</th>
                <th>O quê</th>
                <th>Quem</th>
                <th>Empresa</th>
                <th>Detalhe</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map(({ a, ator, empresa, tablet }) => (
                <tr key={a.id}>
                  <td className="font-mono text-xs whitespace-nowrap text-cream/60">{dataHoraDe(a.quando)}</td>
                  <td className={a.acao.includes('cancel') || a.acao.includes('recusad') ? 'text-amber' : ''}>{ACOES[a.acao] ?? a.acao}</td>
                  <td>
                    {ator ?? '—'}
                    {tablet && <span className="block text-xs text-cream/45">{tablet}</span>}
                  </td>
                  <td className="text-cream/70">{empresa ?? '—'}</td>
                  <td className="text-cream/60">{resumo(a.detalhes as Record<string, unknown> | null)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
