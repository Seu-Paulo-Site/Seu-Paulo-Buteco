import { eq } from 'drizzle-orm';
import { db } from '@/firma/db';
import { funcionarios } from '@/firma/db/schema';
import { rota } from '@/firma/lib/api';
import { ErroHttp, exigirApi } from '@/firma/lib/auth';
import { gerarLote } from '@/firma/lib/qr';
import { agora } from '@/firma/lib/tempo';

/**
 * Lote de QR do próprio funcionário: um token por janela de 30 s, para os próximos
 * 10 minutos. Vai junto a hora do servidor, para o celular corrigir relógio adiantado.
 */
export const GET = rota(async () => {
  const u = await exigirApi('funcionario');
  const [f] = await db.select({ id: funcionarios.id, status: funcionarios.status }).from(funcionarios).where(eq(funcionarios.usuarioId, u.id));
  if (!f || f.status !== 'aprovado') throw new ErroHttp(403, 'Seu cadastro ainda não está liberado.');
  const instante = agora().getTime();
  return Response.json({ servidor: instante, lote: gerarLote(f.id, instante) }, { headers: { 'Cache-Control': 'no-store' } });
});
