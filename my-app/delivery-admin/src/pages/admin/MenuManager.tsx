import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, EyeOff, ImagePlus } from 'lucide-react';
import { repository } from '@/services';
import { useToast } from '@/providers/ToastProvider';
import type { Category, Product } from '@/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal, ConfirmDialog } from '@/components/ui/Modal';
import { formatBRL } from '@/utils/format';
import { uid } from '@/utils/id';
import { cn } from '@/utils/cn';

const WEEKDAYS = [
  { id: 1, label: 'Segunda' },
  { id: 2, label: 'Terça' },
  { id: 3, label: 'Quarta' },
  { id: 4, label: 'Quinta' },
  { id: 5, label: 'Sexta' },
  { id: 6, label: 'Sábado' },
  { id: 0, label: 'Domingo' },
];

const NO_PRODUCT_PHOTO = '/mark.png';
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export function MenuManager() {
  const toast = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Product | null>(null);
  const [creating, setCreating] = useState(false);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    Promise.all([repository.getCategories(), repository.getProducts()]).then(([c, p]) => {
      setCategories(c.filter(({ slug }) => slug === 'pratos' || slug === 'porcoes'));
      setProducts(p);
      setLoading(false);
    });
  };
  useEffect(load, []);

  const byCategory = useMemo(() => {
    const map: Record<string, Product[]> = {};
    products.forEach((p) => {
      (map[p.categorySlug] ??= []).push(p);
    });
    return map;
  }, [products]);

  const toggleAvailability = async (p: Product) => {
    await repository.setProductAvailability(p.id, !p.available);
    load();
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await repository.deleteProduct(toDelete.id);
      toast.success('Produto removido.');
      setToDelete(null);
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="display text-3xl text-cream">Cardápio</h1>
        <Button leftIcon={<Plus size={18} />} onClick={() => setCreating(true)}>
          Novo produto
        </Button>
      </div>

      {loading ? (
        <p className="py-10 text-center text-cream-3">Carregando…</p>
      ) : (
        <div className="mt-6 space-y-8">
          {categories.map((c) => {
            const items = byCategory[c.slug] ?? [];
            if (items.length === 0) return null;
            return (
              <section key={c.id}>
                <h2 className="display mb-3 flex items-center gap-2 text-lg text-cream">
                  <span>{c.emoji}</span> {c.name}
                  <span className="text-sm font-normal text-cream-3">({items.length})</span>
                </h2>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((p) => (
                    <div key={p.id} className={cn('card flex gap-3 p-3', !p.available && 'opacity-60')}>
                      {p.image && p.image !== NO_PRODUCT_PHOTO && (
                        <img src={p.image} alt="" loading="lazy" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-cream">{p.name}</p>
                        <p className="font-mono text-sm text-amber">{formatBRL(p.price)}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-cream-3">{p.description}</p>
                        {p.availableWeekdays && (
                          <p className="mt-1 text-xs text-cream-2">
                            {WEEKDAYS.filter(({ id }) => p.availableWeekdays?.includes(id)).map(({ label }) => label).join(', ')}
                          </p>
                        )}
                        <div className="mt-2 flex gap-1">
                          <IconBtn label={p.available ? 'Tornar indisponível' : 'Tornar disponível'} onClick={() => toggleAvailability(p)}>
                            {p.available ? <Eye size={15} /> : <EyeOff size={15} />}
                          </IconBtn>
                          <IconBtn label="Editar" onClick={() => setEditing(p)}>
                            <Pencil size={15} />
                          </IconBtn>
                          <IconBtn label="Excluir" danger onClick={() => setToDelete(p)}>
                            <Trash2 size={15} />
                          </IconBtn>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {(creating || editing) && (
        <ProductEditor
          initial={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            load();
            toast.success('Produto salvo!');
          }}
        />
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        title="Remover produto"
        message={`Remover "${toDelete?.name}" do cardápio?`}
        confirmLabel="Remover"
        danger
        loading={busy}
      />
    </div>
  );
}

function IconBtn({
  children,
  onClick,
  label,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-lg border border-ink-4 text-cream-3 transition-colors',
        danger ? 'hover:border-danger hover:text-danger' : 'hover:border-brand-2 hover:text-cream',
      )}
    >
      {children}
    </button>
  );
}

function ProductEditor({
  initial,
  onClose,
  onSaved,
}: {
  initial: Product | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const photoId = useId();
  const [productId] = useState(() => initial?.id ?? uid('p'));
  const [form, setForm] = useState({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    price: initial ? String(initial.price) : '',
    image: initial?.image || NO_PRODUCT_PHOTO,
    serves: initial?.serves ?? '',
    popular: initial?.popular ?? false,
    isNew: initial?.isNew ?? false,
    available: initial?.available ?? true,
    availableWeekdays: initial?.availableWeekdays ?? [],
  });
  const [saving, setSaving] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const uploadedPhoto = useRef<{ file: File; url: string } | null>(null);

  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview('');
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const displayedPhoto = photoFile ? photoPreview : form.image;
  const hasPhoto = Boolean(displayedPhoto && displayedPhoto !== NO_PRODUCT_PHOTO);

  const choosePhoto = (file: File) => {
    if (!PHOTO_TYPES.includes(file.type) || file.size === 0) {
      toast.error('Escolha uma foto JPG, PNG ou WebP válida.');
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      toast.error('A foto deve ter até 5 MB.');
      return;
    }
    uploadedPhoto.current = null;
    setPhotoFile(file);
  };

  const cancelPhotoChange = () => {
    uploadedPhoto.current = null;
    setPhotoFile(null);
  };

  const save = async () => {
    const price = Number(form.price.replace(',', '.'));
    if (!form.name.trim() || !Number.isFinite(price) || price <= 0) {
      toast.error('Informe nome e um preço válido.');
      return;
    }
    setSaving(true);
    try {
      let image = form.image;
      if (photoFile) {
        const previousUpload = uploadedPhoto.current;
        if (previousUpload?.file === photoFile) {
          image = previousUpload.url;
        } else {
          image = await repository.uploadProductImage(photoFile);
          uploadedPhoto.current = { file: photoFile, url: image };
        }
      }
      const product: Product = {
        id: productId,
        categorySlug: initial?.categorySlug ?? 'pratos',
        name: form.name.trim(),
        description: form.description.trim(),
        price,
        image,
        available: form.available,
        availableWeekdays: form.availableWeekdays.length ? form.availableWeekdays : null,
        serves: form.serves.trim() || undefined,
        popular: form.popular,
        isNew: form.isNew,
        tags: initial?.tags ?? [],
        addonGroups: initial?.addonGroups ?? [],
      };
      await repository.upsertProduct(product);
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => { if (!saving) onClose(); }}
      title={initial ? 'Editar produto' : 'Novo produto'}
      footer={
        <Button fullWidth onClick={save} loading={saving}>
          Salvar produto
        </Button>
      }
    >
      <div className="space-y-4">
        <Input label="Nome" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        <div>
          <label className="label">Descrição</label>
          <textarea
            className="input resize-none"
            rows={3}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Preço (R$)"
            inputMode="decimal"
            value={form.price}
            onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
          />
          <Input
            label="Serve (opcional)"
            placeholder="Ex.: Serve 2"
            value={form.serves}
            onChange={(e) => setForm((f) => ({ ...f, serves: e.target.value }))}
          />
        </div>

        <fieldset>
          <legend className="label">Foto do prato</legend>
          <div className="flex items-center gap-3">
            {hasPhoto && (
              <img src={displayedPhoto} alt="Prévia da foto do prato" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
            )}
            <div className="min-w-0">
              <input
                id={photoId}
                type="file"
                accept={PHOTO_TYPES.join(',')}
                className="peer sr-only"
                aria-describedby={`${photoId}-hint`}
                disabled={saving}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) choosePhoto(file);
                  event.currentTarget.value = '';
                }}
              />
              <label
                htmlFor={photoId}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-ink-4 px-3 py-2 text-sm text-cream hover:border-brand-2 peer-focus-visible:outline peer-focus-visible:outline-brand peer-disabled:pointer-events-none peer-disabled:opacity-50"
              >
                <ImagePlus size={16} aria-hidden />
                {hasPhoto ? 'Trocar foto' : 'Adicionar foto'}
              </label>
              <p id={`${photoId}-hint`} className="mt-2 text-xs text-cream-3">JPG, PNG ou WebP de até 5 MB.</p>
              {photoFile && <p className="mt-1 truncate text-xs text-cream-2">{photoFile.name}</p>}
            </div>
          </div>
          {hasPhoto && (
            <button
              type="button"
              disabled={saving}
              className="mt-2 rounded text-xs text-cream-3 underline underline-offset-2 hover:text-cream"
              onClick={photoFile ? cancelPhotoChange : () => setForm((f) => ({ ...f, image: NO_PRODUCT_PHOTO }))}
            >
              {photoFile ? 'Cancelar troca' : 'Remover foto'}
            </button>
          )}
        </fieldset>

        <fieldset>
          <legend className="label">Dias de venda</legend>
          <p className="mb-2 text-xs text-cream-3">Sem seleção, o produto fica disponível todos os dias.</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {WEEKDAYS.map(({ id, label }) => (
              <Toggle
                key={id}
                label={label}
                checked={form.availableWeekdays.includes(id)}
                onChange={(checked) => setForm((f) => ({
                  ...f,
                  availableWeekdays: checked
                    ? [...f.availableWeekdays, id]
                    : f.availableWeekdays.filter((day) => day !== id),
                }))}
              />
            ))}
          </div>
        </fieldset>

        {/* Flags */}
        <div className="flex flex-wrap gap-4">
          <Toggle label="Disponível" checked={form.available} onChange={(v) => setForm((f) => ({ ...f, available: v }))} />
          <Toggle label="Destaque" checked={form.popular} onChange={(v) => setForm((f) => ({ ...f, popular: v }))} />
          <Toggle label="Novidade" checked={form.isNew} onChange={(v) => setForm((f) => ({ ...f, isNew: v }))} />
        </div>
      </div>
    </Modal>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-cream">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-brand" />
      {label}
    </label>
  );
}
