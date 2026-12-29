# 0002 · classificar por regra, sem gastar ia

28/12/2026 · aceita

## contexto

Usar uma IA para escolher a IA custa, demora e manda o texto a mais um provedor.

## decisão

Palavras-chave em ordem fixa, da intenção mais específica para a mais geral. O que não casa com nada vai para a pesquisa rápida, a rota mais barata. A tela mostra a rota enquanto você escreve, e dá para trocar com um toque ou um atalho.

## consequências

Custo zero e resultado previsível. A regra vai errar em frases ambíguas; por isso a rota aparece antes do envio. Cada erro real deve virar um caso em `testes/rotas.test.ts`.
