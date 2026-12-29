# doum trevo

A rota certa para cada tarefa. Você escreve o que precisa; o doum trevo escolhe qual das suas IAs resolve melhor, mostra quanto custou e só publica ou agenda com a sua aprovação.

Projeto open source da [Doum Tecnologia](https://doumtecnologia.com.br). No painel, ele assina trevo_. simples. funcional. livre.

## o problema

Quem usa mais de uma IA vira o roteador: decide onde perguntar, copia de um lado para o outro e só descobre o gasto na fatura. O trevo_ faz essa parte com regras que você lê, testa e muda. As chaves são suas e você paga direto ao provedor.

## as rotas

| rota | quem atende primeiro | reserva | sai para fora? |
|---|---|---|---|
| regra local (hora, data, conta, gasto do mês) | ninguém, custo zero | | não |
| documento sério | Claude Opus 5.6 | Claude Sonnet 5.6 | não |
| pesquisa rápida, com fontes | Gemini 3.8 Flash | Gemini 3.5 Flash-Lite | não |
| imagem | Gemini 3.1 Flash Image | Gemini 3.1 Flash-Lite Image | não |
| redes sociais | Muse Spark 1.3 | Gemini 3.8 Flash | página do Facebook, com aprovação |
| agenda | Muse Spark 1.3 | Gemini 3.8 Flash | Google Agenda, com aprovação |

As filas mudam em **ajustes**. Para forçar uma rota, toque nela ou comece com `/doc`, `/busca`, `/img`, `/social` ou `/agenda`.

## arquitetura

```
telegram ─┐
whatsapp ─┼─> n8n ──> /api/entrada ─┐
agenda  ──┘                         ├─> maestro ──> claude · gemini · muse
painel (next.js, pwa) ──────────────┘      │
                                           └─> supabase: teto, custo, aprovações, chaves
aprovou no painel ──> n8n ──> facebook · google agenda
```

- `src/lib/rotas.ts`: classificação, regra local e critério de fallback, sem depender de nada
- `src/lib/maestro.ts`: a ordem das coisas: classificar, reservar, chamar, acertar, entregar
- `src/lib/provedores.ts`: um adaptador por provedor
- `supabase/migrations`: esquema, regras de negócio, acesso e tabela de preços
- `src/componentes/logos.ts`: onde ligar os logos oficiais das IAs (veja `public/provedores/LEIA.md`)
- `n8n/`: entradas, execução do que foi aprovado e avisos
- `docs/decisoes`: por que cada coisa é assim

## como rodar o seu

Precisa de Node 22 ou mais novo, uma conta no Supabase e outra na Vercel. O n8n só é necessário para publicar, agendar e receber por mensagem.

**1. banco**

```sh
npm install
npx supabase login
npx supabase link --project-ref SEU-PROJETO
npx supabase db push
```

**2. login.** No painel do Supabase, em Authentication:

- crie o seu usuário em **Users** (depois do passo 1, para nascer com perfil e filas) e copie o ID
- a senha desse usuário também serve para entrar: use uma longa e só dele
- desligue a criação de contas novas (*Allow new users to sign up*)
- em **URL Configuration**, ponha o endereço do painel e `https://SEU-PAINEL/auth/confirmar`
- sem servidor de e-mail próprio (SMTP), o Supabase só entrega para e-mails da sua organização, com poucos envios por hora, e o link só abre no navegador em que foi pedido
- com SMTP configurado, no modelo de e-mail **Magic Link**, use o corpo abaixo. O código serve para entrar pelo app instalado, já que o link abre no navegador

```html
<h2>trevo_</h2>
<p><a href="{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email">entrar no painel</a></p>
<p>ou digite o código: {{ .Token }}</p>
```

**3. painel.** Copie `.env.example` para `.env.local`, preencha e rode `npm run dev`. Na Vercel, cadastre as mesmas variáveis e publique. Tarefas longas usam até 300 segundos; confira se o seu plano permite.

**4. chaves.** Entre no painel e abra **ajustes**. Conecte pelo menos dois provedores, defina o teto e, também no site de cada provedor, configure um limite de gasto. O teto do trevo_ só enxerga o que passa por ele.

**5. n8n.** Siga [n8n/README.md](n8n/README.md).

## testes

```sh
npm test            # rotas, maestro, adaptadores, custo, teto, aprovações e rls
npm run tipos
npm run demo:html   # gera dist/demo.html, a demo em um arquivo só
```

Os testes de banco rodam as migrações reais em um Postgres embutido. Não precisam de Docker nem de chave.

## segurança e privacidade

- Chaves de API ficam no Supabase Vault. Só o servidor lê; o navegador vê os quatro últimos caracteres.
- RLS em todas as tabelas. O navegador não escreve em nenhuma: toda mudança passa por função.
- Nada é publicado ou agendado sem decisão registrada por uma pessoa logada. Por mensagem, não dá para aprovar.
- O teto reserva o pior custo previsto antes de cada chamada, com trava para tarefas simultâneas.
- O texto da tarefa vai para o provedor da rota. Em conta gratuita do Gemini, o Google usa o conteúdo para melhorar os produtos dele: use a conta paga para trabalho.
- A política pública está em `/privacidade`. Se for instalar o seu, ajuste o texto e o contato.

Achou uma falha? Fale pelo site da Doum antes de abrir uma issue pública.

## limites conhecidos

- O custo é estimativa pela tabela em `supabase/migrations`. A fatura do provedor é a que vale.
- Preço mudou? Crie uma migração nova com a nova vigência.
- A tarefa roda enquanto a tela espera. Sem fila em segundo plano nesta versão.
- As contas do mês e da agenda usam o fuso de São Paulo (-03:00).

## roadmap

- anexos (PDF e imagem) na rota de documento
- publicar no Instagram, com imagem
- consultar a agenda, além de criar compromisso
- exclusão da conta e das imagens pelo próprio painel
- fila em segundo plano para tarefas longas

## licença

[AGPL-3.0](LICENSE). Pode usar, mudar e distribuir. Quem oferecer uma versão modificada como serviço precisa abrir o código dela. O n8n é uma dependência externa com [licença própria](https://docs.n8n.io/sustainable-use-license/), de código disponível, não open source.

O código é livre; o nome não faz parte da licença. Versão modificada e oferecida ao público precisa de outro nome: veja [MARCA.md](MARCA.md).
