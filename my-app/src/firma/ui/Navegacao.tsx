'use client';

import {
  BookOpenText,
  Building2,
  CalendarCheck,
  ChefHat,
  FileSpreadsheet,
  Gauge,
  History,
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
} satisfies Record<string, LucideIcon>;

export type ItemNav = { href: string; nome: string; icone: keyof typeof ICONES; selo?: number };

export default function Navegacao({ itens }: { itens: ItemNav[] }) {
  const caminho = usePathname();
  const ativo = (href: string) => (href === itens[0].href ? caminho === href : caminho.startsWith(href));
  return (
    <nav aria-label="Principal" className="f-rolagem-x px-3 py-3 lg:py-0">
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
