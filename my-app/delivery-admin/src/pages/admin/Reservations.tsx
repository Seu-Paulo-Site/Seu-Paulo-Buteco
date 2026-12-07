import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { changeReservation, listReservations, setReservationsEnabled, type Reservation } from '@/services/reservations';

const labels = { pendente: 'Pendente', confirmada: 'Confirmada', cancelada: 'Cancelada' };

export function Reservations() {
  const [date, setDate] = useState('');
  const [version, setVersion] = useState(0);
  const [rows, setRows] = useState<Reservation[]>([]);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [switching, setSwitching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [saving, setSaving] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    async function load() {
      if (fetching) return;
      fetching = true;
      try {
        const result = await listReservations(date, controller.signal);
        if (!controller.signal.aborted) {
          setRows(result.lista);
          setEnabled(result.ativas);
          setError('');
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setRows([]);
          setEnabled(null);
          setError(e instanceof Error ? e.message : 'Não foi possível carregar as reservas.');
        }
      } finally {
        fetching = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    const refreshVisible = () => { if (!document.hidden) void load(); };
    const timer = window.setInterval(refreshVisible, 30000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
    };
  }, [date, version]);

  async function toggleReservations() {
    if (enabled === null || switching) return;
    setSwitching(true);
    setActionError('');
    try {
      const result = await setReservationsEnabled(!enabled);
      setEnabled(result.ativas);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Não foi possível alterar as reservas.');
    } finally {
      setSwitching(false);
      setVersion((v) => v + 1);
    }
  }

  async function update(row: Reservation, next: 'confirmada' | 'cancelada') {
    setSaving(row.id);
    setActionError('');
    try {
      await changeReservation(row, next);
      setRows((items) => items.map((item) => item.id === row.id ? { ...item, status: next } : item));
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Não foi possível atualizar a reserva.');
    } finally {
      setSaving('');
      setVersion((v) => v + 1);
    }
  }

  function filter(value: string) {
    setLoading(true);
    setActionError('');
    setDate(value);
  }

  return <div>
    <h1 className="display text-3xl text-cream">Reservas</h1>
    <p className="mt-2 text-sm text-cream-3">Confira a disponibilidade na unidade e fale com o cliente para confirmar a mesa.</p>
    <section className="card mt-5 flex flex-wrap items-center justify-between gap-4 p-5" aria-label="Reservas pelo site">
      <div aria-live="polite">
        <h2 className="font-semibold">Reservas pelo site</h2>
        <p className="text-sm text-cream-3">{enabled === null ? (error ? 'Estado indisponível.' : 'Consultando disponibilidade…') :
          enabled ? 'Ativadas. O botão Reservar mesa aparece na página inicial.' :
          'Desativadas. O botão Reservar mesa está oculto na página inicial.'}</p>
      </div>
      <Button variant={enabled ? 'ghost' : 'primary'} disabled={enabled === null} loading={switching} onClick={toggleReservations}>
        {enabled ? 'Desativar reservas' : 'Ativar reservas'}
      </Button>
    </section>
    <div className="my-5 flex flex-wrap items-end gap-3">
      <label className="text-sm text-cream-3">Filtrar por dia
        <input className="input mt-1 block" type="date" value={date} onChange={(e) => filter(e.target.value)} />
      </label>
      {date && <Button variant="ghost" onClick={() => filter('')}>Ver próximas reservas</Button>}
      <Button variant="ghost" leftIcon={<RefreshCw size={16} />} onClick={() => setVersion((v) => v + 1)}>Atualizar</Button>
    </div>
    {actionError && <p role="alert" className="mb-4 text-cream">{actionError}</p>}
    {loading ? <p role="status">Carregando reservas…</p> : error ? <p role="alert">{error}</p> :
      rows.length === 0 ? <EmptyState emoji="🗓️" title="Nenhuma reserva para este período" /> :
      <ul className="grid gap-3">
        {rows.map((r) => <li key={r.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="font-semibold">{r.data.split('-').reverse().join('/')} às {Math.floor(r.horario / 60)}h{String(r.horario % 60).padStart(2, '0')} · {r.unidade}</p>
            <p>{r.nome} · {r.pessoas} {r.pessoas === 1 ? 'pessoa' : 'pessoas'}</p>
            <a className="text-sm underline" href={'tel:+55' + r.telefone}>{r.telefone}</a>
            <p className="mt-1 text-sm text-cream-3">Pedido {r.id.slice(0, 8).toUpperCase()} · <strong>{labels[r.status]}</strong></p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-ghost" href={'https://wa.me/55' + r.telefone} target="_blank" rel="noopener">Abrir WhatsApp</a>
            {r.status === 'pendente' && <Button size="sm" disabled={!!saving} onClick={() => update(r, 'confirmada')}>Confirmar</Button>}
            {r.status !== 'cancelada' && <Button size="sm" variant="ghost" disabled={!!saving} onClick={() => update(r, 'cancelada')}>Cancelar</Button>}
          </div>
        </li>)}
      </ul>}
  </div>;
}
