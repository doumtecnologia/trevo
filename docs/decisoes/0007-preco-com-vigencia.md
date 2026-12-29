# 0007 · preço com data de vigência

28/12/2026 · aceita

## contexto

Preço muda. O Gemini 3.8 Flash, por exemplo, dobra em 01/01/2027.

## decisão

A tabela `precos` tem uma linha por modelo e data. O custo usa a linha vigente no dia da chamada. O cálculo que vale é o do banco; a tela tem um espelho para a previsão e a demo, e um teste compara os dois.

## consequências

O histórico não muda quando o preço muda. Alguém precisa acompanhar os sites dos provedores e criar a migração.
