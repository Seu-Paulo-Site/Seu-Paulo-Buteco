import { and, asc, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import { getDeliveryConnection } from '@/app/delivery/connection';
import { dataEmBetim } from '@/app/lib/bar';
import { db } from '@/firma/db';
import { configuracaoReservas, reservas } from '@/firma/db/schema';
import { reservasAtivas } from '@/app/reservar/configuracao';

export const dynamic = 'force-dynamic';

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

// A mesma função que autoriza os administradores nas políticas do Delivery.
async function autorizar(request: Request) {
  const authorization = request.headers.get('authorization');
  if (!authorization || !/^Bearer \S+$/i.test(authorization)) return json({ erro: 'Entre no painel para ver as reservas.' }, 401);
  const conexao = getDeliveryConnection();
  if (!conexao) return json({ erro: 'Conexão com o painel indisponível.' }, 503);
  const resposta = await fetch(conexao.url + '/rest/v1/rpc/is_admin', {
    method: 'POST', headers: { apikey: conexao.key, authorization, 'Content-Type': 'application/json' },
    body: '{}', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  if (resposta.status === 401) return json({ erro: 'Sua sessão expirou. Entre novamente.' }, 401);
  if (resposta.status === 403 || (resposta.ok && await resposta.json() !== true)) {
    return json({ erro: 'Acesso exclusivo da administração.' }, 403);
  }
  if (!resposta.ok) return json({ erro: 'Não foi possível verificar a sessão do painel.' }, 503);
}

export async function GET(request: Request) {
  try {
    const negado = await autorizar(request);
    if (negado) return negado;
    const params = new URL(request.url).searchParams;
    const data = params.get('data');
    if (data !== null && !z.iso.date().safeParse(data).success) return json({ erro: 'Data inválida.' }, 400);
    const consulta = db.select().from(reservas)
      .where(data ? eq(reservas.data, data) : gte(reservas.data, dataEmBetim()))
      .orderBy(asc(reservas.data), asc(reservas.horario), asc(reservas.criadoEm));
    if (params.get('incluirConfiguracao') === '1') {
      const [lista, ativas] = await Promise.all([consulta, reservasAtivas()]);
      return json({ lista, ativas });
    }
    return json(await consulta);
  } catch {
    return json({ erro: 'Não foi possível carregar as reservas.' }, 503);
  }
}

export async function PUT(request: Request) {
  try {
    const negado = await autorizar(request);
    if (negado) return negado;
    const dados = z.object({ ativas: z.boolean() }).safeParse(await request.json().catch(() => null));
    if (!dados.success) return json({ erro: 'Informe se as reservas devem estar ativas.' }, 400);
    const { ativas } = dados.data;
    await db.insert(configuracaoReservas).values({ id: true, ativas })
      .onConflictDoUpdate({ target: configuracaoReservas.id, set: { ativas } });
    return json({ ativas });
  } catch {
    return json({ erro: 'Não foi possível alterar a disponibilidade das reservas.' }, 503);
  }
}

export async function PATCH(request: Request) {
  try {
    const negado = await autorizar(request);
    if (negado) return negado;
    const dados = z.object({
      id: z.uuid(), atual: z.enum(['pendente', 'confirmada']), novo: z.enum(['confirmada', 'cancelada']),
    }).safeParse(await request.json().catch(() => null));
    if (!dados.success || dados.data.atual === dados.data.novo) return json({ erro: 'Alteração inválida.' }, 400);
    const { id, atual, novo } = dados.data;
    const [salva] = await db.update(reservas).set({ status: novo })
      .where(and(eq(reservas.id, id), eq(reservas.status, atual))).returning({ id: reservas.id });
    if (!salva) return json({ erro: 'A reserva já foi alterada. Confira o status atualizado.' }, 409);
    return json({ status: novo });
  } catch {
    return json({ erro: 'Não foi possível atualizar a reserva. Confira a agenda antes de tentar novamente.' }, 503);
  }
}
