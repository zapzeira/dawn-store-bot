'use strict';

const MODERATION_ROLE_DEFINITIONS = Object.freeze([
  {
    key: 'modChief',
    name: '🏆 Chefe de Moderação',
    color: 0xB93838,
    responsibility: 'Comanda a área de moderação, define prioridades, valida decisões graves, orienta a supervisão e presta contas à liderança principal.'
  },
  {
    key: 'modSupervisor',
    name: '🛡️ Supervisor de Moderação',
    color: 0x8E44AD,
    responsibility: 'Acompanha a equipe diariamente, revisa ocorrências, orienta coordenadores e supervisiona a aplicação consistente das regras.'
  },
  {
    key: 'modCoordinator',
    name: '⚖️ Coordenador de Moderação',
    color: 0x2874A6,
    responsibility: 'Organiza escalas e tarefas, acompanha pendências, distribui casos e garante que os moderadores sigam os procedimentos.'
  },
  {
    key: 'modInspector',
    name: '🔎 Inspetor de Moderação',
    color: 0x117864,
    responsibility: 'Confere denúncias e evidências, revisa a qualidade das decisões, identifica reincidências e encaminha casos duvidosos à coordenação.'
  },
  {
    key: 'modSenior',
    name: '⭐ Moderador Sênior',
    color: 0xB7950B,
    responsibility: 'Atua nos casos cotidianos com experiência, ajuda moderadores novos e encaminha infrações graves ou situações sensíveis à supervisão.'
  }
]);

const HIERARCHY_GROUPS = Object.freeze([
  { key: 'dawn', label: '🥇 Supervisor (Dawn)' },
  { key: 'head', label: '🥈 Supervisor (Head)' },
  { key: 'admin', label: '🥉 Supervisor (Admin)' },
  { key: 'supportGeneral', label: '🎯 Suporte Geral' },
  { key: 'supervisors', label: '🏅 Supervisores (Ticket On)' },
  ...MODERATION_ROLE_DEFINITIONS.map(role => ({ key: role.key, label: role.name })),
  { key: 'moderators', label: '🔨 Moderadores (Ticket On)' },
  { key: 'support', label: '🎫 Suporte de Dúvidas' },
  { key: 'recruit', label: '🔰 Recruta (Vigilante)' },
  { key: 'developer', label: '💻 Dev Geral' }
]);

