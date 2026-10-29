'use client';

import { openDB, type DBSchema } from 'idb';

/**
 * Fila local do balcão. Quando a internet cai, o check-in vai para cá com a sua
 * Idempotency-Key e a hora da leitura; a sincronização reenvia com a mesma chave,
 * então mandar duas vezes nunca vira duas refeições.
 */
export type Alvo =
  | { tipo: 'qr'; token: string }
  | { tipo: 'manual'; funcionarioId: string }
  | { tipo: 'convidado'; convidadoId: string };

export type ItemFila = {
  chave: string;
  alvo: Alvo;
  assinatura: string | null;
  capturadaEm: string;
  nome: string | null;
  tentativas: number;
};

export type Pendencia = ItemFila & { motivo: string; quando: string };

interface Esquema extends DBSchema {
  fila: { key: string; value: ItemFila };
  pendencias: { key: string; value: Pendencia };
}

const abrir = () =>
  openDB<Esquema>('sp-balcao', 1, {
    upgrade(db) {
      db.createObjectStore('fila', { keyPath: 'chave' });
      db.createObjectStore('pendencias', { keyPath: 'chave' });
    },
  });

export async function enfileirar(item: ItemFila) {
  await (await abrir()).put('fila', item);
}

export async function listarFila() {
  return (await abrir()).getAll('fila');
}

export async function listarPendencias() {
  return (await abrir()).getAll('pendencias');
}

export async function dispensarPendencia(chave: string) {
  await (await abrir()).delete('pendencias', chave);
}

export type RespostaCheckin =
  | { status: 'liberado'; pessoa: { nome: string; empresa: string; fotoId: string | null; setor: string | null; tipo: string }; refeicao?: { id: string; hora: string; seq: number; repetido: boolean } }
  | { status: 'bloqueado'; motivo: string; mensagem: string; pessoa?: { nome: string; empresa: string; fotoId: string | null; setor: string | null; tipo: string } };

/** Lança TypeError quando não há rede (aí o chamador enfileira). */
export async function enviarCheckin(item: Omit<ItemFila, 'tentativas' | 'nome'>, offline: boolean): Promise<RespostaCheckin> {
  const r = await fetch('/firma/api/balcao/checkin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': item.chave },
    body: JSON.stringify({ alvo: item.alvo, assinatura: item.assinatura, capturadaEm: item.capturadaEm, offline }),
  });
  if (r.status >= 500) throw new TypeError(`servidor ${r.status}`);
  if (!r.ok) {
    const corpo = await r.json().catch(() => ({}));
    throw new Error(corpo.erro ?? `Erro ${r.status}`);
  }
  return r.json();
}

let sincronizando = false;

/** Reenvia o que está na fila. O que o servidor recusar vira pendência para o atendente ver. */
export async function sincronizar(): Promise<{ enviados: number; recusados: number; restantes: number }> {
  if (sincronizando) return { enviados: 0, recusados: 0, restantes: (await listarFila()).length };
  sincronizando = true;
  let enviados = 0;
  let recusados = 0;
  try {
    const db = await abrir();
    for (const item of await db.getAll('fila')) {
      try {
        const r = await enviarCheckin(item, true);
        if (r.status === 'bloqueado') {
          await db.put('pendencias', { ...item, nome: r.pessoa?.nome ?? item.nome, motivo: r.mensagem, quando: new Date().toISOString() });
          recusados++;
        } else {
          enviados++;
        }
        await db.delete('fila', item.chave);
      } catch (e) {
        if (e instanceof TypeError) {
          // sem rede de novo: para e tenta na próxima rodada
          await db.put('fila', { ...item, tentativas: item.tentativas + 1 });
          break;
        }
        // 4xx (sessão caiu, dado inválido): vira pendência para não travar a fila
        await db.put('pendencias', { ...item, motivo: (e as Error).message, quando: new Date().toISOString() });
        await db.delete('fila', item.chave);
        recusados++;
      }
    }
    return { enviados, recusados, restantes: (await db.getAll('fila')).length };
  } finally {
    sincronizando = false;
  }
}
