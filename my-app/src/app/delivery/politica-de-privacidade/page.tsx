import type { Metadata } from 'next';
import Link from 'next/link';
import { getDeliveryConnection } from '../connection';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Política de Privacidade · Seu Paulo Delivery',
  description: 'Como o Seu Paulo Delivery trata dados de clientes, candidatos e entregadores.',
};

async function getPrivacyDocument() {
  const connection = getDeliveryConnection();
  if (!connection) return null;
  const url = new URL('/rest/v1/legal_documents', connection.url);
  url.search = 'select=revision,body,published_at&kind=eq.privacy&order=revision.desc&limit=1';
  try {
    const response = await fetch(url, {
      cache: 'no-store',
      headers: { apikey: connection.key },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const [document] = await response.json() as { revision: number; body: string; published_at: string }[];
    return document;
  } catch {
    return null;
  }
}

export default async function DeliveryPrivacyPage() {
  const document = await getPrivacyDocument();

  return (
    <main id="conteudo" className="mx-auto min-h-dvh max-w-3xl px-5 py-12">
      <p className="eyebrow text-amber">Seu Paulo Delivery</p>
      <h1 className="display mt-2 text-4xl text-cream">Política de Privacidade</h1>
      {document ? (
        <article className="mt-6 space-y-5 text-cream-3">
          <p>Versão {document.revision} · {new Intl.DateTimeFormat('pt-BR', {
            dateStyle: 'long', timeZone: 'America/Sao_Paulo',
          }).format(new Date(document.published_at))}</p>
          {document.body.trim().split(/\n\s*\n/).map((paragraph, index) =>
            /^\d+\. /.test(paragraph)
              ? <h2 key={index} className="text-xl font-semibold text-cream">{paragraph}</h2>
              : <p key={index} className="whitespace-pre-line break-words">{paragraph}</p>,
          )}
        </article>
      ) : (
        <p className="mt-6 text-cream-3" role="status">A versão publicada está indisponível no momento. Tente novamente mais tarde.</p>
      )}
      <div className="mt-8 flex flex-wrap gap-5 text-cream">
        <Link className="underline" href="/delivery/excluir-conta">Excluir minha conta</Link>
        <a className="underline" href="https://wa.me/553173529146">Fale com o Seu Paulo</a>
      </div>
    </main>
  );
}
