# Admin do Seu Paulo Delivery

O código veio do diretório `admin` de [SeuPaulo-Delivery](https://github.com/Vinicius-R-Cardozo/SeuPaulo-Delivery/tree/a66211aa67057512288874dc9458ae83c89c8817/admin). Ao atualizar essa cópia, preserve a leitura das variáveis públicas do Delivery em `vite.config.ts`.

O `npm run build` do site instala e compila o painel antes do Next.js. A Vercel deve fornecer `DELIVERY_SUPABASE_URL` e `DELIVERY_SUPABASE_PUBLISHABLE_KEY`, usadas também pela página de recuperação de senha. O subdomínio `painel.seupaulobuteco.com.br` recebe o build estático. As rotas de administração exigem login com perfil admin no Supabase.
