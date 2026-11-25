'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

type Phase = 'loading' | 'confirm' | 'invalid' | 'password' | 'done';

interface RecoverySession {
  accessToken: string;
  expiresAt: number;
}

interface AuthResponse {
  access_token?: string;
  expires_in?: number;
  error_code?: string;
  code?: string;
}

const buttonClass = 'min-h-12 w-full rounded-md bg-brand px-4 py-3 font-semibold text-cream transition-colors hover:bg-brand-2 active:bg-brand-deep disabled:opacity-60 motion-reduce:transition-none';
const inputClass = 'mt-2 min-h-12 w-full rounded-md border border-ink-4 bg-ink px-3 py-2 text-base text-cream focus-visible:border-amber';
const headingClass = 'display text-4xl text-cream sm:text-5xl';

export function RecoveryForm({ connection }: { connection: { url: string; key: string } }) {
  const [phase, setPhase] = useState<Phase>('loading');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const emailProof = useRef<string | null | undefined>(undefined);
  const session = useRef<RecoverySession | null>(null);

  useEffect(() => {
    function readLink() {
      const values = new URLSearchParams(window.location.hash.slice(1)).getAll('token_hash');
      if (emailProof.current !== undefined && values.length === 0) return;
      emailProof.current = values.length === 1 && /^[A-Za-z0-9_-]{32,128}$/.test(values[0]) ? values[0] : null;
      if (values.length > 0) {
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      }
      session.current = null;
      setPassword('');
      setConfirm('');
      setError('');
      setPhase(emailProof.current ? 'confirm' : 'invalid');
    }
    readLink();
    window.addEventListener('hashchange', readLink);
    return () => window.removeEventListener('hashchange', readLink);
  }, []);

  function requestAuth(
    endpoint: 'verify' | 'user' | 'logout?scope=local',
    method: 'POST' | 'PUT',
    body?: Record<string, string>,
    accessToken?: string,
  ) {
    return fetch(`${connection.url}/auth/v1/${endpoint}`, {
      method,
      headers: {
        apikey: connection.key,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
  }

  async function confirmLink() {
    const proof = emailProof.current;
    if (!proof || busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await requestAuth('verify', 'POST', { token_hash: proof, type: 'recovery' });
      if (emailProof.current !== proof) return;
      if (response.status >= 500 || response.status === 429) {
        setError('Não foi possível confirmar o link agora. Tente novamente em instantes.');
        return;
      }
      const data = await response.json().catch(() => ({})) as AuthResponse;
      if (emailProof.current !== proof) return;
      emailProof.current = null;
      if (!response.ok || !data.access_token || !data.expires_in) {
        setPhase('invalid');
        return;
      }
      session.current = { accessToken: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
      setPhase('password');
    } catch {
      if (emailProof.current === proof) setError('Não foi possível confirmar o link agora. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const current = session.current;
    if (!current || Date.now() >= current.expiresAt) {
      session.current = null;
      setPhase('invalid');
      return;
    }
    if (password.length < 6 || password !== confirm) {
      setError(password.length < 6 ? 'Use pelo menos 6 caracteres.' : 'As senhas não coincidem.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const response = await requestAuth('user', 'PUT', { password }, current.accessToken);
      if (session.current !== current) return;
      if (!response.ok) {
        if (response.status === 401) {
          session.current = null;
          setPhase('invalid');
          return;
        }
        const data = await response.json().catch(() => ({})) as AuthResponse;
        if (session.current !== current) return;
        const code = data.error_code ?? data.code;
        setError(code === 'same_password' ? 'Escolha uma senha diferente da anterior.' :
          code === 'weak_password' ? 'Escolha uma senha mais forte.' :
          'Não foi possível salvar a nova senha agora. Tente novamente.');
        return;
      }
      session.current = null;
      setPassword('');
      setConfirm('');
      setPhase('done');
      void requestAuth('logout?scope=local', 'POST', undefined, current.accessToken).catch(() => {});
    } catch {
      if (session.current === current) setError('Não foi possível salvar a nova senha agora. Tente novamente.');
    } finally {
      setBusy(false);
    }
  }

  if (phase === 'loading') return <p role="status" className="text-cream-3">Carregando recuperação…</p>;

  if (phase === 'invalid') {
    return (
      <>
        <h1 className={headingClass}>Link indisponível</h1>
        <p className="mt-4 leading-relaxed text-cream-3">O link está incompleto, expirou ou já foi usado. Peça um novo em <strong>Esqueci minha senha</strong> no app Seu Paulo Delivery.</p>
      </>
    );
  }

  if (phase === 'done') {
    return (
      <div role="status">
        <h1 className={headingClass}>Senha redefinida</h1>
        <p className="mt-4 leading-relaxed text-cream-3">Abra o app Seu Paulo Delivery e entre com a nova senha.</p>
      </div>
    );
  }

  return (
    <>
      <h1 className={headingClass}>Redefinir senha</h1>
      {phase === 'confirm' ? (
        <>
          <p className="mt-4 mb-6 leading-relaxed text-cream-3">Confirme o link do e-mail para criar uma nova senha da sua conta no Seu Paulo Delivery.</p>
          {error && <p role="alert" className="mb-4 text-cream">{error}</p>}
          <button type="button" className={buttonClass} onClick={confirmLink} disabled={busy}>{busy ? 'Confirmando…' : 'Confirmar link'}</button>
        </>
      ) : (
        <form onSubmit={savePassword} className="mt-6 space-y-4" noValidate>
          <label className="block text-sm font-semibold">
            Nova senha
            <input autoComplete="new-password" type="password" value={password} onChange={e => setPassword(e.target.value)} className={inputClass} minLength={6} required />
          </label>
          <label className="block text-sm font-semibold">
            Confirmar nova senha
            <input autoComplete="new-password" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} className={inputClass} required />
          </label>
          {error && <p role="alert" className="text-cream">{error}</p>}
          <button type="submit" className={buttonClass} disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
        </form>
      )}
    </>
  );
}
