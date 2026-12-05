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

## Canais de funcionamento e entregas

Configure os dois canais no Discord (os comandos deixam os canais públicos e somente leitura):

- Execute `/configurar-funcionamento` escolhendo o canal `#funcionamento`. Ele registra somente **novo pedido**, **amizade confirmada**, **Pix conferido** e **pedido cancelado**.
- Execute `/configurar-entregas` escolhendo o canal `#entregas`. Ele registra somente quando a equipe confirma que a troca foi concluída, mostrando o pedido, o cliente, a fruta e o responsável com o cargo.
- O comando antigo `/configurar-desempenho` continua como atalho para configurar o canal de funcionamento.
- Use `/configurar-logs` apenas para um canal interno e privado da equipe.

Esses canais não recebem transcrições de tickets.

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
