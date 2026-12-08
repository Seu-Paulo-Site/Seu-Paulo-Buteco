import { z } from '@/firma/lib/validacao';
import { rota } from '@/firma/lib/api';
import { ErroHttp } from '@/firma/lib/auth';
import { lerImagem } from '@/firma/lib/imagem';
import { alvoSchema, balcao } from '@/firma/servicos/balcao';
import { registrar } from '@/firma/servicos/checkin';

const corpo = z.object({
  alvo: alvoSchema,
  assinatura: z.string().max(400_000).nullable().optional(),
  capturadaEm: z.iso.datetime().optional(),
  offline: z.boolean().optional(),
});

/**
 * Registra a refeição. A Idempotency-Key é obrigatória e é gerada pelo tablet antes
 * do primeiro envio: reenviar (rede caiu, fila offline) devolve a mesma refeição.
 */
export const POST = rota(async (req: Request) => {
  const u = await balcao();
  const chave = req.headers.get('idempotency-key') ?? '';
  if (!/^[A-Za-z0-9-]{16,64}$/.test(chave)) throw new ErroHttp(400, 'Idempotency-Key ausente ou inválida.');
  const d = corpo.parse(await req.json());

  const png = d.assinatura ? lerImagem(d.assinatura, 200_000, ['image/png']) : null;
  if (d.assinatura && !png) throw new ErroHttp(400, 'Assinatura inválida.');

  const r = await registrar({
    alvo: d.alvo,
    idempotencyKey: `${u.tabletId}:${chave}`,
    atendenteId: u.id,
    tabletId: u.tabletId,
    assinaturaPng: png?.dados ?? null,
    capturadaEm: d.capturadaEm ? new Date(d.capturadaEm) : undefined,
    offline: d.offline,
  });
  return Response.json(r);
});
