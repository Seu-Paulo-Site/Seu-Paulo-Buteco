import { describe, expect, it } from 'vitest';
import {
  avaliarConvidado,
  avaliarFuncionario,
  janelaDoDia,
  type RegraEmpresa,
  type RegraFuncionario,
} from '@/firma/lib/regras';

const empresa: RegraEmpresa = {
  status: 'ativa',
  diasPermitidos: 0b0111100, // terça a sexta
  almocoInicio: 11 * 60 + 30,
  almocoFim: 15 * 60,
  limiteDiarioPadrao: 1,
  limiteMensalPadrao: null,
  exigeConfirmacao: false,
};
const func: RegraFuncionario = {
  status: 'aprovado',
  usuarioAtivo: true,
  diasPermitidos: null,
  limiteDiario: null,
  limiteMensal: null,
};
const quarta = { diaSemana: 3, minutos: 12 * 60 + 30, usadasHoje: 0, usadasNoMes: 0, confirmouHoje: false };

const motivo = (v: ReturnType<typeof avaliarFuncionario>) => (v.ok ? 'ok' : v.motivo);

describe('regras do balcão', () => {
  it('libera no caso normal', () => expect(motivo(avaliarFuncionario(empresa, func, quarta))).toBe('ok'));

  it('segunda a casa está fechada', () =>
    expect(motivo(avaliarFuncionario({ ...empresa, diasPermitidos: 127 }, func, { ...quarta, diaSemana: 1 }))).toBe(
      'casa_fechada',
    ));

  it('sábado não é dia permitido pela empresa', () =>
    expect(motivo(avaliarFuncionario(empresa, func, { ...quarta, diaSemana: 6 }))).toBe('dia_nao_permitido'));

  it('regra própria do funcionário vence o padrão', () =>
    expect(
      motivo(avaliarFuncionario(empresa, { ...func, diasPermitidos: 1 << 6 }, { ...quarta, diaSemana: 6, minutos: 13 * 60 })),
    ).toBe('ok'));

  it('fora do horário', () => {
    expect(motivo(avaliarFuncionario(empresa, func, { ...quarta, minutos: 11 * 60 }))).toBe('fora_do_horario');
    expect(motivo(avaliarFuncionario(empresa, func, { ...quarta, minutos: 15 * 60 }))).toBe('fora_do_horario');
  });

  it('a janela respeita o horário da casa (domingo abre ao meio-dia)', () =>
    expect(janelaDoDia(empresa, 0)).toEqual({ inicio: 12 * 60, fim: 15 * 60 }));

  it('já almoçou hoje', () =>
    expect(motivo(avaliarFuncionario(empresa, func, { ...quarta, usadasHoje: 1 }))).toBe('ja_almocou_hoje'));

  it('limite diário maior permite a segunda', () =>
    expect(motivo(avaliarFuncionario(empresa, { ...func, limiteDiario: 2 }, { ...quarta, usadasHoje: 1 }))).toBe('ok'));

  it('limite mensal', () =>
    expect(
      motivo(avaliarFuncionario({ ...empresa, limiteMensalPadrao: 20 }, func, { ...quarta, usadasNoMes: 20 })),
    ).toBe('limite_mensal'));

  it('desativado, não aprovado, usuário inativo, empresa inativa', () => {
    expect(motivo(avaliarFuncionario(empresa, { ...func, status: 'desativado' }, quarta))).toBe('funcionario_desativado');
    expect(motivo(avaliarFuncionario(empresa, { ...func, usuarioAtivo: false }, quarta))).toBe('funcionario_desativado');
    expect(motivo(avaliarFuncionario(empresa, { ...func, status: 'aguardando' }, quarta))).toBe(
      'funcionario_nao_aprovado',
    );
    expect(motivo(avaliarFuncionario({ ...empresa, status: 'desativada' }, func, quarta))).toBe('empresa_inativa');
  });

  it('confirmação só é exigida quando a empresa ativa', () => {
    expect(motivo(avaliarFuncionario({ ...empresa, exigeConfirmacao: true }, func, quarta))).toBe('sem_confirmacao');
    expect(
      motivo(avaliarFuncionario({ ...empresa, exigeConfirmacao: true }, func, { ...quarta, confirmouHoje: true })),
    ).toBe('ok');
  });

  it('convidado só na data autorizada e uma vez', () => {
    const e = { ...empresa, aceitaConvidado: true };
    const c = { data: '2026-10-28', cancelado: false, jaAlmocou: false };
    expect(avaliarConvidado(e, c, '2026-10-28', quarta).ok).toBe(true);
    expect(avaliarConvidado(e, c, '2026-10-29', quarta).ok).toBe(false);
    expect(avaliarConvidado(e, { ...c, jaAlmocou: true }, '2026-10-28', quarta).ok).toBe(false);
    expect(avaliarConvidado({ ...e, aceitaConvidado: false }, c, '2026-10-28', quarta).ok).toBe(false);
  });
});
