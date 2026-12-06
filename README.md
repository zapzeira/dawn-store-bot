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

## Central de dúvidas e trilha de suporte

O canal público **🎄・dúvidas** funciona como entrada da central: o cliente consulta o painel e abre um ticket privado com formulário. Não é uma conversa pública de suporte. A categoria **💬 | SUPORTE** mantém os tickets separados dos pedidos de compra.

### Trilhas e hierarquia atualizadas

A hierarquia publicada exibe os três cargos de supervisão principais e as funções da equipe, sem nomes individuais e sem exibir o cargo pessoal de proprietário. Os bots DAWN STORE e Loritta não aparecem como cargos humanos.

A trilha de moderação, abaixo de **Supervisores (Ticket On)** e acima de **Moderadores (Ticket On)**, passa a ter cinco níveis:

1. **🏆 Chefe de Moderação** — lidera a área, define prioridades e revisa decisões graves.
2. **🛡️ Supervisor de Moderação** — acompanha a equipe e revisa ocorrências.
3. **⚖️ Coordenador de Moderação** — organiza escalas, tarefas e pendências.
4. **🔎 Inspetor de Moderação** — confere evidências, reincidências e consistência das decisões.
5. **⭐ Moderador Sênior** — atua nos casos cotidianos e orienta os moderadores novos.

**Moderadores (Ticket On)** continuam focados nos tickets de pedidos e trocas; não são a mesma equipe dos novos cargos de moderação do servidor. **Recruta (Vigilante)** observa, aprende e encaminha ocorrências, sem decidir punições sozinho.

**Suporte** continua sendo uma trilha independente: **Suporte de Dúvidas → Suporte Geral**. A equipe de suporte não é promovida automaticamente para Moderador. A liderança escolhe a função com `/staff-trilha`; a mudança para Suporte Geral exige solicitação voluntária por `/suporte-pedir-geral` e decisão da liderança. A equipe de Suporte de Dúvidas não vê tickets já escalados para Suporte Geral; a equipe geral e a liderança têm acesso.

**Dev Geral** é uma função técnica independente e não recebe autoridade administrativa automaticamente.

### Criar cargos e publicar o manual

1. Atualize e reinicie o bot.
2. Confira se o bot tem **Gerenciar Cargos** e se o cargo do bot está acima de **Supervisores (Ticket On)**.
3. Execute `/staff-cargos-configurar`. O bot cria os cinco cargos, posiciona-os abaixo de Supervisores (Ticket On) e acima de Moderadores (Ticket On), e não concede permissões de administrador, banimento ou silenciamento automaticamente.
4. Crie o canal privado para a equipe e execute `/manual-staff canal:#NOME-DO-CANAL`. O bot aplica as permissões privadas aos cargos oficiais e publica o manual em páginas, com responsabilidades e comandos.
5. Para atribuir um desses cargos, use `/staff-trilha`. Chefe e Supervisor de Moderação só podem administrar membros abaixo do próprio nível; a trilha de suporte continua reservada à liderança principal.

Os cinco cargos novos são uma estrutura de hierarquia. O bot ainda não tem comandos próprios de banimento ou silenciamento; as permissões nativas do Discord devem ser liberadas manualmente, no nível adequado, depois da criação.

### Ativação no Discord

1. Atualize o repositório e reinicie o bot.
2. Use `/configurar-duvidas canal:#🎄・dúvidas` para definir o canal público e deixá-lo somente leitura.
3. Use `/duvidas-painel` para publicar o painel com o botão **Abrir ticket de dúvida**. Se preferir, passe o canal no comando.
4. Confirme que o bot tem **Gerenciar Canais**, **Ver Canal**, **Enviar Mensagens**, **Inserir Links** e **Gerenciar Cargos**; o cargo do bot deve ficar acima de Suporte de Dúvidas e Suporte Geral.

### Comandos novos

| Comando | Função |
|---|---|
| `/staff-cargos-configurar` | Cria e organiza os cinco cargos de moderação sem conceder permissões elevadas automaticamente |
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
