# Seu Paulo Empresas (`/firma`)

O almoço corporativo do Seu Paulo Buteco, dentro do próprio site: `seupaulobuteco.com.br/firma`.
Troca a folha de papel ("LISTA ALMOÇO <EMPRESA> <DATA>") por QR no balcão, assinatura na tela e
fechamento do mês num clique. Não é app: é página do site, sem instalar nada.

## Quem usa o quê

| Quem | Onde | Entra com |
|---|---|---|
| Restaurante (dono/equipe) | `/firma/admin` | e-mail + senha |
| Gestor da empresa (RH) | `/firma/gestor` | e-mail + senha |
| Funcionário | `/firma/eu` (celular) | CPF + senha |
| Atendente do balcão | `/firma/balcao` (tablet pareado) | e-mail + senha |

## Rodar na sua máquina

Precisa de Node 20+ (testado no 24). Não precisa de Docker: o Postgres local roda direto no Windows.

```bash
npm install
cp .env.example .env.local      # gere um FIRMA_SECRET novo (o comando está no arquivo)
npm run db:local                # deixa rodando: Postgres em localhost:5433
npm run db:migrate              # em outro terminal
npm run db:seed                 # dados fictícios (apaga e recria tudo)
npm run dev -- --port 3117      # site em http://localhost:3117 e o sistema em /firma
```

Testes:

```bash
npm test                        # unidade + integração (regras, QR, concorrência, fechamento)
npm run test:e2e                # Playwright, ponta a ponta; screenshots em e2e/telas/
```

O teste de ponta a ponta sobe o próprio servidor na porta 3118, refaz o seed e para o relógio
do servidor numa quarta-feira às 12h30 (`FIRMA_AGORA`), para o balcão estar sempre no horário
de almoço. Em produção essa variável é ignorada.

## Contas de teste (seed)

Dados fictícios, só para o banco local.

| Perfil | Login | Senha |
|---|---|---|
| Restaurante | `paulo@seupaulobuteco.com.br` | `SeuPaulo@2026` |
| Atendente | `balcao@seupaulobuteco.com.br` | `Balcao@2026` |
| Gestor da Construtora Horizonte | `rh@horizonte.example.com` | `Gestor@2026` |
| Gestor da Transportes Serra Azul | `rh@serraazul.example.com` | `Gestor@2026` |
| Gestor da Clínica Bem Viver (em análise) | `adm@bemviver.example.com` | `Gestor@2026` |
| Funcionária Ana Beatriz Costa | CPF `529.982.247-25` | `Almoco@2026` |
| Demais funcionários do seed | o CPF deles (veja no painel do gestor) | `Almoco@2026` |

- Código de convite da Horizonte: `HRZ7K2` (Serra Azul: `SRA4M9`).
- Tablet do balcão: abra `/firma/balcao` e use o código de pareamento `246810` (no mundo real
  o restaurante gera um código novo em **Balcão e equipe**, que vale 15 minutos).
- O seed traz: 3 empresas (uma em análise), 34 funcionários na Horizonte (3 esperando aprovação,
  1 desativado, 2 sem senha ainda), 9 na Serra Azul, refeições desde o dia 1º do mês passado com
  assinaturas, avaliações, convidados de hoje, prato do dia e o fechamento do mês passado
  (Horizonte paga, Serra Azul enviada). A Horizonte mudou de R$ 28,90 para R$ 29,90 na virada
  do mês: as refeições antigas mantêm o valor da época.

## Como funciona por dentro

- **Código:** páginas em `src/app/firma/`, regras e banco em `src/firma/`
  (`db/schema.ts`, `lib/regras.ts`, `servicos/checkin.ts`, `relatorios/`).
- **Sem refeição duplicada:** o check-in usa Idempotency-Key (gerada no tablet antes do envio),
  `SELECT … FOR UPDATE` na linha do funcionário e constraint única (funcionário + dia + nº da
  refeição). Teste com 20 pedidos simultâneos em `tests/checkin.test.ts` e 10 via HTTP em
  `e2e/fase2-balcao.spec.ts`.
- **QR:** assinado no servidor (HMAC), troca a cada 30 s, cada código vale uma refeição só.
  O celular recebe um lote para os próximos 10 minutos e corrige o próprio relógio.
