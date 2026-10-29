import 'server-only';
import { and, eq, gt, sql } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from '../db';
import { sessoes, tablets, usuarios, type Papel } from '../db/schema';
import { sha256, tokenAleatorio } from './cripto';

export const COOKIE_SESSAO = 'sp_firma';
export const COOKIE_TABLET = 'sp_tablet';
const CAMINHO = '/firma';

const HORA = 3600;
const DURACAO: Record<Papel, number> = {
  funcionario: 90 * 24 * HORA, // fica logado no celular
  gestor: 7 * 24 * HORA,
  admin: 7 * 24 * HORA,
  atendente: 16 * HORA, // um turno, e o tablet pede login de novo no dia seguinte
};

export const INICIO: Record<Papel, string> = {
  admin: '/firma/admin',
  gestor: '/firma/gestor',
  funcionario: '/firma/eu',
  atendente: '/firma/balcao',
};

export type UsuarioLogado = {
  id: string;
  papel: Papel;
  nome: string;
  email: string | null;
  empresaId: string | null;
  tabletId: string | null;
  sessaoId: string;
};

export { conferirSenha, hashSenha } from './senha';

const opcoesCookie = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: CAMINHO,
  maxAge,
});

export async function criarSessao(usuario: { id: string; papel: Papel }, tabletId: string | null = null) {
  const token = tokenAleatorio();
  const duracao = DURACAO[usuario.papel];
  await db.insert(sessoes).values({
    id: sha256(token),
    usuarioId: usuario.id,
    tabletId,
    expiraEm: new Date(Date.now() + duracao * 1000),
  });
  (await cookies()).set(COOKIE_SESSAO, token, opcoesCookie(duracao));
}

export async function encerrarSessao() {
  const jar = await cookies();
  const token = jar.get(COOKIE_SESSAO)?.value;
  if (token) await db.delete(sessoes).where(eq(sessoes.id, sha256(token)));
  jar.set(COOKIE_SESSAO, '', opcoesCookie(0));
}

/** Encerra todas as sessões de um usuário (troca de senha, desativação). */
export async function derrubarSessoes(usuarioId: string) {
  await db.delete(sessoes).where(eq(sessoes.usuarioId, usuarioId));
}

export const usuarioAtual = cache(async (): Promise<UsuarioLogado | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;
  const id = sha256(token);
  const [linha] = await db
    .select({
      id: usuarios.id,
      papel: usuarios.papel,
      nome: usuarios.nome,
      email: usuarios.email,
      empresaId: usuarios.empresaId,
      tabletId: sessoes.tabletId,
    })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(and(eq(sessoes.id, id), gt(sessoes.expiraEm, sql`now()`), eq(usuarios.ativo, true)));
  return linha ? { ...linha, sessaoId: id } : null;
});

/** Para páginas: manda para o login ou para a casa do papel certo. */
export async function exigir(...papeis: Papel[]): Promise<UsuarioLogado> {
  const u = await usuarioAtual();
  if (!u) redirect('/firma/entrar');
  if (!papeis.includes(u.papel)) redirect(INICIO[u.papel]);
  return u;
}

export class ErroHttp extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

/** Para rotas de API: lança 401/403 em vez de redirecionar. */
export async function exigirApi(...papeis: Papel[]): Promise<UsuarioLogado> {
  const u = await usuarioAtual();
  if (!u) throw new ErroHttp(401, 'Sessão expirada. Entre de novo.');
  if (!papeis.includes(u.papel)) throw new ErroHttp(403, 'Sem permissão para isso.');
  return u;
}

/**
 * Bloqueia requisições de outro site (CSRF) nas rotas de API que mudam algo.
 * As Server Actions do Next já fazem essa checagem sozinhas.
 */
export async function exigirMesmaOrigem() {
  const h = await headers();
  const origem = h.get('origin');
  const host = h.get('x-forwarded-host') ?? h.get('host');
  if (!origem || !host || new URL(origem).host !== host) {
    throw new ErroHttp(403, 'Origem não permitida.');
  }
}

export type TabletAtual = { id: string; nome: string };

/** O tablet do balcão é identificado por um cookie próprio, dado no pareamento. */
export const tabletAtual = cache(async (): Promise<TabletAtual | null> => {
  const token = (await cookies()).get(COOKIE_TABLET)?.value;
  if (!token) return null;
  const [t] = await db
    .select({ id: tablets.id, nome: tablets.nome })
    .from(tablets)
    .where(and(eq(tablets.tokenHash, sha256(token)), eq(tablets.ativo, true)));
  return t ?? null;
});

export async function gravarCookieTablet(token: string) {
  (await cookies()).set(COOKIE_TABLET, token, opcoesCookie(365 * 24 * HORA));
}

/** Atendente só opera de um tablet pareado, e só com a sessão aberta nele. */
export async function exigirBalcaoApi(): Promise<UsuarioLogado & { tabletId: string }> {
  const u = await exigirApi('atendente', 'admin');
  const t = await tabletAtual();
  if (!t) throw new ErroHttp(403, 'Este aparelho não está pareado como tablet do balcão.');
  return { ...u, tabletId: t.id };
}
