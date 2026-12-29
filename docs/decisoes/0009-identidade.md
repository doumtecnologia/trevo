# 0009 · fundo branco e uma cor por ia

28/12/2026 · aceita, substitui a primeira versão, toda escura

## contexto

O briefing pedia modo escuro com a paleta do site. Na prática, ficou sóbrio demais.

## decisão

Fundo branco. Do site ficam o âmbar `#E8A33D`, o creme `#F4F1EA`, a tinta `#1C1B19`, JetBrains Mono e IBM Plex Sans. O escuro aparece só no console da página inicial.

Cada IA tem uma cor fixa em todas as telas: Claude tijolo `#C8472F`, Gemini azul `#2468D6`, Muse magenta `#A3238A`. São cores do projeto, não das marcas. As três se distinguem também para quem tem daltonismo, e o nome sempre aparece escrito ao lado. O verde só marca "ok".

Os logos oficiais não vêm no repositório, porque as marcas têm dono e não cabem na licença. O projeto já tem o lugar pronto para eles em `public/provedores/`.

## consequências

O modo escuro saiu desta versão. As cores estão em variáveis no começo de `src/app/estilo.css`, então ele pode voltar como opção.
