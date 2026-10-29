import 'server-only';
import { randomInt } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { DbOuTx } from '../db';
import { empresas } from '../db/schema';

// Sem 0/O, 1/I/L: o código é ditado no RH e digitado no celular.
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export async function gerarCodigoConvite(tx: DbOuTx): Promise<string> {
  for (;;) {
    const codigo = Array.from({ length: 6 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
    const [ja] = await tx.select({ id: empresas.id }).from(empresas).where(eq(empresas.codigoConvite, codigo));
    if (!ja) return codigo;
  }
}
