# DAWN STORE — Hiper atualização e recursos

Esta lista separa recursos já presentes no bot das próximas melhorias. **Implementado** significa que existe no código desta versão; **Próxima etapa** é uma ideia ainda não anunciada como função ativa.

## Recursos implementados

1. **Aviso de estoque em tempo real** — cada adição publica a fruta, quantidade, total, disponibilidade, preço e origem.
2. **Origem do estoque** — a equipe identifica Giro, Compra, Reposição ou Outro ao adicionar unidades.
3. **Combos em destaque** — aparecem antes das raridades, com selo 🆕 e indicação “VALE A PENA”.
4. **Catálogo renovado** — mostra unidades disponíveis, tipos de fruta com estoque e disponibilidade por raridade.
5. **Favoritos pessoais** — cada cliente salva até 10 frutas com `/favorito-adicionar`, remove com `/favorito-remover` e consulta com `/favoritos`.
6. **Acesso rápido aos favoritos** — o seletor da loja tem a opção ⭐ Meus favoritos.
7. **Pesquisa de catálogo** — `/buscar-fruta` encontra frutas pelo nome ou por parte do nome e permite selecionar o resultado.
8. **Acompanhamento do pedido** — `/meus-pedidos` mostra os últimos pedidos do próprio cliente e a etapa atual.
9. **Alerta de queda de preço** — `/alerta-preco` envia mensagem privada quando a equipe reduz o preço até o limite cadastrado.
10. **Gestão de alertas de preço** — `/meus-alertas` lista e `/alertas-remover` cancela alertas.
11. **Votação de reposição** — `/votar-reposicao` registra ou retira o voto do cliente em uma fruta.
12. **Ranking de procura** — `/demanda-reposicao` mostra as frutas mais votadas e indica se já há estoque.
13. **Central de dúvidas** — `/duvidas` explica pedido, reserva, fila, pagamento e notificações.
14. **Auditoria pública** — `/auditoria` apresenta registros visíveis no canal de resposta.
15. **Desempenho público** — `/desempenho` apresenta atividade da equipe com contexto para interpretação humana.
16. **Registro geral público** — `/registro-geral` consolida pedidos, receita registrada, estoque, fila e atividade.
17. **Canais públicos somente leitura** — canais de avisos e auditoria podem ser configurados para todos visualizarem, sem mensagens comuns.
18. **Fechamento controlado de ticket** — `/fechar-ticket` solicita encerramento e mantém a confirmação de exclusão com o cliente.
19. **Reserva de estoque** — o bot confere e reserva as unidades antes de criar o ticket; pedidos não disputam a mesma unidade.
20. **Prioridade de contas** — Conta 1 é consultada antes da Conta 2.
21. **Fila por ordem de chegada** — pedidos aguardam e recebem posição de fila.
22. **Cobrança Pix acompanhada** — a equipe emite e confere manualmente o pagamento dentro do ticket.
23. **Avaliação de atendimento** — o cliente pode avaliar o atendimento após a conclusão.
24. **Sorteios da comunidade** — participação gratuita e encerramento com apuração de vencedores.
25. **Eventos da comunidade** — clientes confirmam presença e a equipe encerra inscrições.
26. **Sugestões com votação** — a comunidade envia e apoia ideias.
27. **Formulário de recrutamento** — candidatura por formulário ou entrevista em ticket privado.
28. **Proteção de pedidos** — cancelamento e exclusão confirmada liberam a reserva conforme o fluxo registrado.
29. **Registro de ações** — movimentações relevantes alimentam a auditoria persistente.
30. **Tema sazonal** — tema automático de Natal em dezembro, com opção manual clássica ou natalina.
31. **Alertas de estoque baixo** — supervisores definem um limite por fruta; a equipe recebe aviso no canal de logs quando as reservas ou vendas atingem esse nível, sem spam repetido.
32. **Histórico de estoque** — trilha persistente de entradas, saídas manuais e vendas concluídas, com fruta, conta, quantidade e pedido relacionado.
33. **Histórico de preços** — consulta das últimas alterações de valor por fruta, preservando preço anterior, novo preço, responsável e data.
34. **Cupons promocionais** — códigos com percentual, validade, quantidade máxima de usos e pedido mínimo opcional.
35. **Reserva e resgate seguro de cupons** — usos ficam reservados no ticket, são liberados ao cancelar e só são contabilizados quando a troca é concluída.
36. **Ranking de vendas por período** — supervisores comparam frutas mais entregues e atendentes em destaque nos últimos 7 dias, 30 dias ou em todo o histórico; só entram pedidos concluídos.
37. **Vitrine sincronizada em segundo plano** — o painel público salvo por `/ticket-painel` atualiza disponibilidade e resumo da loja a cada 2 minutos, sem publicar mensagens duplicadas.
38. **Miniaturas automáticas de frutas** — pedidos mostram imagens padrão das frutas mais procuradas; URLs próprias podem substituir ou completar a galeria sem mexer no estoque.

