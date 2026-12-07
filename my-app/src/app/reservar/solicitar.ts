'use server';

import { and, between, eq, ne, sum } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/firma/db';
import { reservas } from '@/firma/db/schema';
import { ipDoCliente } from '@/firma/lib/ip';
import { dentroDoLimite } from '@/firma/lib/limite';
import { UNIDADES } from '../lib/bar';
import { CAPACIDADE_DIARIA, horariosPara, janelaDeReservas, MAX_PESSOAS } from './agenda';

const pedido = z.object({
  id: z.uuid(),
  unidade: z.string().refine((nome) => UNIDADES.some((u) => u.nome === nome)),
  pessoas: z.number().int().min(1).max(MAX_PESSOAS, `O limite é de ${MAX_PESSOAS} pessoas por reserva.`),
  data: z.iso.date(),
  horario: z.number().int(),
  nome: z.string().trim().min(2).max(100),
  telefone: z.string().max(24).regex(/^[\d()+ -]+$/).transform((t) => t.replace(/\D/g, ''))
    .transform((t) => /^55\d{10,11}$/.test(t) ? t.slice(2) : t)
    .pipe(z.string().regex(/^[1-9]\d{9,10}$/)),
});

export async function consultarLugaresLivres(): Promise<Record<string, number>> {
  const { hoje, fim } = janelaDeReservas();
  const dias = await db.select({ data: reservas.data, ocupados: sum(reservas.pessoas) }).from(reservas)
    .where(and(between(reservas.data, hoje, fim), ne(reservas.status, 'cancelada')))
    .groupBy(reservas.data);
  return Object.fromEntries(dias.map(({ data, ocupados }) => [data, Math.max(0, CAPACIDADE_DIARIA - Number(ocupados))]));
}

export async function solicitarReserva(entrada: unknown) {
  const dados = pedido.safeParse(entrada);
  if (!dados.success) {
    const limite = dados.error.issues.find((i) => i.path[0] === 'pessoas' && i.code === 'too_big');
    return { erro: limite?.message ?? 'Confira os dados e informe um telefone com DDD.' };
  }
  const reserva = dados.data;
  try {
    if (!await dentroDoLimite('reserva:' + await ipDoCliente(), 20, 600)) {
      return { erro: 'Muitas tentativas. Aguarde alguns minutos ou fale com a casa.' };
    }
    if (!horariosPara(reserva.data, janelaDeReservas()).includes(reserva.horario)) {
      return { erro: 'Esse horário já passou ou a casa está fechada. Escolha outra data ou horário.' };
    }
    const [nova] = await db.insert(reservas).values(reserva).onConflictDoNothing().returning({ id: reservas.id });
    if (!nova) {
      const [anterior] = await db.select().from(reservas).where(eq(reservas.id, reserva.id));
      if (!anterior || anterior.telefone !== reserva.telefone || anterior.nome !== reserva.nome ||
          anterior.data !== reserva.data || anterior.horario !== reserva.horario ||
          anterior.unidade !== reserva.unidade || anterior.pessoas !== reserva.pessoas) {
        return { erro: 'Já existe um pedido com este código. Fale com a casa para ajustá-lo.' };
      }
    }
    return { sucesso: true } as const;
  } catch (e) {
    const causa = e instanceof Error ? e.cause : undefined;
    if (causa && typeof causa === 'object' && 'constraint' in causa && causa.constraint === 'reservas_desativadas') {
      return { erro: 'As reservas foram desativadas. A casa não está recebendo novos pedidos de mesa.' };
    }
    if (causa && typeof causa === 'object' && 'constraint' in causa && causa.constraint === 'reservas_capacidade_diaria' && 'detail' in causa) {
      return { livres: Number(causa.detail), erro: 'Os lugares disponíveis nesse dia já não comportam o grupo. Escolha outra data.' };
    }
    return { erro: 'Não conseguimos registrar o pedido agora. Tente novamente ou fale com a casa.' };
  }
}
