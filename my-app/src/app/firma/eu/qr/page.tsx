import type { Metadata } from 'next';
import { exigir } from '@/firma/lib/auth';
import { meuCadastro } from '@/firma/servicos/eu';
import Avatar from '@/firma/ui/Avatar';
import QrDinamico from './QrDinamico';

export const metadata: Metadata = { title: 'Meu QR' };

export default async function MeuQr() {
  const u = await exigir('funcionario');
  const c = (await meuCadastro(u))!;
  return (
    <div className="flex flex-col items-center gap-6 pt-2 text-center">
      <div className="flex flex-col items-center gap-3">
        <Avatar nome={u.nome} fotoId={c.f.fotoId} tamanho={64} />
        <div>
          <h1 className="text-2xl font-semibold">{u.nome}</h1>
          <p className="text-sm text-cream/55">{c.e.nomeFantasia}</p>
        </div>
      </div>
      {c.f.status === 'aprovado' ? (
        <QrDinamico />
      ) : (
        <p className="f-erro text-left">Seu almoço pela empresa está desativado, então o QR não aparece. Fale com o RH.</p>
      )}
    </div>
  );
}
