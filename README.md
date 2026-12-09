# Jack Barbearia — site público com servidor (plano gratuito)

Site público de agendamento da **Jack Barbearia · Premium Barbershop · Since 2022**, com servidor e banco de dados no **plano gratuito**. É a versão que trava o horário para todo mundo: quando um cliente reserva, o horário fica indisponível para todos os outros aparelhos.

> Nada aqui foi publicado e nenhuma conta foi criada. Este pacote é só o código pronto + o passo a passo. Você publica quando quiser, seguindo os passos abaixo.

## O que o site faz

- **Identidade:** logo da barbearia, cores preto / vermelho / azul, postes de barbearia.
- **Horários fixos:** sexta 09:00–19:30 e sábado 08:00–18:00, em slots de 30 minutos. O site mostra os próximos 6 dias de atendimento (sextas e sábados).
- **Serviços:** Corte, Degradê, Barba, Corte + Barba, Sobrancelha, Nevou, Alisamento e Luzes. Sem preços no site — os valores são confirmados na conversa do WhatsApp.
- **Agendamento:** o cliente escolhe serviço, dia, horário e digita o nome. Ao confirmar, abre o WhatsApp **(16) 98193-2880** com a mensagem já pronta, só de confirmação com o nome dele:
  > Olá! Meu nome é {nome}. Quero confirmar meu agendamento: {serviço} — {Sexta-feira|Sábado}, {dd/mm/aaaa}, às {hh:mm}.
- **Trava de horário:** a reserva é salva no banco com uma trava única por dia + hora. Se dois clientes tentarem o mesmo horário ao mesmo tempo, só o primeiro consegue; o segundo recebe “Esse horário acabou de ser reservado.”
- **Privacidade:** o nome do cliente **não aparece** na agenda nem na lista de horários indisponíveis — só na mensagem do WhatsApp.
- **Cancelamento com senha:** o botão “Cancelar” só aparece depois de digitar a senha da barbearia. A senha é conferida **só no servidor**, comparada com um hash (bcrypt) guardado em variável de ambiente. A senha **não está** em nenhum arquivo deste pacote e nunca aparece no código que o visitante recebe.

## Como funciona (stack gratuita)

| Parte | Serviço | Plano gratuito |
|---|---|---|
| Site + API | **Vercel** (Hobby) | Grátis, sem cartão. O front fica em `public/` e a API em `api/` (funções serverless Node). |
| Banco de dados | **Neon** (Postgres) | Grátis, 3 GB de armazenamento, sem cartão. Tabela `bookings` com trava `UNIQUE(date, time)`. |

Arquivos principais:

```
public/index.html        → a página do site (visual igual ao site público atual)
public/assets/logo.jpg   → logo da Jack Barbearia
api/availability.js      → GET  /api/availability?date=AAAA-MM-DD (slots livres/ocupados)
api/open-days.js         → GET  /api/open-days (próximos dias de atendimento)
api/book.js              → POST /api/book (reserva + link do WhatsApp)
api/bookings.js          → GET  /api/bookings (agenda, sem nomes)
api/verify-password.js   → POST /api/verify-password (libera o modo admin)
api/cancel.js            → POST /api/cancel (cancela e libera o horário)
lib/slots.js             → horários fixos, serviços e mensagem do WhatsApp
lib/handlers.js          → regras da API (independente do banco)
lib/postgres-store.js    → acesso ao Neon (produção)
lib/json-store.js        → banco em arquivo JSON (só para testes locais)
db/schema.sql            → criação da tabela bookings
scripts/dev.mjs          → servidor local de testes (npm run dev)
scripts/hash-password.mjs→ gera o hash da senha de cancelamento
scripts/test.mjs         → testes automáticos (npm test)
```

## Passo 0 — Testar no computador antes de publicar (recomendado)

Você não precisa de conta nenhuma para testar:

```bash
cd jack-barbearia-servidor-gratuito
npm install
npm test        # roda 8 verificações: reserva, trava de horário, agenda sem nomes, senha
npm run dev     # abre o site em http://localhost:3000
```

Para testar o cancelamento com senha no modo local, primeiro gere um hash:

```bash
node scripts/hash-password.mjs "sua-senha"
ADMIN_PASSWORD_HASH='<hash gerado>' npm run dev
```

## Passo 1 — Criar o banco grátis no Neon

