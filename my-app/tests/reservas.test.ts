import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { DIAS, somarDias, UNIDADES } from '@/app/lib/bar';
import { horariosPara, janelaDeReservas } from '@/app/reservar/agenda';
import { consultarLugaresLivres, solicitarReserva } from '@/app/reservar/solicitar';
import { db } from '@/firma/db';
import { configuracaoReservas, reservas } from '@/firma/db/schema';

vi.mock('@/firma/lib/ip', () => ({ ipDoCliente: async () => 'reservas-teste-local' }));
beforeAll(async () => { await db.update(configuracaoReservas).set({ ativas: true }); });
afterAll(async () => { await db.update(configuracaoReservas).set({ ativas: false }); });

test('o calendário usa o fuso da casa e respeita o horário de fechamento', () => {
  const janela = janelaDeReservas(new Date('2026-12-08T15:00:00Z'));
  expect(horariosPara('2026-12-08', janela)).toEqual([750, 780, 810, 840, 870]);
  expect(horariosPara('2026-12-14', janela)).toEqual([]); // segunda
  expect(horariosPara('2026-12-12', janela).at(-1)).toBe(1410); // sábado às 23h30
  expect(horariosPara('2027-02-31', janela)).toEqual([]);
  expect(horariosPara(somarDias(janela.fim, 1), janela)).toEqual([]);
});

test('duas tentativas simultâneas registram um único pedido pendente', async () => {
  const janela = janelaDeReservas();
  let data = somarDias(janela.hoje, 1);
  while (!horariosPara(data, janela).length) data = somarDias(data, 1);
  const pedido = {
    id: randomUUID(), nome: 'Reserva de teste', telefone: '(31) 99999-1234',
    unidade: UNIDADES[0].nome, pessoas: 10, data, horario: horariosPara(data, janela)[0],
  };
  expect(await solicitarReserva({ ...pedido, pessoas: 11 })).toEqual({ erro: 'O limite é de 10 pessoas por reserva.' });
  const tentativas = await Promise.all([solicitarReserva(pedido), solicitarReserva(pedido)]);
  expect(tentativas).toEqual([{ sucesso: true }, { sucesso: true }]);
  const linhas = await db.select().from(reservas).where(eq(reservas.id, pedido.id));
  expect(linhas).toHaveLength(1);
  expect(linhas[0]).toMatchObject({ status: 'pendente', telefone: '31999991234' });
  expect(await solicitarReserva({ ...pedido, pessoas: 5 })).toHaveProperty('erro');
  expect(await solicitarReserva({ ...pedido, id: randomUUID(), horario: 0 })).toHaveProperty('erro');
});

test('oferece todas as meias horas entre a abertura e o fechamento publicados no site', () => {
  const janela = janelaDeReservas(new Date('2026-12-05T12:00:00Z'));
  for (const [indice, dia] of DIAS.entries()) {
    const data = somarDias('2026-12-06', indice);
    const turno = dia.janela;
    const esperado = turno ? Array.from({ length: (turno.fecha - turno.abre) / 30 }, (_, i) => turno.abre + i * 30) : [];
    expect(horariosPara(data, janela)).toEqual(esperado);
  }
  expect(horariosPara('2026-11-17', janelaDeReservas(new Date('2026-11-16T12:00:00Z')))).toEqual([]);
});

test('cada pessoa ocupa um lugar entre os 40 do dia, inclusive em pedidos simultâneos das duas unidades', async () => {
  const janela = janelaDeReservas();
  let data = somarDias(janela.hoje, 20);
  while (!horariosPara(data, janela).length) data = somarDias(data, 1);
  const base = { data, nome: 'Teste lotação', telefone: '31999991234', horario: horariosPara(data, janela)[0], pessoas: 10 };
  const anteriores = [10, 10, 10, 7].map((pessoas, i) => ({
    ...base, pessoas, id: randomUUID(), unidade: UNIDADES[i % 2].nome,
    status: i % 2 ? 'pendente' as const : 'confirmada' as const,
  }));
  await db.insert(reservas).values(anteriores[0]);
  expect((await consultarLugaresLivres())[data]).toBe(30);
  await db.insert(reservas).values(anteriores.slice(1));
  expect((await consultarLugaresLivres())[data]).toBe(3);
  const grande = { ...base, pessoas: 4, unidade: UNIDADES[0].nome, id: randomUUID() };
  expect(await solicitarReserva(grande)).toMatchObject({ livres: 3 });
  const pedidos = Array.from({ length: 4 }, (_, i) => ({ ...base, pessoas: 3, unidade: UNIDADES[i % 2].nome, id: randomUUID() }));
  const resultados = await Promise.all(pedidos.map(solicitarReserva));
  expect(resultados.filter((r) => r.sucesso)).toHaveLength(1);
  expect(resultados.filter((r) => r.livres === 0)).toHaveLength(3);
  expect((await consultarLugaresLivres())[data]).toBe(0);
  const aceito = pedidos[resultados.findIndex((r) => r.sucesso)];
  expect(await solicitarReserva(aceito)).toEqual({ sucesso: true });
  await expect(db.update(reservas).set({ pessoas: 4 }).where(eq(reservas.id, aceito.id))).rejects.toThrow();

  let outraData = somarDias(data, 1);
  while (!horariosPara(outraData, janela).length) outraData = somarDias(outraData, 1);
  expect(await solicitarReserva({ ...aceito, id: randomUUID(), data: outraData, horario: horariosPara(outraData, janela)[0] }))
    .toEqual({ sucesso: true });
  await db.update(reservas).set({ status: 'cancelada' }).where(eq(reservas.id, anteriores[0].id));
  expect((await consultarLugaresLivres())[data]).toBe(10);
  expect(await solicitarReserva(grande)).toEqual({ sucesso: true });
  expect((await consultarLugaresLivres())[data]).toBe(6);
});
