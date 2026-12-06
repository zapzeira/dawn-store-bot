'use strict';

const MODERATION_ROLE_DEFINITIONS = Object.freeze([
  {
    key: 'modChief',
    name: '🏆 Chefe de Moderação',
    color: 0xB93838,
    responsibility: 'É o responsável máximo pela moderação do servidor. Orienta a equipe, analisa casos graves, revisa decisões e presta contas à liderança principal.'
  },
  {
    key: 'supervisorRecruits',
    name: '🧭 Supervisor dos Recrutas',
    color: 0x8E44AD,
    responsibility: 'Acompanha Recrutas (Vigilante) e Recrutas (Mod), organiza o treinamento, revisa denúncias e decide quando o recruta está pronto para escolher uma trilha.'
  },
  {
    key: 'dedicatedInspector',
    name: '🔎 Inspetor de Membros Dedicados',
    color: 0x117864,
    responsibility: 'É um reconhecimento avançado da trilha de Suporte de Dúvidas. A pessoa continua com Suporte de Dúvidas e também recebe este cargo; ajuda a revisar atendimentos e orientar membros dedicados.'
  },
  {
    key: 'modSenior',
    name: '⭐ Moderador Sênior',
    color: 0xB7950B,
    responsibility: 'É o moderador experiente. Resolve ocorrências comuns com autonomia dentro das regras, orienta moderadores e encaminha situações graves ao Chefe de Moderação.'
  },
  {
    key: 'recruitMod',
    name: '🔰 Recruta (Mod)',
    color: 0xD4AC0D,
    responsibility: 'É a etapa de formação depois de Recruta (Vigilante). Após a etapa de uma semana, escolhe entre seguir para Moderadores (Ticket On) ou Suporte de Dúvidas.'
  }
]);

const PROMOTION_PATH = Object.freeze([
  { from: '🔰 Recruta (Vigilante)', to: '🔰 Recruta (Mod)', minimumDays: 7, note: 'Depois da etapa inicial, o membro escolhe a trilha de suporte ou moderação.' },
  { from: '🔰 Recruta (Mod)', to: '🔨 Moderadores (Ticket On) ou 🎫 Suporte de Dúvidas', minimumDays: null, note: 'Escolha de trilha após avaliação do período de formação.' },
  { from: '🔨 Moderadores (Ticket On)', to: '⭐ Moderador Sênior', minimumDays: 30, note: 'Um mês na função de Moderador.' },
  { from: '⭐ Moderador Sênior', to: '🏆 Chefe de Moderação', minimumDays: 37, note: 'Um mês e uma semana como Moderador Sênior.' },
  { from: '🎫 Suporte de Dúvidas', to: '🔎 Inspetor de Membros Dedicados', minimumDays: null, note: 'Reconhecimento por dedicação; mantém os dois cargos simultaneamente.' }
]);

const HIERARCHY_GROUPS = Object.freeze([
  { key: 'developer', label: '💻 Dev Geral' },
  { key: 'dawn', label: '🥇 Supervisor (Dawn)' },
  { key: 'head', label: '🥈 Supervisor (Head)' },
  { key: 'coordinatorGeneral', label: '🎁 Coordenador Geral' },
  { key: 'supportGeneral', label: '🎯 Suporte Geral' },
  { key: 'coordinatorSupervisors', label: '⚖️ Coordenador de Supervisores' },
  { key: 'admin', label: '🥉 Supervisor (Admin)' },
  { key: 'supervisors', label: '🏅 Supervisores (Ticket On)' },
  ...MODERATION_ROLE_DEFINITIONS.slice(0, 2).map(role => ({ key: role.key, label: role.name })),
  { key: 'dedicatedInspector', label: '🔎 Inspetor de Membros Dedicados' },
  { key: 'modSenior', label: '⭐ Moderador Sênior' },
  { key: 'moderators', label: '🔨 Moderadores (Ticket On)' },
  { key: 'support', label: '🎫 Suporte de Dúvidas' },
  { key: 'recruitMod', label: '🔰 Recruta (Mod)' },
  { key: 'recruit', label: '🔰 Recruta (Vigilante)' },
  { key: 'team', label: '🛡️ Equipe Staff' }
]);

