'use client';

import { CalendarDays, Home, QrCode, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ABAS = [
  { href: '/firma/eu', nome: 'Início', Icone: Home },
  { href: '/firma/eu/qr', nome: 'Meu QR', Icone: QrCode },
  { href: '/firma/eu/historico', nome: 'Histórico', Icone: CalendarDays },
  { href: '/firma/eu/conta', nome: 'Conta', Icone: UserRound },
];

export default function Abas() {
  const caminho = usePathname();
  return (
    <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <ul className="f-vidro mx-auto grid max-w-[456px] grid-cols-4 rounded-[22px] p-1.5">
        {ABAS.map(({ href, nome, Icone }) => {
          const ativo = href === '/firma/eu' ? caminho === href : caminho.startsWith(href);
          const qr = href.endsWith('/qr');
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={ativo ? 'page' : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-1 rounded-[16px] text-[0.75rem] transition-colors duration-200 active:scale-[0.98] ${
                  qr ? (ativo ? 'bg-cream text-ink' : 'bg-brand text-cream') : ativo ? 'bg-cream/10 text-cream' : 'text-cream/55'
                }`}
              >
                <Icone size={20} aria-hidden="true" />
                {nome}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