const STAFF_MANUAL_SECTIONS = Object.freeze([
  {
    title: '🌅 DAWN STORE | MANUAL OFICIAL DA STAFF',
    description:
      'Este manual define responsabilidades e limites de cada função. A hierarquia publicada mostra somente cargos e funções: não exibe nomes de membros nem o cargo pessoal de proprietário. DAWN STORE e Loritta são bots e não entram na hierarquia humana.\n\n' +
      '**Regra geral:** trate clientes com respeito, não compartilhe informações privadas, não peça senhas ou códigos, registre decisões importantes e encaminhe situações fora da sua autoridade. Nunca aplique punições com base apenas em boatos. Preserve provas e permita revisão por alguém acima.'
  },
  {
    title: '🏅 LIDERANÇA PRINCIPAL E OPERAÇÃO',
    description:
      '**🥇 Supervisor (Dawn):** liderança estratégica; define prioridades gerais, arbitra conflitos entre áreas e acompanha os resultados.\n\n' +
      '**🥈 Supervisor (Head):** coordena os responsáveis das áreas, verifica se os processos estão sendo cumpridos e recebe escalonamentos.\n\n' +
      '**🥉 Supervisor (Admin):** cuida da administração operacional do bot e da loja: configurações, canais, inventário, preços, cupons, relatórios e auditoria.\n\n' +
      '**🏅 Supervisores (Ticket On):** lideram a operação de pedidos e trocas, acompanham a fila, orientam os atendentes e resolvem problemas de atendimento. No código atual, este cargo também integra o grupo de supervisão autorizado a executar comandos administrativos da loja.'
  },
  {
    title: '🛡️ OS CINCO NOVOS NÍVEIS DE MODERAÇÃO',
    description: MODERATION_ROLE_DEFINITIONS.map((role, index) =>
      '**' + (index + 1) + '. ' + role.name + '**\n' + role.responsibility
    ).join('\n\n') +
      '\n\n**Limite importante:** esses cinco cargos são uma trilha de moderação do servidor, não de vendas nem de suporte ao cliente. Eles serão criados sem permissões administrativas ou de punição automáticas. A liderança deve liberar somente as permissões do Discord necessárias para cada nível.'
  },
  {
    title: '🔨 ATENDIMENTO, RECRUTAMENTO E ÁREAS ESPECIALIZADAS',
    description:
      '**🔨 Moderadores (Ticket On):** cuidam dos tickets de pedidos e trocas, acompanham clientes, conferem etapas e seguem o processo de entrega. Não são a mesma coisa que os novos cargos de moderação do servidor.\n\n' +
      '**🔰 Recruta (Vigilante):** observa, aprende os procedimentos, registra contexto e comunica ocorrências à supervisão. Não decide punições sozinho e não altera estoque ou preços.\n\n' +
      '**🎯 Suporte Geral:** assume casos escalados, coordena a fila de dúvidas, trata situações complexas, controla prioridades e SLA e mantém notas internas.\n\n' +
      '**🎫 Suporte de Dúvidas:** primeiro atendimento ao cliente; responde dúvidas comuns, assume tickets da fila de dúvidas e escala casos que exigem decisão superior.\n\n' +
      '**💻 Dev Geral:** mantém código, integrações e funcionamento técnico. O cargo não concede automaticamente autoridade sobre clientes, equipe, vendas ou punições.'
  },
  {
    title: '📌 PADRÃO DE CONDUTA E ESCALONAMENTO',
    description:
      '1. Recrutas observam e reportam ao Moderador Sênior ou à supervisão.\n' +
      '2. Moderadores Sêniores encaminham ocorrências complexas ao Inspetor ou Coordenador.\n' +
      '3. Inspetores revisam evidências e encaminham divergências ao Coordenador.\n' +
      '4. Coordenadores acionam o Supervisor de Moderação.\n' +
      '5. O Supervisor de Moderação leva casos graves ao Chefe de Moderação.\n' +
      '6. Decisões que afetem a loja, pagamentos, cargos de liderança ou segurança geral são encaminhadas aos Supervisores principais.\n\n' +
      'Não apague provas para esconder um erro. Não exponha prints privados em canais públicos. Em caso de dúvida, registre o contexto e peça revisão antes de agir.'
  }
]);

const STAFF_COMMAND_GROUPS = Object.freeze([
  {
    title: '🧭 GESTÃO DA EQUIPE E DA HIERARQUIA',
    access: 'Top 3 e Supervisores (Ticket On); Chefe e Supervisor de Moderação podem administrar apenas membros abaixo do próprio nível.',
    commands: ['hierarquia', 'staff-painel', 'staff-promover', 'staff-rebaixar', 'staff-demitir', 'staff-trilha', 'manual-staff']
  },
  {
    title: '🏗️ CRIAÇÃO DOS CINCO CARGOS NOVOS',
    access: 'Somente Supervisor Admin e cargos acima.',
    commands: ['staff-cargos-configurar']
  },
  {
    title: '🛒 PEDIDOS E TROCAS',
    access: 'Supervisores (Ticket On), Moderadores (Ticket On) e liderança, conforme a atribuição do ticket.',
    commands: ['estoque', 'pedidos', 'fila', 'chave-pix', 'fechar-ticket', 'evidencia-ticket']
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
    access: 'Suporte de Dúvidas usa a fila básica; Suporte Geral e liderança têm os controles avançados indicados pelo bot.',
    commands: [
      'suporte-assumir', 'suporte-escalar', 'suporte-resolver', 'suporte-reabrir',
      'suporte-fila', 'suporte-etiqueta', 'suporte-historico', 'suporte-transferir',
      'suporte-nota', 'suporte-notas', 'suporte-prioridade', 'suporte-status',
      'suporte-sla', 'suporte-pedir-geral', 'suporte-solicitacoes',
      'suporte-aprovar-geral', 'suporte-recusar-geral', 'evidencia-ticket'
    ]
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
      'duvidas', 'historico-precos', 'cupons', 'cupom-aplicar'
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
  HIERARCHY_GROUPS,
  STAFF_COMMAND_GROUPS,
  STAFF_MANUAL_SECTIONS,
  buildStaffManualSections
};
