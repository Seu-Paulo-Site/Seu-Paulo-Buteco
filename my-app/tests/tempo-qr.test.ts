import { describe, expect, it } from 'vitest';
import { cnpjValido, cpfValido } from '@/firma/lib/formatos';
import { gerarLote, gerarToken, JANELA_MS, lerToken } from '@/firma/lib/qr';
import { limitesDoMes, momento } from '@/firma/lib/tempo';

const fid = '3f2b1c4d-5e6f-4a1b-8c2d-9e0f1a2b3c4d';

describe('fuso de Betim', () => {
  it('2h30 UTC ainda é a noite anterior em Betim', () => {
    const m = momento(new Date('2026-11-01T02:30:00Z'));
    expect(m.data).toBe('2026-10-31');
    expect(m.minutos).toBe(23 * 60 + 30);
    expect(m.diaSemana).toBe(6);
  });
  it('limites do mês (bissexto)', () => expect(limitesDoMes('2028-02')).toEqual({ inicio: '2028-02-01', fim: '2028-02-29' }));
});

describe('QR dinâmico', () => {
  it('lê o token da janela atual', () => {
    const agora = Date.now();
    const [primeiro] = gerarLote(fid, agora);
    expect(lerToken(primeiro.token, agora)).toMatchObject({ ok: true, funcionarioId: fid });
  });
  it('vence depois da janela (print não funciona)', () => {
    const agora = Date.now();
    const t = gerarToken(fid, Math.floor(agora / JANELA_MS));
    expect(lerToken(t, agora + 2 * 60_000)).toEqual({ ok: false, motivo: 'qr_expirado' });
  });
  it('recusa token adulterado (troca de funcionário)', () => {
    const t = gerarToken(fid, Math.floor(Date.now() / JANELA_MS));
    const partes = t.split('.');
    partes[1] = Buffer.from('00000000000000000000000000000000', 'hex').toString('base64url');
    expect(lerToken(partes.join('.'))).toEqual({ ok: false, motivo: 'qr_invalido' });
  });
});

describe('documentos', () => {
  it('CPF e CNPJ', () => {
    expect(cpfValido('529.982.247-25')).toBe(true);
    expect(cpfValido('111.111.111-11')).toBe(false);
    expect(cnpjValido('11.222.333/0001-81')).toBe(true);
    expect(cnpjValido('11.222.333/0001-82')).toBe(false);
  });
});
