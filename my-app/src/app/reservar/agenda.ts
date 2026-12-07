import { agoraEmBetim, dataEmBetim, janelaNaData, somarDias } from '../lib/bar';

export const MAX_PESSOAS = 10;
export const CAPACIDADE_DIARIA = 40;

export function janelaDeReservas(agora = new Date()) {
  const hoje = dataEmBetim(agora);
  return { hoje, fim: somarDias(hoje, 90), minutos: agoraEmBetim(agora).minutos };
}

export function horariosPara(data: string, janela: ReturnType<typeof janelaDeReservas>) {
  if (data < janela.hoje || data > janela.fim || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return [];
  const dia = new Date(data);
  if (!Number.isFinite(dia.getTime()) || dia.toISOString().slice(0, 10) !== data) return [];
  const turno = janelaNaData(dia.getUTCDay(), data);
  const horarios: number[] = [];
  if (turno) {
    for (let hora = turno.abre; hora < turno.fecha; hora += 30) {
      if (data !== janela.hoje || hora > janela.minutos) horarios.push(hora);
    }
  }
  return horarios;
}
