import { randomUUID } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { GET, PATCH, PUT } from '@/app/api/painel/reservas/route';
import { solicitarReserva } from '@/app/reservar/solicitar';
import { horariosPara, janelaDeReservas } from '@/app/reservar/agenda';
import { somarDias, UNIDADES } from '@/app/lib/bar';

vi.mock('@/firma/lib/ip', () => ({ ipDoCliente: async () => 'painel-reservas-teste' }));
vi.mock('@/app/delivery/connection', () => ({ getDeliveryConnection: () => ({ url: 'http://localhost', key: 'chave-de-teste' }) }));
afterEach(() => vi.unstubAllGlobals());
const url = 'http://localhost/api/painel/reservas';
const headers = { authorization: 'Bearer sessao-teste' };

test('consulta e alteração exigem a permissão administrativa do painel', async () => {
  const verificar = vi.fn(async () => Response.json(false));
  vi.stubGlobal('fetch', verificar);
  for (const handler of [GET, PATCH, PUT]) {
    expect((await handler(new Request(url))).status).toBe(401);
    expect((await handler(new Request(url, { headers }))).status).toBe(403);
  }
  expect(verificar).toHaveBeenCalledWith('http://localhost/rest/v1/rpc/is_admin', expect.objectContaining({
    headers: expect.objectContaining(headers), cache: 'no-store',
  }));
});

test('pedido do site aparece na aba e mudanças concorrentes respeitam o status anterior', async () => {
  vi.stubGlobal('fetch', async () => Response.json(true));
  const janela = janelaDeReservas();
  let data = somarDias(janela.hoje, 1);
  while (!horariosPara(data, janela).length) data = somarDias(data, 1);
  const id = randomUUID();
  const pedido = { id, unidade: UNIDADES[1].nome, nome: 'Reserva do painel', telefone: '31999999999',
    pessoas: 10, data, horario: horariosPara(data, janela)[0] };
  const configurar = (ativas: boolean) => PUT(new Request(url, { method: 'PUT', headers, body: JSON.stringify({ ativas }) }));
  const painel = async () => (await GET(new Request(url + '?incluirConfiguracao=1', { headers }))).json();
  expect((await painel()).ativas).toBe(false);
  expect((await solicitarReserva(pedido)).erro).toContain('desativadas');
  expect((await configurar(true)).status).toBe(200);
  expect((await painel()).ativas).toBe(true);
  expect(await solicitarReserva(pedido)).toEqual({ sucesso: true });
  expect((await configurar(false)).status).toBe(200);
  expect((await solicitarReserva({ ...pedido, id: randomUUID() })).erro).toContain('desativadas');
  expect(await solicitarReserva(pedido)).toEqual({ sucesso: true });
  const listar = async () => (await GET(new Request(url + '?data=' + data, { headers }))).json();
  expect(await listar()).toContainEqual(expect.objectContaining({ id, status: 'pendente', pessoas: 10 }));
  const atualizar = (atual: string, novo: string) => PATCH(new Request(url, { method: 'PATCH', headers, body: JSON.stringify({ id, atual, novo }) }));
  expect((await atualizar('pendente', 'confirmada')).status).toBe(200);
  expect((await atualizar('pendente', 'cancelada')).status).toBe(409);
  expect((await atualizar('confirmada', 'cancelada')).status).toBe(200);
  expect(await listar()).toContainEqual(expect.objectContaining({ id, status: 'cancelada' }));
});
