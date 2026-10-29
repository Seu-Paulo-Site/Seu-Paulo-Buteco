import 'server-only';
import { hash, verify } from '@node-rs/argon2';

// Parâmetros do argon2id recomendados pela OWASP (19 MiB, 2 passadas).
const ARGON = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const hashSenha = (senha: string) => hash(senha, ARGON);

export async function conferirSenha(hashGuardado: string | null, senha: string) {
  // Sem hash (conta ainda não ativada) também gasta tempo, para não denunciar quais contas existem.
  if (!hashGuardado) {
    await hash(senha, ARGON);
    return false;
  }
  return verify(hashGuardado, senha).catch(() => false);
}
