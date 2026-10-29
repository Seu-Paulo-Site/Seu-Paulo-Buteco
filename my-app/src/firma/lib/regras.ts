/**
 * Motor de regras do balcão. Função pura: recebe o retrato do momento e diz se a
 * pessoa pode almoçar. Quem chama (o check-in) cuida de transação e trava.
 */
import { DIAS } from '@/app/lib/bar';
import { DIAS_LONGOS, hora } from './tempo';

export type Motivo =
  | 'qr_invalido'
  | 'qr_expirado'
  | 'qr_usado'
  | 'funcionario_desativado'
  | 'funcionario_nao_aprovado'
  | 'empresa_inativa'
  | 'casa_fechada'
  | 'dia_nao_permitido'
  | 'fora_do_horario'
  | 'ja_almocou_hoje'
  | 'limite_mensal'
  | 'sem_confirmacao'
  | 'convidado_nao_autorizado'
  | 'convidado_ja_almocou'
  | 'nao_encontrado';

export type RegraEmpresa = {
  status: 'em_analise' | 'ativa' | 'recusada' | 'desativada';
  diasPermitidos: number;
  almocoInicio: number;
  almocoFim: number;
  limiteDiarioPadrao: number;
  limiteMensalPadrao: number | null;
  exigeConfirmacao: boolean;
};

export type RegraFuncionario = {
  status: 'aguardando' | 'aprovado' | 'recusado' | 'desativado';
  usuarioAtivo: boolean;
  diasPermitidos: number | null;
  limiteDiario: number | null;
  limiteMensal: number | null;
};

export type Contexto = {
  diaSemana: number;
  minutos: number;
  usadasHoje: number;
  usadasNoMes: number;
  confirmouHoje: boolean;
};

export type Veredito = { ok: true } | { ok: false; motivo: Motivo; mensagem: string };

export const MENSAGENS: Record<Motivo, string> = {
  qr_invalido: 'Esse QR não é nosso. Pede pra pessoa abrir o QR de novo no celular.',
  qr_expirado: 'Esse QR já venceu. Ele muda a cada 30 segundos: abre de novo no celular.',
  qr_usado: 'Esse QR já foi usado. Pede pra pessoa atualizar a tela.',
  funcionario_desativado: 'Cadastro desativado pela empresa. Melhor falar com o RH.',
  funcionario_nao_aprovado: 'Cadastro ainda não foi aprovado pela empresa.',
  empresa_inativa: 'A empresa não está ativa no convênio no momento.',
  casa_fechada: 'Hoje a casa não abre para o almoço.',
  dia_nao_permitido: 'Hoje não é dia de almoço liberado pela empresa.',
  fora_do_horario: 'Fora do horário de almoço combinado com a empresa.',
  ja_almocou_hoje: 'Já passou por aqui hoje, sô! O limite do dia foi atingido.',
  limite_mensal: 'O limite de almoços do mês já foi atingido.',
  sem_confirmacao: 'A empresa pede confirmação até de manhã, e hoje não teve.',
  convidado_nao_autorizado: 'Convidado não autorizado para hoje.',
  convidado_ja_almocou: 'Esse convidado já almoçou hoje.',
  nao_encontrado: 'Não achamos esse cadastro.',
};

const nao = (motivo: Motivo, mensagem = MENSAGENS[motivo]): Veredito => ({ ok: false, motivo, mensagem });

export const permiteDia = (mascara: number, dia: number) => (mascara & (1 << dia)) !== 0;

/** Janela de almoço efetiva do dia: o combinado com a empresa, dentro do horário da casa. */
export function janelaDoDia(empresa: Pick<RegraEmpresa, 'almocoInicio' | 'almocoFim'>, diaSemana: number) {
  const casa = DIAS[diaSemana].janela;
  if (!casa) return null;
  const inicio = Math.max(empresa.almocoInicio, casa.abre);
  const fim = Math.min(empresa.almocoFim, casa.fecha);
  return inicio < fim ? { inicio, fim } : null;
}

export function limitesEfetivos(empresa: RegraEmpresa, f: RegraFuncionario) {
  return {
    dias: f.diasPermitidos ?? empresa.diasPermitidos,
    diario: f.limiteDiario ?? empresa.limiteDiarioPadrao,
    mensal: f.limiteMensal ?? empresa.limiteMensalPadrao,
  };
}

/** Regras comuns ao dia (servem para funcionário e convidado). */
function regrasDoDia(empresa: RegraEmpresa, dias: number, ctx: Contexto): Veredito {
  if (empresa.status !== 'ativa') return nao('empresa_inativa');
  if (!DIAS[ctx.diaSemana].janela) {
    return nao('casa_fechada', `Hoje é ${DIAS_LONGOS[ctx.diaSemana]} e a casa tá fechada. Volta amanhã!`);
  }
  if (!permiteDia(dias, ctx.diaSemana)) return nao('dia_nao_permitido');
  const janela = janelaDoDia(empresa, ctx.diaSemana);
  if (!janela || ctx.minutos < janela.inicio || ctx.minutos >= janela.fim) {
    return nao(
      'fora_do_horario',
      janela
        ? `Fora do horário. O almoço da empresa hoje é das ${hora(janela.inicio)} às ${hora(janela.fim)}.`
        : MENSAGENS.fora_do_horario,
    );
  }
  return { ok: true };
}

export function avaliarFuncionario(empresa: RegraEmpresa, f: RegraFuncionario, ctx: Contexto): Veredito {
  if (f.status === 'desativado' || !f.usuarioAtivo) return nao('funcionario_desativado');
  if (f.status !== 'aprovado') return nao('funcionario_nao_aprovado');

  const lim = limitesEfetivos(empresa, f);
  const dia = regrasDoDia(empresa, lim.dias, ctx);
  if (!dia.ok) return dia;

  if (ctx.usadasHoje >= lim.diario) {
    return nao(
      'ja_almocou_hoje',
      lim.diario === 1 ? MENSAGENS.ja_almocou_hoje : `Já foram ${ctx.usadasHoje} almoços hoje, que é o limite do dia.`,
    );
  }
  if (lim.mensal !== null && ctx.usadasNoMes >= lim.mensal) {
    return nao('limite_mensal', `Limite do mês atingido: ${lim.mensal} de ${lim.mensal} almoços.`);
  }
  if (empresa.exigeConfirmacao && !ctx.confirmouHoje) return nao('sem_confirmacao');
  return { ok: true };
}

export function avaliarConvidado(
  empresa: RegraEmpresa & { aceitaConvidado: boolean },
  convidado: { data: string; cancelado: boolean; jaAlmocou: boolean },
  dataHoje: string,
  ctx: Pick<Contexto, 'diaSemana' | 'minutos'>,
): Veredito {
  if (!empresa.aceitaConvidado || convidado.cancelado || convidado.data !== dataHoje) {
    return nao('convidado_nao_autorizado');
  }
  if (convidado.jaAlmocou) return nao('convidado_ja_almocou');
  // Convidado não está preso aos dias de um funcionário: vale a agenda da empresa.
  return regrasDoDia(empresa, empresa.diasPermitidos, { ...ctx, usadasHoje: 0, usadasNoMes: 0, confirmouHoje: true });
}
