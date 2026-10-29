/**
 * Tudo no fuso de Betim, independente de onde o servidor roda (a Vercel roda em UTC).
 * Datas de calendário circulam como texto AAAA-MM-DD, igual ao tipo `date` do Postgres.
 */
export const FUSO = 'America/Sao_Paulo';

/**
 * Agora. Nos testes de ponta a ponta o relógio é fixado com FIRMA_AGORA (uma quarta
 * ao meio-dia) para o balcão ter horário de almoço. Em produção a variável é ignorada.
 */
export function agora(): Date {
  const fixo = process.env.NODE_ENV !== 'production' ? process.env.FIRMA_AGORA : undefined;
  return fixo ? new Date(fixo) : new Date();
}

export type Momento = {
  /** AAAA-MM-DD */
  data: string;
  /** AAAA-MM */
  competencia: string;
  /** 0 = domingo … 6 = sábado */
  diaSemana: number;
  /** Minutos desde a meia-noite. */
  minutos: number;
};

const formatador = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const SEMANA = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function momento(quando: Date = agora()): Momento {
  const p = Object.fromEntries(formatador.formatToParts(quando).map((x) => [x.type, x.value]));
  const data = `${p.year}-${p.month}-${p.day}`;
  return {
    data,
    competencia: data.slice(0, 7),
    diaSemana: SEMANA.indexOf(p.weekday),
    minutos: Number(p.hour) * 60 + Number(p.minute),
  };
}

export const hoje = () => momento().data;

/** Dia da semana de uma data AAAA-MM-DD (sem depender de fuso). */
export function diaDaSemana(data: string): number {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
}

export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Primeiro e último dia de uma competência AAAA-MM. */
export function limitesDoMes(competencia: string): { inicio: string; fim: string } {
  const [a, m] = competencia.split('-').map(Number);
  const fim = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  return { inicio: `${competencia}-01`, fim };
}

export function competenciaAnterior(competencia: string): string {
  const [a, m] = competencia.split('-').map(Number);
  return new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7);
}

export function proximaCompetencia(competencia: string): string {
  const [a, m] = competencia.split('-').map(Number);
  return new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 7);
}

const MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function nomeDoMes(competencia: string): string {
  const [a, m] = competencia.split('-').map(Number);
  return `${MESES[m - 1]} de ${a}`;
}

/** 29/10/2026 */
export function dataCurta(data: string): string {
  const [a, m, d] = data.split('-');
  return `${d}/${m}/${a}`;
}

/** "quinta, 29 de outubro" */
export function dataPorExtenso(data: string): string {
  const [, m, d] = data.split('-').map(Number);
  return `${DIAS_LONGOS[diaDaSemana(data)]}, ${d} de ${MESES[m - 1]}`;
}

/** 11h30 */
export function hora(minutos: number): string {
  const h = Math.floor(minutos / 60) % 24;
  const m = minutos % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

/** Hora local (HH:MM) de um instante. */
export function horaDe(quando: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).format(quando);
}

export function dataHoraDe(quando: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: FUSO,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(quando);
}

/** "11:30" ⇄ 690 */
export const paraMinutos = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const paraHHMM = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
