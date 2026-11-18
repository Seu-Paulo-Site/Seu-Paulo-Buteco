"use client";
import { DIAS, ORDEM_SEMANA, faixaDoDia } from "../lib/bar";
import { useStatus } from "./StatusBadge";

export default function OpeningHours() {
  const status = useStatus();

  return (
    <section className="hours-panel" id="horarios" aria-labelledby="hours-title">
      <div className="hours-heading">
        <p>Seu Paulo 1</p>
        <h3 id="hours-title">Horários de funcionamento</h3>
      </div>
      <dl className="hours">
        {ORDEM_SEMANA.map((index) => {
          const hoje = status?.hoje === index;
          const horario = faixaDoDia(index, hoje ? status?.data : undefined);
          return (
            <div className="hours-row" key={index} data-today={hoje || undefined}>
              <dt>
                {DIAS[index].dia}
                {hoje && <span className="hours-today">Hoje</span>}
              </dt>
              <dd data-closed={horario === "Fechado" || undefined}>{horario}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
