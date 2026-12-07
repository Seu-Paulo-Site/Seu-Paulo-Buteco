import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { competenciaAnterior, proximaCompetencia, limitesDoMes, nomeDoMes, dataPorExtenso, DIAS_CURTOS } from '@/firma/lib/tempo';
import { CAPACIDADE_DIARIA, horariosPara, type janelaDeReservas } from './agenda';

export default function CalendarioReserva({ data, escolher, janela, pessoas, lugaresLivres }: {
  data: string;
  escolher: (data: string) => void;
  janela: ReturnType<typeof janelaDeReservas>;
  pessoas: number;
  lugaresLivres: Record<string, number>;
}) {
  const [mes, setMes] = useState((data || janela.hoje).slice(0, 7));
  const { inicio, fim } = limitesDoMes(mes);
  return (
    <fieldset className="res-calendar">
      <legend>Dia da reserva</legend>
      <div className="res-month">
        <button type="button" aria-label="Mês anterior" disabled={mes <= janela.hoje.slice(0, 7)} onClick={() => setMes(competenciaAnterior(mes))}><ChevronLeft /></button>
        <strong aria-live="polite">{nomeDoMes(mes)}</strong>
        <button type="button" aria-label="Próximo mês" disabled={mes >= janela.fim.slice(0, 7)} onClick={() => setMes(proximaCompetencia(mes))}><ChevronRight /></button>
      </div>
      <div className="res-days">
        {DIAS_CURTOS.map((nome) => <span key={nome} aria-hidden="true">{nome}</span>)}
        {Array.from({ length: new Date(inicio).getUTCDay() }, (_, i) => <i key={'v' + i} />)}
        {Array.from({ length: Number(fim.slice(-2)) }, (_, i) => {
          const dia = mes + '-' + String(i + 1).padStart(2, '0');
          const livres = lugaresLivres[dia] ?? CAPACIDADE_DIARIA;
          const semHorario = !horariosPara(dia, janela).length;
          const aviso = livres === 0 ? 'Lotado' : `${livres} ${livres === 1 ? 'vaga' : 'vagas'}`;
          return <button type="button" key={dia} aria-label={dataPorExtenso(dia) + (semHorario ? '' : ', ' + aviso)} aria-pressed={data === dia}
            disabled={livres < pessoas || semHorario} onClick={() => escolher(dia)}>
            {i + 1}{!semHorario && livres < pessoas && <small>{aviso}</small>}
          </button>;
        })}
      </div>
    </fieldset>
  );
}