const STAFF_MANUAL_SECTIONS = Object.freeze([
  {
    title: '🌅 DAWN STORE | MANUAL OFICIAL DA STAFF',
    description:
      'Este manual define responsabilidades, trilhas e limites de cada função. A hierarquia mostra os cargos e a quantidade de membros, sem nomes individuais e sem exibir o cargo pessoal de proprietário. DAWN STORE e Loritta são bots e não entram na hierarquia humana.\n\n' +
      '**Regra geral:** trate todos com respeito, preserve dados e provas, não peça senhas ou códigos, registre decisões importantes e encaminhe situações fora da sua autoridade. Não aplique punições com base apenas em boatos. Em caso de dúvida, peça revisão.'
  },
  {
    title: '🏅 COORDENAÇÃO E LIDERANÇA',
    description:
      '**🥇 Supervisor (Dawn):** topo da liderança de supervisão; define prioridades gerais, arbitra conflitos entre áreas e acompanha resultados.\n\n' +
      '**🥈 Supervisor (Head):** coordena as lideranças, acompanha processos e recebe escalonamentos de várias áreas.\n\n' +
      '**🎁 Coordenador Geral:** integra as áreas, acompanha os coordenadores e ajuda a manter os processos do servidor alinhados.\n\n' +
      '**🎯 Suporte Geral:** coordena a área de atendimento, assume casos escalados, acompanha prioridade e SLA e revisa situações complexas.\n\n' +
      '**⚖️ Coordenador de Supervisores:** acompanha os supervisores, distribui responsabilidades e garante que os responsáveis das áreas cumpram seus processos.\n\n' +
      '**🥉 Supervisor (Admin):** administra a operação da loja e do bot: canais, inventário, preços, cupons, relatórios e configurações.\n\n' +
      '**🏅 Supervisores (Ticket On):** lideram pedidos e trocas, acompanham a fila, orientam os atendentes e resolvem problemas da operação de tickets.'
  },
  {
    title: '🛡️ TRILHA DE MODERAÇÃO',
    description:
      '**🏆 Chefe de Moderação:** lidera a moderação; revisa ocorrências graves, orienta a equipe e garante decisões coerentes. É um Moderador Sênior com responsabilidade de liderança.\n\n' +
      '**🧭 Supervisor dos Recrutas:** cuida especificamente dos Recrutas (Vigilante) e Recrutas (Mod), orienta o treinamento, recebe denúncias e avalia a prontidão para a escolha de trilha.\n\n' +
      '**⭐ Moderador Sênior:** referência da moderação cotidiana; orienta Moderadores e encaminha casos graves ao Chefe.\n\n' +
      '**🔨 Moderadores (Ticket On):** fazem a moderação da comunidade e o trabalho designado nessa trilha. Não confundir com o cargo de atendimento de vendas, salvo quando o membro também receber esse outro cargo.\n\n' +
      '**🔰 Recruta (Mod):** etapa de formação após Recruta (Vigilante). Depois de uma semana, o membro pode escolher entre a trilha de Moderadores ou Suporte de Dúvidas.\n\n' +
      '**🔰 Recruta (Vigilante):** nível inicial; observa o servidor, aprende as regras e faz denúncias aos Moderadores. Não atende clientes como Suporte de Dúvidas, não decide punições e não altera dados da loja.'
  },
  {
    title: '🎫 TRILHA DE SUPORTE',
    description:
      '**🎫 Suporte de Dúvidas:** primeiro atendimento ao cliente. Responde perguntas comuns sobre compras, pagamentos, pedidos e funcionamento; assume a fila de dúvidas e encaminha casos complexos ao Suporte Geral.\n\n' +
      '**🔎 Inspetor de Membros Dedicados:** é o próximo reconhecimento para membros dedicados do Suporte de Dúvidas. A pessoa pode e deve manter os dois cargos ao mesmo tempo: Suporte de Dúvidas + Inspetor de Membros Dedicados. Ajuda a revisar atendimentos e a orientar a equipe.\n\n' +
      '**🎯 Suporte Geral:** recebe casos encaminhados, mantém a continuidade dos atendimentos e usa as ferramentas avançadas de fila, prioridade, notas internas e SLA.\n\n' +
      '**Importante:** o Inspetor de Membros Dedicados não substitui nem remove o cargo Suporte de Dúvidas.'
  },
  {
    title: '💻 FUNÇÕES ESPECIALIZADAS E APOIO',
    description:
      '**💻 Dev Geral:** cuida de código, integrações, manutenção e funcionamento técnico. O cargo não concede automaticamente autoridade sobre clientes, vendas, equipe ou punições.\n\n' +
      '**🛡️ Equipe Staff:** função de apoio geral, sem autoridade superior automática.\n\n' +
      '**Bots:** DAWN STORE e Loritta são contas automatizadas e não fazem parte da hierarquia de cargos humanos.'
  },
  {
    title: '⏳ PRAZOS E CAMINHOS DE EVOLUÇÃO',
    description: PROMOTION_PATH.map((step, index) =>
      '**' + (index + 1) + '. ' + step.from + ' → ' + step.to + '**\n' +
      (step.minimumDays === null ? 'Prazo: definido por avaliação da liderança. ' : 'Prazo mínimo de referência: **' + step.minimumDays + ' dias**. ') +
      step.note
    ).join('\n\n') +
      '\n\n**Os prazos são critérios de elegibilidade, não promoção automática.** A liderança confere atividade, conduta, qualidade e necessidade da equipe antes de alterar o cargo. Não se deve contar o período de forma retroativa sem registro confiável.'
  },
  {
    title: '📌 REGRAS DE CONDUTA E ESCALONAMENTO',
    description:
      '1. Recruta (Vigilante) registra e encaminha denúncias aos Moderadores.\n' +
      '2. Recruta (Mod) aprende procedimentos com o Supervisor dos Recrutas e escolhe uma das duas trilhas.\n' +
      '3. Moderadores encaminham casos complexos ao Moderador Sênior ou Chefe de Moderação.\n' +
      '4. Suporte de Dúvidas encaminha casos sensíveis ao Suporte Geral; Inspetores apoiam a revisão e orientação da equipe.\n' +
      '5. Coordenadores e supervisores resolvem conflitos de prioridade e encaminham decisões que ultrapassem sua autoridade.\n\n' +
      'Não exponha prints privados em canais públicos. Não apague provas para esconder erros. Registre contexto e peça revisão quando necessário.'
  }
]);
const STAFF_COMMAND_GROUPS = Object.freeze([
  {
    title: '🧭 GESTÃO DA EQUIPE E DA HIERARQUIA',
    access: 'Liderança principal, Coordenadores, Chefe de Moderação e Supervisor dos Recrutas, cada um limitado a membros e trilhas abaixo do próprio nível.',
    commands: ['hierarquia', 'staff-painel', 'staff-promover', 'staff-rebaixar', 'staff-demitir', 'staff-trilha', 'manual-staff']
  },
  {
    title: '🏗️ CRIAÇÃO DOS CINCO CARGOS NOVOS',
    access: 'Supervisor Admin e cargos de autoridade acima dele.',
    commands: ['staff-cargos-configurar']
  },
  {
    title: '🛒 PEDIDOS E TROCAS',
    access: 'Supervisores (Ticket On), Moderadores (Ticket On) e liderança; a disponibilidade depende de atribuição do pedido e de permissões específicas.',
    commands: ['estoque', 'pedidos', 'fila', 'chave-pix', 'fechar-ticket']
  },
  {
    title: '📦 ADMINISTRAÇÃO DA LOJA',
    access: 'Top 3 e Supervisores (Ticket On).',
    commands: [
      'estoque-adicionar', 'estoque-remover', 'preco-definir', 'estoque-limite-baixo',
      'historico-estoque', 'historico-precos', 'fidelidade-creditar',
      'cupom-criar', 'cupom-desativar', 'ranking-vendas', 'relatorio'
    ]
  },
  {
    title: '⚙️ CONFIGURAÇÃO, CANAIS E AUDITORIA',
    access: 'Top 3 e Supervisores (Ticket On), conforme a verificação de cada comando.',
    commands: [
      'ticket-painel', 'ticket-formulario', 'publicar-regras', 'configurar-logs',
      'configurar-desempenho', 'configurar-funcionamento', 'configurar-entregas',
      'status-canais', 'configurar-comunidade', 'configurar-estoque-novo',
      'configurar-duvidas', 'duvidas-painel'
    ]
  },
  {
    title: '🎫 SUPORTE DE DÚVIDAS E SUPORTE GERAL',
    access: 'Suporte de Dúvidas e Inspetor de Membros Dedicados trabalham na fila de dúvidas; Suporte Geral e Coordenadores autorizados acessam a fila escalada e os controles avançados.',
    commands: [
      'suporte-assumir', 'suporte-escalar', 'suporte-resolver', 'suporte-reabrir',
      'suporte-fila', 'suporte-etiqueta', 'suporte-historico', 'suporte-transferir',
      'suporte-nota', 'suporte-notas', 'suporte-prioridade', 'suporte-status',
      'suporte-sla', 'suporte-pedir-geral', 'suporte-solicitacoes',
      'suporte-aprovar-geral', 'suporte-recusar-geral'
    ]
  },
  {
    title: '🔐 EVIDÊNCIAS E AUDITORIA DE TICKETS',
    access: 'Equipe autorizada de vendas para tickets de compra/troca e equipe autorizada de suporte para tickets de dúvida; o conteúdo é disponibilizado em resposta privada.',
    commands: ['evidencia-ticket']
  },
  {
    title: '📊 RELATÓRIOS E INDICADORES',
    access: 'Consulta liberada a todos os membros pelo comportamento atual do bot; estes comandos não alteram dados.',
    commands: ['auditoria', 'desempenho', 'registro-geral', 'historico-precos', 'cupons']
  },
  {
    title: '🎨 AJUSTES ESPECIAIS DE LOJA',
    access: 'Supervisor Admin e cargos acima.',
    commands: ['tema-loja']
  },
  {
    title: '🎉 COMUNIDADE E EVENTOS',
    access: 'Criação e encerramento de eventos e sorteios: Top 3 e Supervisores (Ticket On). Sugestões podem ser enviadas por qualquer membro.',
    commands: ['sorteio-criar', 'sorteio-encerrar', 'evento-criar', 'evento-encerrar', 'sugestao']
  },
  {
    title: '👥 COMANDOS DISPONÍVEIS AOS MEMBROS / CLIENTES',
    access: 'Comandos públicos de consulta e autoatendimento; não concedem cargo nem autoridade de staff.',
    commands: [
      'ping', 'loja', 'status-loja', 'fidelidade', 'favorito-adicionar',
      'favorito-remover', 'favoritos', 'buscar-fruta', 'meus-pedidos', 'alerta-preco',
      'alertas-remover', 'meus-alertas', 'votar-reposicao', 'demanda-reposicao',
      'duvidas', 'cupom-aplicar'
    ]
  }
]);

function buildStaffManualSections(commandDefinitions = []) {
  const byName = new Map(commandDefinitions.map(command => [command.name, command.description]));
  return [
    ...STAFF_MANUAL_SECTIONS.map(section => ({ ...section })),
    ...STAFF_COMMAND_GROUPS.map(group => {
      const lines = group.commands.map(name => {
        const description = byName.get(name) || 'Comando de equipe.';
        return '**/' + name + '** — ' + description;
      });
      return {
        title: group.title,
        description: '**Quem usa:** ' + group.access + '\n\n' + lines.join('\n')
      };
    })
  ];
}

module.exports = {
  MODERATION_ROLE_DEFINITIONS,
  PROMOTION_PATH,
  HIERARCHY_GROUPS,
  STAFF_COMMAND_GROUPS,
  STAFF_MANUAL_SECTIONS,
  buildStaffManualSections
};
