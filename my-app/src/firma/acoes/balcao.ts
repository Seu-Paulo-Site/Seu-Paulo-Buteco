'use server';

import { and, eq, gt, sql } from 'drizzle-orm';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '../db';
import { tablets } from '../db/schema';
import { auditar } from '../lib/auditoria';
import { gravarCookieTablet } from '../lib/auth';
import { hmac, sha256, tokenAleatorio } from '../lib/cripto';
import { dentroDoLimite } from '../lib/limite';
import type { Estado } from '../ui/Formulario';

/** Pareia este aparelho como tablet do balcão, com o código de 6 dígitos gerado pelo restaurante. */
export async function parearTablet(_: Estado, dados: FormData): Promise<Estado> {
  const ip = ((await headers()).get('x-forwarded-for') ?? 'local').split(',')[0].trim();
  if (!(await dentroDoLimite(`parear:${hmac('limite', ip, 12)}`, 10, 900))) {
    return { erro: 'Muitas tentativas. Espera uns minutos e gera um código novo.' };
  }
  const codigo = String(dados.get('codigo') ?? '').replace(/\D/g, '');
  if (codigo.length !== 6) return { erro: 'O código tem 6 números.' };

  const token = tokenAleatorio();
  const [t] = await db
    .update(tablets)
    .set({ tokenHash: sha256(token), codigoHash: null, codigoExpiraEm: null, ultimoContato: new Date() })
    .where(and(eq(tablets.codigoHash, sha256(codigo)), gt(tablets.codigoExpiraEm, sql`now()`), eq(tablets.ativo, true)))
    .returning();
  if (!t) return { erro: 'Código errado ou vencido. Gere outro no painel do restaurante.' };

  await gravarCookieTablet(token);
  await auditar(db, null, 'tablet.pareado', { entidade: 'tablet', entidadeId: t.id, tabletId: t.id });
  redirect('/firma/balcao/entrar');
}
