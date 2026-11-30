import type { Metadata } from 'next';
import Image from 'next/image';
import { RecoveryForm } from './recovery-form';
import { getDeliveryConnection } from '../connection';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Redefinir senha do Delivery',
  description: 'Recupere o acesso à sua conta do Seu Paulo Delivery.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function DeliveryPasswordResetPage() {
  const connection = getDeliveryConnection();

  return (
    <main id="conteudo" className="grid min-h-dvh place-items-center px-5 py-10 sm:px-8">
      <section className="w-full max-w-md border-t-2 border-brand bg-ink-2 px-6 py-8 shadow-xl sm:px-9 sm:py-10">
        <Image src="/logo-light.png" alt="Seu Paulo Buteco" width={108} height={64} priority className="mb-8 h-16 w-auto object-contain object-left" />
        {connection ? (
          <RecoveryForm connection={connection} />
        ) : (
          <>
            <h1 className="display text-4xl text-cream">Recuperação indisponível</h1>
            <p className="mt-4 text-base leading-relaxed text-cream-3">Tente abrir o link novamente em alguns minutos.</p>
          </>
        )}
      </section>
    </main>
  );
}
