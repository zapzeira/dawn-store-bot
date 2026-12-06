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
    responsibility: 'É a etapa de formação depois de Recruta (Vigilante). Após a etapa de uma semana, escolhe entre seguir para Moderadores (Punidores) ou Suporte de Dúvidas usando os botões de escolha no fim do Manual Oficial da Staff.'
  }
]);

const PROMOTION_PATH = Object.freeze([
  { from: '🔰 Recruta (Vigilante)', to: '🔰 Recruta (Mod)', minimumDays: 7, note: 'Depois da etapa inicial, o membro escolhe a trilha de suporte ou moderação.' },
  { from: '🔰 Recruta (Mod)', to: '🔨 Moderadores (Punidores) ou 🎫 Suporte de Dúvidas', minimumDays: null, note: 'Escolha de trilha após avaliação do período de formação.' },
  { from: '🔨 Moderadores (Punidores)', to: '⭐ Moderador Sênior', minimumDays: 30, note: 'Um mês na função de Moderador/Punidor; o Moderador Sênior passa a atender tickets.' },
  { from: '⭐ Moderador Sênior', to: '🏆 Chefe de Moderação', minimumDays: 37, note: 'Um mês e uma semana como Moderador Sênior.' },
  { from: '🎫 Suporte de Dúvidas', to: '🔎 Inspetor de Membros Dedicados', minimumDays: null, note: 'Reconhecimento por dedicação; mantém os dois cargos simultaneamente.' }
]);

