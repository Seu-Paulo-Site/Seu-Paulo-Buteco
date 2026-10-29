import { randomUUID } from 'node:crypto';
import { db } from '@/firma/db';
import { empresas, funcionarios, usuarios, type Empresa } from '@/firma/db/schema';

/** Quarta-feira, 28/10/2026, 12h30 em Betim (15h30 UTC; o Brasil não tem horário de verão). */
export const QUARTA_12H30 = new Date('2026-10-28T15:30:00Z');

let n = 0;
const unico = () => `${Date.now()}${++n}`;

export async function criarEmpresa(dados: Partial<typeof empresas.$inferInsert> = {}): Promise<Empresa> {
  const id = unico();
  const [e] = await db
    .insert(empresas)
    .values({
      cnpj: id.padStart(14, '0').slice(-14),
      razaoSocial: `Empresa ${id} LTDA`,
      nomeFantasia: `Empresa ${id}`,
      responsavel: 'Fulana',
      email: `rh${id}@exemplo.com`,
      telefone: '31999999999',
      status: 'ativa',
      codigoConvite: `T${id}`,
      ...dados,
    })
    .returning();
  return e;
}

export async function criarAtendente() {
  const [u] = await db
    .insert(usuarios)
    .values({ papel: 'atendente', nome: 'Atendente Teste', email: `at${unico()}@exemplo.com` })
    .returning();
  return u;
}

export async function criarFuncionario(empresaId: string, dados: Partial<typeof funcionarios.$inferInsert> = {}) {
  const [u] = await db.insert(usuarios).values({ papel: 'funcionario', nome: 'Zé da Silva', empresaId }).returning();
  const [f] = await db
    .insert(funcionarios)
    .values({ usuarioId: u.id, empresaId, origem: 'manual', status: 'aprovado', ...dados })
    .returning();
  return { usuario: u, funcionario: f };
}

export const chave = () => randomUUID();