- **Balcão offline:** sem internet, o check-in vai para uma fila no tablet (IndexedDB) com a
  hora da leitura e sincroniza quando a rede volta; o servidor valida tudo de novo. O que for
  recusado aparece em **Pendências**.
- **LGPD:** CPF cifrado (AES-GCM) e buscado por HMAC; foto e assinatura só saem por rota com
  sessão e permissão; termo com versão e data de aceite; o funcionário baixa os próprios dados e
  pode pedir exclusão (apaga os dados pessoais, mantém as refeições só como número).
- **Fuso:** tudo em `America/Sao_Paulo`, calculado no servidor.
- **Cores:** as do site e da logo; a única nova é o verde-folha do "liberado" (`--color-ok`),
  documentada em `src/app/globals.css`.

## Produção (já configurado em 29/10/2026)

- **Banco (unificado em 01/12/2026):** o Empresas divide o projeto Supabase do Seu Paulo
  Delivery (`seu-delivery`, ref `mpjpcxpwkdffmvkflnqm`, `us-east-1`), isolado no schema
  `empresas`. Conecta com o usuário próprio `empresas_app`, dono só dos schemas `empresas` e
  `drizzle`, com `search_path=empresas` e sem acesso às tabelas do Delivery. A senha dele também
  fica no Vault do projeto (`empresas_app_db_password`). A aplicação conecta pelo pooler em modo
  transaction (porta 6543); as migrações rodam pelo modo session (porta 5432). TLS sempre
  verificado com a CA pública do Supabase (`certs/supabase-root-2021.crt`). O projeto antigo
  `seu-paulo-empresas` (ref `eidzxjvjrqgbbsglahck`) ficou pausado e não é mais usado.
- **API REST do Supabase fechada:** RLS ligado em todas as tabelas, sem políticas, e sem
  privilégios para `anon`/`authenticated` (migração `0002`). O schema `empresas` também não é
  exposto pela API. O sistema não usa essa API.
- **Vercel:** projeto `seu-paulo-buteco` (o mesmo do site), funções em São Paulo (`gru1`,
  em `vercel.json`). Variáveis só em Production: `DATABASE_URL`, `FIRMA_SECRET`, `FIRMA_URL`,
  `FIRMA_EMAIL_REMETENTE`.
- **Senhas e URLs de produção** ficam em `.env.supabase.local` (fora do git): senha do banco,
  URLs, `FIRMA_SECRET` de produção e a senha inicial do primeiro acesso do restaurante.
  **Guarde uma cópia do `FIRMA_SECRET_PROD` num gerenciador de senhas:** perder ou trocar esse
  valor torna os CPFs cifrados ilegíveis.

Nova migração em produção:

```bash
DATABASE_URL="<DATABASE_URL_MIGRACAO do .env.supabase.local>" DATABASE_SCHEMA=empresas npx tsx scripts/migrar.ts
```

Com `DATABASE_SCHEMA=empresas`, o script reescreve numa cópia temporária as referências a
`"public"` que o drizzle-kit gera, e as migrações caem no schema do Empresas. Sem a variável
(banco local), tudo continua no `public`.

Novo acesso de restaurante pela linha de comando (normalmente é pelo painel, em **Balcão e equipe**):

```bash
DATABASE_URL="<...>" FIRMA_SECRET="<...>" npm run firma:admin -- email@dominio "Nome"
```

### Falta para o e-mail sair de verdade

Crie a conta no Resend, verifique o domínio `seupaulobuteco.com.br` (registros DNS) e adicione
`RESEND_API_KEY` na Vercel (Production). Até lá, os e-mails (aprovação, convite, fechamento)
só aparecem no log da Vercel, com destinatário e assunto.

## Pendências conhecidas

- E-mail de verdade depende da conta no Resend (acima).
- Pagamento online da fatura: só o status (aberto/enviado/pago); o campo `pagamento_ref` já
  existe para integrar Pix/boleto depois.
- Fotos de funcionários do seed: não há (aparecem as iniciais). Fotos reais entram no cadastro.
- O "esqueci a senha" é pelo RH (link gerado no painel do gestor), como combinado; não há
  recuperação por e-mail sem o RH.