const HIERARCHY_GROUPS = Object.freeze([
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
  { key: 'moderators', label: '🔨 Moderadores (Punidores)' },
  { key: 'support', label: '🎫 Suporte de Dúvidas' },
  { key: 'recruitMod', label: '🔰 Recruta (Mod)' },
  { key: 'recruit', label: '🔰 Recruta (Vigilante)' },
  { key: 'developer', label: '💻 Dev Geral' },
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
      '**🥇 Supervisor (Dawn):** Diretor da DAWN STORE. É o nível mais alto da liderança do servidor; define o rumo geral, toma as decisões finais e acompanha todas as áreas.\n\n' +
      '**🥈 Supervisor (Head):** Subdiretor e braço direito do Diretor. Coordena as lideranças, acompanha a execução das decisões e substitui/apoia a direção quando necessário.\n\n' +
      '**🎁 Coordenador Geral:** coordena toda a STAFF; acompanha todas as áreas, organiza a comunicação entre equipes e cobra o andamento das responsabilidades.\n\n' +
      '**🎯 Suporte Geral:** lidera o atendimento de dúvidas escaladas, assume casos complexos e acompanha prioridade e SLA.\n\n' +
      '**⚖️ Coordenador de Supervisores:** organiza o trabalho dos supervisores, distribui responsabilidades e acompanha a prioridade dos tickets.\n\n' +
      '**🥉 Supervisor (Admin):** administra a operação da loja e do bot: canais, inventário, preços, cupons, relatórios e configurações.\n\n' +
      '**🏅 Supervisores (Ticket On):** têm acesso aos tickets de compra/troca e devem priorizar o atendimento, assumindo os tickets sem primeira resposta o mais rápido possível. Use o comando /fila para acompanhar a espera e registre a primeira resposta dentro do ticket.'
  },
  {
    title: '🛡️ TRILHA DE MODERAÇÃO',
    description:
      '**🏆 Chefe de Moderação:** lidera a moderação; revisa ocorrências graves, orienta a equipe e garante decisões coerentes. É um Moderador Sênior com responsabilidade de liderança.\n\n' +
      '**🧭 Supervisor dos Recrutas:** cuida especificamente dos Recrutas (Vigilante) e Recrutas (Mod), orienta o treinamento, recebe denúncias e avalia a prontidão para a escolha de trilha.\n\n' +
      '**⭐ Moderador Sênior:** cuida da fila de tickets de compra/troca. Tem acesso aos tickets, acompanha o andamento e ajuda a equipe a responder os clientes. Não recebe permissões de punição automaticamente.\n\n' +
      '**🔨 Moderadores (Punidores):** cuidam da disciplina do servidor. Podem aplicar timeout, expulsão e gerenciamento de mensagens conforme as permissões liberadas; não têm acesso aos tickets de compra/troca por padrão. Casos graves e banimentos devem ser encaminhados à liderança.\n\n' +
      '**🔰 Recruta (Mod):** etapa de formação após Recruta (Vigilante). Depois de uma semana, pode escolher entre seguir na trilha de moderação (Moderadores/Punidores) ou na trilha de atendimento (Suporte de Dúvidas).\n\n' +
      '**🔰 Recruta (Vigilante):** nível inicial; observa o servidor, aprende as regras e encaminha denúncias aos Moderadores (Punidores). Não atende clientes como Suporte de Dúvidas, não decide punições e não altera dados da loja.'
  },
  {
    title: '🎫 TRILHA DE SUPORTE',
    description:
      '**🎫 Suporte de Dúvidas:** primeiro atendimento ao cliente. Responde perguntas comuns sobre compras, pagamentos, pedidos e funcionamento; assume a fila de dúvidas e encaminha casos complexos ao Suporte Geral.\n\n' +
      '**🔎 Inspetor de Membros Dedicados:** é um reconhecimento para quem demonstra dedicação no Suporte de Dúvidas. A pessoa mantém os dois cargos ao mesmo tempo e ganha acesso ao canal privado **análise-formulários** para ajudar a revisar candidaturas e dedicação dos membros.\n\n' +
      '**🎯 Suporte Geral:** recebe casos encaminhados, mantém a continuidade dos atendimentos e usa as ferramentas avançadas de fila, prioridade, notas internas e SLA.\n\n' +
      '**Importante:** o Inspetor não substitui nem remove o cargo Suporte de Dúvidas. Ele não dá acesso aos tickets de compra/troca.'
  },
  {
    title: '💻 FUNÇÕES ESPECIALIZADAS E APOIO',
    description:
      '**💻 Dev Geral:** função técnica de confiança. Mantém código, integrações, automações e funcionamento dos bots. O cargo exige conhecimento técnico e confiança; não deve ser atribuído apenas por atividade no servidor.\n\n' +
      '**🛡️ Equipe Staff:** apoio geral sem autoridade superior automática.\n\n' +
      '**Chefe de Moderação:** acompanha a qualidade e dedicação dos Moderadores Sêniores, revisa a atividade da área e orienta correções.\n\n' +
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
      '1. Recruta (Vigilante) registra e encaminha denúncias aos Moderadores (Punidores).\n' +
      '2. Recruta (Mod) aprende com o Supervisor dos Recrutas e escolhe entre moderação ou suporte.\n' +
      '3. Moderadores (Punidores) cuidam de advertências, timeouts, expulsões e mensagens, conforme o acesso liberado.\n' +
      '4. Moderadores Sêniores, Coordenadores e Supervisores cuidam dos tickets de compra/troca; os tickets sem primeira resposta devem ser priorizados.\n' +
      '5. Suporte de Dúvidas atende os tickets de dúvida; o Inspetor de Membros Dedicados também ajuda a revisar candidaturas no canal análise-formulários.\n' +
      '6. O Chefe de Moderação acompanha a dedicação dos Moderadores Sêniores e encaminha decisões graves à liderança.\n\n' +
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
    title: '🏗️ CONFIGURAÇÃO DE PERMISSÕES DA STAFF',
    access: 'Somente Supervisor Admin e liderança acima dele.',
    commands: ['staff-cargos-configurar', 'staff-permissoes-configurar']
  },
  {
    title: '🛒 PEDIDOS E TROCAS',
    access: 'Moderador Sênior, Coordenadores e Supervisores autorizados. Moderadores (Punidores) não recebem acesso aos tickets de venda.',
    commands: ['estoque', 'pedidos', 'fila', 'chave-pix', 'fechar-ticket']
  },
  {
    title: '📦 ADMINISTRAÇÃO DA LOJA',
    access: 'Top 3 e Supervisores (Ticket On).',
    commands: [
      'estoque-adicionar', 'estoque-remover', 'preco-definir', 'estoque-limite-baixo',
      'historico-estoque', 'fidelidade-creditar',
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
    access: 'Auditoria e consultas públicas conforme o comando; /desempenho é restrito à liderança e ao Chefe de Moderação.',
    commands: ['auditoria', 'desempenho', 'registro-geral', 'historico-precos', 'cupons']
  },
  {
    title: '🎨 AJUSTES ESPECIAIS DE LOJA',
    access: 'Dono e Supervisores (Dawn, Head e Admin).',
    commands: ['tema-loja']
  },
  {
    title: '🎉 COMUNIDADE E EVENTOS',
    access: 'Criação e encerramento de eventos e sorteios: Top 3 e Supervisores (Ticket On). Sugestões podem ser enviadas por qualquer membro.',
    commands: ['sorteio-criar', 'sorteio-encerrar', 'evento-criar', 'evento-encerrar', 'sugestao', 'puxar-resenha']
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
