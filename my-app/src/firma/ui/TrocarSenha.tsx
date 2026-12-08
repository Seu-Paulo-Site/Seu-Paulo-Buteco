import { trocarMinhaSenha } from '../acoes/conta';
import Campo from './Campo';
import { Enviar, Formulario } from './Formulario';

/** Troca da própria senha (funcionário, RH e restaurante). Derruba os outros aparelhos. */
export default function TrocarSenha({ classeBotao = 'f-btn f-btn-fantasma' }: { classeBotao?: string }) {
  return (
    <Formulario acao={trocarMinhaSenha} className="flex flex-col gap-4">
      <Campo rotulo="Senha atual" name="atual" type="password" autoComplete="current-password" required />
      <Campo
        rotulo="Senha nova"
        name="nova"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        ajuda="Pelo menos 8 caracteres, misturando letras com números ou símbolos."
      />
      <Campo id="senha-confirmacao" rotulo="Repita a nova senha" name="confirmacao" type="password" autoComplete="new-password" required />
      <Enviar className={classeBotao}>Trocar senha</Enviar>
    </Formulario>
  );
}
