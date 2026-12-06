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

O comando `/loja` continua disponível para consultar o catálogo individualmente. O painel inclui um banner visual da loja e o botão **Puxar uma resenha**, que sorteia perguntas e desafios leves para movimentar o chat sem adicionar mais comandos de barra.

## Carrinho de até quatro frutas

1. O cliente escolhe a primeira fruta no catálogo.
2. O carrinho apresenta os botões **Pegar mais uma fruta** e **Ir para pagamento**.
3. Ao escolher adicionar outra, o cliente escolhe a categoria e depois a fruta em um menu suspenso.
4. O carrinho aceita até **quatro frutas diferentes** por pedido. O total é calculado com os preços atuais e o desconto de fidelidade.
5. Ao clicar em **Ir para pagamento**, o bot confere o estoque de todas as frutas, reserva as unidades e cria um único ticket com o pedido completo. A equipe envia a cobrança Pix dentro do ticket.

O carrinho é individual e temporário; uma sessão abandonada expira após 15 minutos. Combos promocionais continuam com seus preços próprios.

## Canais internos da STAFF

Os canais de funcionamento e entregas são privados e têm permissões diferentes. O canal de funcionamento libera a STAFF oficial; o canal de entregas libera **Moderador Sênior, Coordenadores e Supervisores** autorizados, além do dono do servidor e do próprio bot. **Moderadores (Punidores)** não recebem acesso aos tickets de compra/troca nem ao canal de entregas. Ao configurar ou reiniciar, o bot reaplica essas permissões.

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

O painel público já usa o banner visual incluído em `assets/dawn-store-banner.jpg`. Também é possível substituir o banner configurando:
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

## Central de dúvidas e trilha de suporte

O canal público **🎄・dúvidas** funciona como entrada da central: o cliente consulta o painel e abre um ticket privado com formulário. Não é uma conversa pública de suporte. A categoria **💬 | SUPORTE** mantém os tickets separados dos pedidos de compra.

### Estrutura atual da STAFF

A hierarquia publicada mostra cargos e quantidade de membros, sem nomes individuais, sem o cargo pessoal do proprietário e sem incluir os bots DAWN STORE e Loritta.

**Direção e coordenação**
- **🥇 Supervisor (Dawn):** Diretor; principal autoridade e decisão final.
- **🥈 Supervisor (Head):** Subdiretor e braço direito do Diretor.
- **🎁 Coordenador Geral:** coordena toda a STAFF e integra as áreas.
- **⚖️ Coordenador de Supervisores:** organiza e acompanha os supervisores.
- **🥉 Supervisor (Admin):** administra loja, bot, inventário, preços e configurações.
- **🏅 Supervisores (Ticket On):** visualizam os tickets de compra/troca e devem priorizar os que ainda não receberam primeira resposta. A abertura de pedido notifica supervisores e coordenadores.
- **🎯 Suporte Geral:** lidera o atendimento de dúvidas escaladas e casos complexos.

**Moderação e atendimento**
- **🔨 Moderadores (Punidores):** função exclusiva de disciplina. Recebem timeout, expulsão e gerenciamento de mensagens; não veem tickets de compra/troca. Não recebem Administrador, Gerenciar Cargos ou banimento automaticamente.
- **⭐ Moderador Sênior:** tem acesso aos tickets de compra/troca e ajuda a atender clientes.
- **🏆 Chefe de Moderação:** acompanha a dedicação e o desempenho dos Moderadores Sêniores e orienta a equipe de punição.
- **🧭 Supervisor dos Recrutas:** acompanha Recruta (Vigilante) e Recruta (Mod), treina e orienta a escolha de trilha.
- **🎫 Suporte de Dúvidas:** faz o primeiro atendimento nos tickets privados de dúvidas.
- **🔎 Inspetor de Membros Dedicados:** é acumulável com Suporte de Dúvidas. O membro mantém os dois cargos e ganha acesso de leitura ao canal **análise-formulários**.
- **🔰 Recruta (Vigilante):** observa e encaminha denúncias aos Moderadores (Punidores); não aplica punições nem atende dúvidas de clientes.
- **🔰 Recruta (Mod):** após a etapa de uma semana, escolhe entre a trilha de Moderadores (Punidores) ou Suporte de Dúvidas.
- **💻 Dev Geral:** função técnica de confiança para quem mantém bots, código e integrações. Não é uma promoção comum.

**Prazos de evolução de referência**
- Recruta (Vigilante) → Recruta (Mod): **7 dias**.
- Moderadores (Punidores) → Moderador Sênior: **30 dias**.
- Moderador Sênior → Chefe de Moderação: **37 dias** (um mês e uma semana).
- Suporte de Dúvidas → Inspetor de Membros Dedicados: por avaliação; acumula com Suporte de Dúvidas.

Os prazos são critérios mínimos de avaliação, não promoções automáticas. A liderança deve considerar atividade, conduta, qualidade e necessidade da equipe.

**Acesso aos canais**
- Tickets de compra/troca: Moderador Sênior, Coordenadores e Supervisores autorizados.
- Análise de formulários: Supervisores, Coordenadores, Supervisor dos Recrutas e Inspetor de Membros Dedicados podem visualizar. A liderança principal mantém permissão completa; os cargos de revisão recebem acesso de leitura.
- Tickets de dúvidas: Suporte de Dúvidas e Inspetor de Membros Dedicados veem a fila inicial; Suporte Geral e liderança recebem casos escalados.

