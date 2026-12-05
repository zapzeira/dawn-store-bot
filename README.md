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

Os canais de funcionamento e entregas são privados e têm permissões diferentes. O canal de funcionamento libera a STAFF oficial completa; o canal de entregas libera somente **Moderadores, Supervisores (SPV comum) e Recrutas**, além do dono do servidor e do próprio bot. Ao configurar ou reiniciar, o bot reaplica essas permissões.

- Execute `/configurar-funcionamento` escolhendo `🎅・funcionamento`. Registra somente **novo pedido**, **amizade confirmada**, **Pix conferido** e **pedido cancelado**.
- Execute `/configurar-entregas` escolhendo `🛷・entregas`. Registra somente pedidos cuja troca foi confirmada como concluída, mostrando pedido, cliente, fruta e funcionário responsável.
- O comando `/configurar-desempenho` continua como atalho para o canal de funcionamento.
- Use `/configurar-logs` para definir outro canal privado de logs internos.
- Execute `/status-canais` para conferir quais canais estão configurados.

Esses canais internos não recebem transcrições de tickets e não são visíveis para clientes.

## Evidências criptografadas dos tickets

O bot pode registrar mensagens de tickets de venda para auditoria da STAFF. O conteúdo é criptografado em repouso com AES-256-GCM e cada evento é encadeado com HMAC-SHA-256 para detectar alterações no arquivo.

### Ativação
1. Gere uma chave de 32 bytes no terminal: `openssl rand -hex 32`.
2. Coloque o resultado na variável `TICKET_EVIDENCE_KEY` do arquivo `.env` (ou nos segredos de ambiente do Codespaces).
3. Nunca compartilhe essa chave nem a envie ao GitHub. Faça uma cópia segura dela: sem a chave, os registros antigos não poderão ser descriptografados.
4. Atualize e reinicie o bot. O aviso do ticket informa quando a gravação criptografada está ativa.
5. No Developer Portal, confirme **Bot → Privileged Gateway Intents → Message Content Intent**. O código já solicita essa intenção; sem a autorização do Discord, o conteúdo das mensagens pode chegar vazio.
6. Faça backup de `ticket-evidence.jsonl` e da chave em locais seguros e separados. Não perca a chave: os registros antigos não poderão ser abertos com uma chave nova.

A criptografia é **em repouso no arquivo local do bot**; não transforma as mensagens do Discord em conversas com criptografia ponta a ponta. O cliente e a equipe continuam vendo as mensagens normalmente dentro do ticket.

### Uso pela STAFF
Use `/evidencia-ticket pedido:ID_DO_PEDIDO`. O bot valida a cadeia criptográfica e entrega o arquivo de histórico somente ao funcionário que executou o comando, em uma resposta privada.

O registro cobre mensagens de texto e mensagens do bot nos tickets de venda, além de versões editadas e eventos de exclusão observados depois da ativação. Registra nome, tipo, tamanho e URL dos anexos; não copia o conteúdo binário dos arquivos. Mensagens enviadas enquanto o bot estiver offline e respostas efêmeras do Discord não podem ser capturadas. O Discord também não informa ao bot quem executou a exclusão de uma mensagem.

O histórico é uma trilha técnica de auditoria, não uma certificação jurídica nem uma prova de identidade civil. Informe os clientes no próprio ticket que as mensagens são registradas para segurança e auditoria.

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
