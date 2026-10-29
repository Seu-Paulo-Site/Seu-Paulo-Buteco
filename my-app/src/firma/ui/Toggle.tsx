export default function Toggle({ name, rotulo, ajuda, marcado }: { name: string; rotulo: string; ajuda?: string; marcado: boolean }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6">
      <span>
        <span className="block text-[0.9375rem] text-cream">{rotulo}</span>
        {ajuda && <span className="mt-1 block text-[0.8125rem] text-cream/50">{ajuda}</span>}
      </span>
      <span className="f-toggle mt-0.5">
        <input type="checkbox" name={name} defaultChecked={marcado} />
        <span />
      </span>
    </label>
  );
}