### Configurar cargos, permissões e manual

1. Atualize e reinicie o bot.
2. Confira se ele tem **Gerenciar Cargos** e **Gerenciar Canais**; o cargo do bot deve ficar acima dos cargos que serão alterados.
3. Execute `/staff-permissoes-configurar` uma vez. O bot configura os poderes de **Moderadores (Punidores)**, atualiza permissões dos tickets abertos e da categoria de pedidos, protege o canal de entregas e libera leitura de análise-formulários para supervisores e Inspetor.
4. Para criar algum dos cargos da hierarquia que ainda esteja faltando, use `/staff-cargos-configurar`. O bot preserva a ordem que você organizou manualmente e não concede poderes administrativos automaticamente.
5. Crie o canal privado do manual e execute `/manual-staff canal:#NOME-DO-CANAL`. O bot aplica as permissões da equipe e publica responsabilidades e comandos.
6. A liderança usa `/staff-trilha` para mover membros entre as funções. Inspetor de Membros Dedicados é a exceção acumulável: a pessoa continua com Suporte de Dúvidas.

### Ativação no Discord

1. Atualize o repositório e reinicie o bot.
2. Use `/configurar-duvidas canal:#🎄・dúvidas` para definir o canal público e deixá-lo somente leitura.
3. Use `/duvidas-painel` para publicar o painel com o botão **Abrir ticket de dúvida**. Se preferir, passe o canal no comando.
4. Confirme que o bot tem **Gerenciar Canais**, **Ver Canal**, **Enviar Mensagens**, **Inserir Links** e **Gerenciar Cargos**; o cargo do bot deve ficar acima de Suporte de Dúvidas e Suporte Geral.

### Comandos novos

| Comando | Função |
|---|---|
| `/staff-cargos-configurar` | Confere e cria cargos da hierarquia que estiverem faltando, preservando sua ordem atual |
| `/staff-permissoes-configurar` | Atualiza permissões de punidores, tickets, entregas e análise de formulários |
| `/manual-staff` | Publica o manual completo em um canal privado da equipe |
| `/staff-trilha` | Define uma função de moderação ou suporte, respeitando os níveis de autoridade |
| `/configurar-duvidas` | Define e protege o canal público |
| `/duvidas-painel` | Publica ou atualiza o painel |
| `/staff-trilha` | Define a trilha de cada funcionário |
| `/suporte-assumir` | Assume o atendimento atual |
| `/suporte-escalar` | Encaminha um caso ao Suporte Geral |
| `/suporte-resolver` | Resolve o atendimento e bloqueia novas mensagens do cliente |
| `/suporte-reabrir` | Reabre um atendimento resolvido |
| `/suporte-nota` | Salva uma nota interna que não aparece ao cliente |
| `/suporte-prioridade` | Define prioridade normal, alta ou urgente |
| `/suporte-fila` | Consulta a fila permitida ao cargo |
| `/suporte-status` | Mostra indicadores gerais ao Suporte Geral e liderança |
| `/suporte-etiqueta` | Classifica o ticket com uma etiqueta curta |
| `/suporte-historico` | Exibe as últimas ações do ticket |
| `/suporte-pedir-geral` | Permite que alguém do Suporte de Dúvidas peça voluntariamente a mudança |
| `/suporte-solicitacoes` | Lista pedidos pendentes para a equipe geral/liderança |
| `/suporte-aprovar-geral` | Aprova a mudança voluntária para Suporte Geral |
| `/suporte-recusar-geral` | Registra a recusa de uma solicitação, mantendo a pessoa na trilha atual |
| `/evidencia-ticket` | Exporta a conversa validada, também para tickets de dúvidas |

Os tickets possuem protocolo, assunto, descrição, usuário Roblox opcional, responsável, prioridade, fila, status, etiquetas, histórico de ações, transferência entre atendentes e notas privadas. O cliente só pode manter um ticket de suporte aberto por vez. O SLA padrão é de 60 minutos e pode ser alterado por `/suporte-sla`; a fila sinaliza atendimentos vencidos. Ao resolver, o cliente pode avaliar o atendimento de 1 a 5 estrelas, e a média entra nos indicadores. O encerramento não apaga o histórico do banco; o botão permite reabrir o atendimento. A equipe de suporte também aparece no ranking de desempenho: atendimentos assumidos, resolvidos, encaminhados e reabertos entram nos indicadores.

As notas internas ficam no banco de dados local e não são enviadas para o canal do cliente. O sistema mantém o histórico de ações e registra o texto das mensagens no arquivo criptografado de evidências, quando `TICKET_EVIDENCE_KEY` está configurada. A criptografia em repouso e suas limitações estão descritas na seção **Evidências criptografadas dos tickets**.

### Validação automática

O GitHub Actions executa `npm run check` e `npm test` em cada push para `main` e em pull requests. O workflow usa Node.js 22; ele valida sintaxe e executa os testes automatizados dos módulos sem precisar do token do Discord.
