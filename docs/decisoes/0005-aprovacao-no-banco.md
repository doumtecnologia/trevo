# 0005 · aprovação garantida pelo banco

28/12/2026 · aceita

## contexto

Uma checagem só na tela pode ser esquecida em uma mudança futura.

## decisão

A ação sensível só existe como linha em `aprovacoes`. A única saída de "pendente" é a função que exige a pessoa logada, e a execução só começa em "aprovada", uma vez. A resposta da IA é tratada como dado: ela sugere conteúdo, não escolhe a ação nem o destino. Guardamos a proposta e o que foi aprovado.

## consequências

Não dá para aprovar por Telegram ou WhatsApp. Se o destino não confirmar, o estado é "incerta" e nada se repete sozinho.
