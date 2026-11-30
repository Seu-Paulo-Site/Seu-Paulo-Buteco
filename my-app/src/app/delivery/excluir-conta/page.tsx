import type { Metadata } from 'next';
import Link from 'next/link';
import { getDeliveryConnection } from '../connection';
import { DeleteAccountForm } from './request-form';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Excluir conta · Seu Paulo Delivery',
  description: 'Solicite a exclusão da sua conta do Seu Paulo Delivery e dos dados associados.',
  referrer: 'no-referrer',
};

export default function DeliveryAccountDeletionPage() {
  const connection = getDeliveryConnection();

  return (
    <main id="conteudo" className="mx-auto min-h-dvh max-w-xl px-5 py-12">
      <p className="eyebrow text-amber">Seu Paulo Delivery</p>
      <h1 className="display mt-2 text-4xl text-cream">Excluir minha conta</h1>
      <p className="mt-4 text-cream-3">
        A exclusão é permanente e abrange os perfis de cliente e entregador da mesma conta.
        Enviaremos a confirmação por e-mail. A exclusão normalmente ocorre em até 7 dias após
        o encerramento de pedidos e entregas em andamento.
      </p>
      <p className="mt-3 text-cream-3">
        Registros cuja guarda seja necessária poderão ser mantidos com acesso restrito.
      </p>
      {connection ? <DeleteAccountForm connection={connection} /> : (
        <p className="mt-6 text-cream" role="status">A solicitação está indisponível no momento. Tente novamente mais tarde.</p>
      )}
      <Link className="mt-6 inline-block text-cream underline" href="/delivery/politica-de-privacidade">
        Política de Privacidade
      </Link>
    </main>
  );
}
