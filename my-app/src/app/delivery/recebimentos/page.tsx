import type { Metadata } from 'next';
import Image from 'next/image';

export const metadata: Metadata = {
  title: 'Conta de recebimento do Delivery',
  description: 'Volte ao app Seu Paulo Delivery para acompanhar seus repasses.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

// A Stripe traz o entregador para cá no fim do cadastro (?refazer=1 quando o link expirou).
export default async function DeliveryPayoutReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ refazer?: string }>;
}) {
  const expired = (await searchParams).refazer === '1';

  return (
    <main id="conteudo" className="grid min-h-dvh place-items-center px-5 py-10 sm:px-8">
      <section className="w-full max-w-md border-t-2 border-brand bg-ink-2 px-6 py-8 shadow-xl sm:px-9 sm:py-10">
        <Image src="/logo-light.png" alt="Seu Paulo Buteco" width={108} height={64} priority className="mb-8 h-16 w-auto object-contain object-left" />
        <h1 className="display text-4xl text-cream">{expired ? 'Link expirado' : 'Tudo certo por aqui'}</h1>
        <p className="mt-4 text-base leading-relaxed text-cream-3">
          {expired
            ? 'O link do cadastro venceu. Volte ao app Seu Paulo Delivery, abra Ganhos e toque em “Continuar cadastro” para receber um link novo.'
            : 'Pode voltar ao app Seu Paulo Delivery. Em Ganhos, você vê se a conta de recebimento já foi liberada.'}
        </p>
      </section>
    </main>
  );
}
