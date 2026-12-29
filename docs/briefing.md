# Briefing para o Claude — projeto encruza_

Cole este texto no Claude (ou deixe como `docs/briefing.md` no repositório) para ele produzir o projeto já no padrão certo.

---

Você vai construir o **encruza_**, projeto open source da Doum Tecnologia.

## O que é

Uma central que orquestra as IAs da pessoa: recebe a tarefa, decide qual IA resolve melhor, executa, mostra quanto custou e pede aprovação humana quando a ação é sensível. Não é mais um chat de IA; é a rota certa para cada tarefa, com custo sob controle.

Modelo BYOK: a pessoa conecta as próprias chaves de API dos provedores. Nada de revenda de tokens.

## Stack

- Painel: Next.js na Vercel, PWA instalável, modo escuro, login por link mágico
- Banco: Supabase (Postgres + Auth + RLS); regras de negócio e validações no banco
- Maestro: n8n recebendo tarefas (painel, WhatsApp, Telegram, agenda), classificando e roteando
- Chaves de API criptografadas, nunca expostas ao front; menor privilégio em tudo

## MVP

1. Conectar dois provedores de IA por chave de API
2. Três rotas: pesquisa rápida (busca com fontes), documento sério, redes sociais (publicar só com aprovação)
3. Registro de consumo por tarefa: provedor, modelo, tokens, custo estimado, latência
4. Teto de gasto mensal com alerta em 80% e bloqueio
5. Histórico de tarefas e aprovações, exportável
6. Demo pública com dados fictícios, sem login

## Regras de rota

- Rotineiro resolve com regra local, custo zero
- Busca/ideação vai para o modelo rápido com busca
- Documento sério/visão vai para o modelo forte
- Provedor caiu ou estourou o teto: fallback para o próximo da fila
- Ação sensível só executa com aprovação humana

## Identidade (pegada Doum Tecnologia)

Antes de desenhar qualquer tela, abra https://doumtecnologia.com.br e confira as cores e a tipografia. Não invente paleta nova. Referência observada: fundo escuro preto quente (#12100B–#171410), fundo claro creme (#FAF5E9–#F6EFE0), destaque âmbar (#F0A51E–#F5B02E), verde (#6FBF73) só para status "ok"; títulos em mono forte, corpo em sans humanista.

Do site, herdar também:
- Títulos em caixa baixa, frases curtas e diretas, sem corporativês
- Linguagem de terminal/console nos detalhes (`doum: ~`, `$ doum status`)
- Muito respiro, layout limpo
- Assinatura: "simples. funcional. livre."
- Tom: "um método, não uma lista de softwares"; "sem licença que prende"; "a documentação é sua"; "você fala com quem faz"

## Qualidade

- README completo: problema, arquitetura, decisões técnicas, como rodar o seu, segurança e privacidade, roadmap
- Testes nas regras de rota e no cálculo de consumo
- Nenhum dado real no repositório: só código, esquema e exemplos
- Política de privacidade pública (LGPD)
- Licença aberta

## Primeira entrega pedida

Estruture o repositório, o esquema do Supabase (migrações), o painel com as telas do MVP e os fluxos do n8n exportados com marcadores no lugar de URLs e IDs. Documente cada decisão técnica relevante em `docs/decisoes/`.
