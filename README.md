# DAWN STORE BOT

Bot oficial de pedidos, estoque, atendimento e fidelidade da DAWN STORE.

## Atualizar e iniciar

### Windows (um clique)
Com o repositório clonado no computador, dê dois cliques em `ATUALIZAR-DAWN.bat`.
O arquivo busca a versão mais recente, instala dependências se necessário, valida a sintaxe e inicia o bot.

### GitHub Codespaces / Linux
No terminal do Codespaces, pare a versão antiga com `Ctrl+C` e execute:

```bash
bash atualizar.sh
```

O script faz `git pull --ff-only origin main`, valida os arquivos e inicia o bot. Se a validação falhar, ele para antes de iniciar.

## Painel público com atualização automática

1. Inicie o bot.
2. No Discord, execute `/ticket-painel` no canal em que deseja deixar a vitrine pública.
3. O bot salva o canal e a mensagem do painel.
4. A cada 2 minutos, sincroniza disponibilidade, quantidades e informações de compra no mesmo painel. Não cria mensagens duplicadas.

O comando `/loja` continua disponível para consultar o catálogo individualmente.

## Canais internos da STAFF

Os canais de funcionamento e entregas são **privados para a equipe**. Ao configurar ou reiniciar o bot, ele restringe o acesso aos cargos oficiais da STAFF, ao dono do servidor e ao próprio bot.

- Execute `/configurar-funcionamento` escolhendo `🎅・funcionamento`. Registra somente **novo pedido**, **amizade confirmada**, **Pix conferido** e **pedido cancelado**.
- Execute `/configurar-entregas` escolhendo `🛷・entregas`. Registra somente pedidos cuja troca foi confirmada como concluída, mostrando pedido, cliente, fruta e funcionário responsável.
- O comando `/configurar-desempenho` continua como atalho para o canal de funcionamento.
- Use `/configurar-logs` para definir outro canal privado de logs internos.
- Execute `/status-canais` para conferir quais canais estão configurados.

Esses canais internos não recebem transcrições de tickets e não são visíveis para clientes.

## Imagens da loja

O bot aceita:
- `STORE_BANNER_URL`: URL HTTPS de um banner público da DAWN STORE.
- O bot já traz miniaturas padrão para Control, Gas, Spirit, Shadow, Venom, Tiger, Dragon e Buddha.\n- `FRUIT_IMAGES_JSON`: permite substituir essas imagens ou adicionar URLs para outras frutas, por exemplo:

```env
STORE_BANNER_URL=https://seu-dominio.com/dawn-banner.png
FRUIT_IMAGES_JSON={"Dragon":"https://seu-dominio.com/dragon.png","Tiger":"https://seu-dominio.com/tiger.png","Control":"https://seu-dominio.com/control.png"}
```

As imagens individuais aparecem como miniatura nos pedidos. As oito miniaturas padrão funcionam sem alterar o `.env`; deixe os campos vazios se ainda não tiver um banner próprio. Não coloque arquivos privados nem tokens nesses campos.

## Pix

O bot gera QR Code Pix e código copia e cola com os dados configurados no `.env`. A conferência do pagamento continua manual pela equipe. Não marque um Pix como pago sem confirmar o crédito no aplicativo do banco.

## Segurança dos dados

- `.env`, `store-data.json` e dados de tickets não devem ser publicados.
- O atualizador não altera estoque, pedidos, contas Roblox ou preços.
- Históricos e relatórios só refletem eventos registrados pelo bot.
