/**
 * Modelo de dados do Seu Paulo Empresas.
 *
 * Regra de ouro: nada é apagado. Refeição cancelada, funcionário desligado e
 * empresa desativada só mudam de status, para o fechamento continuar fechando.
 */
import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer }>({
  dataType: () => 'bytea',
});

const criadoEm = () => timestamp('criado_em', { withTimezone: true }).notNull().defaultNow();

export const configuracaoReservas = pgTable('configuracao_reservas', {
  id: boolean('id').primaryKey().default(true),
  ativas: boolean('ativas').notNull().default(false),
}, (t) => [check('configuracao_reservas_unica', sql`${t.id}`)]).enableRLS();

export const statusReserva = pgEnum('status_reserva', ['pendente', 'confirmada', 'cancelada']);
export const reservas = pgTable('reservas', {
  id: uuid('id').primaryKey(),
  unidade: text('unidade').notNull(),
  data: date('data').notNull(),
  horario: smallint('horario').notNull(),
  pessoas: smallint('pessoas').notNull(),
  nome: text('nome').notNull(),
  telefone: text('telefone').notNull(),
  status: statusReserva('status').notNull().default('pendente'),
  criadoEm: criadoEm(),
}, (t) => [
  index('reservas_agenda_idx').on(t.data, t.horario),
  check('reservas_pessoas_positivas', sql`${t.pessoas} > 0`),
]).enableRLS();

export const papel = pgEnum('papel', ['admin', 'gestor', 'funcionario', 'atendente']);
export const statusEmpresa = pgEnum('status_empresa', ['em_analise', 'ativa', 'recusada', 'desativada']);
export const statusFuncionario = pgEnum('status_funcionario', ['aguardando', 'aprovado', 'recusado', 'desativado']);
export const origemFuncionario = pgEnum('origem_funcionario', ['convite', 'csv', 'manual']);
export const metodoRefeicao = pgEnum('metodo_refeicao', ['qr', 'manual', 'convidado']);
export const statusRefeicao = pgEnum('status_refeicao', ['valida', 'cancelada']);
export const statusFechamento = pgEnum('status_fechamento', ['aberto', 'enviado', 'pago']);
export const tipoArquivo = pgEnum('tipo_arquivo', ['foto', 'assinatura']);
export const tipoLink = pgEnum('tipo_link', ['ativacao', 'redefinicao']);

export const empresas = pgTable('empresas', {
  id: uuid('id').primaryKey().defaultRandom(),
  cnpj: text('cnpj').notNull().unique(),
  razaoSocial: text('razao_social').notNull(),
  nomeFantasia: text('nome_fantasia').notNull(),
  responsavel: text('responsavel').notNull(),
  email: text('email').notNull(),
  telefone: text('telefone').notNull(),
  status: statusEmpresa('status').notNull().default('em_analise'),
  /** Definido pelo restaurante. Cada refeição guarda o valor da época. */
  valorRefeicaoCentavos: integer('valor_refeicao_centavos').notNull().default(2990),
  /** Máscara de bits: bit 0 = domingo … bit 6 = sábado. Padrão: terça a sexta. */
  diasPermitidos: smallint('dias_permitidos').notNull().default(0b0111100),
  /** Minutos desde a meia-noite. */
  almocoInicio: smallint('almoco_inicio').notNull().default(11 * 60 + 30),
  almocoFim: smallint('almoco_fim').notNull().default(15 * 60),
  limiteDiarioPadrao: smallint('limite_diario_padrao').notNull().default(1),
  limiteMensalPadrao: smallint('limite_mensal_padrao'),
  aceitaConvidado: boolean('aceita_convidado').notNull().default(true),
  exigeConfirmacao: boolean('exige_confirmacao').notNull().default(false),
  /** Até quando dá para tocar em "Vou almoçar hoje" (minutos). */
  confirmacaoAte: smallint('confirmacao_ate').notNull().default(10 * 60),
  codigoConvite: text('codigo_convite').notNull().unique(),
  aprovadaEm: timestamp('aprovada_em', { withTimezone: true }),
  aprovadaPor: uuid('aprovada_por'),
  criadoEm: criadoEm(),
});

