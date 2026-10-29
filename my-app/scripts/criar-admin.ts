/**
 * Cria o primeiro acesso do restaurante em produção.
 * Uso: npm run firma:admin -- email@dominio "Nome"
 * A senha é gerada aqui e mostrada uma vez só; troque depois de entrar.
 */
import { config } from 'dotenv';
config({ path: '.env.local', quiet: true });

import { randomBytes } from 'node:crypto';

async function main() {
  const [email, nome] = process.argv.slice(2);
  if (!email?.includes('@') || !nome) throw new Error('Uso: npm run firma:admin -- email@dominio "Nome"');
  const { db, pool } = await import('../src/firma/db');
  const { usuarios } = await import('../src/firma/db/schema');
  const { hashSenha } = await import('../src/firma/lib/senha');
  const senha = randomBytes(12).toString('base64url');
  await db.insert(usuarios).values({ papel: 'admin', nome, email: email.toLowerCase(), senhaHash: await hashSenha(senha) });
  console.log(`Acesso criado para ${email}. Senha (anote agora, não aparece de novo): ${senha}`);
  await pool.end();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
