"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  CARDAPIOS,
  DIAS,
  ORDEM_SEMANA,
  dataEmBetim,
  faixaDoDia,
} from "../lib/bar";
import { almocoFechado, opcoesFixas, pratosDoAlmoco } from "../lib/almoco";

export default function WeeklyLunch() {
  const [dataHoje, setDataHoje] = useState("");
  const [escolha, setEscolha] = useState<number>();
  const section = useRef<HTMLElement>(null);
  const entrouPelaAncora = useRef(false);

  useEffect(() => {
    const atualizar = () => setDataHoje(dataEmBetim());
    const lerDiaSelecionado = () => {
      const dia = new URLSearchParams(location.search).get("almoco");
      setEscolha(ORDEM_SEMANA.find((indice) => String(indice) === dia));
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

  const hoje = dataHoje ? new Date(dataHoje).getUTCDay() : undefined;
  const selecionado = escolha ?? hoje;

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
    faixaDoDia(selecionado, escolha === undefined ? dataHoje : undefined) !==
      "Fechado";
  const prato =
    selecionado === undefined
      ? undefined
      : (abertoNoCalendario && pratosDoAlmoco[selecionado]) || almocoFechado;
  const foto = prato?.foto;
  const recorte = foto?.recorte;

  return (
    <section
      ref={section}
      className="weekly-agenda section-pad"
      id="agenda"
      aria-labelledby="agenda-title"
    >
      <div className="wrap">
        <div className="agenda-heading">
          <h2 id="agenda-title">Almoço do buteco</h2>
          <p>De terça a domingo</p>
        </div>
        <nav className="agenda-days" aria-label="Almoço por dia da semana">
          {ORDEM_SEMANA.map((indice) => (
            <a
              key={indice}
              href={`?almoco=${indice}#agenda`}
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
            <div
              className={
                recorte ? "agenda-photo agenda-photo-crop" : "agenda-photo"
              }
            >
              <Image
                src={foto.arquivo}
                alt={foto.alt}
                width={foto.largura}
                height={foto.altura}
                sizes="(max-width: 720px) 100vw, 580px"
                unoptimized={Boolean(recorte)}
                style={
                  recorte && {
                    width: `${(foto.largura * 100) / recorte.largura}%`,
                    left: `${(-recorte.x * 100) / recorte.largura}%`,
                    top: `${(-recorte.y * 100) / (recorte.largura * 0.75)}%`,
                  }
                }
              />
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
            </div>
          </article>
        )}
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
      </div>
    </section>
  );
}
