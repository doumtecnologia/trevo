# 0003 · teto com reserva antes da chamada

28/12/2026 · aceita

## contexto

O custo só é conhecido depois que o provedor responde. Somar no fim deixaria uma tarefa grande, ou várias juntas, passar do teto.

## decisão

O banco reserva o pior caso previsto (entrada estimada e limite máximo de saída), com trava por pessoa, e depois troca pelo uso real. Se não couber, tenta o próximo modelo da fila; se nenhum couber, bloqueia. Chamada recusada devolve o saldo. Chamada sem resposta conta como custo incerto.

## consequências

Perto do teto, uma tarefa pode ser bloqueada mesmo que coubesse no uso real. A entrada é estimada por tamanho do texto e a busca por quantidade provável, então uma chamada pode passar da reserva por centavos. Para trava absoluta, use também o limite no site do provedor.
