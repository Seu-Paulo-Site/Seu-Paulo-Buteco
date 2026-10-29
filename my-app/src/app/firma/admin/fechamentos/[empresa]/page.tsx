import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { exigir } from '@/firma/lib/auth';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { momento } from '@/firma/lib/tempo';
import { empresa as buscarEmpresa } from '@/firma/servicos/consultas';
import { montarExtrato } from '@/firma/servicos/fechamento';
import ExtratoView, { SeletorMes } from '@/firma/ui/Extrato';
import { Cabecalho } from '@/firma/ui/Painel';
import AcoesFechamento from '../AcoesFechamento';

export const metadata: Metadata = { title: 'Extrato' };

export default async function ExtratoAdmin({ params, searchParams }: { params: Promise<{ empresa: string }>; searchParams: Promise<{ mes?: string }> }) {
  await exigir('admin');
  const { empresa } = await params;
  if (!/^[0-9a-f-]{36}$/.test(empresa) || !(await buscarEmpresa(empresa))) notFound();
  const atual = momento().competencia;
  const { mes } = await searchParams;
  const competencia = mes && /^\d{4}-\d{2}$/.test(mes) && mes <= atual ? mes : atual;
  const x = await montarExtrato(empresa, competencia);

  return (
    <>
      <Link href={`/firma/admin/fechamentos?mes=${competencia}`} className="mb-6 inline-flex items-center gap-2 text-sm text-cream/55 hover:text-cream">
        <ArrowLeft size={16} aria-hidden="true" /> Fechamentos
      </Link>
      <Cabecalho titulo={x.empresa.nomeFantasia} descricao={`Enviado para ${x.empresa.email}.`} acao={<SeletorMes competencia={competencia} atual={atual} titulo={x.titulo} />} />
      <ExtratoView
        x={x}
        baixar={`/firma/api/relatorios/fechamento?mes=${competencia}&empresa=${empresa}`}
        acoes={<AcoesFechamento empresa={empresa} mes={competencia} status={x.fechamento?.status ?? null} />}
      />
    </>
  );
}
