import { asc, eq } from 'drizzle-orm';
import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import { db } from '@/firma/db';
import { empresas } from '@/firma/db/schema';
import { exigir } from '@/firma/lib/auth';
import { reais } from '@/firma/lib/formatos';
import { dataPorExtenso, horaDe, momento, somarDias } from '@/firma/lib/tempo';
import { refeicoesDoPeriodo } from '@/firma/servicos/consultas';
import { Cabecalho } from '@/firma/ui/Painel';
import Vazio from '@/firma/ui/Vazio';
import Cancelar from './Cancelar';

export const metadata: Metadata = { title: 'Refeições' };

export default async function Refeicoes({ searchParams }: { searchParams: Promise<{ data?: string; empresa?: string }> }) {
  await exigir('admin');
  const hoje = momento().data;
  const sp = await searchParams;
  const data = sp.data && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) && sp.data <= hoje ? sp.data : hoje;
  const empresaId = sp.empresa && /^[0-9a-f-]{36}$/.test(sp.empresa) ? sp.empresa : null;
  const [lista, todas] = await Promise.all([
    refeicoesDoPeriodo(empresaId, data, data),
    db.select({ id: empresas.id, nome: empresas.nomeFantasia }).from(empresas).where(eq(empresas.status, 'ativa')).orderBy(asc(empresas.nomeFantasia)),
  ]);
  const validas = lista.filter((r) => r.status === 'valida');

  return (
    <>
      <Cabecalho
        titulo="Refeições"
        descricao="Tudo o que o balcão registrou, dia a dia. Registro por engano se cancela aqui, com motivo: nada é apagado, e o cancelamento fica na auditoria."
      />
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="data" className="f-label">Dia</label>
          <input id="data" name="data" type="date" max={hoje} defaultValue={data} className="f-input" />
        </div>
        <div className="min-w-56">
          <label htmlFor="empresa" className="f-label">Empresa</label>
          <select id="empresa" name="empresa" defaultValue={empresaId ?? ''} className="f-input">
            <option value="">Todas</option>
            {todas.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
        </div>
        <button className="f-btn f-btn-fantasma">Ver</button>
        <a href={`?data=${somarDias(data, -1)}${empresaId ? `&empresa=${empresaId}` : ''}`} className="f-btn f-btn-fantasma f-btn-pequeno">
          Dia anterior
        </a>
        {empresaId && (
          <a href={`/firma/api/relatorios/folha?data=${data}&empresa=${empresaId}`} className="f-btn f-btn-fantasma f-btn-pequeno">
            <Download size={15} aria-hidden="true" /> Folha em PDF
          </a>
        )}
      </form>

      <p className="mb-4 text-[0.9375rem] text-cream/65">
        {dataPorExtenso(data)}: <strong className="text-cream">{validas.length}</strong> {validas.length === 1 ? 'refeição' : 'refeições'},{' '}
        {reais(validas.reduce((s, r) => s + r.valorCentavos, 0))}.
      </p>

      {lista.length === 0 ? (
        <Vazio titulo="Nenhuma refeição neste dia." />
      ) : (
        <div className="f-card overflow-x-auto p-0 pt-5">
          <table className="f-tabela min-w-[760px]">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Pessoa</th>
                <th>Empresa</th>
                <th>Registro</th>
                <th className="num">Valor</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.id} className={r.status === 'cancelada' ? 'text-cream/40' : ''}>
                  <td className="font-mono text-sm">{horaDe(r.capturadaEm)}</td>
                  <td className={r.status === 'cancelada' ? 'line-through' : 'font-medium'}>{r.nome}</td>
                  <td>{r.empresa}</td>
                  <td className="text-sm">
                    {r.metodo === 'qr' ? 'QR' : r.metodo === 'manual' ? 'Manual' : 'Convidado'}
                    {r.offline && <span className="f-chip f-chip-alerta ml-2">offline</span>}
                    <span className="block text-[0.8125rem] text-cream/45">por {r.atendente}</span>
                  </td>
                  <td className="num">{reais(r.valorCentavos)}</td>
                  <td className="text-right">
                    {r.status === 'cancelada' ? (
                      <span className="text-[0.8125rem]" title={r.motivoCancelamento ?? ''}>
                        Cancelada
                      </span>
                    ) : (
                      <Cancelar id={r.id} nome={r.nome} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
