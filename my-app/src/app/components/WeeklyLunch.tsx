"use client";

import Image, { getImageProps } from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  BAR,
  CARDAPIOS,
  DIAS,
  ORDEM_SEMANA,
  dataEmBetim,
  faixaDoDia,
} from "../lib/bar";
import {
  almocoFechado,
  almocoFimDeSemana,
  opcoesFixas,
  pratosDoAlmoco,
} from "../lib/almoco";
import { promocoesDoDia } from "../lib/promocoes";

const tamanhosFoto = [
  "(max-width: 600px) calc(100vw - 40px)",
  "(max-width: 720px) calc(100vw - 64px)",
  "(max-width: 1100px) calc(46vw - 29px)",
  "(max-width: 1392px) calc(46vw - 52px)",
  "589px",
].join(", ");
const fotosDoAlmoco = [
  almocoFechado,
  almocoFimDeSemana,
  ...Object.values(pratosDoAlmoco),
]
  .filter((prato) => prato !== undefined)
  .map(
    ({ foto }) =>
      getImageProps({ src: foto.arquivo, alt: foto.alt, sizes: tamanhosFoto }).props,
  );

function lerDia(valor: string | null) {
  return ORDEM_SEMANA.find((indice) => String(indice) === valor);
}

export default function WeeklyLunch() {
  const [dataHoje, setDataHoje] = useState("");
  const [escolha, setEscolha] = useState<number>();
  const [diaDaPrevia, setDiaDaPrevia] = useState<number>();
  const section = useRef<HTMLElement>(null);
  const dias = useRef<HTMLElement>(null);
  const entrouPelaAncora = useRef(false);

  useEffect(() => {
    const atualizar = () => setDataHoje(dataEmBetim());
    const lerDiaSelecionado = () => {
      const url = new URL(location.href);
      const params = url.searchParams;
      const almoco = lerDia(params.get("almoco"));
      setEscolha(almoco);

      if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return;

      // Preserve old preview links while keeping the simulated date independent.
      const previaAntiga = params.get("previa") === "1";
      const dia =
        lerDia(params.get("dia-previa")) ?? (previaAntiga ? almoco : undefined);
      setDiaDaPrevia(dia);
      if (previaAntiga && dia !== undefined) {
        params.delete("previa");
        params.set("dia-previa", String(dia));
        history.replaceState(history.state, "", url);
      }
    };
    atualizar();
    lerDiaSelecionado();
    const relogio = window.setInterval(atualizar, 15_000);
    window.addEventListener("popstate", lerDiaSelecionado);
    document.addEventListener("visibilitychange", atualizar);
    return () => {
      clearInterval(relogio);
      window.removeEventListener("popstate", lerDiaSelecionado);
      document.removeEventListener("visibilitychange", atualizar);
    };
  }, []);

  useEffect(() => {
    const nav = dias.current;
    if (!nav || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return;
        observer.disconnect();

        for (const foto of fotosDoAlmoco) {
          const imagem = new window.Image();
          imagem.fetchPriority = "low";
          imagem.sizes = tamanhosFoto;
          if (foto.srcSet) imagem.srcset = foto.srcSet;
          imagem.src = foto.src;
        }
      },
      { rootMargin: "360px 0px" },
    );

    observer.observe(nav);
    return () => observer.disconnect();
  }, []);

  const hoje = dataHoje ? new Date(dataHoje).getUTCDay() : undefined;
  const previa = diaDaPrevia !== undefined;
  const diaDaPromocao = diaDaPrevia ?? hoje;
  const selecionado = escolha ?? diaDaPromocao;
  const promocao =
    diaDaPromocao !== undefined &&
    faixaDoDia(diaDaPromocao, previa ? undefined : dataHoje) !== "Fechado"
      ? promocoesDoDia[diaDaPromocao]
      : undefined;

  useEffect(() => {
    if (
      selecionado !== undefined &&
      location.hash === "#agenda" &&
      !entrouPelaAncora.current
    ) {
      entrouPelaAncora.current = true;
      section.current?.scrollIntoView({ behavior: "instant" });
    }
  }, [selecionado]);

  const abertoNoCalendario =
    selecionado !== undefined &&
    faixaDoDia(
      selecionado,
      !previa && escolha === undefined ? dataHoje : undefined,
    ) !== "Fechado";
  const prato =
    selecionado === undefined
      ? undefined
      : !abertoNoCalendario
        ? almocoFechado
        : selecionado === 0 || selecionado === 6
          ? almocoFimDeSemana
          : pratosDoAlmoco[selecionado];
  const foto = prato?.foto;
  const fimDeSemana = prato === almocoFimDeSemana;

  return (
    <section
      ref={section}
      className="weekly-agenda section-pad"
      id="agenda"
      aria-labelledby="agenda-title"
    >
      <div className="wrap">
        <div aria-live="polite">
          {promocao && diaDaPromocao !== undefined && (
            <aside className="daily-offer" aria-labelledby="offer-title">
              <div className="daily-offer-copy">
                <p id="offer-title">
                  {previa ? "Prévia da promoção" : "Promoção de hoje"} ·{" "}
                  {DIAS[diaDaPromocao].dia}
                </p>
                <p className="daily-offer-title">{promocao.titulo}</p>
                <p className="daily-offer-value">{promocao.oferta}</p>
              </div>
              <div className="daily-offer-photo">
                <Image
                  src={promocao.imagem}
                  alt={promocao.alt}
                  fill
                  sizes="(max-width: 600px) 100vw, 480px"
                />
                <span className="agenda-photo-caption">
                  Imagem meramente ilustrativa
                </span>
              </div>
            </aside>
          )}
        </div>
        <div className="agenda-heading">
          <h2 id="agenda-title">Almoço do buteco</h2>
          <p>De terça a domingo</p>
        </div>
        <nav
          ref={dias}
          className="agenda-days"
          aria-label="Almoço por dia da semana"
        >
          {ORDEM_SEMANA.map((indice) => (
            <a
              key={indice}
              href={`?almoco=${indice}${previa ? `&dia-previa=${diaDaPrevia}` : ""}#agenda`}
              aria-current={indice === selecionado ? "true" : undefined}
              aria-label={DIAS[indice].dia}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.altKey ||
                  event.shiftKey
                )
                  return;
                event.preventDefault();
                if (indice !== escolha) {
                  const url = new URL(location.href);
                  url.searchParams.set("almoco", String(indice));
                  url.hash = "agenda";
                  history.pushState(null, "", url);
                  setEscolha(indice);
                }
              }}
            >
              {DIAS[indice].curto}
            </a>
          ))}
        </nav>
        {prato && foto && selecionado !== undefined && (
          <article className="agenda-feature" aria-live="polite">
            <div className="agenda-photo">
              <Image
                key={foto.arquivo.src}
                src={foto.arquivo}
                alt={foto.alt}
                sizes={tamanhosFoto}
                placeholder="blur"
              />
              {foto.ilustrativa && (
                <span className="agenda-photo-caption">Imagem ilustrativa</span>
              )}
            </div>
            <div className="agenda-copy">
              <p className="agenda-date">{DIAS[selecionado].dia}</p>
              <h3>{prato.titulo}</h3>
              <p className="agenda-description">{prato.texto}</p>
              {prato === almocoFechado && (
                <a href="#horarios">
                  Ver horários <span aria-hidden="true">↓</span>
                </a>
              )}
              {fimDeSemana && (
                <a href={BAR.instagram} target="_blank" rel="noopener">
                  Conferir no Instagram <span aria-hidden="true">↗</span>
                  <span className="sr-only"> (nova aba)</span>
                </a>
              )}
            </div>
          </article>
        )}
        {prato && prato !== almocoFechado && !fimDeSemana && (
          <details className="hours-disclosure lunch-options">
            <summary>
              Opções disponíveis nos dias de almoço{" "}
              <span aria-hidden="true">+</span>
            </summary>
            <ul>
              {opcoesFixas.map((opcao) => (
                <li key={opcao}>{opcao}</li>
              ))}
            </ul>
            <p>Todos os pratos vêm com acompanhamentos e salada do dia.</p>
            <a
              className="text-link"
              href={CARDAPIOS[1].arquivo}
              target="_blank"
              rel="noopener"
            >
              Ver cardápio de almoço (PDF) <span aria-hidden="true">↗</span>
            </a>
          </details>
        )}
      </div>
    </section>
  );
}
