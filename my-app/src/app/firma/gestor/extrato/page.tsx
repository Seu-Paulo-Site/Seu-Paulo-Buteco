import type { Metadata } from 'next';
import { exigir } from '@/firma/lib/auth';
import { momento } from '@/firma/lib/tempo';
import { montarExtrato } from '@/firma/servicos/fechamento';
import ExtratoView, { SeletorMes } from '@/firma/ui/Extrato';
import { Cabecalho } from '@/firma/ui/Painel';

export const metadata: Metadata = { title: 'Extrato do mês' };

export default async function ExtratoGestor({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const u = await exigir('gestor');
  const atual = momento().competencia;
  const { mes } = await searchParams;
  const competencia = mes && /^\d{4}-\d{2}$/.test(mes) && mes <= atual ? mes : atual;
  const x = await montarExtrato(u.empresaId!, competencia);

  return (
    <>
      <Cabecalho
        titulo="Extrato do mês"
        descricao="O mesmo extrato que o Seu Paulo usa para cobrar. Confira dia a dia e pessoa a pessoa antes de pagar."
        acao={<SeletorMes competencia={competencia} atual={atual} titulo={x.titulo} />}
      />
      <ExtratoView x={x} baixar={`/firma/api/relatorios/fechamento?mes=${competencia}`} />
    </>
  );
}
