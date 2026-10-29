import 'server-only';
import { Resend } from 'resend';

type Anexo = { filename: string; content: Buffer };
type Email = { para: string; assunto: string; texto: string; anexos?: Anexo[] };

/**
 * Envia pelo Resend. Sem RESEND_API_KEY (dev), só registra no log do servidor
 * o destinatário e o assunto (o corpo pode ter link de acesso, então fica de fora).
 */
export async function enviarEmail({ para, assunto, texto, anexos }: Email): Promise<{ ok: boolean; erro?: string }> {
  const chave = process.env.RESEND_API_KEY;
  if (!chave) {
    console.info(`[email:dev] para=${para} assunto="${assunto}" anexos=${anexos?.length ?? 0}`);
    if (process.env.NODE_ENV !== 'production') console.info(`[email:dev] corpo:\n${texto}`);
    return { ok: true };
  }
  const { error } = await new Resend(chave).emails.send({
    from: process.env.FIRMA_EMAIL_REMETENTE ?? 'Seu Paulo Empresas <nao-responda@seupaulobuteco.com.br>',
    to: para,
    subject: assunto,
    text: texto,
    attachments: anexos,
  });
  return error ? { ok: false, erro: error.message } : { ok: true };
}

export const urlPublica = (caminho: string) => `${process.env.FIRMA_URL ?? 'http://localhost:3117'}${caminho}`;
