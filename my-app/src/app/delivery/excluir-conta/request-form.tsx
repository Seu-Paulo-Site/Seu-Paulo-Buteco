'use client';

import { useState, type FormEvent } from 'react';

const resetUrl = 'https://www.seupaulobuteco.com.br/delivery/redefinir-senha';
const inputClass = 'mt-2 min-h-12 w-full rounded-md border border-ink-4 bg-ink px-3 py-2 text-cream';

export function DeleteAccountForm({ connection }: { connection: { url: string; key: string } }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [protocol, setProtocol] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const request = (path: string, body: object, accessToken?: string) => fetch(connection.url + path, {
    method: 'POST',
    headers: {
      apikey: connection.key,
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(body),
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const signIn = await request('/auth/v1/token?grant_type=password', { email: email.trim(), password });
      const session = await signIn.json();
      if (!signIn.ok || typeof session.access_token !== 'string') {
        setError(signIn.status === 429 ? 'Aguarde alguns minutos antes de tentar novamente.' : 'Confira seu e-mail e sua senha.');
        return;
      }
      try {
        const result = await request('/rest/v1/rpc/request_delivery_account_deletion', {}, session.access_token);
        const reference = await result.json();
        if (!result.ok || typeof reference !== 'string') throw new Error('Solicitação indisponível.');
        setProtocol(reference);
        setPassword('');
      } finally {
        await request('/auth/v1/logout?scope=local', {}, session.access_token).catch(() => {});
      }
    } catch {
      setError('Não foi possível solicitar a exclusão agora. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function recover() {
    if (!email.trim() || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await request('/auth/v1/recover?redirect_to=' + encodeURIComponent(resetUrl), { email: email.trim() });
      if (!result.ok) throw new Error('Recuperação indisponível.');
      setNotice('Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha. Depois, volte a esta página.');
    } catch {
      setError('Não foi possível pedir a recuperação da senha agora. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  if (protocol) return (
    <section className="mt-6 space-y-2 rounded-md border border-ink-4 p-4" role="status">
      <h2 className="text-lg font-semibold text-cream">Solicitação recebida</h2>
      <p className="break-all text-cream-3">Protocolo {protocol}</p>
    </section>
  );

  return (
    <form className="mt-6 space-y-4" onSubmit={submit}>
      <label className="block text-sm text-cream" htmlFor="account-email">
        E-mail da conta
        <input className={inputClass} id="account-email" type="email" autoComplete="username" required
          value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="block text-sm text-cream" htmlFor="account-password">
        Confirme sua senha
        <input className={inputClass} id="account-password" type="password" autoComplete="current-password" required
          value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      {error && <p className="text-sm text-cream" role="alert">{error}</p>}
      {notice && <p className="text-sm text-cream" role="status">{notice}</p>}
      <button className="min-h-12 w-full rounded-md bg-brand px-4 font-semibold text-cream disabled:opacity-60"
        type="submit" disabled={busy}>
        Solicitar exclusão
      </button>
      <button className="min-h-11 text-sm text-cream underline disabled:opacity-60" type="button"
        disabled={busy || !email.trim()} onClick={() => void recover()}>
        Enviar link para redefinir minha senha
      </button>
    </form>
  );
}
