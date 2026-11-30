import { useEffect, useState, type FormEvent } from 'react';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/providers/ToastProvider';
import { getSupabase } from '@/services/supabase/client';

export const WEEKDAYS = [
  { id: 1, label: 'Segunda' },
  { id: 2, label: 'Terça' },
  { id: 3, label: 'Quarta' },
  { id: 4, label: 'Quinta' },
  { id: 5, label: 'Sexta' },
  { id: 6, label: 'Sábado' },
  { id: 0, label: 'Domingo' },
];

export function DeliverySchedule() {
  const toast = useToast();
  const [saved, setSaved] = useState<number[] | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const changed = saved !== null && (
    saved.length !== selected.length || selected.some((day) => !saved.includes(day))
  );

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    const load = async () => {
      try {
        const { data, error } = await getSupabase()
          .from('delivery_schedule')
          .select('open_weekdays')
          .eq('id', 1)
          .abortSignal(controller.signal)
          .single();
        if (error || !Array.isArray(data?.open_weekdays)) {
          throw error ?? new Error('Resposta de funcionamento inválida.');
        }
        if (!active) return;
        setSaved(data.open_weekdays);
        setSelected(data.open_weekdays);
      } catch {
        if (active) setLoadError(true);
      } finally {
        window.clearTimeout(timeout);
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!changed || saving) return;
    setSaving(true);
    try {
      const { data, error } = await getSupabase()
        .from('delivery_schedule')
        .update({ open_weekdays: selected })
        .eq('id', 1)
        .select('open_weekdays')
        .single();
      if (error) throw error;
      setSaved(data.open_weekdays);
      setSelected(data.open_weekdays);
      toast.success('Dias de funcionamento salvos.');
    } catch {
      toast.error('Não foi possível salvar os dias de funcionamento. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="card mt-6 p-4">
      <h2 className="display flex items-center gap-2 text-lg text-cream">
        <CalendarDays size={18} aria-hidden="true" /> Funcionamento do Delivery
      </h2>
      <p className="mt-1 text-sm text-cream-3">
        Marque os dias em que o bar recebe pedidos pelo app.
      </p>
      {loadError ? (
        <div className="mt-3 space-y-2" role="status">
          <p className="text-sm text-cream-3">Não foi possível carregar os dias de funcionamento.</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => {
            setLoadError(false);
            setAttempt((previous) => previous + 1);
          }}>
            Tentar novamente
          </Button>
        </div>
      ) : saved === null ? (
        <p className="mt-3 text-sm text-cream-3" role="status">Carregando dias de funcionamento…</p>
      ) : (
        <>
          <fieldset className="mt-4 flex flex-wrap gap-2" disabled={saving}>
            <legend className="sr-only">Dias abertos</legend>
            {WEEKDAYS.map(({ id, label }) => (
              <label key={id} className="flex min-h-10 items-center gap-2 rounded-lg border border-ink-4 px-3 text-sm text-cream has-checked:border-brand has-checked:bg-brand/10">
                <input
                  type="checkbox"
                  checked={selected.includes(id)}
                  className="size-4 accent-brand"
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setSelected((previous) => checked ? [...previous, id] : previous.filter((day) => day !== id));
                  }}
                />
                {label}
              </label>
            ))}
          </fieldset>
          {selected.length === 0 && <p className="mt-3 text-sm text-amber" role="status">O app ficará fechado todos os dias.</p>}
          <Button type="submit" size="sm" className="mt-4" loading={saving} disabled={!changed}>
            Salvar dias
          </Button>
        </>
      )}
    </form>
  );
}
