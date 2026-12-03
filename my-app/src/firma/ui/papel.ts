import { preload } from 'react-dom';

/**
 * A textura da folha é fundo de CSS (::before), que o navegador só descobre depois de
 * ler o CSS. Nas telas em que a folha abre a página ela vira o maior elemento (LCP),
 * então o pedido sai já no <head>.
 */
export function preCarregarPapel() {
  preload('/papel-firma.webp', { as: 'image', fetchPriority: 'high' });
}
