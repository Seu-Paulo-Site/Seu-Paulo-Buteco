'use client';

import {
  BookOpenText,
  Building2,
  CalendarCheck,
  ChefHat,
  FileSpreadsheet,
  Gauge,
  History,
  KeyRound,
  QrCode,
  ScrollText,
  Settings,
  Tablet,
  UserRoundPlus,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

const ICONES = {
  painel: Gauge,
  empresas: Building2,
  pessoas: Users,
  convidados: UserRoundPlus,
  cardapio: ChefHat,
  fechamento: FileSpreadsheet,
  refeicoes: UtensilsCrossed,
  equipe: Tablet,
  auditoria: ScrollText,
  extrato: BookOpenText,
  calendario: CalendarCheck,
  historico: History,
  qr: QrCode,
  ajustes: Settings,
  conta: KeyRound,
} satisfies Record<string, LucideIcon>;

export type ItemNav = { href: string; nome: string; icone: keyof typeof ICONES; selo?: number };

export default function Navegacao({ itens }: { itens: ItemNav[] }) {
  const caminho = usePathname();
  const ativo = (href: string) => (href === itens[0].href ? caminho === href : caminho.startsWith(href));
  const lista = useRef<HTMLElement>(null);
  // No celular o menu rola de lado: a página aberta fica sempre à vista.
  useEffect(() => {
    const atual = lista.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!atual || !lista.current || lista.current.scrollWidth <= lista.current.clientWidth) return;
    lista.current.scrollTo({ left: atual.offsetLeft - lista.current.offsetLeft - 12 });
  }, [caminho]);
  return (
    <nav ref={lista} aria-label="Principal" className="f-rolagem-x f-nav-rolagem px-3 py-3 lg:py-0">
      <ul className="flex gap-1 lg:flex-col">
        {itens.map((item) => {
          const Icone = ICONES[item.icone];
          return (
            <li key={item.href}>
              <Link href={item.href} className="f-nav-item" aria-current={ativo(item.href) ? 'page' : undefined}>
                <Icone size={18} aria-hidden="true" />
                <span className="whitespace-nowrap">{item.nome}</span>
                {!!item.selo && (
                  <span className="ml-auto rounded-full bg-amber px-2 text-xs leading-5 font-semibold text-ink">
                    {item.selo}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
