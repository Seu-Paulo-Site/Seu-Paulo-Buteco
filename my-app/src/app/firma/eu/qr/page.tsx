import type { Metadata } from 'next';
import QRCode from 'qrcode';
import { exigir } from '@/firma/lib/auth';
import { gerarLote } from '@/firma/lib/qr';
import { agora } from '@/firma/lib/tempo';
import { meuCadastro } from '@/firma/servicos/eu';
import Avatar from '@/firma/ui/Avatar';
import { OPCOES_QR } from './opcoes';
import QrDinamico from './QrDinamico';

export const metadata: Metadata = { title: 'Meu QR' };

export default async function MeuQr() {
  const u = await exigir('funcionario');
  const c = (await meuCadastro(u))!;
  // O primeiro lote e o desenho do QR já vêm na página: o código aparece na hora,
  // sem esperar o JavaScript carregar e buscar a API. Depois o celular renova sozinho.
  let inicial: { servidor: number; lote: ReturnType<typeof gerarLote>; svg: string } | null = null;
  if (c.f.status === 'aprovado') {
    const servidor = agora().getTime();
    const lote = gerarLote(c.f.id, servidor);
    inicial = { servidor, lote, svg: await QRCode.toString(lote[0].token, OPCOES_QR) };
  }
  return (
    <div className="flex flex-col items-center gap-6 pt-2 text-center">
      <div className="flex flex-col items-center gap-3">
        <Avatar nome={u.nome} fotoId={c.f.fotoId} tamanho={64} />
        <div>
          <h1 className="text-2xl font-semibold">{u.nome}</h1>
          <p className="text-sm text-cream/55">{c.e.nomeFantasia}</p>
        </div>
      </div>
      {inicial ? (
        <QrDinamico inicial={inicial} />
      ) : (
        <p className="f-erro text-left">Seu almoço pela empresa está desativado, então o QR não aparece. Fale com o RH.</p>
      )}
    </div>
  );
}
