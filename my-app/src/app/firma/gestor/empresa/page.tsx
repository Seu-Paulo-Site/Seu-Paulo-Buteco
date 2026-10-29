import type { Metadata } from 'next';
import { salvarContato } from '@/firma/acoes/gestor';
import { janelaDoDia } from '@/firma/lib/regras';
import { exigir } from '@/firma/lib/auth';
import { formatarCnpj, formatarTelefone, reais } from '@/firma/lib/formatos';
import { DIAS_LONGOS, hora } from '@/firma/lib/tempo';
import { empresa } from '@/firma/servicos/consultas';
import Campo from '@/firma/ui/Campo';
import { Enviar, Formulario } from '@/firma/ui/Formulario';
import { Cabecalho } from '@/firma/ui/Painel';

export const metadata: Metadata = { title: 'Empresa' };

export default async function Empresa() {
  const u = await exigir('gestor');
  const e = (await empresa(u.empresaId!))!;
  const dias = [2, 3, 4, 5, 6, 0].filter((d) => e.diasPermitidos & (1 << d));

  const condicoes: [string, string][] = [
    ['Valor da refeição', reais(e.valorRefeicaoCentavos)],
    ['Dias', dias.map((d) => DIAS_LONGOS[d]).join(', ') || 'Nenhum'],
    ['Horário do almoço', `${hora(e.almocoInicio)} às ${hora(e.almocoFim)} (dentro do horário da casa)`],
    ['Limite padrão', `${e.limiteDiarioPadrao} por dia${e.limiteMensalPadrao ? `, ${e.limiteMensalPadrao} no mês` : ', sem limite no mês'}`],
    ['Convidados', e.aceitaConvidado ? 'Aceitos, com autorização por data' : 'Não incluídos'],
    ['Confirmação de presença', e.exigeConfirmacao ? `Obrigatória até ${hora(e.confirmacaoAte)}` : `Opcional, até ${hora(e.confirmacaoAte)}`],
  ];

  return (
    <>
      <Cabecalho titulo={e.nomeFantasia} descricao={`${e.razaoSocial} · CNPJ ${formatarCnpj(e.cnpj)}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="f-card" aria-labelledby="condicoes">
          <h2 id="condicoes" className="text-lg font-semibold">
            Condições do convênio
          </h2>
          <p className="mt-1 text-[0.8125rem] text-cream/50">Combinadas com o Seu Paulo. Para mudar, chama no WhatsApp.</p>
          <dl className="mt-6 flex flex-col divide-y divide-cream/6">
            {condicoes.map(([k, v]) => (
              <div key={k} className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]">
                <dt className="text-sm text-cream/55">{k}</dt>
                <dd className="text-[0.9375rem]">{v}</dd>
              </div>
            ))}
          </dl>
          {dias.some((d) => !janelaDoDia(e, d)) && (
            <p className="mt-4 text-[0.8125rem] text-amber">Algum dia marcado fica fora do horário da casa e não vai liberar ninguém.</p>
          )}
        </section>
        <section className="f-card" aria-labelledby="contato">
          <h2 id="contato" className="text-lg font-semibold">
            Contato da empresa
          </h2>
          <p className="mt-1 text-[0.8125rem] text-cream/50">O fechamento do mês chega neste e-mail.</p>
          <Formulario acao={salvarContato} className="mt-6 flex flex-col gap-4">
            <Campo rotulo="Responsável" name="responsavel" defaultValue={e.responsavel} required />
            <Campo rotulo="E-mail" name="email" type="email" defaultValue={e.email} required />
            <Campo rotulo="Telefone" name="telefone" type="tel" defaultValue={formatarTelefone(e.telefone)} required />
            <Enviar className="f-btn f-btn-primario self-start">Salvar contato</Enviar>
          </Formulario>
        </section>
      </div>
    </>
  );
}