export const usuarios = pgTable(
  'usuarios',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    papel: papel('papel').notNull(),
    nome: text('nome').notNull(),
    /** Sempre minúsculo. Login de admin, gestor e atendente. */
    email: text('email'),
    telefone: text('telefone'),
    /** CPF cifrado (AES-GCM). Nunca sai do servidor em claro, exceto para o próprio dono. */
    cpfCifrado: text('cpf_cifrado'),
    /** HMAC do CPF: serve para login, busca e unicidade sem expor o número. */
    cpfHash: text('cpf_hash').unique(),
    senhaHash: text('senha_hash'),
    empresaId: uuid('empresa_id').references(() => empresas.id),
    ativo: boolean('ativo').notNull().default(true),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex('usuarios_email_unico').on(t.email).where(sql`${t.email} IS NOT NULL`)],
);

export const arquivos = pgTable('arquivos', {
  id: uuid('id').primaryKey().defaultRandom(),
  tipo: tipoArquivo('tipo').notNull(),
  mime: text('mime').notNull(),
  dados: bytea('dados').notNull(),
  criadoEm: criadoEm(),
});

export const funcionarios = pgTable(
  'funcionarios',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .unique()
      .references(() => usuarios.id),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id),
    fotoId: uuid('foto_id').references(() => arquivos.id),
    setor: text('setor'),
    status: statusFuncionario('status').notNull().default('aguardando'),
    origem: origemFuncionario('origem').notNull(),
    lgpdAceiteEm: timestamp('lgpd_aceite_em', { withTimezone: true }),
    lgpdVersao: text('lgpd_versao'),
    /** Regra própria. Nulo = usa o padrão da empresa. */
    diasPermitidos: smallint('dias_permitidos'),
    limiteDiario: smallint('limite_diario'),
    limiteMensal: smallint('limite_mensal'),
    decididoEm: timestamp('decidido_em', { withTimezone: true }),
    decididoPor: uuid('decidido_por'),
    desativadoEm: timestamp('desativado_em', { withTimezone: true }),
    /** Dados pessoais removidos a pedido (LGPD). O histórico de refeições fica, anônimo. */
    anonimizadoEm: timestamp('anonimizado_em', { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index('funcionarios_empresa').on(t.empresaId, t.status)],
);

export const convidados = pgTable(
  'convidados',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id),
    nome: text('nome').notNull(),
    observacao: text('observacao'),
    data: date('data').notNull(),
    autorizadoPor: uuid('autorizado_por')
      .notNull()
      .references(() => usuarios.id),
    canceladoEm: timestamp('cancelado_em', { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index('convidados_data').on(t.data, t.empresaId)],
);

export const pratosDoDia = pgTable('pratos_do_dia', {
  data: date('data').primaryKey(),
  nome: text('nome').notNull(),
  descricao: text('descricao'),
  acompanhamentos: text('acompanhamentos').notNull().default('arroz, feijão, farofa, ovo e salada'),
  atualizadoPor: uuid('atualizado_por').references(() => usuarios.id),
  atualizadoEm: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
});

export const confirmacoes = pgTable(
  'confirmacoes',
  {
    funcionarioId: uuid('funcionario_id')
      .notNull()
      .references(() => funcionarios.id),
    data: date('data').notNull(),
    criadoEm: criadoEm(),
  },
  (t) => [primaryKey({ columns: [t.funcionarioId, t.data] })],
);

export const tablets = pgTable('tablets', {
  id: uuid('id').primaryKey().defaultRandom(),
  nome: text('nome').notNull(),
  tokenHash: text('token_hash').unique(),
  /** Código curto de pareamento, válido por pouco tempo. Guardado em hash. */
  codigoHash: text('codigo_hash'),
  codigoExpiraEm: timestamp('codigo_expira_em', { withTimezone: true }),
  ativo: boolean('ativo').notNull().default(true),
  ultimoContato: timestamp('ultimo_contato', { withTimezone: true }),
  criadoEm: criadoEm(),
});