## Próximas etapas — ainda não implementadas

- Pontos de fidelidade calculados apenas após pedidos concluídos.
- Níveis VIP com benefícios definidos e transparentes.
- Programa de indicação com recompensa após compra válida.
- Combos temporários com início e término programados.
- Montador de combos para supervisores.
- Ranking de vendas por período.
- Painel de tempo médio de resposta e espera.
- Resumo semanal automático para a comunidade.

## Como aplicar a atualização

1. Pare o bot com `Ctrl + C` no terminal do Codespaces.
2. Execute:

```bash
git pull origin main && npm run check && npm start
```

3. No Discord, execute `/ticket-painel` no canal da loja para atualizar o painel existente.
4. Para os canais públicos, configure ou confirme `/configurar-estoque-novo` e `/configurar-desempenho`.

### Comandos da hyperatualização

- `/estoque-limite-baixo fruta limite` — define o alerta daquela fruta; use limite `0` para desativar.
- `/historico-estoque fruta quantidade` — supervisores consultam entradas, saídas e vendas registradas a partir desta versão.
- `/historico-precos fruta` — mostra as alterações de preço registradas a partir desta versão.
- `/cupom-criar codigo desconto usos validade_horas pedido_minimo` — supervisores criam promoções com limite de utilizações e prazo.
- `/cupons` — clientes consultam códigos ativos e usos ainda disponíveis.
- `/cupom-aplicar codigo` — o cliente aplica o desconto no próprio ticket, antes de a cobrança Pix ser emitida.
- `/cupom-desativar codigo` — supervisores bloqueiam novas aplicações daquele código.
- `/ranking-vendas periodo` — supervisores veem os produtos mais entregues, o volume concluído, a receita registrada e os atendentes em destaque.
- `/ticket-painel` — publica ou atualiza a vitrine e registra a mensagem para sincronização automática a cada 2 minutos.

Os cupons podem ser combinados com o desconto do Clube DAWN. A economia de cada benefício aparece separadamente no pedido e na cobrança Pix. O uso só é consumido quando a troca é concluída; se o pedido for cancelado, a reserva do cupom é liberada.

Os favoritos, votos, alertas, histórico, limites de estoque e cupons são gravados nas configurações persistentes do bot. A atualização de código não altera preços, inventário, contas, pedidos ou reservas já existentes.

**Importante:** os alertas de preço dependem de a equipe reduzir o preço usando `/preco-definir`. Os avisos de estoque dependem da equipe cadastrar corretamente cada entrada com `/estoque-adicionar`. O código passou pela validação de sintaxe; os novos comandos e fluxos de cupom/alerta ainda precisam de teste dentro do servidor Discord. Históricos começam a registrar dados a partir desta versão; não há reconstrução automática de movimentações antigas.