1. Acesse [neon.tech](https://neon.tech) e crie uma conta gratuita (pode entrar com o Google).
2. Crie um projeto (nome sugerido: `jack-barbearia`). Ele já vem com um banco chamado `neondb`.
3. No painel do projeto, copie a **Connection string** (ela começa com `postgres://...`).
4. Ainda no Neon, abra o **SQL Editor**, cole o conteúdo do arquivo `db/schema.sql` e clique em **Run**. Isso cria a tabela `bookings` com a trava de horário.

## Passo 2 — Gerar o hash da senha de cancelamento

A senha de cancelamento **não vai para o código**. Só o hash dela vai para a Vercel:

```bash
npm install
node scripts/hash-password.mjs "sua-senha"
```

Copie o hash que aparecer (começa com `$2b$12$...`). Guarde a senha em um lugar seguro — se esquecer, é só gerar um hash novo e trocar a variável na Vercel.

## Passo 3 — Colocar o código no GitHub

1. Crie uma conta gratuita no [GitHub](https://github.com) (se ainda não tiver).
2. Crie um repositório novo (ex.: `jack-barbearia`), **privado** de preferência.
3. Envie esta pasta para ele (pelo site do GitHub, botão “uploading an existing file”, ou com `git` no terminal).

> O arquivo `.gitignore` já impede que o `.env` e o banco local de testes subam para o GitHub.

## Passo 4 — Publicar grátis na Vercel

1. Acesse [vercel.com](https://vercel.com) e crie uma conta gratuita (pode entrar com o GitHub).
2. Clique em **Add New → Project** e escolha o repositório `jack-barbearia`.
3. Em **Environment Variables**, adicione:
   - `POSTGRES_URL` = a connection string do Neon (passo 1)
   - `ADMIN_PASSWORD_HASH` = o hash gerado no passo 2
4. Clique em **Deploy**. Em 1–2 minutos a Vercel mostra o endereço do site, algo como `https://jack-barbearia.vercel.app`.
5. Abra o endereço e teste: escolha um serviço, um dia e um horário, digite um nome e confirme. Depois abra o mesmo endereço em outro aparelho ou aba anônima: o horário deve aparecer riscado como **Indisponível**.

## Passo 5 — Conferir o cancelamento com senha

1. No site publicado, role até **Agenda da barbearia**.
2. Digite a senha em “Senha da barbearia” e clique em **Liberar cancelamento**.
3. O botão **Cancelar** aparece ao lado de cada agendamento. Ao cancelar, o horário volta a ficar livre para todo mundo.
4. Clique em **Bloquear cancelamento de novo** quando terminar, para esconder os botões.

## Para mudar alguma coisa depois

| Quero mudar... | Onde mexer |
|---|---|
| Horários de sexta/sábado | `lib/slots.js` (tabela `OPENING`) |
| Serviços | `lib/slots.js` (`SERVICES`) e `public/index.html` (lista `SERVICES` no script) |
| Número do WhatsApp | `lib/slots.js` (`WHATSAPP_NUMBER`) e `public/index.html` (links `wa.me/...`) |
| Texto da mensagem do WhatsApp | `lib/slots.js` (função `whatsappMessage`) |
| Foto de fundo do topo | Coloque uma foto como `public/assets/barber.jpg` (o site já tenta usá-la; sem ela, fica o fundo escuro com os postes) |
| Senha de cancelamento | Gere um hash novo (passo 2) e troque `ADMIN_PASSWORD_HASH` na Vercel, depois faça **Redeploy** |

Depois de qualquer mudança no código, é só enviar para o GitHub que a Vercel publica de novo sozinha.

## Limites do plano gratuito (para saber antes)

- **Vercel Hobby:** grátis, com limite generoso de visitas e de execuções da API para uma barbearia. Se o movimento crescer muito, a Vercel avisa antes de limitar.
- **Neon gratuito:** 3 GB de armazenamento e um limite de uso por mês; para agendamentos de uma barbearia, sobra bastante. O banco “dorme” quando ninguém usa e acorda sozinho na primeira visita (pode demorar alguns segundos na primeira abertura do dia).
- **WhatsApp:** a confirmação final continua sendo no WhatsApp com o barbeiro — o site reserva o horário, mas a mensagem precisa ser enviada pelo cliente.
- **Domínio próprio:** o endereço `https://jack-barbearia.vercel.app` é grátis. Um domínio próprio (ex.: `jackbarbearia.com.br`) é pago à parte, no registro de domínios, e pode ser ligado na Vercel depois.

## Segurança — leia com atenção

- **Nunca** coloque a senha de cancelamento em texto claro no código, no GitHub ou no chat. Só o hash vai para a variável de ambiente da Vercel.
- **Nunca** suba o arquivo `.env` para o GitHub. Ele está no `.gitignore`.
- A API nunca devolve o nome dos clientes: `GET /api/bookings` retorna só `id`, `date`, `time` e `service`.
- Se a senha vazar ou você esquecer, gere um hash novo e troque a variável `ADMIN_PASSWORD_HASH` na Vercel.