export const refeicoes = pgTable(
  'refeicoes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id),
    funcionarioId: uuid('funcionario_id').references(() => funcionarios.id),
    convidadoId: uuid('convidado_id').references(() => convidados.id),
    /** Dia do almoço no fuso de Betim. */
    data: date('data').notNull(),
    /** Número da refeição da pessoa naquele dia (1, 2…). */
    seq: smallint('seq').notNull(),
    registradaEm: timestamp('registrada_em', { withTimezone: true }).notNull().defaultNow(),
    /** Quando o tablet leu de fato (difere de registradaEm só no modo offline). */
    capturadaEm: timestamp('capturada_em', { withTimezone: true }).notNull(),
    offline: boolean('offline').notNull().default(false),
    valorCentavos: integer('valor_centavos').notNull(),
    atendenteId: uuid('atendente_id')
      .notNull()
      .references(() => usuarios.id),
    tabletId: uuid('tablet_id').references(() => tablets.id),
    metodo: metodoRefeicao('metodo').notNull(),
    assinaturaId: uuid('assinatura_id').references(() => arquivos.id),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    /** Identificador do QR usado. Cada QR vale uma refeição só. */
    tokenJti: text('token_jti').unique(),
    status: statusRefeicao('status').notNull().default('valida'),
    canceladaEm: timestamp('cancelada_em', { withTimezone: true }),
    canceladaPor: uuid('cancelada_por').references(() => usuarios.id),
    motivoCancelamento: text('motivo_cancelamento'),
  },
  (t) => [
    uniqueIndex('refeicoes_funcionario_dia_seq').on(t.funcionarioId, t.data, t.seq),
    uniqueIndex('refeicoes_convidado_unica')
      .on(t.convidadoId)
      .where(sql`${t.status} = 'valida' AND ${t.convidadoId} IS NOT NULL`),
    index('refeicoes_empresa_data').on(t.empresaId, t.data),
    index('refeicoes_data').on(t.data),
  ],
);

export const avaliacoes = pgTable('avaliacoes', {
  refeicaoId: uuid('refeicao_id')
    .primaryKey()
    .references(() => refeicoes.id),
  nota: smallint('nota').notNull(),
  comentario: text('comentario'),
  criadoEm: criadoEm(),
});

export const fechamentos = pgTable(
  'fechamentos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    empresaId: uuid('empresa_id')
      .notNull()
      .references(() => empresas.id),
    /** AAAA-MM */
    competencia: text('competencia').notNull(),
    status: statusFechamento('status').notNull().default('aberto'),
    quantidade: integer('quantidade').notNull().default(0),
    totalCentavos: integer('total_centavos').notNull().default(0),
    geradoEm: timestamp('gerado_em', { withTimezone: true }).notNull().defaultNow(),
    geradoPor: uuid('gerado_por').references(() => usuarios.id),
    enviadoEm: timestamp('enviado_em', { withTimezone: true }),
    pagoEm: timestamp('pago_em', { withTimezone: true }),
    /** Reservado para o dia em que a fatura for paga online (id do boleto/Pix etc.). */
    pagamentoRef: text('pagamento_ref'),
  },
  (t) => [uniqueIndex('fechamentos_empresa_competencia').on(t.empresaId, t.competencia)],
);

export const sessoes = pgTable('sessoes', {
  /** sha256 do token do cookie. O token em si nunca é guardado. */
  id: text('id').primaryKey(),
  usuarioId: uuid('usuario_id')
    .notNull()
    .references(() => usuarios.id),
  tabletId: uuid('tablet_id').references(() => tablets.id),
  expiraEm: timestamp('expira_em', { withTimezone: true }).notNull(),
  criadoEm: criadoEm(),
});

export const links = pgTable('links', {
  tokenHash: text('token_hash').primaryKey(),
  usuarioId: uuid('usuario_id')
    .notNull()
    .references(() => usuarios.id),
  tipo: tipoLink('tipo').notNull(),
  expiraEm: timestamp('expira_em', { withTimezone: true }).notNull(),
  usadoEm: timestamp('usado_em', { withTimezone: true }),
  criadoEm: criadoEm(),
});

/** Contador genérico para limitar tentativas (login, pareamento). */
export const limites = pgTable('limites', {
  chave: text('chave').primaryKey(),
  contagem: integer('contagem').notNull().default(0),
  expiraEm: timestamp('expira_em', { withTimezone: true }).notNull(),
});

export const auditoria = pgTable(
  'auditoria',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    quando: timestamp('quando', { withTimezone: true }).notNull().defaultNow(),
    atorId: uuid('ator_id'),
    papel: papel('papel'),
    acao: text('acao').notNull(),
    entidade: text('entidade'),
    entidadeId: text('entidade_id'),
    empresaId: uuid('empresa_id'),
    tabletId: uuid('tablet_id'),
    /** Sem CPF, sem foto, sem senha. Só o que ajuda a entender o que aconteceu. */
    detalhes: jsonb('detalhes'),
  },
  (t) => [index('auditoria_quando').on(t.quando), index('auditoria_empresa').on(t.empresaId, t.quando)],
);

export type Empresa = typeof empresas.$inferSelect;
export type Usuario = typeof usuarios.$inferSelect;
export type Funcionario = typeof funcionarios.$inferSelect;
export type Refeicao = typeof refeicoes.$inferSelect;
export type Papel = (typeof papel.enumValues)[number];
