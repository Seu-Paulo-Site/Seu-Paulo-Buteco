import { getSupabase } from './supabase/client';

export type Reservation = {
  id: string;
  unidade: string;
  pessoas: number;
  data: string;
  horario: number;
  nome: string;
  telefone: string;
  status: 'pendente' | 'confirmada' | 'cancelada';
};

async function request(query: string, init: RequestInit) {
  const { data, error } = await getSupabase().auth.getSession();
  if (error || !data.session) throw new Error('Entre novamente para acessar as reservas.');
  const response = await fetch('/api/painel/reservas' + query, {
    ...init,
    cache: 'no-store',
    headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' },
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.erro || 'Não foi possível acessar as reservas.');
  return result;
}

export function listReservations(date: string, signal: AbortSignal): Promise<{ lista: Reservation[]; ativas: boolean }> {
  const params = new URLSearchParams({ incluirConfiguracao: '1' });
  if (date) params.set('data', date);
  return request('?' + params, { method: 'GET', signal });
}

export function setReservationsEnabled(ativas: boolean): Promise<{ ativas: boolean }> {
  return request('', { method: 'PUT', body: JSON.stringify({ ativas }) });
}

export async function changeReservation(reserva: Reservation, novo: 'confirmada' | 'cancelada') {
  await request('', { method: 'PATCH', body: JSON.stringify({ id: reserva.id, atual: reserva.status, novo }) });
}
