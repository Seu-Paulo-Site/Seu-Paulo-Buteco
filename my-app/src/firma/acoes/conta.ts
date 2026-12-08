'use server';

import { and, eq, ne } from 'drizzle-orm';
import { db } from '../db';
import { sessoes, usuarios } from '../db/schema';
import { auditar } from '../lib/auditoria';
import { conferirSenha, exigir, hashSenha } from '../lib/auth';
import { senhaNova, z } from '../lib/validacao';
import type { Estado } from '../ui/Formulario';

const trocaSchema = z.object({
  atual: z.string().min(1, 'Digite a senha atual.'),
  nova: senhaNova,
  confirmacao: z.string(),
});

/**
 * Troca de senha de quem está logado: funcionário, RH e restaurante. O atendente do
 * balcão não tem tela própria (o tablet é dividido); o restaurante manda um link para ele.
 */
export async function trocarMinhaSenha(_: Estado, dados: FormData): Promise<Estado> {
  const u = await exigir('funcionario', 'gestor', 'admin');
  const r = trocaSchema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  if (r.data.nova !== r.data.confirmacao) return { erro: 'As duas senhas novas não estão iguais.' };
  if (r.data.nova === r.data.atual) return { erro: 'A senha nova precisa ser diferente da atual.' };
  const [atual] = await db.select({ senhaHash: usuarios.senhaHash }).from(usuarios).where(eq(usuarios.id, u.id));
  if (!(await conferirSenha(atual?.senhaHash ?? null, r.data.atual))) return { erro: 'A senha atual não confere.' };
  await db.update(usuarios).set({ senhaHash: await hashSenha(r.data.nova) }).where(eq(usuarios.id, u.id));
  // derruba os outros aparelhos, mantém este
  await db.delete(sessoes).where(and(eq(sessoes.usuarioId, u.id), ne(sessoes.id, u.sessaoId)));
  await auditar(db, { id: u.id, papel: u.papel }, 'senha.trocada', { empresaId: u.empresaId });
  return { ok: 'Senha trocada. Os outros aparelhos vão pedir login de novo.', resetar: true };
}
