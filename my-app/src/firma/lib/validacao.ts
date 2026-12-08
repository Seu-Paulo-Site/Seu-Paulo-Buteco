import { z } from 'zod';

/*
 * O zod vem em inglês. As mensagens que a gente não escreve à mão (tamanho máximo,
 * formato) saem em português do Brasil; o que sobrar cai no português do zod.
 * Todo código do /firma importa o `z` daqui para a configuração valer sempre.
 */
z.config(z.locales.pt());
z.config({
  customError: (issue) => {
    const textos = issue.origin === 'string';
    if (issue.code === 'too_big' && textos) return `Use no máximo ${issue.maximum} caracteres.`;
    if (issue.code === 'too_small' && textos) return Number(issue.minimum) <= 1 ? 'Preencha este campo.' : `Use pelo menos ${issue.minimum} caracteres.`;
    if (issue.code === 'invalid_format' && issue.format === 'email') return 'E-mail inválido.';
    if (issue.code === 'invalid_type') return 'Confere os dados e tenta de novo.';
    return undefined;
  },
});

export { z };

/* ------------------------------------------------------------ senha */

// Senhas que aparecem no topo de todo vazamento. Comparadas em minúsculas.
const COMUNS = new Set([
  'senha123', 'senha1234', 'senha12345', 'senha@123', 'mudar123', 'mudar@123', 'trocar123', 'teste123', 'teste@123', 'admin123', 'admin@123',
  'password1', 'password123', 'passw0rd', 'abc12345', 'abcd1234', 'abc123456', 'a1234567', 'a12345678', '12345678a', '123456789a', 'qwerty123',
  'qwer1234', '1q2w3e4r', '1q2w3e4r5t', 'iloveyou1', 'brasil123', 'brasil@123', 'empresa123', 'seupaulo', 'seupaulo1', 'seupaulo123',
  'buteco123', 'almoco123', 'mudarsenha1',
]);

/** Regra de senha nova para todos os papéis. Senhas já cadastradas continuam valendo. */
export const senhaNova = z
  .string()
  .min(8, 'A senha precisa de pelo menos 8 caracteres.')
  .max(128, 'Senha comprida demais.')
  .refine((s) => /\p{L}/u.test(s) && /[^\p{L}]/u.test(s), 'Misture letras com números ou símbolos (só números ou só letras é fácil de adivinhar).')
  .refine((s) => !COMUNS.has(s.toLowerCase()), 'Essa senha é muito comum. Escolha outra.');
