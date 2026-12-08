import 'server-only';
import { and, asc, eq, ilike, sql } from 'drizzle-orm';
import { z } from '../lib/validacao';
import { db } from '../db';
import { empresas, funcionarios, tablets, usuarios } from '../db/schema';
import { exigirBalcaoApi, exigirMesmaOrigem } from '../lib/auth';
import { decifrar, hashCpf } from '../lib/cripto';
import { cpfValido, mascararCpf, soDigitos } from '../lib/formatos';
import type { Alvo } from './checkin';

export const alvoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('qr'), token: z.string().min(10).max(200) }),
  z.object({ tipo: z.literal('manual'), funcionarioId: z.uuid() }),
  z.object({ tipo: z.literal('convidado'), convidadoId: z.uuid() }),
]) satisfies z.ZodType<Alvo>;

/** Toda chamada do balcão: mesma origem, tablet pareado, atendente logado. Atualiza o "visto por último". */
export async function balcao() {
  await exigirMesmaOrigem();
  const u = await exigirBalcaoApi();
  await db.update(tablets).set({ ultimoContato: new Date() }).where(eq(tablets.id, u.tabletId));
  return u;
}

/** Busca para quando o funcionário esqueceu o celular: por nome ou CPF completo. */
export async function buscarFuncionarios(termo: string) {
  const digitos = soDigitos(termo);
  const porCpf = digitos.length === 11 && cpfValido(digitos);
  if (!porCpf && termo.trim().length < 3) return [];
  const linhas = await db
    .select({
      id: funcionarios.id,
      nome: usuarios.nome,
      empresa: empresas.nomeFantasia,
      setor: funcionarios.setor,
      fotoId: funcionarios.fotoId,
      status: funcionarios.status,
      cpfCifrado: usuarios.cpfCifrado,
    })
    .from(funcionarios)
    .innerJoin(usuarios, eq(usuarios.id, funcionarios.usuarioId))
    .innerJoin(empresas, eq(empresas.id, funcionarios.empresaId))
    .where(
      and(
        sql`${funcionarios.anonimizadoEm} IS NULL`,
        porCpf
          ? eq(usuarios.cpfHash, hashCpf(digitos))
          : ilike(sql`unaccent_simples(${usuarios.nome})`, sql`unaccent_simples(${`%${termo.trim().replace(/[%_\\]/g, '')}%`})`),
      ),
    )
    .orderBy(asc(usuarios.nome))
    .limit(12);
  // CPF só com os dígitos do meio: o suficiente para o atendente desempatar homônimos.
  return linhas.map(({ cpfCifrado, ...l }) => ({ ...l, cpf: cpfCifrado ? mascararCpf(decifrar(cpfCifrado)) : null }));
}
