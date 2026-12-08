import { z } from '@/firma/lib/validacao';
import { rota } from '@/firma/lib/api';
import { alvoSchema, balcao } from '@/firma/servicos/balcao';
import { conferir } from '@/firma/servicos/checkin';

/** Só confere (não grava). Pinta a tela de verde ou vermelho antes da assinatura. */
export const POST = rota(async (req: Request) => {
  await balcao();
  const { alvo } = z.object({ alvo: alvoSchema }).parse(await req.json());
  return Response.json(await conferir(alvo));
});
