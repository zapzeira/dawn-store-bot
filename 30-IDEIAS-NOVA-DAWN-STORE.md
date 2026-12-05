# DAWN STORE — 30 melhorias para a nova loja

Este documento separa o que já entrou nesta atualização das próximas ideias. Os itens marcados como **Implementado** estão no código desta versão; os demais são propostas para evoluções futuras e não são apresentados como funções já disponíveis.

## Implementado nesta atualização

1. **Aviso de estoque em tempo real** — cada adição de fruta gera uma publicação no canal de novidades.
2. **Origem do estoque** — ao usar `/estoque-adicionar`, a equipe pode marcar Giro, Compra, Reposição ou Outro.
3. **Quantidade e preço no aviso** — a publicação mostra quanto foi adicionado, total cadastrado, unidades disponíveis e preço atual.
4. **Bundles em destaque** — a opção de combos aparece antes das raridades, com o selo “🆕 Combos • VALE A PENA”.
5. **Auditoria e desempenho públicos** — `/auditoria`, `/desempenho` e `/registro-geral` respondem no canal, sem resposta privada.
6. **Canal público somente leitura** — os canais configurados para auditoria/desempenho e novidades podem ser preparados pelo bot para todos visualizarem, sem permitir mensagens comuns.
7. **Comando de fechamento** — `/fechar-ticket` solicita o encerramento e mantém a confirmação de exclusão nas mãos do cliente.

## Próximas ideias para a evolução da loja

8. **Alerta de estoque baixo** — aviso automático quando uma fruta atingir uma quantidade mínima configurável.
9. **Histórico por fruta** — linha do tempo com entradas, saídas, origem e responsável por cada ajuste.
10. **Histórico de preços** — consulta às mudanças de preço e seus responsáveis.
11. **Cupons promocionais** — códigos com validade, limite de usos e desconto definido pela equipe.
12. **Pontos de fidelidade** — pontos por compras concluídas, com regras claras de resgate.
13. **Níveis VIP** — categorias de cliente com benefícios transparentes e metas de compras.
14. **Indicação premiada** — código de convite que registra novos clientes e libera recompensa após compra válida.
15. **Lista de favoritos** — cliente salva frutas e combos para encontrar mais rápido.
16. **Combos por tempo limitado** — ofertas com início e fim programados, sem alterar o preço normal das frutas.
17. **Montador de combos** — equipe seleciona frutas, calcula o total e define um desconto antes de publicar.
18. **Votação de reposição** — comunidade vota nas frutas que gostaria de ver no próximo estoque.
19. **Painel de procura** — mostra quais frutas recebem mais pedidos e alertas de interesse.
20. **Ranking de vendas** — relatório das frutas e combos mais vendidos por período.
21. **Tempo médio de atendimento ao vivo** — painel com espera média e quantidade de pedidos na fila.
22. **Acompanhamento do pedido por etapas** — cliente vê aberto, assumido, pagamento conferido e troca concluída.
23. **Agendamento de atendimento** — cliente escolhe uma janela de horário disponível para atendimento.
24. **Lembrete de ticket parado** — alerta à equipe quando um pedido fica sem resposta por um período configurado.
25. **Central de dúvidas automática** — respostas para perguntas frequentes sobre estoque, Pix, fila e entrega.
26. **Busca melhorada no catálogo** — filtro por preço, raridade, disponibilidade e tipo de uso.
27. **Avaliação detalhada** — cliente avalia separadamente rapidez, educação e conclusão da troca.
28. **Resumo público semanal** — relatório simples com vendas concluídas, frutas repostas e atividade geral da loja.
29. **Escala de atendimento** — equipe registra disponibilidade e o bot mostra quem está de plantão.
30. **Campanhas sazonais** — missões, metas comunitárias e ofertas temáticas com regras e prazo visíveis.

## Observações de operação

- Para ativar os avisos, configure o canal com `/configurar-estoque-novo`.
- Para tornar o canal de auditoria/desempenho público e somente leitura, execute novamente `/configurar-desempenho` escolhendo o canal desejado.
- Os canais públicos de avisos e auditoria devem ser canais de texto e o bot precisa de **Gerenciar Canais**, **Ver Canal**, **Enviar Mensagens**, **Ler Histórico de Mensagens** e **Inserir Links**.
- As ideias da segunda seção são planejamento; ainda precisam ser implementadas e testadas antes de serem anunciadas aos clientes.
