import { Clock, FileText, MapPin, MessageCircle } from 'lucide-react';
import { BAR, CARDAPIOS, DIAS, ORDEM_SEMANA, formatarHora } from '@/app/lib/bar';

/**
 * Onde e quando é o almoço: endereço, dias em que a casa abre, cardápio do almoço e
 * contato. Tudo vem de src/app/lib/bar.ts, a mesma fonte do site, para os dados
 * nunca divergirem.
 */

/** "Ter a Sex: a partir das 11h30", agrupando dias seguidos com o mesmo horário. */
export function diasDeAlmoco() {
  const grupos: { dias: number[]; abre: number | null }[] = [];
  for (const i of ORDEM_SEMANA) {
    const abre = DIAS[i].janela?.abre ?? null;
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.abre === abre) ultimo.dias.push(i);
    else grupos.push({ dias: [i], abre });
  }
  return grupos.map(({ dias, abre }) => {
    const [primeiro, fim] = [DIAS[dias[0]].curto, DIAS[dias.at(-1)!].curto];
    const nome = dias.length === 1 ? primeiro : dias.length === 2 ? `${primeiro} e ${fim}` : `${primeiro} a ${fim}`;
    return { nome, texto: abre == null ? 'fechado' : `a partir das ${formatarHora(abre)}` };
  });
}

const cardapioAlmoco = CARDAPIOS.find((c) => c.categoria === 'Almoço');

/** Versão completa, para a página de apresentação do /firma. */
export default function OndeAlmocar() {
  return (
    <section id="onde" className="border-t border-cream/10 py-20" aria-labelledby="onde-titulo">
      <h2 id="onde-titulo" className="f-titulo text-4xl sm:text-5xl">
        Onde é o almoço
      </h2>
      <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-cream/60">
        A equipe almoça no próprio Seu Paulo Buteco, em Betim. O horário de cada empresa é combinado no convênio, dentro do
        horário da casa.
      </p>
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="f-card flex flex-col gap-3">
          <MapPin size={20} className="text-amber" aria-hidden="true" />
          <h3 className="font-semibold">Endereço</h3>
          <p className="text-[0.9375rem] leading-relaxed text-cream/70">
            {BAR.endereco}
            <br />
            {BAR.bairro}
            <br />
            CEP {BAR.cep}
          </p>
          <a href={BAR.maps} target="_blank" rel="noopener" className="f-btn f-btn-fantasma f-btn-pequeno mt-auto self-start">
            Como chegar <span aria-hidden="true">↗</span>
          </a>
        </div>
        <div className="f-card flex flex-col gap-3">
          <Clock size={20} className="text-amber" aria-hidden="true" />
          <h3 className="font-semibold">A casa abre</h3>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[0.9375rem]">
            {diasDeAlmoco().map((d) => (
              <div key={d.nome} className="contents">
                <dt className="text-cream/55">{d.nome}</dt>
                <dd className={d.texto === 'fechado' ? 'text-cream/45' : 'text-cream/85'}>{d.texto}</dd>
              </div>
            ))}
          </dl>
        </div>
        {cardapioAlmoco && (
          <div className="f-card flex flex-col gap-3">
            <FileText size={20} className="text-amber" aria-hidden="true" />
            <h3 className="font-semibold">Cardápio do almoço</h3>
            <p className="text-[0.9375rem] leading-relaxed text-cream/70">
              {cardapioAlmoco.resumo} Quem almoça vê o prato de hoje na própria página.
            </p>
            <a href={cardapioAlmoco.arquivo} target="_blank" rel="noopener" className="f-btn f-btn-fantasma f-btn-pequeno mt-auto self-start">
              Ver cardápio (PDF)
            </a>
          </div>
        )}
        <div className="f-card flex flex-col gap-3">
          <MessageCircle size={20} className="text-amber" aria-hidden="true" />
          <h3 className="font-semibold">Fale com a gente</h3>
          <p className="text-[0.9375rem] leading-relaxed text-cream/70">
            Dúvidas sobre o convênio, valores ou cadastro: chama no WhatsApp ou liga.
          </p>
          <div className="mt-auto flex flex-wrap gap-2">
            <a href={BAR.whatsapp} target="_blank" rel="noopener" className="f-btn f-btn-primario f-btn-pequeno">
              WhatsApp
            </a>
            <a href={`tel:${BAR.telefoneLink}`} className="f-btn f-btn-fantasma f-btn-pequeno">
              {BAR.telefoneExibicao}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Versão curta, no fim da página de quem almoça. */
export function OndeAlmocarCurto() {
  return (
    <section aria-labelledby="onde-curto" className="f-card flex flex-col gap-3 p-5">
      <h2 id="onde-curto" className="flex items-center gap-2 text-sm text-cream/55">
        <MapPin size={16} className="text-amber" aria-hidden="true" /> Onde almoçar
      </h2>
      <p className="text-[0.9375rem] leading-relaxed">
        Seu Paulo Buteco · {BAR.endereco}
        <span className="block text-cream/55">{BAR.bairro}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <a href={BAR.maps} target="_blank" rel="noopener" className="f-btn f-btn-fantasma f-btn-pequeno">
          Como chegar <span aria-hidden="true">↗</span>
        </a>
        <a href={BAR.whatsapp} target="_blank" rel="noopener" className="f-btn f-btn-fantasma f-btn-pequeno">
          WhatsApp
        </a>
      </div>
    </section>
  );
}
