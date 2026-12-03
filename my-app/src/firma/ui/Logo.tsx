import Image from 'next/image';
import Link from 'next/link';

/** Logo oficial do Seu Paulo (a mesma do site) com a assinatura do produto. */
export default function Logo({ href = '/firma', compacto = false }: { href?: string; compacto?: boolean }) {
  return (
    <Link href={href} className="inline-flex flex-col items-start gap-1" aria-label="Seu Paulo Empresas, início">
      {/* Largura e altura no tamanho em que a logo aparece (44 px de altura): o Next
          serve 96/256 px em vez de 1200/2048 px do arquivo original. */}
      <Image src="/logo-light.png" alt="" width={94} height={44} priority className={compacto ? 'h-8 w-auto' : 'h-11 w-auto'} />
      {!compacto && <span className="pl-0.5 text-[0.8125rem] font-medium tracking-wide text-cream/60">Empresas</span>}
    </Link>
  );
}
