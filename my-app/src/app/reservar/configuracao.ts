import 'server-only';
import { eq } from 'drizzle-orm';
import { db } from '@/firma/db';
import { configuracaoReservas } from '@/firma/db/schema';

export async function reservasAtivas() {
  const [config] = await db.select({ ativas: configuracaoReservas.ativas })
    .from(configuracaoReservas).where(eq(configuracaoReservas.id, true));
  return config?.ativas === true;
}
