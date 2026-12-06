require('dotenv').config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  Events,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  ChannelType,
  PermissionFlagsBits,
  MessageFlags,
  Partials,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require('discord.js');

const { loadDb, saveDb, getLogChannelId, setLogChannelId } = require('./db');
const { randomUUID } = require('node:crypto');
const QRCode = require('qrcode');
const {
  appendAuditEntry, recentAuditEntries, summarizeStaffPerformance,
  summarizeStore, drawUniqueWinners
} = require('./dawn-analytics');
const {
  isTicketEvidenceEnabled, appendTicketEvidence, readTicketEvidence
} = require('./ticket-evidence');
const {
  createSupportTicket, getOpenSupportTicketByUser, getSupportTicketByChannel,
  assignSupportTicket, escalateSupportTicket, resolveSupportTicket,
  reopenSupportTicket, addSupportNote, addSupportTag, getSupportNotes, transferSupportTicket,
  rateSupportTicket, isSupportTicketOverdue, setSupportSla, setSupportPriority,
  requestSupportGeneral, listSupportGeneralRequests, decideSupportGeneralRequest,
  listOpenSupportTickets, summarizeSupportTickets
} = require('./support-center');
const {
  MODERATION_ROLE_DEFINITIONS, HIERARCHY_GROUPS, buildStaffManualSections
} = require('./staff-structure');
const {
  MAX_STORE_CART_ITEMS, createStoreCart, isStoreCartExpired,
  addStoreCartFruit, storeCartTotal
} = require('./store-cart');

// =========================================================
// DAWN STORE | PEDIDOS E TROCAS DENTRO DO JOGO
// =========================================================

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

const GOLD = 0xD5A52B;
const SALES_CATEGORY = '🎫 | PEDIDOS';
const LOG_CHANNEL_FALLBACK = 'staff-logs';
const ACCOUNT_PRIORITY = ['Conta 1', 'Conta 2'];
const ROBLOX_ACCOUNT_USERNAMES = {
  'Conta 1': 'geisley1993',
  'Conta 2': 'Harry_Striker1421'
};
const STORE_PRICES = {
  Dragon: 150,
  Kitsune: 70,
  Magnet: 50,
  Venom: 40,
  Control: 35,
  Tiger: 32,
  Gas: 30,
  'T-Rex': 18,
  Spirit: 18,
  Yeti: 18,
  Dough: 18,
  Shadow: 18,
  Gravity: 18,
  Mammoth: 18,
  Buddha: 13,
  Portal: 18,
  Lightning: 22,
  Pain: 22,
  Blizzard: 9.30,
  Phoenix: 6.20,
  Sound: 6.20,
  Creation: 6.20,
  Love: 4.65,
  Spider: 4.65,
  Magma: 4.65,
  Quake: 4.65,
  Diamond: 3.10,
  Ghost: 3.10,
  Rubber: 3.10,
  Ice: 3.10,
  Sand: 3.10,
  Dark: 3.10,
  Eagle: 3.10,
  Light: 2,
  Flame: 1.55,
  Spike: 1.55,
  Smoke: 1.55,
  Bomb: 1.55,
  Spring: 1.55,
  Blade: 1.55,
  Spin: 1.55,
  Rocket: 1.55
};
const STORE_BUNDLES = {
  lightning_pain: {
    name: 'Combo Relâmpago + Dor',
    fruits: ['Lightning', 'Pain'],
    price: 35,
    description: 'PvP • Relâmpago + Dor'
  },
  buddha_portal: {
    name: 'Combo Farm + Locomoção',
    fruits: ['Buddha', 'Portal'],
    price: 24.99,
    description: 'Farm • Buddha + Portal'
  },
  pvp_complete: {
    name: 'Combo PvP Completo',
    fruits: ['Tiger', 'Lightning', 'Dark'],
    price: 50,
    description: 'Tiger + Relâmpago + Dark'
  }
};
const LOYALTY_TIERS = [
  { key:"bronze", minSpend:50, discount:3, label:"DAWN +50", roleName:"🎄 DAWN +50" },
  { key:"prata", minSpend:100, discount:5, label:"Floco de Neve 100", roleName:"❄️ Floco de Neve 100" },
  { key:"ouro", minSpend:200, discount:7, label:"Véspera 200", roleName:"🕯️ Véspera 200" },
  { key:"platina", minSpend:350, discount:9, label:"Presente 350", roleName:"🎁 Presente 350" },
  { key:"diamante", minSpend:500, discount:11, label:"Pinheiro 500", roleName:"🔔 Pinheiro 500" },
  { key:"elite", minSpend:750, discount:13, label:"Estrela Guia 750", roleName:"🌟 Estrela Guia 750" },
  { key:"lendario", minSpend:1000, discount:15, label:"Lenda do Natal 1K", roleName:"🎅 Lenda do Natal 1K" }
];
const MAX_FRUIT_PRICE = 1000;
const GIVEAWAY_CHECK_INTERVAL_MS = 30_000;
const RESENHA_PROMPTS = [
  '🎲 **Desafio:** escolha duas frutas do catálogo e invente um combo que ninguém pensou ainda.',
  '😂 **Pergunta:** qual foi a troca mais engraçada ou inesperada que já aconteceu com você no Blox Fruits?',
  '🔥 **Debate:** qual fruta merece voltar ao estoque com mais frequência? Defenda sua escolha.',
  '🧠 **Desafio:** monte um trio de frutas para PvP, farm e mobilidade — uma para cada função.',
  '🏝️ **Pergunta:** se pudesse passar um dia inteiro em uma ilha do Blox Fruits, qual escolheria?',
  '🏆 **Resenha:** qual fruta você acha que é subestimada e merece mais respeito?',
  '🎭 **Desafio:** descreva sua fruta favorita sem falar o nome e deixe o chat adivinhar.',
  '⚔️ **Debate:** vale mais uma fruta rara ou um combo bem montado? Explique.',
  '🌪️ **Pergunta:** qual habilidade de fruta você escolheria para usar na vida real?',
  '🎁 **Desafio:** crie um nome para um combo de quatro frutas que você gostaria de ver na loja.'
];
const giveawayLocks = new Set();
const ticketDeletionLocks = new Set();
const STORE_BANNER_URL = process.env.STORE_BANNER_URL ||
  'https://raw.githubusercontent.com/zapzeira/dawn-store-bot/main/assets/dawn-store-banner.jpg';
const DEFAULT_FRUIT_IMAGE_URLS = {
  Control: 'https://cdn.dfg.com.br/itemimages/964325962-fruta-control-blox-fruits-Q17R.webp',
  Gas: 'https://wikiassets.net/bloxfruits-3bec24/images/20b26681dda188c523cd23a73425e1d8.webp',
  Spirit: 'https://www.game.guide/_next/image?q=75&url=%2Fblox-fruits%2FSpirit.png&w=1200',
  Shadow: 'https://www.game.guide/wp-content/uploads/2024/01/Shadow-Value-Blox-Fruits.png',
  Venom: 'https://www.thespike.gg/_next/image?q=75&url=https%3A%2F%2Fthespike-strapi-cms.s3.us-east-1.amazonaws.com%2Fvenom_4ac986f923.jpg&w=2048',
  Tiger: 'https://res.ldrescdn.com/rms/ldplayer/process/img/0b9e86332bcc48f19f14bd3d6f5eb0701767167171.webp?x-oss-process=image%2Fformat%2Cwebp%2Fquality%2CQ_100%2Fresize%2Cw_1024',
  Dragon: 'https://www.mobilegamer.com.br/wp-content/uploads/2025/03/dragon-fruit.webp',
  Buddha: 'https://i.ebayimg.com/images/g/~L0AAOSwdv5lUoZt/s-l1600.jpg'
};
let FRUIT_IMAGE_URLS = { ...DEFAULT_FRUIT_IMAGE_URLS };
try {
  const configuredFruitImages = JSON.parse(process.env.FRUIT_IMAGES_JSON || '{}');
  if (configuredFruitImages && typeof configuredFruitImages === 'object' && !Array.isArray(configuredFruitImages)) {
    FRUIT_IMAGE_URLS = { ...DEFAULT_FRUIT_IMAGE_URLS, ...configuredFruitImages };
  }
} catch {
  console.warn('⚠️ FRUIT_IMAGES_JSON inválido; usando as imagens padrão disponíveis.');
}

function isHttpUrl(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function getFruitImage(fruit) {
  const url = FRUIT_IMAGE_URLS[fruit];
  return isHttpUrl(url) ? url : null;
}

function money(value) {
  return Number(value).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

function emvField(id, value) {
  const raw = String(value);
  const length = Buffer.byteLength(raw, 'utf8');
  if (length > 99) throw new Error('Campo Pix ' + id + ' excede 99 bytes.');
  return id + String(length).padStart(2, '0') + raw;
}

function normalizePixLabel(value, maxLength, label) {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 .&/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  if (!normalized) throw new Error(label + ' do Pix não foi configurado corretamente.');
  return normalized;
}

function pixCrc16(payload) {
  let crc = 0xFFFF;
  for (const byte of Buffer.from(payload, 'utf8')) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// Monta um BR Code Pix estático com chave, valor e referência do pedido.
// O pagamento continua dependendo da conferência manual da equipe.
function buildPixPayload({ key, holder, city, amount, orderId }) {
  const pixKey = String(key || '').trim();
  if (!pixKey || /\s/.test(pixKey) || Buffer.byteLength(pixKey, 'utf8') > 77) {
    throw new Error('PIX_KEY inválida para gerar o QR Code.');
  }
  const merchantName = normalizePixLabel(holder, 25, 'PIX_HOLDER');
  const merchantCity = normalizePixLabel(city, 15, 'PIX_MERCHANT_CITY');
  if (merchantCity === 'SUA CIDADE') throw new Error('Preencha PIX_MERCHANT_CITY com a cidade correta no .env.');
  const amountValue = Number(amount);
  if (!Number.isFinite(amountValue) || amountValue <= 0) {
    throw new Error('Valor do pedido inválido para gerar o QR Code Pix.');
  }
  const txid = String(orderId || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
  const merchantAccount = emvField('00', 'br.gov.bcb.pix') + emvField('01', pixKey);
  const additionalData = emvField('05', txid);
  const payload =
    emvField('00', '01') +
    emvField('26', merchantAccount) +
    emvField('52', '0000') +
    emvField('53', '986') +
    emvField('54', amountValue.toFixed(2)) +
    emvField('58', 'BR') +
    emvField('59', merchantName) +
    emvField('60', merchantCity) +
    emvField('62', additionalData) +
    '6304';
  return payload + pixCrc16(payload);
}
function getBrazilHour() {
  const hour = new Intl.DateTimeFormat('en-US', {
    timeZone: data.settings?.queueTimeZone || 'America/Sao_Paulo',
    hour: '2-digit',
    hourCycle: 'h23'
  }).format(new Date());
  return Number(hour);
}

function isQueueHours() {
  const hour = getBrazilHour();
  const start = data.settings?.queueStartHour ?? 13;
  const end = data.settings?.queueEndHour ?? 18;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('❌ Configure DISCORD_TOKEN, CLIENT_ID e GUILD_ID no .env.');
  process.exit(1);
}
try {
  data = loadDb();
  console.log('✅ store-data.json carregado e verificado.');
} catch (error) {
  console.error('❌ Não consegui carregar store-data.json. O bot foi parado para proteger os dados.');
  console.error(error.message);
  process.exit(1);
}
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Message, Partials.Channel]
});

// =========================================================
// BOAS-VINDAS | 🎄・boas-vindas
// =========================================================
const WELCOME_CHANNEL_ID = '1578949531591246004';

client.on(Events.GuildMemberAdd, async member => {
  try {
    const channel = await member.guild.channels.fetch(WELCOME_CHANNEL_ID).catch(() => null);
    if (!channel || !channel.isTextBased() || !channel.send) {
      console.warn('⚠️ Canal de boas-vindas não encontrado ou não é um canal de texto.');
      return;
    }

    const welcome = new EmbedBuilder()
      .setColor(GOLD)
      .setTitle('🎄 Bem-vindo(a) à DAWN STORE!')
      .setDescription(
        `Fala, ${member}! Que bom ter você com a gente! ❤️\\n\\n` +
        '🎁 **Explore a loja** e confira os produtos disponíveis.\\n' +
        '💬 **Participe da comunidade**, faça amizades e aproveite a resenha.\\n' +
        '🎫 **Precisa de ajuda?** Abra um ticket para falar com nossa equipe.\\n\\n' +
        '**Leia as regras e fique à vontade. Sua presença faz parte da nossa história!**'
      )
      .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
      .setFooter({ text: 'DAWN STORE • Sua jornada começa aqui' })
      .setTimestamp();

    await channel.send({ embeds: [welcome] });
  } catch (error) {
    console.error('Falha ao enviar boas-vindas:', error);
  }
});
// =========================================================
// CATÁLOGO
// =========================================================

const FRUITS = {
  mythical: {
    label: 'Míticas', emoji: '🐉', fruits: [
      'Gravity', 'Mammoth', 'T-Rex', 'Dough', 'Shadow', 'Venom',
      'Gas', 'Spirit', 'Tiger', 'Yeti', 'Magnet', 'Control', 'Kitsune', 'Dragon'
    ]
  },
  legendary: {
    label: 'Lendárias', emoji: '🏆', fruits: [
      'Quake', 'Buddha', 'Love', 'Creation', 'Spider', 'Sound',
      'Phoenix', 'Portal', 'Lightning', 'Pain', 'Blizzard'
    ]
  },
  rare: {
    label: 'Raras', emoji: '💎', fruits: ['Light', 'Rubber', 'Ghost', 'Magma']
  },
  uncommon: {
    label: 'Incomuns', emoji: '🟢', fruits: ['Flame', 'Ice', 'Sand', 'Dark', 'Eagle', 'Diamond']
  },
  common: {
    label: 'Comuns', emoji: '⚪', fruits: ['Rocket', 'Spin', 'Blade', 'Spring', 'Bomb', 'Smoke', 'Spike']
  }
};

// =========================================================
// CARGOS
// =========================================================

const ROLE_ALIASES = {
  owner: ['dawnnight owner'],
  dawn: ['supervisor dawn'],
  head: ['supervisor head'],
  coordinatorGeneral: ['coordenador geral'],
  coordinatorSupervisors: ['coordenador de supervisores', 'coordenador de supervisor'],
  supportGeneral: ['suporte geral'],
  admin: ['supervisor admin'],
  supervisors: ['supervisores ticket on', 'supervisor ticket on'],
  modChief: ['chefe de moderacao'],
  supervisorRecruits: ['supervisor dos recrutas', 'supervisor de recrutas'],
  dedicatedInspector: ['inspetor de membros dedicados'],
  modSenior: ['moderador senior'],
  moderators: ['moderadores punidores', 'moderador punidor', 'moderadores ticket on', 'moderador ticket on', 'moderadores'],
  support: ['suporte de duvidas', 'suporte dúvidas', 'suporte duvidas'],
  recruitMod: ['recruta mod'],
  recruit: ['recruta vigilante', 'recruta'],
  team: ['equipe staff'],
  developer: ['dev geral']
};

// Ordem de autoridade para comparações e atribuição de cargos.
// As trilhas de Suporte e Moderação têm etapas diferentes; Inspetor pode acumular
// com Suporte de Dúvidas, sem remover o cargo original.
const STAFF_ORDER = [
  'dawn',
  'head',
  'coordinatorGeneral',
  'supportGeneral',
  'coordinatorSupervisors',
  'admin',
  'supervisors',
  'modChief',
  'supervisorRecruits',
  'dedicatedInspector',
  'modSenior',
  'moderators',
  'support',
  'recruitMod',
  'recruit',
  'team'
];

// =========================================================
// BANCO DE DADOS
// =========================================================

// Toda gravação passa pelo db.js: valida antes, copia o estado anterior e grava com segurança.
function saveData() {
  saveDb(data);
}

// Tabela de preços definida para as frutas do estoque da loja.
// Atualiza os valores antigos dessas frutas; pedidos já abertos mantêm o preço salvo no pedido.
let pricesChanged = false;
for (const [fruit, defaultPrice] of Object.entries(STORE_PRICES)) {
  const savedPrice = Number(data.prices?.[fruit]);
  // A tabela fixa serve como valor inicial. Preços alterados por /preco-definir
  // precisam continuar salvos após reiniciar o bot.
  if (!Number.isFinite(savedPrice) || savedPrice <= 0) {
    data.prices[fruit] = defaultPrice;
    pricesChanged = true;
  }
}
if (pricesChanged) saveData();

function fruitPrice(fruit) {
  const value = Number(data.prices?.[fruit]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function availableAcrossAccounts(fruit) {
  return ACCOUNT_PRIORITY.reduce(
    (sum, account) => sum + availableUnits(account, fruit),
    0
  );
}

// =========================================================
// FUNÇÕES AUXILIARES
// =========================================================

function norm(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\[\]{}()|]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function roundMoney(value){return Math.round((Number(value)+Number.EPSILON)*100)/100;}
function loyaltySpendFor(userId){data.settings.loyaltySpendByUser ||= {};const v=Number(data.settings.loyaltySpendByUser[userId]||0);return Number.isFinite(v)&&v>0?roundMoney(v):0;}
function getLoyaltyProfile(userId){const spend=loyaltySpendFor(userId);let tier={key:"inicial",minSpend:0,discount:0,label:"Cliente DAWN",roleName:null};for(const c of LOYALTY_TIERS)if(spend>=c.minSpend)tier=c;const nextTier=LOYALTY_TIERS.find(c=>spend<c.minSpend)||null;const prev=tier.minSpend||0;const progress=nextTier?Math.max(0,Math.min(100,((spend-prev)/(nextTier.minSpend-prev))*100)):100;return {spend,tier,nextTier,amountToNext:nextTier?roundMoney(nextTier.minSpend-spend):0,progress};}
function loyaltyPriceFor(userId,rawPrice){const base=Number(rawPrice);const profile=getLoyaltyProfile(userId);if(!Number.isFinite(base)||base<=0)return {basePrice:null,discountPercent:0,discountAmount:0,finalPrice:null,tier:profile.tier};const off=roundMoney(base*profile.tier.discount/100);return {basePrice:roundMoney(base),discountPercent:profile.tier.discount,discountAmount:off,finalPrice:roundMoney(base-off),tier:profile.tier};}
function creditLoyaltySpend(userId,amount){const value=roundMoney(amount);if(!userId||!Number.isFinite(value)||value<=0)return null;data.settings.loyaltySpendByUser ||= {};const before=loyaltySpendFor(userId);const after=roundMoney(before+value);data.settings.loyaltySpendByUser[userId]=after;return {before,added:value,after,...getLoyaltyProfile(userId)};}
function creditCompletedOrderToLoyalty(order){if(!order||order.loyaltyCreditedAt)return null;const paid=Number(order.price);if(!Number.isFinite(paid)||paid<=0)return null;const credit=creditLoyaltySpend(order.userId,paid);if(!credit)return null;order.loyaltyCreditedAt=new Date().toISOString();order.loyaltyCreditAmount=credit.added;order.loyaltySpendBefore=credit.before;order.loyaltySpendAfter=credit.after;order.loyaltyTierAfter=credit.tier.key;return credit;}
async function syncLoyaltyRole(guild,userId,profile=getLoyaltyProfile(userId)){try{await guild.roles.fetch();const found=LOYALTY_TIERS.map(tier=>({tier,role:guild.roles.cache.find(role=>norm(role.name)===norm(tier.roleName))})).filter(x=>x.role);const active=profile.tier.discount>0?found.find(x=>x.tier.key===profile.tier.key)?.role||null:null;const target=await guild.members.fetch(userId);if(profile.tier.discount>0&&!active){return {ok:false,roleName:null,missingRoleName:profile.tier.roleName};}const remove=found.map(x=>x.role).filter(role=>target.roles.cache.has(role.id)&&role.id!==active?.id);if(remove.length)await target.roles.remove(remove,"DAWN STORE: atualização do nível de fidelidade");if(active&&!target.roles.cache.has(active.id))await target.roles.add(active,"DAWN STORE: cargo de fidelidade conquistado");return {ok:Boolean(!active||target.roles.cache.has(active.id)),roleName:active?.name||null,missingRoleName:null};}catch(error){console.error("Falha ao sincronizar cargo de fidelidade:",error.message);return {ok:false,error:error.message,roleName:null,missingRoleName:null};}}
function loyaltyProgressDescription(profile){const ladder=LOYALTY_TIERS.map(t=>"• "+money(t.minSpend)+" acumulados — **"+t.discount+"%** ("+t.label+")").join("\n");const next=profile.nextTier?"🎯 Próximo nível: **"+profile.nextTier.label+"** em "+money(profile.nextTier.minSpend)+"\nFaltam **"+money(profile.amountToNext)+"** ("+Math.floor(profile.progress)+"% do caminho).":"🏆 Você alcançou o nível máximo! Seu desconto é de **15%**.";return {ladder,next,current:profile.tier.discount>0?"**"+profile.tier.label+"** — **"+profile.tier.discount+"% de desconto**":"**Cliente DAWN** — continue comprando para desbloquear seu primeiro desconto."};}

function findTextChannelByName(guild, name) {
  const wanted = norm(name);
  return guild.channels.cache.find(channel =>
    channel.type === ChannelType.GuildText && norm(channel.name) === wanted
  ) || null;
}

function findRole(guild, key) {
  const names = ROLE_ALIASES[key] || [];
  const roles = [...guild.roles.cache.values()];

  for (const alias of names) {
    const wanted = norm(alias);

    // Correspondência somente exata: nomes parecidos ou cargos como
    // "Não Supervisor Admin" nunca podem herdar permissões por substring.
    const match = roles.find(r => norm(r.name) === wanted);
    if (match) return match;
  }

  return null;
}

function rolesFor(guild, keys) {
  return keys.map(key => findRole(guild, key)).filter(Boolean);
}

function rankOf(member) {
  if (member.id === member.guild.ownerId) return -1;

  const ownerRole = findRole(member.guild, 'owner');

  if (ownerRole && member.roles.cache.has(ownerRole.id)) return -1;

  for (let i = 0; i < STAFF_ORDER.length; i++) {
    const role = findRole(member.guild, STAFF_ORDER[i]);

    if (role && member.roles.cache.has(role.id)) return i;
  }

  return STAFF_ORDER.length;
}

function isSalesStaff(member) {
  // Moderadores (Punidores) não atendem pedidos; Moderador Sênior e liderança sim.
  return [
    'owner', 'dawn', 'head', 'coordinatorGeneral', 'coordinatorSupervisors',
    'admin', 'supervisors', 'modSenior'
  ].some(key => {
    const role = findRole(member.guild, key);
    return role && member.roles.cache.has(role.id);
  }) || member.id === member.guild.ownerId;
}

function isOrderManager(member) {
  // Administração da loja fica restrita ao dono e à direção operacional.
  // Supervisores e Coordenadores de tickets atendem pedidos, mas não alteram a loja.
  return [
    'owner', 'dawn', 'head', 'admin'
  ].some(key => {
    const role = findRole(member.guild, key);
    return role && member.roles.cache.has(role.id);
  }) || member.id === member.guild.ownerId;
}

// O painel de controle total é restrito a Supervisor Admin e níveis acima.
function isAdminOrAbove(member) {
  if (!member || member.user?.bot) return false;
  return member.id === member.guild.ownerId ||
    ['owner', 'dawn', 'head', 'admin'].some(key => {
      const role = findRole(member.guild, key);
      return role && member.roles.cache.has(role.id);
    });
}

function isSupportStaff(member) {
  if (!member || member.user?.bot) return false;
  if (member.id === member.guild.ownerId) return true;
  return [
    'owner', 'dawn', 'head', 'admin', 'supportGeneral', 'support', 'dedicatedInspector'
  ].some(key => {
    const role = findRole(member.guild, key);
    return role && member.roles.cache.has(role.id);
  });
}

function isSupportGeneral(member) {
  if (!member || member.user?.bot) return false;
  if (member.id === member.guild.ownerId) return true;
  return [
    'owner', 'dawn', 'head', 'admin', 'supportGeneral'
  ].some(key => {
    const role = findRole(member.guild, key);
    return role && member.roles.cache.has(role.id);
  });
}

function isRecognizedStaff(member) {
  if (!member || member.user?.bot) return false;
  if (member.id === member.guild.ownerId) return true;
  return Object.keys(ROLE_ALIASES).some(key => {
    const role = findRole(member.guild, key);
    return role && member.roles.cache.has(role.id);
  });
}

function staffRoleLabel(member) {
  if (member.id === member.guild.ownerId) return 'Dono do servidor';
  for (const key of STAFF_ORDER) {
    const role = findRole(member.guild, key);
    if (role && member.roles.cache.has(role.id)) return role.name;
  }
  for (const key of ['supportGeneral', 'support']) {
    const role = findRole(member.guild, key);
    if (role && member.roles.cache.has(role.id)) return role.name;
  }
  const dev = findRole(member.guild, 'developer');
  return dev && member.roles.cache.has(dev.id) ? dev.name : 'Equipe';
}

function isChristmasTheme() {
  const mode = data.settings?.themeMode || 'auto';
  if (mode === 'christmas') return true;
  if (mode === 'classic') return false;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', month: 'numeric', day: 'numeric'
  }).formatToParts(new Date());
  const month = Number(parts.find(part => part.type === 'month')?.value);
  const day = Number(parts.find(part => part.type === 'day')?.value);
  return month === 12 && day <= 26;
}

function embed(title, description, color = GOLD) {
  const christmas = isChristmasTheme();
  const resolvedColor = christmas && color === GOLD ? 0xB93838 : color;
  return new EmbedBuilder()
    .setColor(resolvedColor)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: christmas ? '🎄 DAWN STORE • Boas festas • ❄️' : 'DAWN STORE • Central de pedidos' })
    .setTimestamp();
}

function fruitInfo(name) {
  for (const [key, group] of Object.entries(FRUITS)) {
    const match = group.fruits.find(f => norm(f) === norm(name));

    if (match) {
      return {
        fruit: match,
        rarityKey: key,
        rarity: group.label,
        emoji: group.emoji
      };
    }
  }

  return null;
}

// =========================================================
// ESTOQUE INTELIGENTE
// =========================================================

function totalUnits(account, fruit) {
  return Math.max(
    0,
    Number(data.inventories?.[account]?.[fruit] || 0)
  );
}

function orderStockItems(order) {
  if (Array.isArray(order.items) && order.items.length) return order.items;
  return [{ fruit: order.fruit, account: order.account }];
}

function reservedUnits(account, fruit) {
  return Object.values(data.orders).filter(order =>
    order.status === 'open' &&
    orderStockItems(order).some(item =>
      item.account === account && item.fruit === fruit
    )
  ).length;
}

function availableUnits(account, fruit) {
  return Math.max(
    0,
    totalUnits(account, fruit) - reservedUnits(account, fruit)
  );
}

function chooseAccount(fruit) {
  // Conta 1 (principal) tem prioridade; Conta 2 é usada se a principal não tiver a fruta.
  for (const account of ACCOUNT_PRIORITY) {
    if (availableUnits(account, fruit) > 0) return account;
  }
  return null;
}

function robloxUsernameForAccount(account) {
  return ROBLOX_ACCOUNT_USERNAMES[account] || 'Não configurado';
}

function stockTotalAcrossAccounts(fruit) {
  return ACCOUNT_PRIORITY.reduce((sum, account) => sum + totalUnits(account, fruit), 0);
}

async function announceNewStock(guild, fruit, addedQuantity = 1, source = 'Reposição') {
  const total = stockTotalAcrossAccounts(fruit);
  const available = availableAcrossAccounts(fruit);
  const price = fruitPrice(fruit);
  const message = embed(
    '🆕🍈 ESTOQUE NOVO NA DAWN STORE!',
    `A **${fruit}** acabou de entrar ou receber reposição!\n\n🎲 **Origem:** ${source}\n➕ **Quantidade adicionada:** +${addedQuantity}\n📦 **Total cadastrado:** ${total}\n✅ **Disponível para pedidos:** ${available}\n💰 **Preço:** ${price ? money(price) : 'Em atualização'}\n\nO catálogo já consulta o estoque atualizado. Abra **/loja** e escolha a fruta!`
  );

  let channel = null;
  const savedChannelId = data.settings?.newStockChannelId;
  if (savedChannelId) {
    channel = guild.channels.cache.get(savedChannelId)
      || await guild.channels.fetch(savedChannelId).catch(() => null);
  }
  if (!channel) {
    channel = guild.channels.cache.find(candidate =>
      candidate.type === ChannelType.GuildText && norm(candidate.name) === 'estoque novo'
    ) || null;
  }
  if (channel?.isTextBased()) {
    await channel.send({ embeds: [message], allowedMentions: { parse: [] } }).catch(error => {
      console.error('Falha ao publicar novidade de estoque:', error.message);
    });
  } else {
    console.warn('⚠️ Estoque alterado, mas nenhum canal público de novidades foi configurado. Use /configurar-estoque-novo.');
  }

  const watchers = Array.isArray(data.watchers?.[fruit])
    ? [...new Set(data.watchers[fruit])]
    : [];
  if (watchers.length) {
    const failed = [];
    for (const userId of watchers) {
      try {
        const user = await client.users.fetch(userId);
        await user.send(
          `🎉 Boa notícia! **${fruit}** voltou/recebeu reposição na DAWN STORE.\nDisponível: **${available}** • Preço: **${price ? money(price) : 'Em atualização'}**. Já pode abrir seu pedido no servidor!`
        );
      } catch {
        failed.push(userId);
      }
    }
    data.watchers[fruit] = failed;
    saveData();
  }
}

async function handleStockWatchButton(interaction) {
  const fruit = interaction.customId.slice('stock:watch:'.length);
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  if (!fruitInfo(fruit)) {
    return await interaction.editReply({ content: 'Fruta inválida.' });
  }
  if (availableAcrossAccounts(fruit) > 0) {
    return await interaction.editReply({
      content: `✅ **${fruit}** já está disponível! Abra o catálogo e faça seu pedido.`
    });
  }

  data.watchers[fruit] = Array.isArray(data.watchers[fruit])
    ? data.watchers[fruit]
    : [];
  if (data.watchers[fruit].includes(interaction.user.id)) {
    return await interaction.editReply({
      content: `🔔 Você já está na lista de aviso da **${fruit}**. Vou te chamar por mensagem quando voltar ao estoque.`
    });
  }

  data.watchers[fruit].push(interaction.user.id);
  saveData();
  return await interaction.editReply({
    content: `🔔 Pronto! Vou te mandar uma mensagem quando **${fruit}** voltar ao estoque.`
  });
}



function customerFavoriteList(userId) {
  data.settings.customerFavorites ||= {};
  const saved = Array.isArray(data.settings.customerFavorites[userId])
    ? data.settings.customerFavorites[userId]
    : [];
  return [...new Set(saved.filter(fruit => fruitInfo(fruit)).map(fruit => fruitInfo(fruit).fruit))].slice(0, 10);
}

function customerPriceAlerts(userId) {
  data.settings.priceAlerts ||= {};
  const result = [];
  for (const [fruit, alerts] of Object.entries(data.settings.priceAlerts)) {
    if (!Array.isArray(alerts)) continue;
    for (const alert of alerts) {
      if (alert?.userId === userId) result.push({ fruit, maxPrice: Number(alert.maxPrice) });
    }
  }
  return result;
}

async function notifyPriceAlerts(guild, fruit, previousPrice, newPrice) {
  if (!Number.isFinite(previousPrice) || !Number.isFinite(newPrice) || newPrice >= previousPrice) return;
  data.settings.priceAlerts ||= {};
  const alerts = Array.isArray(data.settings.priceAlerts[fruit]) ? data.settings.priceAlerts[fruit] : [];
  if (!alerts.length) return;
  const remaining = [];
  let notified = 0;

  for (const alert of alerts) {
    if (!alert?.userId || !Number.isFinite(Number(alert.maxPrice))) continue;
    if (newPrice <= Number(alert.maxPrice)) {
      try {
        const user = await client.users.fetch(alert.userId);
        await user.send(
          "🔔 **Alerta de preço — DAWN STORE**\n\n" +
          "A **" + fruit + "** baixou de **" + money(previousPrice) + "** para **" + money(newPrice) + "**.\n" +
          "O valor chegou ao limite que você escolheu. Abra o servidor e confira a disponibilidade."
        );
        notified += 1;
      } catch {
        remaining.push(alert);
      }
    } else {
      remaining.push(alert);
    }
  }

  if (remaining.length) data.settings.priceAlerts[fruit] = remaining;
  else delete data.settings.priceAlerts[fruit];
  saveData();

  if (notified) {
    recordAudit(guild, "price_alert_sent", null, "Alertas de preço enviados para " + fruit + ".", {
      meta: { fruit, notified, previousPrice, newPrice }
    });
  }
}

function restockVoteList(fruit) {
  data.settings.restockVotes ||= {};
  const votes = Array.isArray(data.settings.restockVotes[fruit])
    ? data.settings.restockVotes[fruit]
    : [];
  return [...new Set(votes.filter(id => typeof id === "string"))];
}

function fruitSearchMatches(query) {
  const needle = norm(query);
  if (!needle) return [];
  return Object.values(FRUITS)
    .flatMap(group => group.fruits)
    .filter(fruit => norm(fruit).includes(needle))
    .slice(0, 25);
}


function activeTradeOrders() {
  return Object.values(data.orders)
    .filter(order => order.status === 'open' && order.type !== 'doubt')
    .sort((a, b) => {
      const timeA = Date.parse(a.createdAt || 0) || 0;
      const timeB = Date.parse(b.createdAt || 0) || 0;
      return timeA - timeB || String(a.id).localeCompare(String(b.id));
    });
}

function queueOrders() {
  return activeTradeOrders().filter(order => !order.assignedTo);
}

function ticketChannelName(order, position) {
  const items = orderStockItems(order);
  const fruitPart = items.length > 1
    ? `combo-${items.map(item => norm(item.fruit)).join('-')}`
    : norm(items[0]?.fruit || order.fruit);
  const accounts = [...new Set(items.map(item =>
    norm(item.robloxUsername || robloxUsernameForAccount(item.account)).replace(/\s+/g, '-')
  ))].filter(Boolean);
  const accountPart = accounts.join('-') || 'conta-pendente';
  const claimedSuffix = order.assignedTo ? '-assumido' : '';
  return `${String(position).padStart(2, '0')}-${fruitPart}-${accountPart}${claimedSuffix}`
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 95)
    .replace(/-+$/g, '');
}

function queuePosition(orderId) {
  const index = queueOrders().findIndex(order => order.id === orderId);
  return index < 0 ? null : index + 1;
}

function formatWaitDuration(startValue, endValue) {
  const start = Date.parse(startValue || '');
  const end = Date.parse(endValue || '');
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'Não disponível';
  const totalMinutes = Math.max(0, Math.floor((end - start) / 60000));
  if (totalMinutes < 1) return 'menos de 1 minuto';
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes || parts.length === 0) parts.push(`${minutes}min`);
  return parts.join(' ');
}

function buildOrderEmbed(order) {
  const position = queuePosition(order.id);
  const hoursMessage = isQueueHours()
    ? '🟢 A equipe está dentro do horário de atendimento e pode assumir seu pedido.'
    : `🕐 A equipe está fora do horário de atendimento (${data.settings.queueStartHour}h às ${data.settings.queueEndHour}h, horário de Brasília). Seu pedido fica aguardando na fila.`;
  const queueMessage = position
    ? `📍 **Sua posição atual na fila: ${position}º**. A fila prioriza quem está esperando há mais tempo.`
    : order.assignedTo
      ? `🙋 Pedido assumido por <@${order.assignedTo}>.`
      : 'Aguardando atualização da fila.';
  const stockItems = orderStockItems(order);
  const price = Number(order.price) > 0 ? Number(order.price) : fruitPrice(order.fruit);
  const fruitDisplay = stockItems.length > 1
    ? stockItems.map(item => `• ${item.fruit}`).join('\n')
    : order.fruit;
  const accountDisplay = stockItems
    .map(item => `${item.fruit}: ${item.robloxUsername || robloxUsernameForAccount(item.account)}`)
    .join('\n')
    .slice(0, 1024);
  const result = embed(
    `${isChristmasTheme() ? '🎄' : '🌅'} DAWN STORE | PEDIDO ABERTO`,
    `Olá <@${order.userId}>! Seu pedido foi criado. A equipe vai combinar a troca dentro do jogo por este canal.\n\n${hoursMessage}\n${queueMessage}`
  );
  result.addFields(
    { name: '🧾 Número do pedido', value: order.id, inline: true },
    { name: stockItems.length > 1 ? '🎁 Combo escolhido' : '🍈 Fruta escolhida', value: fruitDisplay, inline: true },
    { name: '🎮 Conta(s) Roblox da entrega', value: accountDisplay || order.robloxUsername || robloxUsernameForAccount(order.account), inline: true },
    { name: '🏷️ Categoria', value: order.rarity || (stockItems.length > 1 ? 'Bundle' : '—'), inline: true },
    { name: '💰 Total a pagar', value: price ? money(price) : 'Em atualização', inline: true },
    { name: '🎖️ Clube DAWN', value: Number(order.loyaltyDiscountPercent) > 0
      ? ((order.loyaltyTierAtOrder || 'Fidelidade') + " • " + order.loyaltyDiscountPercent + "% OFF\nDe " +
        money(Number(order.basePrice) > 0 ? order.basePrice : price) + " por " +
        money(Number(order.loyaltyPriceBeforeCoupon) > 0 ? order.loyaltyPriceBeforeCoupon : Math.max(0, Number(order.basePrice || price) - Number(order.loyaltyDiscountAmount || 0))) +
        " (economia de " + money(order.loyaltyDiscountAmount || 0) + ")")
      : "Sem desconto no momento. Consulte /fidelidade para ver como desbloquear.",
      inline: true },
    { name: '🎟️ Cupom', value: order.couponCode
      ? order.couponCode + " • " + Number(order.couponDiscountPercent || 0) + "% OFF (economia de " + money(order.couponDiscountAmount || 0) + ")"
      : "Nenhum cupom aplicado", inline: true },
    { name: '⏱️ Tempo de espera', value: order.firstResponseAt
      ? `✅ Atendido após **${formatWaitDuration(order.createdAt, order.firstResponseAt)}**`
      : `⏳ Aguardando desde <t:${Math.floor((Date.parse(order.createdAt || '') || Date.now()) / 1000)}:R>`, inline: true },
    { name: '🤝 Amizade Roblox', value: order.friendConfirmedAt ? '✅ Confirmada pela equipe' : '⏳ Aguardando solicitação e conferência', inline: true },
    { name: '💳 Pagamento Pix', value: order.pixPaidAt ? '✅ Conferido pela equipe' : order.pixIssuedAt ? '⏳ Aguardando pagamento e comprovante' : '⏳ Ainda não gerado', inline: true },
    { name: '🔒 Privacidade', value: 'Canal privado para o cliente e a equipe autorizada. Não envie senhas, códigos de verificação ou dados bancários.' },
    { name: '🔐 Registro de segurança', value: isTicketEvidenceEnabled()
      ? 'As mensagens deste ticket, inclusive edições e exclusões observadas, são registradas em arquivo criptografado para auditoria da equipe.'
      : 'O registro criptografado ainda não foi ativado pela equipe. Não envie senhas, códigos de verificação ou dados bancários.' }
  );
  const image = getFruitImage(stockItems.length === 1 ? stockItems[0].fruit : order.fruit);
  if (image) result.setThumbnail(image);
  return result;
}

async function refreshQueueDisplays(guild) {
  // Numera somente tickets ainda abertos. Ao concluir/cancelar, os números
  // são recalculados do 01 em diante, sem contador histórico acumulado.
  const active = activeTradeOrders();
  for (let index = 0; index < active.length; index++) {
    const order = active[index];
    if (!order.channelId) continue;
    const channel = guild.channels.cache.get(order.channelId)
      || await guild.channels.fetch(order.channelId).catch(() => null);
    if (!channel?.isTextBased()) continue;

    const desiredName = ticketChannelName(order, index + 1);
    if (channel.name !== desiredName) {
      await channel.setName(desiredName).catch(error => {
        console.error(`Não consegui renumerar o ticket ${order.id}:`, error.message);
      });
    }

    if (!order.messageId) continue;
    const message = await channel.messages.fetch(order.messageId).catch(() => null);
    if (!message) continue;
    const components = message.components;
    await message.edit({ embeds: [buildOrderEmbed(order)], components }).catch(() => {});
  }
}

// =========================================================
// LOGS
// =========================================================

function staffLogChannel(guild) {
  const savedId = getLogChannelId(data);

  if (savedId) {
    const saved = guild.channels.cache.get(savedId);

    if (saved?.isTextBased()) return saved;
  }

  return guild.channels.cache.find(ch =>
    ch.type === ChannelType.GuildText &&
    norm(ch.name) === norm(LOG_CHANNEL_FALLBACK)
  ) || null;
}

async function log(guild, messageEmbed) {
  const channel = staffLogChannel(guild);
  if (!channel) return;

  // O canal interno de logs nunca deve se sobrepor aos feeds públicos.
  const publicChannelIds = [
    data.settings?.performanceChannelId,
    data.settings?.deliveryChannelId,
    data.settings?.doubtsChannelId,
    data.settings?.newStockChannelId,
    data.settings?.communityChannelId,
    data.settings?.storePanelChannelId
  ].filter(Boolean);
  const everyoneCanView = channel.permissionsFor(guild.roles.everyone)?.has(PermissionFlagsBits.ViewChannel);
  if (publicChannelIds.includes(channel.id) || everyoneCanView) {
    console.warn('Canal de logs internos está público; envio geral bloqueado para preservar a privacidade da equipe.');
    return;
  }

  await channel.send({ embeds: [messageEmbed] }).catch(console.error);
}

async function announceCompletedDelivery(guild, order, actorId) {
  const channelId = data.settings?.deliveryChannelId;
  if (!guild || !channelId) return false;

  const channel = guild.channels.cache.get(channelId)
    || await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) {
    console.error('Canal de entregas não encontrado ou não é de texto.');
    return false;
  }

  const items = orderStockItems(order);
  const products = items.map(item => item.fruit).join(' + ');
  const staffMember = await guild.members.fetch(actorId).catch(() => null);
  const roleName = staffMember ? staffRoleLabel(staffMember) : 'Equipe';

  const card = embed(
    '✅ PEDIDO ENTREGUE COM SUCESSO',
    `**Pedido:** ${order.id}\n` +
    `**Cliente:** <@${order.userId}>\n` +
    `**Fruta(s) entregue(s):** ${products}\n` +
    `**Entregue por:** <@${actorId}> (${roleName})`,
    0x2D9D78
  );

  try {
    await channel.send({ embeds: [card], allowedMentions: { parse: [] } });
    return true;
  } catch (error) {
    console.error('Falha ao publicar confirmação no canal de entregas:', error.message);
    return false;
  }
}

function recordStockMovement({ fruit, account, quantity, operation, source, actorId = null, orderId = null }) {
  data.settings.stockHistory ||= [];
  data.settings.stockHistory.unshift({
    fruit, account, quantity, operation, source: source || null,
    actorId, orderId, createdAt: new Date().toISOString()
  });
  data.settings.stockHistory = data.settings.stockHistory.slice(0, 500);
}

function recordPriceMovement({ fruit, previousPrice, newPrice, actorId }) {
  data.settings.priceHistory ||= {};
  data.settings.priceHistory[fruit] ||= [];
  data.settings.priceHistory[fruit].unshift({
    previousPrice: previousPrice ?? null,
    newPrice,
    actorId: actorId || null,
    createdAt: new Date().toISOString()
  });
  data.settings.priceHistory[fruit] = data.settings.priceHistory[fruit].slice(0, 30);
}

async function checkLowStock(guild, fruit) {
  const threshold = Number(data.settings?.stockLowThresholds?.[fruit]);
  if (!Number.isInteger(threshold) || threshold < 0) return;

  data.settings.lowStockAlerted ||= {};
  const available = availableAcrossAccounts(fruit);
  const alreadyAlerted = Boolean(data.settings.lowStockAlerted[fruit]);

  if (available <= threshold && !alreadyAlerted) {
    data.settings.lowStockAlerted[fruit] = true;
    saveData();
    await log(guild, embed(
      '⚠️ DAWN STORE | ESTOQUE BAIXO',
      '**' + fruit + '** chegou a **' + available + '** unidade(s) disponível(is), no limite configurado de **' +
        threshold + '**. Confira a reposição antes de aceitar novos pedidos.'
    ));
  } else if (available > threshold && alreadyAlerted) {
    data.settings.lowStockAlerted[fruit] = false;
    saveData();
  }
}

function normalizeCouponCode(value) {
  return String(value || '').trim().toUpperCase();
}

function activeCouponReservationCount(coupon) {
  coupon.reservations ||= {};
  for (const [orderId] of Object.entries(coupon.reservations)) {
    const order = data.orders?.[orderId];
    if (!order || order.status !== 'open' || order.couponCode !== coupon.code) {
      delete coupon.reservations[orderId];
    }
  }
  return Object.keys(coupon.reservations).length;
}

function releaseCouponReservation(order) {
  if (!order?.couponCode) return;
  const coupon = data.settings?.coupons?.[order.couponCode];
  if (coupon?.reservations) delete coupon.reservations[order.id];
}

function redeemCouponForCompletedOrder(order) {
  if (!order?.couponCode || order.couponRedeemedAt) return false;
  const coupon = data.settings?.coupons?.[order.couponCode];
  if (coupon) {
    coupon.uses = Math.max(0, Number(coupon.uses) || 0) + 1;
    coupon.reservations ||= {};
    delete coupon.reservations[order.id];
  }
  order.couponRedeemedAt = new Date().toISOString();
  return Boolean(coupon);
}

function auditActionLabel(action) {
  const labels = {
    order_created: 'Novo pedido aberto',
    ticket_claimed: 'Pedido assumido',
    ticket_first_response: 'Primeira resposta no ticket',
    friend_confirmed: 'Amizade Roblox conferida',
    pix_issued: 'Cobrança Pix emitida',
    pix_verified: 'Pagamento Pix conferido manualmente',
    order_completed: 'Troca concluída',
    order_cancelled: 'Pedido cancelado',
    ticket_close_requested: 'Encerramento de ticket solicitado',
    stock_changed: 'Estoque alterado',
    price_updated: 'Preço atualizado',
    staff_promoted: 'Funcionário promovido',
    staff_demoted: 'Funcionário rebaixado',
    staff_dismissed: 'Funcionário desligado',
    performance_channel_set: 'Canal de desempenho configurado',
    community_channel_set: 'Canal da comunidade configurado',
    new_stock_channel_set: 'Canal de novidades de estoque configurado',
    theme_changed: 'Tema da loja alterado',
    giveaway_created: 'Sorteio criado',
    giveaway_ended: 'Sorteio encerrado',
    community_event_created: 'Evento da comunidade criado',
    community_event_ended: 'Evento da comunidade encerrado',
    suggestion_created: 'Sugestão enviada',
    suggestion_vote: 'Voto em sugestão',
    staff_log_channel_set: 'Canal de logs configurado',
    rating_submitted: 'Avaliação de cliente recebida',
    price_alert_sent: 'Alerta de queda de preço enviado',
    loyalty_manual_credit: 'Crédito manual do Clube DAWN',
    coupon_created: 'Cupom promocional criado',
    coupon_disabled: 'Cupom promocional desativado',
    coupon_applied: 'Cupom aplicado a pedido',
    support_ticket_created: 'Ticket de suporte criado',
    support_ticket_claimed: 'Ticket de suporte assumido',
    support_ticket_resolved: 'Ticket de suporte resolvido',
    support_internal_note: 'Nota interna de suporte adicionada',
    staff_track_changed: 'Trilha de funcionário alterada',
    doubts_channel_set: 'Canal público de dúvidas configurado',
    support_panel_published: 'Painel de dúvidas publicado',
    support_general_requested: 'Pedido voluntário para Suporte Geral',
    support_general_request_declined: 'Pedido para Suporte Geral recusado',
    support_ticket_escalated: 'Ticket encaminhado ao Suporte Geral',
    support_ticket_reopened: 'Ticket de suporte reaberto',
    support_ticket_priority: 'Prioridade do ticket alterada',
    support_ticket_rated: 'Atendimento avaliado pelo cliente',
    support_ticket_transferred: 'Atendimento transferido',
    support_sla_changed: 'SLA do suporte alterado',
    support_ticket_tagged: 'Etiqueta de ticket adicionada'
  };
  return labels[action] || String(action || 'Atividade registrada');
}

function recordAudit(guild, action, actorId, details, options = {}) {
  const entry = appendAuditEntry(data, {
    action,
    actorId,
    targetId: options.targetId || null,
    orderId: options.orderId || null,
    guildId: guild?.id || null,
    details,
    meta: options.meta || {}
  });

  // A trilha é persistida localmente antes de tentar publicar no Discord.
  saveData();

  // O canal público de funcionamento recebe somente os quatro eventos de pedido
  // solicitados. O histórico completo continua salvo para /auditoria.
  const publicFunctionalityActions = ['order_created', 'friend_confirmed', 'pix_verified', 'order_cancelled'];
  const channelId = data.settings?.performanceChannelId;
  if (guild && channelId && publicFunctionalityActions.includes(entry.action)) {
    const send = channel => {
      if (!channel?.isTextBased()) return;
      const card = embed(
        `📋 ${auditActionLabel(entry.action)}`,
        `${entry.details || 'Sem detalhes adicionais.'}\n` +
        (entry.targetId ? `**Cliente:** <@${entry.targetId}>\n` : '') +
        `**Responsável:** ${entry.actorId ? `<@${entry.actorId}>` : 'Sistema'}\n` +
        (entry.orderId ? `**Pedido:** ${entry.orderId}` : ''),
        0x5865F2
      );
      channel.send({ embeds: [card], allowedMentions: { parse: [] } }).catch(error => {
        console.error('Falha ao publicar evento no canal de funcionamento:', error.message);
      });
    };
    const cached = guild.channels.cache.get(channelId);
    if (cached) send(cached);
    else guild.channels.fetch(channelId).then(send).catch(error => {
      console.error('Canal de funcionamento indisponível:', error.message);
    });
  }
  return entry;
}

async function configureStaffOnlyChannel(guild, channel, purpose = 'registros internos da equipe', roleKeys = Object.keys(ROLE_ALIASES)) {
  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error('Selecione um canal de texto do servidor.');
  }

  await guild.roles.fetch().catch(() => {});
  const botMember = await guild.members.fetchMe();
  const permissions = channel.permissionsFor(botMember);
  if (!permissions?.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error('O bot precisa da permissão Gerenciar Canais para tornar este canal privado para a equipe.');
  }

  // A lista de cargos permitidos depende do canal: funcionamento usa toda a STAFF;
  // entregas usa somente Moderadores, Supervisores (SPV comum) e Recrutas.
  const staffRoles = [...new Set(roleKeys)]
    .map(key => findRole(guild, key))
    .filter(Boolean);

  const staffPermissions = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.SendMessagesInThreads
  ];

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.SendMessagesInThreads
      ]
    },
    ...staffRoles.map(role => ({ id: role.id, allow: staffPermissions })),
    {
      id: guild.ownerId,
      allow: staffPermissions
    },
    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.SendMessagesInThreads,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.ManageMessages
      ]
    }
  ];

  const uniqueOverwrites = [...new Map(overwrites.map(item => [item.id, item])).values()];
  await channel.permissionOverwrites.set(
    uniqueOverwrites,
    `DAWN STORE: restringir canal de ${purpose} somente à equipe`
  );
}

async function configurePublicReadOnlyChannel(guild, channel, purpose = 'auditoria e avisos') {
  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error('Selecione um canal de texto do servidor.');
  }

  const botMember = await guild.members.fetchMe();
  const permissions = channel.permissionsFor(botMember);
  if (!permissions?.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error('O bot precisa da permissão Gerenciar Canais para tornar o canal público e somente leitura.');
  }

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.ReadMessageHistory
      ],
      deny: [
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.SendMessagesInThreads
      ]
    },
    {
      id: guild.ownerId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory
      ]
    },
    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.ManageMessages
      ]
    }
  ];

  const uniqueOverwrites = [...new Map(overwrites.map(item => [item.id, item])).values()];
  await channel.permissionOverwrites.set(
    uniqueOverwrites,
    `DAWN STORE: tornar canal de ${purpose} visível para todos e somente leitura`
  );
}



const SUPPORT_CATEGORY = '💬 | SUPORTE';
const SUPPORT_ROLE_KEYS = [
  'support', 'dedicatedInspector', 'supportGeneral', 'admin', 'head', 'dawn', 'owner'
];

function supportTicketRoleKeys(ticket) {
  return ticket.queue === 'geral'
    ? ['supportGeneral', 'admin', 'head', 'dawn', 'owner']
    : SUPPORT_ROLE_KEYS;
}

async function applySupportTicketPermissions(guild, channel, ticket) {
  await guild.roles.fetch().catch(() => {});
  const allowedKeys = supportTicketRoleKeys(ticket);
  const roleEntries = [];
  for (const key of ['support', 'dedicatedInspector', 'supportGeneral', 'coordinatorGeneral', 'coordinatorSupervisors', 'supervisors', 'admin', 'head', 'dawn', 'owner']) {
    const role = findRole(guild, key);
    if (!role) continue;
    const allowed = allowedKeys.includes(key);
    roleEntries.push(allowed
      ? { id: role.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks] }
      : { id: role.id, deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
  }
  const staffPermissions = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks];
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...roleEntries,
    {
      id: ticket.userId,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, ...(ticket.status === 'open' ? [PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles] : [])],
      deny: ticket.status === 'open' ? [] : [PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles]
    },
    { id: guild.ownerId, allow: staffPermissions },
    { id: client.user.id, allow: [...staffPermissions, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
  ];
  await channel.permissionOverwrites.set([...new Map(overwrites.map(item => [item.id, item])).values()], 'DAWN STORE: permissões do ticket de suporte');
}

function buildSupportTicketControls(ticket) {
  if (ticket.status === 'resolved') {
    const rows = [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('support:reopen:' + ticket.id).setLabel('Reabrir atendimento').setEmoji('↩️').setStyle(ButtonStyle.Primary)
    )];
    if (!ticket.rating) rows.push(new ActionRowBuilder().addComponents(...[1, 2, 3, 4, 5].map(score => new ButtonBuilder()
      .setCustomId('support:rate:' + ticket.id + ':' + score).setLabel(String(score)).setEmoji('⭐')
      .setStyle(score >= 4 ? ButtonStyle.Success : score === 3 ? ButtonStyle.Secondary : ButtonStyle.Danger))));
    return rows;
  }
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('support:claim:' + ticket.id).setLabel('Assumir').setEmoji('🙋').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('support:escalate:' + ticket.id).setLabel('Encaminhar ao Suporte Geral').setEmoji('⬆️').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('support:resolve:' + ticket.id).setLabel('Resolver').setEmoji('✅').setStyle(ButtonStyle.Success)
  )];
}

function buildSupportTicketEmbed(ticket) {
  const queueLabel = ticket.queue === 'geral' ? 'Suporte Geral' : 'Suporte de Dúvidas';
  const priorityLabel = ticket.priority === 'urgente' ? '🔴 Urgente' : ticket.priority === 'alta' ? '🟠 Alta' : '🟢 Normal';
  const slaMinutes = Number(data.settings?.supportSlaMinutes) || 60;
  const overdue = isSupportTicketOverdue(ticket, slaMinutes);
  const statusLabel = ticket.status === 'resolved' ? '✅ Resolvido' : overdue ? '🔴 Fora do prazo (' + slaMinutes + ' min)' : '🟢 Dentro do prazo (' + slaMinutes + ' min)';
  const tagLabel = ticket.tags?.length ? '\n**Etiquetas:** ' + ticket.tags.join(', ') : '';
  const ratingLabel = ticket.rating ? '\n**Avaliação:** ' + ticket.rating.score + '/5 ⭐' : '';
  return embed('🎄 DAWN STORE | TICKET DE SUPORTE',
    '**Protocolo:** ' + ticket.id + '\n' +
    '**Cliente:** <@' + ticket.userId + '>\n' +
    '**Assunto:** ' + ticket.title + '\n' +
    '**Equipe:** ' + queueLabel + '\n' +
    '**Prioridade:** ' + priorityLabel + '\n' +
    '**Status:** ' + statusLabel + '\n' +
    '**Responsável:** ' + (ticket.assignedTo ? '<@' + ticket.assignedTo + '> (' + (ticket.assignedRole || 'Suporte') + ')' : 'Aguardando alguém assumir') +
    tagLabel + ratingLabel +
    (ticket.robloxUsername ? '\n**Roblox:** ' + ticket.robloxUsername : '') +
    '\n\n**Descrição enviada pelo cliente**\n' + ticket.description +
    '\n\n🔐 **Segurança:** ' + (isTicketEvidenceEnabled()
      ? 'as mensagens deste atendimento são registradas em arquivo criptografado para auditoria. Não envie senhas, códigos de verificação ou dados bancários.'
      : 'o arquivo criptografado de auditoria ainda não está ativado neste bot. Não envie senhas, códigos de verificação ou dados bancários.')
  , ticket.status === 'resolved' ? 0x2D9D78 : 0xB93838);
}

async function updateSupportTicketMessage(guild, ticket) {
  const channel = guild.channels.cache.get(ticket.channelId) || await guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel?.isTextBased()) return false;
  if (!ticket.messageId) return false;
  const message = await channel.messages.fetch(ticket.messageId).catch(() => null);
  if (!message) return false;
  await message.edit({ embeds: [buildSupportTicketEmbed(ticket)], components: buildSupportTicketControls(ticket) }).catch(() => {});
  return true;
}

async function ensureSupportCategory(guild) {
  await guild.roles.fetch().catch(() => {});
  const roles = rolesFor(guild, SUPPORT_ROLE_KEYS);
  const missing = ['support', 'supportGeneral'].filter(key => !findRole(guild, key));
  if (missing.length) throw new Error('Crie ou confira os cargos Suporte de Dúvidas e Suporte Geral antes de abrir tickets.');
  const category = await ensureCategory(guild, SUPPORT_CATEGORY, roles);
  const access = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks];
  await category.permissionOverwrites.set([
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...roles.map(role => ({ id: role.id, allow: access })),
    { id: guild.ownerId, allow: access },
    { id: client.user.id, allow: [...access, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
  ], 'DAWN STORE: manter a categoria de suporte privada');
  return category;
}

async function openSupportTicket(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const existing = getOpenSupportTicketByUser(data, interaction.guildId, interaction.user.id);
  if (existing) {
    const existingChannel = interaction.guild.channels.cache.get(existing.channelId) || await interaction.guild.channels.fetch(existing.channelId).catch(() => null);
    return await interaction.editReply({ content: existingChannel
      ? 'Você já tem um atendimento aberto: ' + existingChannel + ' (protocolo ' + existing.id + ').'
      : 'Você já possui um ticket de suporte aberto (' + existing.id + '). Peça à equipe para verificar o canal.' });
  }
  let channel = null;
  let createdTicketId = null;
  try {
    const category = await ensureSupportCategory(interaction.guild);
    const username = norm(interaction.user.username).replace(/\s+/g, '-').slice(0, 28) || 'cliente';
    channel = await interaction.guild.channels.create({
      name: ('duvida-' + username).slice(0, 95),
      type: ChannelType.GuildText,
      parent: category.id,
      topic: 'Ticket de suporte • cliente ' + interaction.user.id
    });
    const ticket = createSupportTicket(data, {
      guildId: interaction.guildId,
      userId: interaction.user.id,
      username: interaction.user.username,
      channelId: channel.id,
      title: interaction.fields.getTextInputValue('support-title'),
      description: interaction.fields.getTextInputValue('support-description'),
      robloxUsername: interaction.fields.getTextInputValue('support-roblox')
    });
    createdTicketId = ticket.id;
    await applySupportTicketPermissions(interaction.guild, channel, ticket);
    saveData();
    const role = findRole(interaction.guild, 'support');
    const general = findRole(interaction.guild, 'supportGeneral');
    const roleMentions = [role?.id, general?.id].filter(Boolean);
    const firstMessage = await channel.send({
      content: '<@' + interaction.user.id + '> ' + roleMentions.map(id => '<@&' + id + '>').join(' '),
      embeds: [buildSupportTicketEmbed(ticket)],
      components: buildSupportTicketControls(ticket),
      allowedMentions: { users: [interaction.user.id], roles: roleMentions }
    });
    ticket.messageId = firstMessage.id;
    saveData();
    recordAudit(interaction.guild, 'support_ticket_created', interaction.user.id, 'Ticket de suporte ' + ticket.id + ' aberto: ' + ticket.title + '.', {
      targetId: interaction.user.id, meta: { ticketId: ticket.id, queue: ticket.queue }
    });
    return await interaction.editReply({ content: '✅ Seu atendimento foi aberto: ' + channel + '\nProtocolo: **' + ticket.id + '**. A equipe de dúvidas foi notificada.' });
  } catch (error) {
    if (createdTicketId) delete data.supportTickets[createdTicketId];
    if (createdTicketId) saveData();
    if (channel) await channel.delete('Falha ao abrir ticket de suporte').catch(() => {});
    console.error('Falha ao abrir ticket de suporte:', error);
    return await interaction.editReply({ content: '❌ Não consegui abrir seu ticket. Confira os cargos e as permissões do bot. Detalhe: ' + String(error.message || error).slice(0, 250) });
  }
}

async function handleSupportOpenButton(interaction) {
  const modal = new ModalBuilder().setCustomId('support:submit').setTitle('Abrir dúvida • DAWN STORE');
  const title = new TextInputBuilder().setCustomId('support-title').setLabel('Qual é o assunto da sua dúvida?').setStyle(TextInputStyle.Short).setMinLength(5).setMaxLength(100).setRequired(true).setPlaceholder('Ex.: prazo de entrega, pagamento, estoque...');
  const description = new TextInputBuilder().setCustomId('support-description').setLabel('Explique sua dúvida com detalhes').setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1500).setRequired(true).setPlaceholder('Conte o que aconteceu e o que você precisa saber.');
  const roblox = new TextInputBuilder().setCustomId('support-roblox').setLabel('Seu usuário do Roblox (opcional)').setStyle(TextInputStyle.Short).setMaxLength(40).setRequired(false).setPlaceholder('Não informe senha ou código de acesso.');
  modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(description),
    new ActionRowBuilder().addComponents(roblox)
  );
  return await interaction.showModal(modal);
}

async function handleSupportButton(interaction) {
  const [, action, ticketId, scoreValue] = interaction.customId.split(':');
  const ticket = data.supportTickets?.[ticketId];
  if (!ticket || ticket.guildId !== interaction.guildId || ticket.channelId !== interaction.channelId) {
    return await interaction.reply({ content: 'Ticket de suporte não encontrado neste canal.', flags: MessageFlags.Ephemeral });
  }
  const actor = await interaction.guild.members.fetch(interaction.user.id);
  if (action === 'rate') {
    if (interaction.user.id !== ticket.userId) return await interaction.reply({ content: 'Somente o cliente que abriu o atendimento pode avaliar.', flags: MessageFlags.Ephemeral });
    try {
      const rating = rateSupportTicket(data, ticketId, interaction.user.id, Number(scoreValue), '');
      const staffId = ticket.resolvedBy || ticket.assignedTo;
      if (staffId) {
        data.ratings ||= [];
        data.ratings.push({ staffId, score: rating.score, createdAt: rating.createdAt, supportTicketId: ticket.id, type: 'support' });
        if (data.ratings.length > 5000) data.ratings.splice(0, data.ratings.length - 5000);
      }
      saveData();
      recordAudit(interaction.guild, 'support_ticket_rated', interaction.user.id, 'Cliente avaliou o ticket ' + ticket.id + ' com ' + rating.score + '/5.', { targetId: staffId || ticket.userId, meta: { ticketId: ticket.id, score: rating.score } });
      await interaction.message.edit({ embeds: [buildSupportTicketEmbed(ticket)], components: buildSupportTicketControls(ticket) }).catch(() => {});
      return await interaction.reply({ content: '⭐ Obrigado pela avaliação! Você deu **' + rating.score + '/5** para este atendimento.', flags: MessageFlags.Ephemeral });
    } catch (error) {
      return await interaction.reply({ content: 'ℹ️ ' + error.message, flags: MessageFlags.Ephemeral });
    }
  }
  if (action === 'reopen') {
    if (interaction.user.id !== ticket.userId && !isSupportStaff(actor)) {
      return await interaction.reply({ content: 'Somente o cliente ou a equipe de suporte pode reabrir este atendimento.', flags: MessageFlags.Ephemeral });
    }
    try {
        reopenSupportTicket(data, ticketId, interaction.user.id, 'Atendimento reaberto pelo botão.');
      await applySupportTicketPermissions(interaction.guild, interaction.channel, ticket);
      await interaction.channel.setName(('duvida-' + norm(ticket.username).replace(/\s+/g, '-')).slice(0, 95)).catch(() => {});
      saveData();
      recordAudit(interaction.guild, 'support_ticket_reopened', interaction.user.id, 'Ticket de suporte ' + ticket.id + ' reaberto.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
      await interaction.message.edit({ embeds: [buildSupportTicketEmbed(ticket)], components: buildSupportTicketControls(ticket) }).catch(() => {});
      await interaction.channel.send({ content: '↩️ Atendimento reaberto. A equipe continuará por aqui.', allowedMentions: { parse: [] } });
      return await interaction.reply({ content: '✅ Atendimento reaberto.', flags: MessageFlags.Ephemeral });
    } catch (error) {
      return await interaction.reply({ content: '❌ ' + error.message, flags: MessageFlags.Ephemeral });
    }
  }
  if (!isSupportStaff(actor)) return await interaction.reply({ content: '⛔ Esta ação é exclusiva do Suporte de Dúvidas, Suporte Geral e liderança.', flags: MessageFlags.Ephemeral });
  if (ticket.queue === 'geral' && !isSupportGeneral(actor)) return await interaction.reply({ content: '⛔ Este caso já foi encaminhado ao Suporte Geral.', flags: MessageFlags.Ephemeral });
  if (action === 'claim') {
    if (ticket.assignedTo && ticket.assignedTo !== actor.id && !isSupportGeneral(actor)) {
      return await interaction.reply({ content: 'Este atendimento já foi assumido por <@' + ticket.assignedTo + '>.', flags: MessageFlags.Ephemeral });
    }
    assignSupportTicket(data, ticketId, actor.id, staffRoleLabel(actor));
    saveData();
    recordAudit(interaction.guild, 'support_ticket_claimed', actor.id, 'Ticket de suporte ' + ticket.id + ' assumido pelo botão.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
    await updateSupportTicketMessage(interaction.guild, ticket);
    await interaction.channel.send({ content: '🙋 Atendimento assumido por <@' + actor.id + '>.', allowedMentions: { users: [actor.id] } });
    return await interaction.reply({ content: '✅ Você assumiu este atendimento.', flags: MessageFlags.Ephemeral });
  }
  if (action === 'escalate') {
    if (ticket.queue === 'geral') return await interaction.reply({ content: 'Este ticket já está na fila do Suporte Geral.', flags: MessageFlags.Ephemeral });
    const doubtsRole = findRole(interaction.guild, 'support');
    if (!isSupportGeneral(actor) && (!doubtsRole || !actor.roles.cache.has(doubtsRole.id))) {
      return await interaction.reply({ content: 'Somente Suporte de Dúvidas ou Suporte Geral pode encaminhar um caso.', flags: MessageFlags.Ephemeral });
    }
    escalateSupportTicket(data, ticketId, actor.id, 'Encaminhado para análise do Suporte Geral.');
    await applySupportTicketPermissions(interaction.guild, interaction.channel, ticket);
    saveData();
    recordAudit(interaction.guild, 'support_ticket_escalated', actor.id, 'Ticket ' + ticket.id + ' encaminhado ao Suporte Geral.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
    await updateSupportTicketMessage(interaction.guild, ticket);
    const general = findRole(interaction.guild, 'supportGeneral');
    await interaction.channel.send({ content: '⬆️ Este caso foi encaminhado ao **Suporte Geral**. ' + (general ? '<@&' + general.id + '>' : ''), allowedMentions: { roles: general ? [general.id] : [] } });
    return await interaction.reply({ content: '✅ Ticket encaminhado ao Suporte Geral.', flags: MessageFlags.Ephemeral });
  }
  if (action === 'resolve') {
    if (ticket.assignedTo && ticket.assignedTo !== actor.id && !isSupportGeneral(actor)) {
      return await interaction.reply({ content: 'Este atendimento está sob responsabilidade de <@' + ticket.assignedTo + '>.', flags: MessageFlags.Ephemeral });
    }
    resolveSupportTicket(data, ticketId, actor.id, 'Atendimento resolvido pela equipe.');
    await applySupportTicketPermissions(interaction.guild, interaction.channel, ticket);
    await interaction.channel.setName(('resolvido-' + interaction.channel.name).slice(0, 95)).catch(() => {});
    saveData();
    recordAudit(interaction.guild, 'support_ticket_resolved', actor.id, 'Ticket ' + ticket.id + ' resolvido pelo botão.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
    await updateSupportTicketMessage(interaction.guild, ticket);
    await interaction.channel.send({ content: '✅ O atendimento foi marcado como resolvido. O cliente pode reabrir pelo botão caso ainda precise de ajuda.', allowedMentions: { parse: [] } });
    return await interaction.reply({ content: '✅ Atendimento resolvido e registrado.', flags: MessageFlags.Ephemeral });
  }
  return await interaction.reply({ content: 'Ação de suporte desconhecida.', flags: MessageFlags.Ephemeral });
}

async function changeStaffTrack(actor, target, track) {
  const supportTrack = ['support_doubts', 'support_general', 'dedicated_inspector'].includes(track);
  const recruitSupervisor = findRole(actor.guild, 'supervisorRecruits');
  const canAssignDoubtsChoice = track === 'support_doubts' &&
    recruitSupervisor && actor.roles.cache.has(recruitSupervisor.id);
  if (!isStaffManager(actor) || (supportTrack && !isSupportGeneral(actor) && !canAssignDoubtsChoice)) {
    return { ok: false, message: '⛔ Esta trilha só pode ser definida pela liderança ou pelo Supervisor dos Recrutas ao registrar a escolha de Suporte de Dúvidas.' };
  }
  if (target.id === target.guild.ownerId || target.id === actor.id || rankOf(target) <= rankOf(actor)) {
    return { ok: false, message: '⛔ Você só pode alterar a trilha de membros abaixo do seu próprio nível.' };
  }

  const destinations = {
    recruit: 'recruit',
    recruit_mod: 'recruitMod',
    moderator: 'moderators',
    mod_senior: 'modSenior',
    mod_chief: 'modChief',
    supervisor_recruits: 'supervisorRecruits',
    support_doubts: 'support',
    dedicated_inspector: 'dedicatedInspector',
    support_general: 'supportGeneral'
  };
  const destinationKey = destinations[track] || null;
  const destinationRole = destinationKey ? findRole(target.guild, destinationKey) : null;
  const has = key => {
    const role = findRole(target.guild, key);
    return Boolean(role && target.roles.cache.has(role.id));
  };

  const prerequisites = {
    recruit_mod: { key: 'recruit', label: 'Recruta (Vigilante)' },
    moderator: { key: 'recruitMod', label: 'Recruta (Mod)' },
    support_doubts: { key: 'recruitMod', label: 'Recruta (Mod)' },
    mod_senior: { key: 'moderators', label: 'Moderadores (Ticket On)' },
    mod_chief: { key: 'modSenior', label: 'Moderador Sênior' },
    dedicated_inspector: { key: 'support', label: 'Suporte de Dúvidas' }
  };
  const prerequisite = prerequisites[track];
  if (prerequisite && !has(prerequisite.key)) {
    return { ok: false, message: '⛔ Para receber esta função, o membro precisa estar em **' + prerequisite.label + '**.' };
  }

  if (track === 'support_general') {
    const pendingRequest = listSupportGeneralRequests(data).find(item => item.userId === target.id);
    if (!has('support') || !pendingRequest) {
      return { ok: false, message: 'ℹ️ Para entrar no Suporte Geral, a pessoa precisa estar no Suporte de Dúvidas e ter enviado /suporte-pedir-geral voluntariamente.' };
    }
  }
  if (destinationKey && !destinationRole) {
    return { ok: false, message: '❌ Não encontrei o cargo de destino. Confira o nome exato dos cargos no servidor.' };
  }
  const destinationRank = destinationKey ? STAFF_ORDER.indexOf(destinationKey) : -1;
  if (destinationRank >= 0 && destinationRank <= rankOf(actor)) {
    return { ok: false, message: '⛔ Você não pode atribuir um cargo igual ou superior ao seu nível.' };
  }

  const allRoles = [...new Set([...STAFF_ORDER, 'support', 'supportGeneral'])]
    .map(key => findRole(target.guild, key))
    .filter(Boolean);
  if (allRoles.some(role => target.roles.cache.has(role.id) && !role.editable) ||
      (destinationRole && !destinationRole.editable)) {
    return { ok: false, message: '❌ O cargo do bot precisa ficar acima dos cargos que serão alterados.' };
  }

  const previous = allRoles.filter(role => target.roles.cache.has(role.id)).map(role => role.name);

  // Inspetor é um reconhecimento acumulável: mantém o cargo de Suporte de Dúvidas.
  if (track === 'dedicated_inspector') {
    try {
      if (!target.roles.cache.has(destinationRole.id)) {
        await target.roles.add(destinationRole, 'DAWN STORE: reconhecimento de membro dedicado do suporte');
      }
    } catch (error) {
      return { ok: false, message: '❌ Não consegui adicionar o Inspetor: ' + String(error.message || error).slice(0, 180) };
    }
    recordAudit(target.guild, 'staff_track_changed', actor.id, target.user.tag + ': recebeu Inspetor de Membros Dedicados e manteve Suporte de Dúvidas.', { targetId: target.id, meta: { track } });
    await log(target.guild, embed('🔎 RECONHECIMENTO DO SUPORTE', 'Membro: <@' + target.id + '>\nResponsável: <@' + actor.id + '>\n**Suporte de Dúvidas + Inspetor de Membros Dedicados**'));
    return { ok: true, message: '✅ <@' + target.id + '> recebeu **Inspetor de Membros Dedicados** e manteve **Suporte de Dúvidas**.' };
  }

  try {
    const remove = allRoles.filter(role => target.roles.cache.has(role.id) && role.id !== destinationRole?.id);
    if (remove.length) {
      await target.roles.remove(remove, 'DAWN STORE: trilha alterada por ' + actor.user.tag);
    }
    if (destinationRole && !target.roles.cache.has(destinationRole.id)) {
      await target.roles.add(destinationRole, 'DAWN STORE: trilha definida por ' + actor.user.tag);
    }
  } catch (error) {
    return { ok: false, message: '❌ Não consegui alterar os cargos: ' + String(error.message || error).slice(0, 180) };
  }

  if (track === 'support_general') {
    decideSupportGeneralRequest(data, target.id, actor.id, true, 'Aprovado pela liderança.');
    saveData();
  }
  const newName = destinationRole?.name || 'Sem cargo da trilha';
  recordAudit(target.guild, 'staff_track_changed', actor.id, target.user.tag + ': ' + (previous.join(', ') || 'sem cargo') + ' → ' + newName + '.', { targetId: target.id, meta: { track } });
  await log(target.guild, embed('🧭 TRILHA DA STAFF ATUALIZADA', 'Membro: <@' + target.id + '>\nResponsável: <@' + actor.id + '>\nAntes: ' + (previous.join(', ') || 'Sem cargo') + '\nDepois: **' + newName + '**'));
  return { ok: true, message: '✅ Trilha de <@' + target.id + '> atualizada: **' + newName + '**.' };
}
async function getSupportTicketFromCurrentChannel(interaction) {
  return getSupportTicketByChannel(data, interaction.channelId);
}

async function fetchStoredMessage(guild, channelId, messageId) {
  if (!channelId || !messageId) return null;
  const channel = guild.channels.cache.get(channelId)
    || await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) return null;
  const message = await channel.messages.fetch(messageId).catch(() => null);
  return message ? { channel, message } : null;
}

function makeFeatureId(prefix) {
  return `${prefix}-${randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`;
}

function buildGiveawayEmbed(giveaway) {
  const ended = giveaway.status === 'ended';
  const lines = [
    `🎁 **Prêmio:** ${giveaway.prize}`,
    `👥 **Participantes:** ${giveaway.entries.length}`,
    `🏆 **Vencedores:** ${giveaway.winnerCount}`,
    ended
      ? `✅ **Encerrado em:** <t:${Math.floor(Date.parse(giveaway.endedAt) / 1000)}:f>`
      : `⏰ **Termina:** <t:${Math.floor(Date.parse(giveaway.endsAt) / 1000)}:R>`
  ];
  if (ended) {
    lines.push(giveaway.winners?.length
      ? `🎉 **Resultado:** ${giveaway.winners.map(id => `<@${id}>`).join(', ')}`
      : '😕 **Resultado:** não houve participantes.');
  } else {
    lines.push('Clique no botão para participar. Entrada gratuita; uma participação por pessoa.');
  }
  return embed(ended ? '🎁 SORTEIO ENCERRADO' : '🎁 SORTEIO DA DAWN STORE', lines.join('\n'), 0xB93838);
}

function buildCommunityEventEmbed(event) {
  const closed = event.status === 'closed';
  return embed(
    closed ? '📅 EVENTO ENCERRADO' : '🎉 EVENTO DA COMUNIDADE',
    `**${event.title}**\n\n${event.description}\n\n` +
    `🕒 **Quando:** ${event.when}\n` +
    `✅ **Vão participar:** ${event.attendees.length}\n` +
    `❌ **Não vão:** ${event.declined.length}\n` +
    (closed ? '🔒 Inscrições encerradas.' : 'Confirme sua presença nos botões abaixo.'),
    0x2D9D78
  );
}

function buildSuggestionEmbed(suggestion) {
  return embed(
    `💡 SUGESTÃO ${suggestion.id}`,
    `${suggestion.text}

` +
    `Enviada por <@${suggestion.userId}>
` +
    `👍 **Apoios:** ${suggestion.voters.length}
` +
    'Apoie uma vez para ajudar a equipe a priorizar as ideias.',
    0xE5A93D
  );
}

async function handleGiveawayJoin(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.customId.split(':')[2];
  const giveaway = data.giveaways.find(item => item.id === id);
  if (!giveaway || giveaway.guildId !== interaction.guildId || giveaway.channelId !== interaction.channelId || giveaway.status !== 'active' || Date.parse(giveaway.endsAt) <= Date.now()) {
    return interaction.editReply({ content: 'Este sorteio não está mais recebendo participantes ou não pertence a este canal.' });
  }
  if (giveaway.entries.includes(interaction.user.id)) {
    return interaction.editReply({ content: 'Você já está participando deste sorteio. 🍀' });
  }
  giveaway.entries.push(interaction.user.id);
  saveData();
  const stored = await fetchStoredMessage(interaction.guild, giveaway.channelId, giveaway.messageId);
  if (stored) await stored.message.edit({ embeds: [buildGiveawayEmbed(giveaway)] }).catch(() => {});
  return interaction.editReply({ content: '✅ Sua participação foi registrada. Boa sorte!' });
}

async function finishGiveaway(guild, giveaway, actorId = null) {
  if (!giveaway || giveaway.status !== 'active') return false;
  if (giveawayLocks.has(giveaway.id)) return false;
  giveawayLocks.add(giveaway.id);
  try {
    giveaway.winners = drawUniqueWinners(giveaway.entries, giveaway.winnerCount);
    giveaway.status = 'ended';
    giveaway.endedAt = new Date().toISOString();
    giveaway.endedBy = actorId;
    saveData();

    const stored = await fetchStoredMessage(guild, giveaway.channelId, giveaway.messageId);
    if (stored) {
      await stored.message.edit({ embeds: [buildGiveawayEmbed(giveaway)], components: [] }).catch(() => {});
      const winnerText = giveaway.winners.length
        ? `🎉 Parabéns ${giveaway.winners.map(id => `<@${id}>`).join(', ')}! Vocês ganharam **${giveaway.prize}**.`
        : `O sorteio de **${giveaway.prize}** foi encerrado sem participantes.`;
      await stored.channel.send({
        content: winnerText,
        allowedMentions: { users: giveaway.winners || [] }
      }).catch(() => {});
    }

    recordAudit(guild, 'giveaway_ended', actorId, `Sorteio ${giveaway.id} encerrado; ${giveaway.winners.length} vencedor(es).`, {
      meta: { giveawayId: giveaway.id, participants: giveaway.entries.length, winners: giveaway.winners.length }
    });
    return true;
  } finally {
    giveawayLocks.delete(giveaway.id);
  }
}

async function processDueGiveaways(clientOrGuild) {
  const due = data.giveaways.filter(item => item.status === 'active' && Date.parse(item.endsAt) <= Date.now());
  for (const giveaway of due) {
    let guild = clientOrGuild;
    if (clientOrGuild?.guilds?.cache) {
      guild = clientOrGuild.guilds.cache.get(giveaway.guildId)
        || await clientOrGuild.guilds.fetch(giveaway.guildId).catch(() => null);
    }
    if (guild?.channels) await finishGiveaway(guild, giveaway, null);
  }
}

async function handleEventRsvp(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const [, action, id] = interaction.customId.split(':');
  const event = data.communityEvents.find(item => item.id === id);
  if (!event || event.guildId !== interaction.guildId || event.channelId !== interaction.channelId || event.status !== 'open') return interaction.editReply({ content: 'Este evento está encerrado ou não existe neste canal.' });

  event.attendees = event.attendees.filter(userId => userId !== interaction.user.id);
  event.declined = event.declined.filter(userId => userId !== interaction.user.id);
  if (action === 'join') event.attendees.push(interaction.user.id);
  else if (action === 'leave') event.declined.push(interaction.user.id);
  else return interaction.editReply({ content: 'Ação de evento inválida.' });

  saveData();
  const stored = await fetchStoredMessage(interaction.guild, event.channelId, event.messageId);
  if (stored) await stored.message.edit({ embeds: [buildCommunityEventEmbed(event)] }).catch(() => {});
  return interaction.editReply({ content: action === 'join' ? '✅ Presença confirmada!' : 'Registro atualizado. Você marcou que não vai participar.' });
}

async function handleSuggestionVote(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.customId.split(':')[2];
  const suggestion = data.suggestions.find(item => item.id === id);
  if (!suggestion || suggestion.guildId !== interaction.guildId || suggestion.channelId !== interaction.channelId || suggestion.status !== 'open') return interaction.editReply({ content: 'Sugestão não encontrada ou encerrada neste canal.' });
  if (suggestion.voters.includes(interaction.user.id)) return interaction.editReply({ content: 'Seu apoio já foi contabilizado.' });

  suggestion.voters.push(interaction.user.id);
  saveData();
  const stored = await fetchStoredMessage(interaction.guild, suggestion.channelId, suggestion.messageId);
  if (stored) await stored.message.edit({ embeds: [buildSuggestionEmbed(suggestion)] }).catch(() => {});
  return interaction.editReply({ content: '👍 Seu apoio foi registrado!' });
}

async function handleCustomerRating(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const [, scoreRaw, orderId] = interaction.customId.split(':');
  const score = Number(scoreRaw);
  const order = data.orders[orderId];
  const canRate = order && (order.status === 'completed' || (Boolean(order.closeAcceptedAt) && ['open', 'cancelled'].includes(order.status)));
  if (!order || order.guildId !== interaction.guildId || order.channelId !== interaction.channelId || !canRate) return interaction.editReply({ content: 'Este pedido não está disponível para avaliação.' });
  if (order.userId !== interaction.user.id) return interaction.editReply({ content: 'Somente o cliente deste pedido pode avaliar.' });
  if (order.ratingAt) return interaction.editReply({ content: 'Você já avaliou este atendimento. Obrigado!' });
  if (!Number.isInteger(score) || score < 1 || score > 5) return interaction.editReply({ content: 'Nota inválida.' });

  order.ratingAt = new Date().toISOString();
  order.ratingScore = score;
  data.ratings.push({
    orderId,
    userId: interaction.user.id,
    staffId: order.assignedTo || order.completedBy || null,
    score,
    createdAt: order.ratingAt
  });
  saveData();
  recordAudit(interaction.guild, 'rating_submitted', interaction.user.id, `Cliente avaliou o pedido ${orderId} com ${score}/5.`, {
    orderId,
    targetId: order.assignedTo || order.completedBy || null,
    meta: { score }
  });
  await interaction.message.edit({ components: [] }).catch(() => {});
  return interaction.editReply({ content: `⭐ Obrigado pela avaliação de ${score}/5! Ela ajuda a melhorar a DAWN STORE.` });
}

function formatStaffPerformance(members, metrics) {
  const metricById = new Map(metrics.map(item => [item.id, item]));
  const rows = members.map(member => metricById.get(member.id)).filter(Boolean);
  const active = rows.filter(item => item.completed || item.firstResponses || item.claimed || item.friendChecks || item.pixVerified || item.supportClaimed || item.supportResolved || item.supportEscalated || item.supportReopened);
  const inactive = rows.filter(item => !item.lastActivityAt);
  const top = active.slice(0, 8).map((item, index) => {
    const rating = item.averageRating === null ? 'sem nota' : `${item.averageRating.toFixed(1)}/5 (${item.ratingCount})`;
    const response = item.averageResponseMinutes === null ? '—' : `${item.averageResponseMinutes.toFixed(0)} min`;
    const supportWork = (item.supportClaimed || 0) + (item.supportResolved || 0) + (item.supportEscalated || 0) + (item.supportReopened || 0);
    const supportSummary = supportWork ? `, ${item.supportClaimed || 0} assumido(s), ${item.supportResolved || 0} resolvido(s), ${item.supportEscalated || 0} encaminhado(s), ${item.supportReopened || 0} reaberto(s)` : '';
    return `**${index + 1}.** <@${item.id}> (${item.role}) — ${item.completed} entrega(s), ${item.firstResponses} primeira(s) resposta(s)${supportSummary}, nota ${rating}, resposta média ${response}`;
  });
  return {
    top: top.length ? top.join('\n') : 'Ainda não há atividade suficiente para montar um ranking confiável.',
    inactive: inactive.length ? inactive.slice(0, 10).map(item => `<@${item.id}>`).join(', ') : 'Todos possuem alguma atividade registrada no período.'
  };
}

// =========================================================
// CATEGORIAS E PERMISSÕES
// =========================================================

const SALES_TICKET_ROLE_KEYS = [
  'owner', 'dawn', 'head', 'coordinatorGeneral', 'coordinatorSupervisors',
  'admin', 'supervisors', 'modSenior'
];

function salesTicketRoles(guild) {
  return rolesFor(guild, SALES_TICKET_ROLE_KEYS);
}

function salesCategoryOverwrites(guild, staffRoles) {
  return ticketOverwrites(guild, guild.ownerId, staffRoles)
    .filter(entry => entry.id !== guild.ownerId);
}

async function ensureCategory(guild, categoryName, staffRoles) {
  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },

    ...staffRoles.map(role => ({
      id: role.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks
      ]
    })),

    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels
      ]
    }
  ];

  let category = guild.channels.cache.find(ch =>
    ch.type === ChannelType.GuildCategory &&
    ch.name === categoryName
  );

  if (!category) {
    category = await guild.channels.create({
      name: categoryName,
      type: ChannelType.GuildCategory,
      permissionOverwrites: overwrites
    });
  } else {
    await category.permissionOverwrites.set(
      salesCategoryOverwrites(guild, staffRoles),
      'DAWN STORE: atualizar quem pode acessar a categoria de pedidos'
    );
  }

  return category;
}

function ticketOverwrites(guild, userId, staffRoles) {
  return [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },

    ...staffRoles.map(role => ({
      id: role.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks
      ]
    })),

    {
      id: userId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks
      ]
    },

    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages
      ]
    }
  ];
}

// =========================================================
// HIERARQUIA E STAFF
// =========================================================

function isStaffManager(member) {
  if (!member || member.user?.bot) return false;
  if (isOrderManager(member)) return true;
  return ['coordinatorGeneral', 'coordinatorSupervisors', 'modChief', 'supervisorRecruits'].some(key => {
    const role = findRole(member.guild, key);
    return role && member.roles.cache.has(role.id);
  });
}

function canChangeStaff(actor, target) {
  return (
    isStaffManager(actor) &&
    target.id !== target.guild.ownerId &&
    rankOf(target) > rankOf(actor)
  );
}

async function changeStaff(actor, target, action) {
  const guild = actor.guild;

  if (!canChangeStaff(actor, target)) {
    return {
      ok: false,
      message: '⛔ Você só pode alterar funcionários abaixo do seu próprio nível.'
    };
  }
  const guidedTrackKeys = [
    'support', 'supportGeneral', 'dedicatedInspector', 'recruit', 'recruitMod',
    'moderators', 'modSenior', 'modChief', 'supervisorRecruits'
  ];
  if (guidedTrackKeys.some(key => {
    const role = findRole(guild, key);
    return role && target.roles.cache.has(role.id);
  })) {
    return { ok: false, message: 'ℹ️ Este membro está em uma trilha com etapas próprias. Use /staff-trilha para respeitar a escolha entre Suporte e Moderação e os requisitos de cada etapa.' };
  }

  const allRoles = STAFF_ORDER
    .map(key => findRole(guild, key))
    .filter(Boolean);

  if (allRoles.some(role =>
    target.roles.cache.has(role.id) && !role.editable
  )) {
    return {
      ok: false,
      message: '❌ O cargo do bot precisa ficar acima dos cargos que serão alterados.'
    };
  }

  let currentRank = rankOf(target);

  if (currentRank >= STAFF_ORDER.length) {
    currentRank = STAFF_ORDER.length;
  }

  let newRank;

  if (action === 'promote') {
    newRank = currentRank - 1;
  } else if (action === 'demote') {
    newRank = currentRank + 1;
  } else {
    newRank = STAFF_ORDER.length;
  }

  if (action === 'promote' && newRank < 0) {
    return {
      ok: false,
      message: '⛔ Esse funcionário já está no topo da hierarquia.'
    };
  }

  if (newRank <= rankOf(actor)) {
    return {
      ok: false,
      message: '⛔ Você não pode promover alguém ao seu nível ou acima dele.'
    };
  }

  const destinationKey =
    newRank < STAFF_ORDER.length
      ? STAFF_ORDER[newRank]
      : null;

  const destinationRole =
    destinationKey ? findRole(guild, destinationKey) : null;

  if (destinationKey && !destinationRole) {
    return {
      ok: false,
      message: `❌ Não encontrei o cargo ${destinationKey}.`
    };
  }

  if (destinationRole && !destinationRole.editable) {
    return {
      ok: false,
      message: '❌ O cargo de destino está acima do cargo do bot.'
    };
  }

  const previousRole =
    currentRank < STAFF_ORDER.length
      ? findRole(guild, STAFF_ORDER[currentRank])
      : null;

  try {
    const remove = allRoles.filter(role =>
      target.roles.cache.has(role.id) &&
      role.id !== destinationRole?.id
    );

    if (remove.length) {
      await target.roles.remove(
        remove,
        `Alteração de equipe por ${actor.user.tag}`
      );
    }

    if (
      destinationRole &&
      !target.roles.cache.has(destinationRole.id)
    ) {
      await target.roles.add(
        destinationRole,
        `Alteração de equipe por ${actor.user.tag}`
      );
    }

  } catch (error) {
    console.error('Erro alterando cargo:', error);

    return {
      ok: false,
      message: '❌ Falha ao alterar cargos. Confira Gerenciar Cargos e a posição do bot.'
    };
  }

  const previousName = previousRole?.name || 'Sem cargo de equipe';
  const newName = destinationRole?.name || 'Sem cargo de equipe';

  const verb =
    action === 'promote'
      ? 'PROMOVIDO'
      : action === 'demote'
        ? 'REBAIXADO'
        : 'DESLIGADO';

  await log(
    guild,
    embed(
      `👥 FUNCIONÁRIO ${verb}`,
      `Membro: <@${target.id}>\n` +
      `Responsável: <@${actor.id}>\n` +
      `Antes: **${previousName}**\n` +
      `Depois: **${newName}**`
    )
  );
  const auditAction = action === 'promote' ? 'staff_promoted' : action === 'demote' ? 'staff_demoted' : 'staff_dismissed';
  recordAudit(guild, auditAction, actor.id, `${target.user.tag}: ${previousName} → ${newName}.`, { targetId: target.id });

  return {
    ok: true,
    message: `✅ <@${target.id}>: **${previousName}** → **${newName}**.`
  };
}

async function publishHierarchy(guild, channel) {
  // Atualiza o cache antes de contar apenas membros humanos (sem exibir nomes).
  await guild.members.fetch().catch(() => {});
  const result = embed(
    '🌅 DAWN STORE | HIERARQUIA OFICIAL',
    'Estrutura de cargos e quantidade de membros por função. A publicação não mostra nomes individuais nem o cargo pessoal de proprietário.'
  );

  for (const group of HIERARCHY_GROUPS) {
    const role = findRole(guild, group.key);
    if (!role) {
      result.addFields({ name: group.label, value: '⚠️ Cargo ainda não criado.' });
      continue;
    }
    const humanCount = [...role.members.values()].filter(member => !member.user?.bot).length;
    result.addFields({
      name: group.label,
      value: '👥 **' + humanCount + '** membro(s).'
    });
  }

  await channel.send({ embeds: [result], allowedMentions: { parse: [] } });
}

async function ensureModerationRoles(guild) {
  await guild.roles.fetch().catch(() => {});
  const botMember = await guild.members.fetchMe();
  if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    throw new Error('O bot precisa da permissão Gerenciar Cargos.');
  }
  const supervisors = findRole(guild, 'supervisors');
  const recruit = findRole(guild, 'recruit');
  if (!supervisors) {
    throw new Error('Não encontrei Supervisores (Ticket On). Confira o nome exato do cargo.');
  }
  if (!recruit) {
    throw new Error('Não encontrei Recruta (Vigilante). Confira o nome exato do cargo.');
  }
  if (botMember.roles.highest.position <= supervisors.position ||
      botMember.roles.highest.position <= recruit.position) {
    throw new Error('Mova o cargo do bot para cima de Supervisores (Ticket On) e Recruta (Vigilante) e execute novamente.');
  }

  // Cria somente cargos que estejam faltando; não reordena cargos já organizados manualmente.
  const created = [];
  for (const definition of MODERATION_ROLE_DEFINITIONS) {
    let role = findRole(guild, definition.key);
    if (!role) {
      role = await guild.roles.create({
        name: definition.name,
        color: definition.color,
        hoist: true,
        mentionable: false,
        permissions: [],
        reason: 'DAWN STORE: criação de cargo ausente da hierarquia'
      });
      created.push(role.name);
    }
  }

  await guild.roles.fetch().catch(() => {});
  return {
    created,
    roles: MODERATION_ROLE_DEFINITIONS.map(definition => findRole(guild, definition.key)).filter(Boolean)
  };
}
async function publishStaffManual(channel) {
  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error('Escolha um canal de texto do servidor.');
  }
  const definitions = commands.map(command => command.toJSON());
  const sections = buildStaffManualSections(definitions);
  for (const section of sections) {
    await channel.send({
      embeds: [embed(section.title, section.description, 0x5865F2)],
      allowedMentions: { parse: [] }
    });
  }

  // Recruta (Mod) escolhe sua própria trilha depois da avaliação do Supervisor dos Recrutas.
  const choicePanel = embed(
    '🧭 RECRUTA (MOD) | ESCOLHA SUA TRILHA',
    'Depois da etapa de formação e da conversa com o Supervisor dos Recrutas, escolha **uma** das trilhas abaixo. A escolha remove Recruta (Mod) e registra a decisão para a liderança.\n\n' +
    '🔨 **Moderadores (Punidores):** para quem quer cuidar das regras e aplicar punições autorizadas.\n' +
    '🎫 **Suporte de Dúvidas:** para quem prefere atender perguntas de clientes e encaminhar casos complexos.'
  );
  const choiceRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('staff:recruit-choice:moderators')
      .setLabel('Escolher Moderação')
      .setEmoji('🔨')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('staff:recruit-choice:support')
      .setLabel('Escolher Suporte')
      .setEmoji('🎫')
      .setStyle(ButtonStyle.Primary)
  );
  await channel.send({
    embeds: [choicePanel],
    components: [choiceRow],
    allowedMentions: { parse: [] }
  });
  return sections.length + 1;
}

// =========================================================
// PEDIDOS: RESERVA, LIBERAÇÃO E ABERTURA
// =========================================================

// Trava por cliente: impede dois pedidos ao mesmo tempo.
const creating = new Set();

// Trava por pedido: impede dois cliques simultâneos no mesmo ticket.
const busyOrders = new Set();
const storeCarts = new Map();

function makeOrderId() {
  return `DS-${Date.now().toString().slice(-8)}-${randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
}

// Devolve a unidade reservada ao estoque, marcando o pedido como cancelado.
function releaseOrder(orderId, reason, by = 'sistema') {
  const order = data.orders[orderId];

  if (!order || order.status !== 'open') return false;

  order.status = 'cancelled';
  order.cancelledBy = by;
  order.cancelReason = reason;
  order.cancelledAt = new Date().toISOString();
  releaseCouponReservation(order);

  saveData();

  return true;
}

function getStoreCart(userId, guildId) {
  const cart = storeCarts.get(userId);
  if (!cart || cart.guildId !== guildId || isStoreCartExpired(cart)) {
    storeCarts.delete(userId);
    return null;
  }
  return cart;
}

function buildStoreCartEmbed(userId, cart, title = '🛒 DAWN STORE | SEU CARRINHO') {
  const lines = cart.items.map((fruit, index) =>
    '**' + (index + 1) + '. ' + fruit + '** — ' + money(fruitPrice(fruit))
  );
  const baseTotal = storeCartTotal(cart.items, fruitPrice);
  const customerPrice = loyaltyPriceFor(userId, baseTotal);
  const discountLine = customerPrice.discountPercent
    ? '\n🎖️ Clube DAWN: ' + customerPrice.discountPercent + '% OFF (economia de ' + money(customerPrice.discountAmount) + ')'
    : '';
  return embed(
    title,
    lines.join('\n') + '\n\n**Frutas no carrinho:** ' + cart.items.length + '/' + MAX_STORE_CART_ITEMS +
    '\n**Total:** ' + money(customerPrice.finalPrice ?? baseTotal) + discountLine +
    '\n\nEscolha **Pegar mais uma fruta** para continuar ou **Ir para pagamento** para abrir seu ticket e receber a cobrança Pix.'
  );
}

function buildStoreCartActionRow(cart) {
  const addDisabled = cart.items.length >= MAX_STORE_CART_ITEMS;
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('store:cart:checkout')
      .setLabel('Ir para pagamento')
      .setEmoji('💳')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('store:cart:add')
      .setLabel(addDisabled ? 'Limite de 4 frutas atingido' : 'Pegar mais uma fruta')
      .setEmoji(addDisabled ? '🔒' : '➕')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(addDisabled)
  );
}

function buildStoreCartCategoryMenu(cart) {
  const options = Object.entries(FRUITS)
    .filter(([, group]) => group.fruits.some(fruit =>
      !cart.items.includes(fruit) && availableAcrossAccounts(fruit) > 0 && Number(fruitPrice(fruit)) > 0
    ))
    .map(([key, group]) => ({
      label: group.label,
      value: key,
      emoji: group.emoji,
      description: group.fruits.filter(fruit =>
        !cart.items.includes(fruit) && availableAcrossAccounts(fruit) > 0 && Number(fruitPrice(fruit)) > 0
      ).length + ' fruta(s) disponível(is)'
    }));
  if (!options.length) return null;
  return new StringSelectMenuBuilder()
    .setCustomId('store:cart:category')
    .setPlaceholder('🍈 Escolha a categoria da próxima fruta')
    .addOptions(options);
}

function buildStoreCartFruitMenu(groupKey, cart, userId) {
  const group = FRUITS[groupKey];
  if (!group) return null;
  const options = group.fruits
    .filter(fruit => !cart.items.includes(fruit) && availableAcrossAccounts(fruit) > 0 && Number(fruitPrice(fruit)) > 0)
    .map(fruit => {
      const priced = loyaltyPriceFor(userId, fruitPrice(fruit));
      const priceText = priced.finalPrice === null
        ? 'Preço em atualização'
        : money(priced.finalPrice) + (priced.discountPercent ? ' (-' + priced.discountPercent + '% Clube DAWN)' : '');
      return {
        label: fruit,
        value: fruit,
        description: (priceText + ' • ' + availableAcrossAccounts(fruit) + ' disponível(is)').slice(0, 100)
      };
    });
  if (!options.length) return null;
  return new StringSelectMenuBuilder()
    .setCustomId('store:cart:fruit:' + groupKey)
    .setPlaceholder('Escolha mais uma fruta ' + group.label.toLowerCase())
    .addOptions(options);
}

async function addFruitToStoreCart(interaction, fruit) {
  const info = fruitInfo(fruit);
  if (!info) {
    return await interaction.reply({ content: 'Fruta inválida.', flags: MessageFlags.Ephemeral });
  }
  if (availableAcrossAccounts(info.fruit) < 1) {
    return await interaction.update({
      content: '😕 **' + info.fruit + '** está sem estoque. Use o botão abaixo para receber um aviso de reposição.',
      embeds: [],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('stock:watch:' + info.fruit)
          .setLabel('Avisar quando voltar')
          .setEmoji('🔔')
          .setStyle(ButtonStyle.Secondary)
      )]
    });
  }
  if (!(Number(fruitPrice(info.fruit)) > 0)) {
    return await interaction.update({
      content: '⚠️ **' + info.fruit + '** está sem preço cadastrado no momento. Escolha outra fruta ou avise a equipe.',
      embeds: [],
      components: []
    });
  }

  let cart = getStoreCart(interaction.user.id, interaction.guildId);
  if (!cart) {
    cart = createStoreCart(interaction.user.id, interaction.guildId);
    storeCarts.set(interaction.user.id, cart);
  }

  const result = addStoreCartFruit(cart, info.fruit);
  if (!result.ok) {
    return await interaction.update({
      embeds: [buildStoreCartEmbed(interaction.user.id, cart)],
      components: [buildStoreCartActionRow(cart)]
    });
  }

  return await interaction.update({
    content: null,
    embeds: [buildStoreCartEmbed(interaction.user.id, cart)],
    components: [buildStoreCartActionRow(cart)],
    allowedMentions: { parse: [] }
  });
}

async function handleStoreCartButton(interaction) {
  const action = interaction.customId.split(':')[2];
  const cart = getStoreCart(interaction.user.id, interaction.guildId);
  if (!cart) {
    return await interaction.reply({
      content: '⏳ Seu carrinho expirou. Abra /loja e escolha as frutas novamente.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (action === 'show') {
    return await interaction.update({
      content: null,
      embeds: [buildStoreCartEmbed(interaction.user.id, cart)],
      components: [buildStoreCartActionRow(cart)]
    });
  }

  if (action === 'add') {
    if (cart.items.length >= MAX_STORE_CART_ITEMS) {
      return await interaction.update({
        embeds: [buildStoreCartEmbed(interaction.user.id, cart, '🔒 LIMITE DO CARRINHO ALCANÇADO')],
        components: [buildStoreCartActionRow(cart)]
      });
    }
    const menu = buildStoreCartCategoryMenu(cart);
    if (!menu) {
      return await interaction.update({
        embeds: [buildStoreCartEmbed(interaction.user.id, cart, '📦 TODAS AS FRUTAS DISPONÍVEIS JÁ ESTÃO NO CARRINHO')],
        components: [buildStoreCartActionRow(cart)]
      });
    }
    return await interaction.update({
      content: '➕ Escolha a categoria da próxima fruta. Você ainda pode adicionar ' +
        (MAX_STORE_CART_ITEMS - cart.items.length) + ' fruta(s).',
      embeds: [],
      components: [
        new ActionRowBuilder().addComponents(menu),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('store:cart:show')
            .setLabel('Voltar ao carrinho')
            .setEmoji('🛒')
            .setStyle(ButtonStyle.Secondary)
        )
      ]
    });
  }

  if (action === 'checkout') {
    let baseTotal;
    try {
      baseTotal = storeCartTotal(cart.items, fruitPrice);
    } catch (error) {
      return await interaction.update({
        content: '❌ ' + error.message + ' Remova essa fruta do carrinho voltando ao catálogo.',
        embeds: [buildStoreCartEmbed(interaction.user.id, cart)],
        components: [buildStoreCartActionRow(cart)]
      });
    }
    const items = [...cart.items];
    const info = {
      fruit: items.join(' + '),
      items,
      price: baseTotal,
      rarity: 'Carrinho • ' + items.length + ' fruta(s)'
    };
    storeCarts.delete(interaction.user.id);
    await interaction.update({
      content: '🧾 Carrinho confirmado. Estou preparando seu pedido...',
      embeds: [],
      components: []
    });
    return await openOrder(interaction, info);
  }

  return await interaction.reply({ content: 'Ação do carrinho inválida.', flags: MessageFlags.Ephemeral });
}

async function handleStoreCartSelect(interaction) {
  const cart = getStoreCart(interaction.user.id, interaction.guildId);
  if (!cart) {
    return await interaction.reply({
      content: '⏳ Seu carrinho expirou. Abra /loja e escolha as frutas novamente.',
      flags: MessageFlags.Ephemeral
    });
  }

  if (interaction.customId === 'store:cart:category') {
    const groupKey = interaction.values[0];
    const menu = buildStoreCartFruitMenu(groupKey, cart, interaction.user.id);
    if (!menu) {
      return await interaction.update({
        content: 'Essa categoria não tem frutas disponíveis que ainda não estejam no seu carrinho.',
        embeds: [buildStoreCartEmbed(interaction.user.id, cart)],
        components: [
          buildStoreCartActionRow(cart),
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('store:cart:add').setLabel('Escolher outra categoria').setEmoji('➕').setStyle(ButtonStyle.Secondary)
          )
        ]
      });
    }
    return await interaction.update({
      content: '🍈 Escolha a próxima fruta. O limite é de quatro frutas por pedido.',
      embeds: [],
      components: [
        new ActionRowBuilder().addComponents(menu),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId('store:cart:show')
            .setLabel('Voltar ao carrinho')
            .setEmoji('🛒')
            .setStyle(ButtonStyle.Secondary)
        )
      ]
    });
  }

  if (interaction.customId.startsWith('store:cart:fruit:')) {
    const groupKey = interaction.customId.split(':')[3];
    const fruit = interaction.values[0];
    if (!FRUITS[groupKey]?.fruits.includes(fruit)) {
      return await interaction.reply({ content: 'Fruta inválida para essa categoria.', flags: MessageFlags.Ephemeral });
    }
    return await addFruitToStoreCart(interaction, fruit);
  }

  return await interaction.reply({ content: 'Seleção de carrinho inválida.', flags: MessageFlags.Ephemeral });
}

async function handleResenhaCommand(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const configuredChannel = data.settings?.communityChannelId
    ? await interaction.guild.channels.fetch(data.settings.communityChannelId).catch(() => null)
    : null;
  const destination = configuredChannel?.isTextBased()
    ? configuredChannel
    : interaction.channel;
  if (!destination?.isTextBased() || typeof destination.send !== 'function') {
    return await interaction.editReply('❌ Não encontrei um canal público para publicar a resenha. Configure com /configurar-comunidade.');
  }

  const prompt = RESENHA_PROMPTS[Math.floor(Math.random() * RESENHA_PROMPTS.length)];
  try {
    await destination.send({
      embeds: [embed('🎉 DAWN STORE | HORA DA RESENHA', prompt + '\n\nResponda aqui no chat e marque a galera para participar.')],
      allowedMentions: { parse: [] }
    });
    return await interaction.editReply('✅ Resenha publicada em ' + destination + '.');
  } catch (error) {
    console.error('Falha ao publicar a resenha da comunidade:', error);
    return await interaction.editReply('❌ Não consegui publicar a resenha. Confira as permissões de Ver Canal e Enviar Mensagens.');
  }
}

async function openOrder(interaction, info) {
  const lock = `${interaction.guildId}:${interaction.user.id}`;

  if (creating.has(lock)) {
    const response = {
      content: '⏳ Seu pedido já está sendo preparado.',
      flags: MessageFlags.Ephemeral
    };
    return interaction.deferred || interaction.replied
      ? await interaction.followUp(response)
      : await interaction.reply(response);
  }

  creating.add(lock);

  let orderId = null;
  let channel = null;

  try {
    if (!interaction.deferred && !interaction.replied) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    }

    const guild = interaction.guild;
    const user = interaction.user;

    // Daqui até a reserva não há await:
    // nenhum outro cliente consegue pegar a mesma unidade no meio.
    const existing = Object.values(data.orders).find(o =>
      o.guildId === guild.id &&
      o.userId === user.id &&
      o.status === 'open' &&
      o.type !== 'doubt'
    );

    if (existing) {
      const ch = existing.channelId
        ? guild.channels.cache.get(existing.channelId)
        : null;

      return await interaction.editReply({
        content: ch
          ? `Você já possui um pedido aberto: ${ch}`
          : 'Você já possui um pedido aberto.'
      });
    }

    const requestedFruits = Array.isArray(info.items) ? info.items : [info.fruit];
    const allocations = requestedFruits.map(fruit => {
      const account = chooseAccount(fruit);
      return {
        fruit,
        account,
        robloxUsername: account ? robloxUsernameForAccount(account) : null
      };
    });
    const missingFruits = allocations.filter(item => !item.account).map(item => item.fruit);

    if (missingFruits.length) {
      const notifyButtons = missingFruits.slice(0, 5).map(fruit =>
        new ButtonBuilder()
          .setCustomId(`stock:watch:${fruit}`)
          .setLabel(`Avisar: ${fruit}`)
          .setEmoji('🔔')
          .setStyle(ButtonStyle.Secondary)
      );
      const components = notifyButtons.length
        ? [new ActionRowBuilder().addComponents(notifyButtons)]
        : [];
      return await interaction.editReply({
        content: `😕 Ainda não temos **${missingFruits.join(', ')}** no estoque. Nenhum pedido foi criado. Clique abaixo para receber um aviso quando voltar.`,
        components
      });
    }

    const account = allocations[0].account;
    const savedPrice = Number(info.price) > 0 ? Number(info.price) : fruitPrice(info.fruit);
    const customerPrice = loyaltyPriceFor(user.id, savedPrice);
    orderId = makeOrderId();

    // Reserva todas as unidades do combo antes de qualquer await.
    data.orders[orderId] = {
      id: orderId,
      type: 'trade',
      guildId: guild.id,
      channelId: null,
      messageId: null,
      userId: user.id,
      username: user.username,
      fruit: info.fruit,
      items: allocations,
      rarity: info.rarity || (allocations.length > 1 ? 'Combo' : '—'),
      account,
      robloxUsername: [...new Set(allocations.map(item => item.robloxUsername))].join(', '),
      price: customerPrice.finalPrice ?? savedPrice,
      basePrice: customerPrice.basePrice ?? savedPrice,
      loyaltyDiscountPercent: customerPrice.discountPercent,
      loyaltyDiscountAmount: customerPrice.discountAmount,
      loyaltyTierAtOrder: customerPrice.tier.key,
      loyaltySpendAtOrder: loyaltySpendFor(user.id),
      loyaltyPriceBeforeCoupon: customerPrice.finalPrice ?? savedPrice,
      couponCode: null,
      couponDiscountPercent: 0,
      couponDiscountAmount: 0,
      couponBasePrice: null,
      status: 'open',
      assignedTo: null,
      friendConfirmedAt: null,
      pixIssuedAt: null,
      pixPaidAt: null,
      createdAt: new Date().toISOString()
    };

    try {
      saveData();
    } catch (error) {
      delete data.orders[orderId];
      orderId = null;
      throw error;
    }

    try {
      await guild.roles.fetch();

      const staffRoles = salesTicketRoles(guild);

      if (!staffRoles.length) {
        throw new Error('Cargos autorizados não encontrados.');
      }

      const category = await ensureCategory(
        guild,
        SALES_CATEGORY,
        staffRoles
      );

      const activePosition = activeTradeOrders().findIndex(item => item.id === orderId) + 1;
      const safeTicketName = ticketChannelName(data.orders[orderId], activePosition || 1);

      channel = await guild.channels.create({
        name: safeTicketName,
        type: ChannelType.GuildText,
        parent: category.id,
        topic: `Pedido ${info.fruit} | Cliente ${user.id}`,
        permissionOverwrites: ticketOverwrites(
          guild,
          user.id,
          staffRoles
        )
      });

      const order = data.orders[orderId];

      order.channelId = channel.id;
      saveData();

      const orderEmbed = buildOrderEmbed(order);

      const controls = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`order:claim:${orderId}`)
          .setLabel('Assumir pedido')
          .setEmoji('🙋')
          .setStyle(ButtonStyle.Primary),

        new ButtonBuilder()
          .setCustomId(`order:friend:${orderId}`)
          .setLabel('Confirmar amizade')
          .setEmoji('🤝')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`order:confirm:${orderId}`)
          .setLabel('Confirmar troca')
          .setEmoji('✅')
          .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
          .setCustomId(`order:cancel:${orderId}`)
          .setLabel('Cancelar pedido')
          .setEmoji('❌')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`order:close:${orderId}`)
          .setLabel('Encerrar atendimento')
          .setEmoji('🔒')
          .setStyle(ButtonStyle.Secondary)
      );

      const pingRoles = rolesFor(
        guild,
        ['supervisors', 'coordinatorGeneral', 'coordinatorSupervisors']
      ).map(r => r.id);

      const message = await channel.send({
        content: `<@${user.id}> ${pingRoles.map(id => `<@&${id}>`).join(' ')}`,
        embeds: [orderEmbed],
        components: [controls],
        allowedMentions: {
          users: [user.id],
          roles: pingRoles
        }
      });

      order.messageId = message.id;
      saveData();
      await refreshQueueDisplays(guild);
      for (const item of allocations) await checkLowStock(guild, item.fruit);

      await log(
        guild,
        embed(
          '🛒 NOVO PEDIDO',
          `Pedido **${orderId}** de **${info.fruit}** criado por <@${user.id}>.\n` +
          `Canal: ${channel}\n` +
          `Frutas/contas reservadas: ${allocations.map(item => `${item.fruit} → ${item.account} (${item.robloxUsername})`).join('; ')}.`
        )
      );
      recordAudit(guild, 'order_created', user.id, `Pedido ${orderId}: ${info.fruit}; estoque reservado.`, {
        orderId, targetId: user.id, meta: { fruit: info.fruit, items: allocations, account, price: order.price || null }
      });

      return await interaction.editReply({
        content: `✅ Pedido **${orderId}** criado: ${channel}`
      });

    } catch (error) {
      // Algo falhou depois da reserva: devolve a unidade e apaga o canal, se ele existir.
      if (orderId) {
        releaseOrder(orderId, 'falha ao criar o ticket');
      }

      if (channel) {
        await channel.delete('Pedido não concluído').catch(console.error);
      }

      throw error;
    }

  } catch (error) {
    console.error('Erro ao abrir pedido:', error);

    await interaction.editReply({
      content: '❌ Não consegui criar o ticket. Confira as permissões de canais do bot.'
    }).catch(() => {});

  } finally {
    creating.delete(lock);
  }
}

// =========================================================
// PAINEL DA LOJA
// =========================================================

function buildStorePanel() {
  const christmas = isChristmasTheme();
  const totalUnitsAvailable = Object.values(FRUITS).flatMap(group => group.fruits)
    .reduce((sum, fruit) => sum + availableAcrossAccounts(fruit), 0);
  const fruitTypesAvailable = Object.values(FRUITS).flatMap(group => group.fruits)
    .filter(fruit => availableAcrossAccounts(fruit) > 0).length;
  const queueStart = data.settings?.queueStartHour ?? 13;
  const queueEnd = data.settings?.queueEndHour ?? 18;
  const bundlesText = Object.values(STORE_BUNDLES).map(bundle =>
    "• **" + bundle.name + "** — " + money(bundle.price) + "\n  " + bundle.description
  ).join("\n");
  const panel = embed(
    christmas ? "🎄 DAWN STORE | EXPERIÊNCIA DE COMPRA" : "🌅 DAWN STORE | EXPERIÊNCIA DE COMPRA",
    (christmas
      ? "🎁 **Temporada especial da DAWN STORE!**\n"
      : "✨ **Bem-vindo à nova experiência DAWN STORE!**\n") +
    "Escolha uma categoria e monte seu carrinho com até quatro frutas diferentes no mesmo pedido.\n\n" +
    "🔎 Pesquise com **/buscar-fruta** • ⭐ Salve com **/favorito-adicionar**\n" +
    "🔔 Receba alertas de reposição e de queda de preço com **/alerta-preco**.\n" +
    "📦 O estoque é conferido e reservado antes da criação de cada ticket.\n" +
    "🤝 Pagamento e troca são acompanhados dentro do ticket oficial.",
    christmas ? 0xB93838 : GOLD
  );

  if (client.user) {
    const botAvatar = client.user.displayAvatarURL({ extension: "png", size: 256 });
    panel.setAuthor({ name: "DAWN STORE • CATÁLOGO OFICIAL", iconURL: botAvatar });
    panel.setThumbnail(botAvatar);
  }

  panel.addFields(
    {
      name: "🛒 COMO COMPRAR",
      value: "① Escolha uma categoria e uma fruta.\n② Use **Pegar mais uma fruta** para adicionar até quatro frutas diferentes.\n③ Confira o total e clique em **Ir para pagamento**.\n④ O bot reserva o estoque e abre o ticket para a cobrança Pix.",
      inline: false
    },
    {
      name: "🆕 🎁 COMBOS EM DESTAQUE • VALE A PENA",
      value: bundlesText.slice(0, 1024),
      inline: false
    },
    {
      name: "🎖️ CLUBE DAWN | DESCONTO PROGRESSIVO",
      value: "R$ 50: 3% • R$ 100: 5% • R$ 200: 7% • R$ 350: 9% • R$ 500: 11% • R$ 750: 13% • R$ 1.000: 15%\nConsulte seu progresso com **/fidelidade**.",
      inline: false
    },
    {
      name: "📦 DISPONIBILIDADE AGORA",
      value: "**" + totalUnitsAvailable + "** unidade(s) disponíveis\n**" +
        fruitTypesAvailable + "** tipo(s) de fruta com estoque\nO menu mostra os preços atualizados.",
      inline: true
    },
    {
      name: "🕐 ATENDIMENTO",
      value: (isQueueHours() ? "🟢 Fila dentro do horário" : "🕐 Fora do horário da fila") +
        "\n" + queueStart + "h às " + queueEnd + "h (Brasília)\nSeu pedido continua registrado na fila.",
      inline: true
    },
    ...Object.values(FRUITS).map(group => {
      const availableTypes = group.fruits.filter(fruit => availableAcrossAccounts(fruit) > 0).length;
      const availableUnits = group.fruits.reduce((sum, fruit) => sum + availableAcrossAccounts(fruit), 0);
      return {
        name: group.emoji + " " + group.label,
        value: availableTypes + "/" + group.fruits.length + " com estoque • " + availableUnits + " unidade(s)",
        inline: true
      };
    })
  );

  if (isHttpUrl(STORE_BANNER_URL)) panel.setImage(STORE_BANNER_URL);

  const menu = new StringSelectMenuBuilder()
    .setCustomId("store:rarity")
    .setPlaceholder(christmas ? "🎁 Escolha como deseja comprar" : "🍈 Escolha uma categoria")
    .addOptions([
      {
        label: "🆕 Combos • VALE A PENA",
        value: "bundles",
        emoji: "🎁",
        description: "Pacotes especiais com preço fechado"
      },
      {
        label: "⭐ Meus favoritos",
        value: "favorites",
        emoji: "⭐",
        description: "Acesse suas frutas salvas"
      },
      ...Object.entries(FRUITS).map(([key, group]) => ({
        label: group.label,
        value: key,
        emoji: group.emoji,
        description: group.fruits.filter(fruit => availableAcrossAccounts(fruit) > 0).length +
          " de " + group.fruits.length + " com estoque"
      }))
    ]);

  return {
    embeds: [panel],
    components: [new ActionRowBuilder().addComponents(menu)]
  };
}

async function refreshPublishedStorePanel(guild) {
  const channelId = data.settings?.storePanelChannelId;
  const messageId = data.settings?.storePanelMessageId;
  if (!channelId || !messageId || !guild || guild.id !== GUILD_ID) return false;

  const channel = guild.channels.cache.get(channelId)
    || await guild.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased() || !channel.messages) return false;

  const message = await channel.messages.fetch(messageId).catch(() => null);
  if (!message || message.author.id !== client.user.id) return false;

  await message.edit(buildStorePanel());
  return true;
}

// =========================================================
// COMANDOS
// =========================================================


function buildCloseTicketRow(orderId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`order:close:${orderId}`)
      .setLabel('Encerrar atendimento')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Secondary)
  );
}

function buildCloseDecisionRow(orderId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`order:delete:yes:${orderId}`)
      .setLabel('Sim, excluir')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`order:delete:no:${orderId}`)
      .setLabel('Não, manter aberto')
      .setEmoji('↩️')
      .setStyle(ButtonStyle.Secondary)
  );
}

const APPLICATION_QUESTIONS = [
  [
    { key: 'preferredName', label: 'Como devemos te chamar?', short: true, maxLength: 80, placeholder: 'Nome ou apelido' },
    { key: 'age', label: 'Qual é sua idade?', short: true, maxLength: 3, placeholder: 'Sua idade' },
    { key: 'discordId', label: 'Qual é seu ID do Discord?', short: true, maxLength: 25, placeholder: 'ID numérico da sua conta' },
    { key: 'robloxUsername', label: 'Qual é seu usuário do Roblox?', short: true, maxLength: 40, placeholder: 'Seu nick no Roblox' },
    { key: 'timezone', label: 'Qual é seu fuso/horário?', short: true, maxLength: 80, placeholder: 'Cidade, país ou fuso horário' }
  ],
  [
    { key: 'previousStaff', label: 'Você já foi staff em outro servidor?', short: false, maxLength: 700, placeholder: 'Conte sua experiência ou diga que ainda não teve' },
    { key: 'previousRoles', label: 'Quais servidores e cargos já teve?', short: false, maxLength: 700, placeholder: 'Cite servidores, cargos e responsabilidades' },
    { key: 'staffDuration', label: 'Por quanto tempo trabalhou como staff?', short: true, maxLength: 120, placeholder: 'Ex.: 3 meses, 1 ano...' },
    { key: 'moderationTools', label: 'Quais ferramentas de moderação conhece?', short: false, maxLength: 700, placeholder: 'Bots, comandos e ferramentas que já usou' },
    { key: 'motivation', label: 'Por que quer entrar na DAWN STORE?', short: false, maxLength: 700, placeholder: 'Explique sua motivação' }
  ],
  [
    { key: 'difficultCustomer', label: 'Como lidaria com um cliente agressivo?', short: false, maxLength: 700, placeholder: 'Explique como resolveria a situação' },
    { key: 'mute', label: 'Em que situação aplicaria um mute?', short: false, maxLength: 700, placeholder: 'Quando e por quanto tempo, conforme as regras' },
    { key: 'warning', label: 'Quando aplicaria uma advertência?', short: false, maxLength: 700, placeholder: 'Dê exemplos de situações' },
    { key: 'staffAbuse', label: 'E se outro staff abusar do cargo?', short: false, maxLength: 700, placeholder: 'Como agiria e a quem comunicaria' },
    { key: 'promotionDemotion', label: 'Quando indicaria promoção ou rebaixamento?', short: false, maxLength: 700, placeholder: 'Quais critérios usaria' }
  ],
  [
    { key: 'discordBots', label: 'Quais bots/ferramentas do Discord sabe usar?', short: false, maxLength: 700, placeholder: 'Cite bots, comandos e tarefas' },
    { key: 'bloxFruits', label: 'Conhece Blox Fruits, frutas e valores?', short: false, maxLength: 700, placeholder: 'Conte o que sabe sobre o jogo e o mercado' },
    { key: 'inventory', label: 'Como conferiria e organizaria o estoque?', short: false, maxLength: 700, placeholder: 'Explique como evitaria erros nas entregas' },
    { key: 'availability', label: 'Quais dias e horários tem disponíveis?', short: false, maxLength: 700, placeholder: 'Informe dias e horários em que pode ajudar' },
    { key: 'additionalInfo', label: 'Algo mais que queira contar à equipe?', short: false, maxLength: 700, required: false, placeholder: 'Resposta opcional' }
  ]
];

const APPLICATION_SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function applicationLeadershipRoles(guild) {
  return ["dawn", "head", "admin"].map(key => findRole(guild, key));
}

function isApplicationLeadership(member) {
  if (!member || member.user?.bot) return false;
  if (member.id === member.guild.ownerId) return true;
  return ["owner", "dawn", "head", "admin"].some(key => {
    const role = findRole(member.guild, key);
    return role && member.roles.cache.has(role.id);
  });
}

function applicationTicketOverwrites(guild, userId, leadershipRoles) {
  const allow = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks
  ];
  const ownerRole = findRole(guild, "owner");
  const entries = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...leadershipRoles.map(role => ({ id: role.id, allow })),
    ...(ownerRole ? [{ id: ownerRole.id, allow }] : []),
    {
      id: userId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks
      ]
    },
    {
      id: guild.ownerId,
      allow
    },
    {
      id: client.user.id,
      allow: [
        ...allow,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages
      ]
    }
  ];
  return [...new Map(entries.map(entry => [entry.id, entry])).values()];
}

async function ensureApplicationCategory(guild, leadershipRoles) {
  const categoryName = "📨 | CANDIDATURAS";
  let category = guild.channels.cache.find(channel =>
    channel.type === ChannelType.GuildCategory &&
    norm(channel.name) === norm(categoryName)
  );
  const staffAllow = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.AttachFiles,
    PermissionFlagsBits.EmbedLinks
  ];
  const ownerRole = findRole(guild, "owner");
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...leadershipRoles.map(role => ({ id: role.id, allow: staffAllow })),
    ...(ownerRole ? [{ id: ownerRole.id, allow: staffAllow }] : []),
    { id: guild.ownerId, allow: staffAllow },
    {
      id: client.user.id,
      allow: [...staffAllow, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages]
    }
  ];
  if (!category) {
    category = await guild.channels.create({
      name: categoryName,
      type: ChannelType.GuildCategory,
      permissionOverwrites: [...new Map(overwrites.map(entry => [entry.id, entry])).values()]
    });
  } else {
    await category.permissionOverwrites.set(
      [...new Map(overwrites.map(entry => [entry.id, entry])).values()],
      "DAWN STORE: manter a categoria de candidaturas privada para a liderança"
    );
  }
  return category;
}

function buildApplicationQuestionEmbeds() {
  return APPLICATION_QUESTIONS.map((questions, groupIndex) => {
    const firstNumber = groupIndex * 5 + 1;
    const description = questions.map((question, index) => {
      const number = firstNumber + index;
      const optional = question.required === false ? " _(opcional)_" : "";
      return "**" + number + ". " + question.label + "**" + optional;
    }).join("\n\n");
    return embed(
      "📝 PERGUNTAS " + firstNumber + "–" + (firstNumber + questions.length - 1),
      description,
      isChristmasTheme() ? 0xB93838 : GOLD
    );
  });
}

function buildApplicationSubmitRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("application:submit")
      .setLabel("Enviar candidatura para análise")
      .setEmoji("📨")
      .setStyle(ButtonStyle.Success)
  );
}

function buildInterviewFinishRow(userId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("application:finish-interview:" + userId)
      .setLabel("Registrar entrevista na análise")
      .setEmoji("📋")
      .setStyle(ButtonStyle.Primary)
  );
}

async function openApplicationTicket(interaction, mode) {
  if (!interaction.guild) {
    return await interaction.reply({
      content: "Este formulário só pode ser iniciado dentro do servidor.",
      flags: MessageFlags.Ephemeral
    });
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  data.formSessions ||= {};
  const userId = interaction.user.id;
  const existing = data.formSessions[userId];
  if (existing && existing.guildId === interaction.guildId && !existing.submittedAt &&
      existing.channelId && Date.now() - (Date.parse(existing.createdAt) || 0) < APPLICATION_SESSION_MAX_AGE_MS) {
    const existingChannel = interaction.guild.channels.cache.get(existing.channelId)
      || await interaction.guild.channels.fetch(existing.channelId).catch(() => null);
    if (existingChannel) {
      return await interaction.editReply({
        content: "Você já tem uma candidatura aberta: " + existingChannel + ". Continue por lá para não perder suas respostas."
      });
    }
  }
  if (existing) delete data.formSessions[userId];

  const leadershipRoles = applicationLeadershipRoles(interaction.guild);
  if (leadershipRoles.some(role => !role)) {
    saveData();
    return await interaction.editReply({
      content: "Não encontrei os três cargos necessários: Supervisor Dawn, Supervisor Head e Supervisor Admin. Confira os nomes dos cargos e tente novamente."
    });
  }

  const category = await ensureApplicationCategory(interaction.guild, leadershipRoles);
  const username = norm(interaction.user.username).replace(/\s+/g, "-").slice(0, 35) || "candidato";
  const channelPrefix = mode === "personal" ? "entrevista-" : "formulario-";
  const channel = await interaction.guild.channels.create({
    name: (channelPrefix + username).slice(0, 95),
    type: ChannelType.GuildText,
    parent: category.id,
    topic: "Candidatura " + mode + " • usuário " + userId,
    permissionOverwrites: applicationTicketOverwrites(interaction.guild, userId, leadershipRoles)
  });

  const session = {
    applicationId: randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase(),
    guildId: interaction.guildId,
    userId,
    username: interaction.user.username,
    mode,
    channelId: channel.id,
    categoryId: category.id,
    createdAt: new Date().toISOString(),
    status: "open",
    responses: [],
    reviewPartsSent: []
  };
  data.formSessions[userId] = session;
  saveData();

  try {
    if (mode === "bot") {
      const intro = embed(
        "🤖 DAWN STORE | FORMULÁRIO PELO BOT",
        "Responda às **20 perguntas** abaixo diretamente neste ticket.\n\n" +
        "Para ficar mais fácil, organize suas respostas em blocos: **1–5, 6–10, 11–15 e 16–20**. " +
        "Pode enviar mais de uma mensagem por bloco. Numere as respostas para a liderança conseguir avaliar tudo.\n\n" +
        "Quando terminar, clique em **Enviar candidatura para análise**. Você pode mandar correções antes de enviar."
      );
      await channel.send({
        content: "<@" + userId + ">",
        embeds: [intro, ...buildApplicationQuestionEmbeds()],
        components: [buildApplicationSubmitRow()],
        allowedMentions: { users: [userId] }
      });
    } else {
      const botMember = await interaction.guild.members.fetchMe();
      const canPingRoles = botMember.permissions.has(PermissionFlagsBits.MentionEveryone) ||
        leadershipRoles.every(role => role.mentionable);
      const roleText = canPingRoles
        ? leadershipRoles.map(role => "<@&" + role.id + ">").join(" ")
        : leadershipRoles.map(role => "**@" + role.name + "**").join(" • ");
      const interviewEmbed = embed(
        "🎙️ DAWN STORE | ENTREVISTA PELO DISCORD",
        "Este ticket foi aberto para uma entrevista pessoal.\n\n" +
        "O candidato e a liderança podem conversar normalmente por aqui. " +
        "Depois da entrevista, um dos três supervisores deve clicar em **Registrar entrevista na análise** para enviar o histórico ao canal privado de análise.\n\n" +
        (canPingRoles ? "A supervisão foi notificada neste ticket." : "⚠️ Os cargos foram identificados, mas o bot não consegue notificá-los. Habilite Menção a @everyone/@cargos para o bot ou torne os três cargos mencionáveis.")
      );
      await channel.send({
        content: roleText + "\n<@" + userId + ">",
        embeds: [interviewEmbed],
        components: [buildInterviewFinishRow(userId)],
        allowedMentions: canPingRoles
          ? { roles: leadershipRoles.map(role => role.id), users: [userId] }
          : { users: [userId], parse: [] }
      });
    }
  } catch (error) {
    delete data.formSessions[userId];
    saveData();
    await channel.delete("Não foi possível iniciar o formulário").catch(() => {});
    throw error;
  }

  recordAudit(interaction.guild, "application_ticket_opened", userId,
    "Ticket de candidatura aberto pelo método " + mode + ".",
    { targetId: userId, meta: { applicationId: session.applicationId, mode } }
  );
  return await interaction.editReply({
    content: "✅ Seu ticket de candidatura está pronto: " + channel + ". " +
      (mode === "bot"
        ? "As 20 perguntas já estão lá. Responda no próprio canal e envie quando terminar."
        : "Os três supervisores foram chamados para conduzir sua entrevista.")
  });
}

function applicationReviewRoles(guild) {
  return [
    'supervisors',
    'coordinatorGeneral',
    'coordinatorSupervisors',
    'supervisorRecruits',
    'dedicatedInspector'
  ].map(key => findRole(guild, key)).filter(Boolean);
}

async function secureApplicationResultsChannel(guild, channel) {
  if (!channel || channel.type !== ChannelType.GuildText) {
    throw new Error("O canal de análise precisa ser um canal de texto.");
  }

  const leadershipRoles = applicationLeadershipRoles(guild);
  if (leadershipRoles.some(role => !role)) {
    throw new Error("Não encontrei os cargos Supervisor Dawn, Supervisor Head e Supervisor Admin.");
  }

  const fullAccess = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.ReadMessageHistory,
    PermissionFlagsBits.EmbedLinks,
    PermissionFlagsBits.AttachFiles
  ];
  const viewOnly = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.ReadMessageHistory
  ];
  const ownerRole = findRole(guild, "owner");
  const reviewRoles = applicationReviewRoles(guild)
    .filter(role => !leadershipRoles.some(leader => leader.id === role.id));
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    ...leadershipRoles.map(role => ({ id: role.id, allow: fullAccess })),
    ...reviewRoles.map(role => ({
      id: role.id,
      allow: viewOnly,
      deny: [PermissionFlagsBits.SendMessages, PermissionFlagsBits.SendMessagesInThreads]
    })),
    ...(ownerRole ? [{ id: ownerRole.id, allow: fullAccess }] : []),
    { id: guild.ownerId, allow: fullAccess },
    {
      id: client.user.id,
      allow: [
        ...fullAccess,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageMessages
      ]
    }
  ];

  await channel.permissionOverwrites.set(
    [...new Map(overwrites.map(entry => [entry.id, entry])).values()],
    "DAWN STORE: liderança e inspetores podem consultar análise de candidaturas"
  );
  return channel;
}

async function configureDawnStaffPermissions(guild) {
  await guild.roles.fetch().catch(() => {});
  await guild.channels.fetch().catch(() => null);

  const botMember = await guild.members.fetchMe();
  if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    throw new Error('O bot precisa de Gerenciar Cargos para configurar os punidores.');
  }
  if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw new Error('O bot precisa de Gerenciar Canais para atualizar os acessos dos tickets e formulários.');
  }

  const punisherRole = findRole(guild, 'moderators');
  if (!punisherRole) {
    throw new Error('Não encontrei o cargo Moderadores (Punidores). Confira o nome do cargo no Discord.');
  }
  if (!punisherRole.editable) {
    throw new Error('O cargo do bot precisa ficar acima de Moderadores (Punidores).');
  }

  // Permissões nativas de moderação: timeout, expulsão, mensagens e auditoria.
  // Banimento, Administrador, Gerenciar Cargos e Gerenciar Canais não são concedidos.
  await punisherRole.setPermissions([
    PermissionFlagsBits.ModerateMembers,
    PermissionFlagsBits.KickMembers,
    PermissionFlagsBits.ManageMessages,
    PermissionFlagsBits.ViewAuditLog
  ], 'DAWN STORE: permissões específicas do cargo Moderadores (Punidores)');

  const salesRoles = salesTicketRoles(guild);
  if (!salesRoles.length) {
    throw new Error('Não encontrei os cargos autorizados para tickets de compra/troca.');
  }

  let updatedCategory = false;
  const category = guild.channels.cache.find(channel =>
    channel.type === ChannelType.GuildCategory &&
    norm(channel.name) === norm(SALES_CATEGORY)
  );
  if (category) {
    await category.permissionOverwrites.set(
      salesCategoryOverwrites(guild, salesRoles),
      'DAWN STORE: acesso aos tickets restrito a Moderador Sênior, coordenadores e supervisores'
    );
    updatedCategory = true;
  }

  let updatedOrders = 0;
  for (const order of Object.values(data.orders || {})) {
    if (order.type !== 'trade' || order.status !== 'open' || !order.channelId) continue;
    const channel = guild.channels.cache.get(order.channelId)
      || await guild.channels.fetch(order.channelId).catch(() => null);
    if (!channel || channel.type !== ChannelType.GuildText) continue;
    await channel.permissionOverwrites.set(
      ticketOverwrites(guild, order.userId, salesRoles),
      'DAWN STORE: aplicar nova equipe autorizada do ticket'
    );
    updatedOrders++;
  }

  let updatedSupportTickets = 0;
  for (const ticket of Object.values(data.supportTickets || {})) {
    if (!ticket || ticket.guildId !== guild.id || ticket.status !== 'open' || !ticket.channelId) continue;
    const channel = guild.channels.cache.get(ticket.channelId)
      || await guild.channels.fetch(ticket.channelId).catch(() => null);
    if (!channel || channel.type !== ChannelType.GuildText) continue;
    await applySupportTicketPermissions(guild, channel, ticket);
    updatedSupportTickets++;
  }

  let reviewChannel = null;
  const savedReviewId = data.settings?.applicationResultsChannelId;
  if (savedReviewId) {
    reviewChannel = guild.channels.cache.get(savedReviewId)
      || await guild.channels.fetch(savedReviewId).catch(() => null);
  }
  if (!reviewChannel || reviewChannel.type !== ChannelType.GuildText) {
    reviewChannel = findTextChannelByName(guild, 'analise formularios');
  }
  if (reviewChannel) {
    await secureApplicationResultsChannel(guild, reviewChannel);
    data.settings.applicationResultsChannelId = reviewChannel.id;
    saveData();
  }

  let updatedDeliveryChannel = false;
  const deliveryId = data.settings?.deliveryChannelId;
  const deliveryChannel = deliveryId
    ? guild.channels.cache.get(deliveryId) || await guild.channels.fetch(deliveryId).catch(() => null)
    : null;
  if (deliveryChannel?.type === ChannelType.GuildText) {
    await configureStaffOnlyChannel(guild, deliveryChannel, 'entregas concluídas', SALES_TICKET_ROLE_KEYS);
    updatedDeliveryChannel = true;
  }

  return {
    punisherRole: punisherRole.name,
    updatedCategory,
    updatedOrders,
    updatedSupportTickets,
    reviewChannel: reviewChannel?.name || null,
    updatedDeliveryChannel
  };
}

async function getApplicationReviewChannel(guild) {
  await guild.channels.fetch().catch(() => null);
  const savedChannelId = data.settings?.applicationResultsChannelId;
  let destination = savedChannelId
    ? guild.channels.cache.get(savedChannelId) || await guild.channels.fetch(savedChannelId).catch(() => null)
    : null;
  if (!destination || destination.type !== ChannelType.GuildText) {
    destination = findTextChannelByName(guild, "analise formularios");
  }
  if (!destination) {
    throw new Error("Não encontrei o canal ❄️・analise-formularios.");
  }
  await secureApplicationResultsChannel(guild, destination);
  if (data.settings.applicationResultsChannelId !== destination.id) {
    data.settings.applicationResultsChannelId = destination.id;
    saveData();
  }
  return destination;
}

function splitApplicationText(value, maxLength = 1700) {
  const textValue = String(value || "");
  const chunks = [];
  for (let index = 0; index < textValue.length; index += maxLength) {
    chunks.push(textValue.slice(index, index + maxLength));
  }
  return chunks.length ? chunks : ["Nenhuma resposta textual registrada."];
}

async function deliverApplicationToReviewChannel(interaction, session, responses) {
  const destination = await getApplicationReviewChannel(interaction.guild);
  session.submittedAt ||= new Date().toISOString();
  session.reviewPartsSent ||= [];

  if (!session.reviewHeaderMessageId) {
    const applicationEmbed = embed(
      "📨 NOVA CANDIDATURA DAWN STORE",
      "Uma candidatura foi enviada para avaliação da liderança.",
      isChristmasTheme() ? 0xB93838 : GOLD
    ).addFields(
      { name: "Candidato", value: "<@" + session.userId + "> (" + session.username + ")", inline: true },
      { name: "Protocolo", value: session.applicationId, inline: true },
      { name: "Modalidade", value: session.mode === "personal" ? "Entrevista pessoal pelo Discord" : "Formulário respondido pelo bot", inline: false },
      { name: "Ticket de origem", value: "<#" + session.channelId + ">", inline: true },
      { name: "Enviado em", value: "<t:" + Math.floor(Date.parse(session.submittedAt) / 1000) + ":F>", inline: true }
    );
    const header = await destination.send({
      content: "📥 Candidatura de <@" + session.userId + "> • protocolo **" + session.applicationId + "**",
      embeds: [applicationEmbed],
      allowedMentions: { users: [session.userId] }
    });
    session.reviewHeaderMessageId = header.id;
    saveData();
  }

  const transcript = (responses || []).map((response, index) => {
    const author = response.author || session.username;
    const stamp = response.createdAt ? " • " + new Date(response.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "";
    return "[" + (index + 1) + "] " + author + stamp + "\n" + (response.content || "[mensagem sem texto]");
  }).join("\n\n");
  const chunks = splitApplicationText(transcript);
  for (let index = 0; index < chunks.length; index++) {
    if (session.reviewPartsSent.includes(index)) continue;
    await destination.send({
      content: "**Respostas / transcrição — protocolo " + session.applicationId +
        " — parte " + (index + 1) + "/" + chunks.length + "**\n" + chunks[index],
      allowedMentions: { parse: [] }
    });
    session.reviewPartsSent.push(index);
    saveData();
  }

  data.applications ||= [];
  if (!data.applications.some(item => item.id === session.applicationId)) {
    data.applications.push({
      id: session.applicationId,
      guildId: session.guildId,
      userId: session.userId,
      username: session.username,
      mode: session.mode,
      answers: { responses: responses || [] },
      createdAt: session.submittedAt
    });
  }
  delete data.formSessions[session.userId];
  saveData();

  recordAudit(interaction.guild, "application_submitted", session.userId,
    "Candidatura " + session.applicationId + " enviada para #" + destination.name + ".",
    { targetId: session.userId, meta: { applicationId: session.applicationId, mode: session.mode } }
  );
  return destination;
}

async function handleApplicationSubmit(interaction) {
  const session = data.formSessions?.[interaction.user.id];
  if (!session || session.guildId !== interaction.guildId || session.channelId !== interaction.channelId ||
      session.mode !== "bot" || session.status !== "open") {
    return await interaction.reply({
      content: "Não encontrei um formulário ativo neste ticket. Abra uma nova candidatura pelo painel.",
      flags: MessageFlags.Ephemeral
    });
  }
  if (!Array.isArray(session.responses) || session.responses.length === 0) {
    return await interaction.reply({
      content: "Antes de enviar, responda às perguntas neste ticket. Você pode organizar as respostas em mensagens numeradas.",
      flags: MessageFlags.Ephemeral
    });
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const destination = await deliverApplicationToReviewChannel(interaction, session, session.responses);
  await interaction.message.edit({ components: [] }).catch(() => {});
  return await interaction.editReply({
    content: "✅ Sua candidatura foi enviada para " + destination + ". A liderança vai analisar suas respostas."
  });
}

async function handleApplicationInterviewSubmit(interaction, candidateId) {
  const session = data.formSessions?.[candidateId];
  if (!session || session.guildId !== interaction.guildId || session.channelId !== interaction.channelId ||
      session.mode !== "personal" || session.status !== "open") {
    return await interaction.reply({
      content: "Não encontrei uma entrevista ativa neste ticket.",
      flags: MessageFlags.Ephemeral
    });
  }
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!isApplicationLeadership(member)) {
    return await interaction.reply({
      content: "Somente o dono e os três supervisores podem registrar o resultado da entrevista.",
      flags: MessageFlags.Ephemeral
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const messages = await interaction.channel.messages.fetch({ limit: 100 });
  const startTime = Date.parse(session.createdAt) || 0;
  const transcript = [...messages.values()]
    .filter(message => !message.author.bot && message.createdTimestamp >= startTime)
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
    .map(message => {
      const attachmentText = [...message.attachments.values()]
        .map(attachment => "[arquivo] " + (attachment.name || attachment.url) + " — " + attachment.url)
        .join("\n");
      const content = [message.content, attachmentText].filter(Boolean).join("\n");
      return {
        author: message.author.username,
        createdAt: new Date(message.createdTimestamp).toISOString(),
        content: content || "[mensagem sem texto ou anexo]"
      };
    });

  if (transcript.length === 0) {
    return await interaction.editReply("Ainda não há conversa registrada neste ticket. Faça a entrevista e tente novamente.");
  }

  const destination = await deliverApplicationToReviewChannel(interaction, session, transcript);
  await interaction.message.edit({ components: [] }).catch(() => {});
  return await interaction.editReply({
    content: "✅ A entrevista foi registrada em " + destination + ". O histórico foi enviado para análise da liderança."
  });
}

async function handleApplicationButton(interaction) {
  if (!interaction.guild) {
    return await interaction.reply({
      content: "Este formulário só pode ser usado dentro do servidor.",
      flags: MessageFlags.Ephemeral
    });
  }
  const parts = interaction.customId.split(":");
  const action = parts[1];

  if (["bot", "personal", "start"].includes(action)) {
    return await openApplicationTicket(interaction, action === "personal" ? "personal" : "bot");
  }
  if (action === "submit") {
    return await handleApplicationSubmit(interaction);
  }
  if (action === "finish-interview") {
    return await handleApplicationInterviewSubmit(interaction, parts[2]);
  }

  return await interaction.reply({
    content: "Este painel de formulário é antigo ou expirou. Peça à equipe para publicar o painel atualizado com /ticket-formulario.",
    flags: MessageFlags.Ephemeral
  });
}

async function storeApplicationResponseMessage(message) {
  const session = Object.values(data.formSessions || {}).find(item =>
    item.channelId === message.channelId &&
    item.guildId === message.guildId &&
    item.mode === "bot" &&
    item.status === "open"
  );
  if (!session || session.userId !== message.author.id) return false;

  const attachmentText = [...message.attachments.values()]
    .map(attachment => "[arquivo] " + (attachment.name || attachment.url) + " — " + attachment.url)
    .join("\n");
  const content = [message.content?.trim(), attachmentText].filter(Boolean).join("\n");
  if (!content) return true;
  if (content.length > 1900) {
    await message.reply("Sua resposta ficou muito grande. Divida em duas mensagens para não cortar nenhuma informação.");
    return true;
  }
  session.responses ||= [];
  if (session.responses.length >= 40) {
    await message.reply("Você já enviou muitas mensagens. Clique em **Enviar candidatura para análise** para concluir.");
    return true;
  }
  session.responses.push({
    content,
    author: session.username,
    messageId: message.id,
    createdAt: message.createdAt.toISOString()
  });
  saveData();

  if (session.responses.length === 1 || session.responses.length % 4 === 0) {
    await message.channel.send({
      content: "✅ Resposta recebida. " + session.responses.length +
        " mensagem(ns) registradas. Continue respondendo e clique em **Enviar candidatura para análise** quando terminar.",
      allowedMentions: { parse: [] }
    }).catch(() => {});
  }
  return true;
}

async function requestOrderClosure(guild, channel, member, actorId, order) {
  if (!order || order.guildId !== guild.id || order.channelId !== channel.id || order.status !== 'open') {
    return { ok: false, message: 'Pedido aberto não encontrado neste ticket.' };
  }
  if (!isSalesStaff(member)) {
    return { ok: false, message: 'Somente a equipe autorizada pode encerrar o atendimento.' };
  }
  if (order.assignedTo && order.assignedTo !== actorId && !isOrderManager(member)) {
    return { ok: false, message: `Este atendimento está sob responsabilidade de <@${order.assignedTo}>. Um supervisor pode encerrar no lugar dele.` };
  }
  if (!order.assignedTo && !isOrderManager(member)) {
    return { ok: false, message: 'Um supervisor precisa encerrar este ticket porque nenhum atendente o assumiu.' };
  }
  if (order.deleteScheduledAt || order.closeRequestedAt) {
    return { ok: false, message: 'Já existe uma solicitação de encerramento aguardando a decisão do cliente.' };
  }

  order.closeRequestedBy = actorId;
  order.closeRequestedAt = new Date().toISOString();
  saveData();
  try {
    const closureMessage = order.userId === actorId
      ? `🔒 <@${order.userId}>, o atendimento foi encerrado.\n\n**Deseja excluir este ticket?** Somente você pode escolher:`
      : `🔒 <@${order.userId}>, o atendimento foi encerrado por <@${actorId}>.\n\n**Deseja excluir este ticket?** Somente você pode escolher:`;
    await channel.send({
      content: closureMessage,
      components: [buildCloseDecisionRow(order.id)],
      allowedMentions: { users: [...new Set([order.userId, actorId])] }
    });
  } catch (error) {
    order.closeRequestedBy = null;
    order.closeRequestedAt = null;
    saveData();
    throw error;
  }
  recordAudit(guild, 'ticket_close_requested', actorId, `Encerramento solicitado para o pedido ${order.id}; aguardando decisão do cliente.`, {
    orderId: order.id,
    targetId: order.userId
  });
  return { ok: true, message: '✅ Encerramento solicitado. Agora o cliente precisa escolher Sim ou Não.' };
}

async function handleOrderCloseButton(interaction) {
  await interaction.deferReply();
  const orderId = interaction.customId.slice('order:close:'.length);
  const order = data.orders[orderId];
  const member = await interaction.guild.members.fetch(interaction.user.id);
  const result = await requestOrderClosure(interaction.guild, interaction.channel, member, interaction.user.id, order);
  return await interaction.editReply(result.message);
}

async function handleOrderDeleteDecision(interaction) {
  await interaction.deferReply();
  const [, , decision, orderId] = interaction.customId.split(':');
  const order = data.orders[orderId];
  if (!order || order.channelId !== interaction.channelId || order.guildId !== interaction.guildId) {
    return await interaction.editReply('Pedido não encontrado neste ticket.');
  }
  if (order.userId !== interaction.user.id) {
    return await interaction.editReply('⛔ Só o cliente deste ticket pode escolher se ele será excluído.');
  }
  if (!order.closeRequestedAt || order.deleteScheduledAt) {
    return await interaction.editReply('Não há uma solicitação de exclusão aguardando sua decisão.');
  }

  if (decision === 'yes') {
    order.closeAcceptedAt = new Date().toISOString();
    order.closeAcceptedBy = interaction.user.id;
    order.deleteScheduledAt = Date.now() + 20_000;
    saveData();
    const deleteTimer = setTimeout(() => {
      processDueTicketClosures(client).catch(error => console.error('Falha ao excluir ticket após 20 segundos:', error));
    }, 20_050);
    deleteTimer.unref?.();
    await interaction.message.edit({ components: [] }).catch(() => {});
    const components = [];
    if (!order.ratingAt) {
      const ratingRow = new ActionRowBuilder().addComponents(
        ...[1, 2, 3, 4, 5].map(score => new ButtonBuilder()
          .setCustomId(`rating:${score}:${orderId}`)
          .setLabel(String(score))
          .setEmoji('⭐')
          .setStyle(score >= 4 ? ButtonStyle.Success : score <= 2 ? ButtonStyle.Danger : ButtonStyle.Secondary))
      );
      components.push(ratingRow);
    }
    await interaction.channel.send({
      content: `<@${order.userId}> 💬 **Você ficou satisfeito com a DAWN STORE?**`,
      embeds: [embed('⭐ AVALIE SUA EXPERIÊNCIA', 'Sua opinião é importante. Escolha de 1 a 5 estrelas antes que o ticket seja excluído.')],
      components,
      allowedMentions: { users: [order.userId] }
    });
    const deleteAt = Math.floor(order.deleteScheduledAt / 1000);
    await interaction.channel.send({
      content: `🗑️ Exclusão confirmada. Este ticket será apagado <t:${deleteAt}:R> (em 20 segundos).`,
      allowedMentions: { parse: [] }
    });
    return await interaction.editReply('✅ Confirmado! O ticket será excluído em 20 segundos.');
  }

  if (decision === 'no') {
    order.closeDeclinedAt = new Date().toISOString();
    order.closeRequestedAt = null;
    order.closeRequestedBy = null;
    order.deleteScheduledAt = null;
    saveData();
    await interaction.message.edit({ components: [] }).catch(() => {});
    await interaction.channel.permissionOverwrites.edit(order.userId, {
      SendMessages: true,
      AttachFiles: true
    }).catch(console.error);
    await interaction.channel.send({
      content: `↩️ <@${order.userId}> decidiu manter este ticket. O canal continuará aberto para resolver qualquer pendência.`,
      allowedMentions: { users: [order.userId] }
    });
    return await interaction.editReply('✅ Certo. O ticket continuará aberto e não será excluído.');
  }

  return await interaction.editReply('Escolha inválida.');
}

async function processDueTicketClosures(bot) {
  const now = Date.now();
  const due = Object.values(data.orders).filter(order =>
    Number(order.deleteScheduledAt) > 0 && Number(order.deleteScheduledAt) <= now
  );
  for (const order of due) {
    if (ticketDeletionLocks.has(order.id)) continue;
    ticketDeletionLocks.add(order.id);
    try {
      const guild = bot.guilds.cache.get(order.guildId)
        || await bot.guilds.fetch(order.guildId).catch(() => null);
      if (!guild) continue;
      const channel = guild.channels.cache.get(order.channelId)
        || await guild.channels.fetch(order.channelId).catch(() => null);
      if (!channel) {
        // Se o bot estava offline quando o canal foi apagado, ainda assim
        // libera uma reserva aberta para não deixar estoque preso.
        if (order.status === 'open') {
          releaseOrder(order.id, 'canal já não existe após a exclusão confirmada', 'sistema');
        }
        order.deleteScheduledAt = null;
        order.deletedAt = new Date().toISOString();
        saveData();
        continue;
      }
      await channel.delete('Cliente confirmou a exclusão do ticket após o encerramento do atendimento');
    } catch (error) {
      console.error(`Falha ao excluir ticket agendado ${order.id}:`, error.message);
    } finally {
      ticketDeletionLocks.delete(order.id);
    }
  }
}

const commands = [
  new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Verifica o funcionamento do bot'),

  new SlashCommandBuilder()
    .setName('loja')
    .setDescription('Mostra o catálogo interativo'),

  new SlashCommandBuilder()
    .setName('ticket-painel')
    .setDescription('Publica ou atualiza o painel de compra')
    .addChannelOption(o =>
      o.setName('canal')
        .setDescription('Canal para publicar o painel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('ticket-formulario')
    .setDescription('Publica o painel de candidatura da equipe'),

  new SlashCommandBuilder()
    .setName('publicar-regras')
    .setDescription('Publica as 15 regras oficiais e o sistema de punições da DAWN STORE')
    .addChannelOption(o => o.setName('canal').setDescription('Canal para publicar; por padrão, o canal atual').addChannelTypes(ChannelType.GuildText).setRequired(false)),

  new SlashCommandBuilder()
    .setName('estoque')
    .setDescription('Consulta o estoque'),

  new SlashCommandBuilder()
    .setName('configurar-estoque-novo')
    .setDescription('Define o canal que anuncia frutas novas e reposições')
    .addChannelOption(o =>
      o.setName('canal')
        .setDescription('Canal de novidades de estoque')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('estoque-adicionar')
    .setDescription('Adiciona unidades ao estoque')
    .addStringOption(o =>
      o.setName('fruta')
        .setDescription('Nome da fruta')
        .setRequired(true)
    )
    .addStringOption(o =>
      o.setName('conta')
        .setDescription('Conta principal ou alt')
        .addChoices(
          { name: 'Conta 1 — Principal', value: 'Conta 1' },
          { name: 'Conta 2 — Alt', value: 'Conta 2' }
        )
        .setRequired(true)
    )
    .addIntegerOption(o =>
      o.setName('quantidade')
        .setDescription('Quantidade a adicionar')
        .setMinValue(1)
        .setMaxValue(99)
        .setRequired(true)
    )
    .addStringOption(o =>
      o.setName('origem')
        .setDescription('Como a fruta entrou no estoque')
        .addChoices(
          { name: '🎲 Giro', value: 'Giro' },
          { name: '🛒 Compra', value: 'Compra' },
          { name: '📦 Reposição', value: 'Reposição' },
          { name: '✍️ Outro', value: 'Outro' }
        )
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('estoque-remover')
    .setDescription('Remove unidades do estoque')
    .addStringOption(o =>
      o.setName('fruta')
        .setDescription('Nome da fruta')
        .setRequired(true)
    )
    .addStringOption(o =>
      o.setName('conta')
        .setDescription('Conta principal ou alt')
        .addChoices(
          { name: 'Conta 1 — Principal', value: 'Conta 1' },
          { name: 'Conta 2 — Alt', value: 'Conta 2' }
        )
        .setRequired(true)
    )
    .addIntegerOption(o =>
      o.setName('quantidade')
        .setDescription('Quantidade a remover')
        .setMinValue(1)
        .setMaxValue(99)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('configurar-logs')
    .setDescription('Configura o canal de logs da equipe')
    .addChannelOption(o =>
      o.setName('canal')
        .setDescription('Canal privado de logs')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('fechar-ticket')
    .setDescription('Solicita o encerramento do ticket atual'),

  new SlashCommandBuilder()
    .setName('pedidos')
    .setDescription('Lista pedidos abertos'),

  new SlashCommandBuilder()
    .setName('fila')
    .setDescription('Mostra a fila de pedidos por ordem de chegada'),

  new SlashCommandBuilder()
    .setName('status-loja')
    .setDescription('Mostra o horário e o estado do atendimento'),

  new SlashCommandBuilder()
    .setName('relatorio')
    .setDescription('Mostra um resumo de pedidos e vendas'),

  new SlashCommandBuilder()
    .setName('chave-pix')
    .setDescription('Gera a cobrança Pix do pedido aberto neste ticket'),

  new SlashCommandBuilder()
    .setName('preco-definir')
    .setDescription('Define o preço de uma fruta (máximo R$ 1.000)')
    .addStringOption(o => o
      .setName('fruta')
      .setDescription('Nome da fruta')
      .setRequired(true)
    )
    .addNumberOption(o => o
      .setName('valor')
      .setDescription('Preço em reais, de R$ 0,01 a R$ 1.000,00')
      .setMinValue(0.01)
      .setMaxValue(MAX_FRUIT_PRICE)
      .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('hierarquia')
    .setDescription('Publica cargos e nomes dos membros')
    .addChannelOption(o =>
      o.setName('canal')
        .setDescription('Canal para publicar')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('staff-painel')
    .setDescription('Publica o painel de gerenciamento')
    .addChannelOption(o =>
      o.setName('canal')
        .setDescription('Canal para publicar')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName('staff-promover')
    .setDescription('Promove um membro um nível')
    .addUserOption(o =>
      o.setName('membro')
        .setDescription('Funcionário')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('staff-rebaixar')
    .setDescription('Rebaixa um membro um nível')
    .addUserOption(o =>
      o.setName('membro')
        .setDescription('Funcionário')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('staff-demitir')
    .setDescription('Remove os cargos da equipe')
    .addUserOption(o =>
      o.setName('membro')
        .setDescription('Funcionário')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('configurar-desempenho')
    .setDescription('Define o canal interno de funcionamento para a STAFF')
    .addChannelOption(o => o.setName('canal').setDescription('Canal privado de eventos dos pedidos para a equipe').addChannelTypes(ChannelType.GuildText).setRequired(true)),

  new SlashCommandBuilder()
    .setName('configurar-funcionamento')
    .setDescription('Define o canal interno de funcionamento para a STAFF')
    .addChannelOption(o => o.setName('canal').setDescription('Canal privado de eventos dos pedidos para a equipe').addChannelTypes(ChannelType.GuildText).setRequired(true)),

  new SlashCommandBuilder()
    .setName('configurar-entregas')
    .setDescription('Define o canal de entregas para Moderadores, SPV comum e Recrutas')
    .addChannelOption(o => o.setName('canal').setDescription('Canal privado de entregas concluídas para a equipe').addChannelTypes(ChannelType.GuildText).setRequired(true)),

  new SlashCommandBuilder()
    .setName('evidencia-ticket')
    .setDescription('Exporta o registro criptografado de um ticket para a STAFF')
    .addStringOption(o => o
      .setName('pedido')
      .setDescription('ID do pedido, por exemplo DS-12345678-ABCDEF')
      .setRequired(true)
      .setMaxLength(80)
    ),

  new SlashCommandBuilder()
    .setName('status-canais')
    .setDescription('Mostra os canais configurados para funcionamento e entregas'),

  new SlashCommandBuilder()
    .setName('configurar-comunidade')
    .setDescription('Define o canal público de eventos e sugestões')
    .addChannelOption(o => o.setName('canal').setDescription('Canal da comunidade').addChannelTypes(ChannelType.GuildText).setRequired(true)),

  new SlashCommandBuilder()
    .setName('puxar-resenha')
    .setDescription('Publica uma pergunta ou desafio aleatório no canal da comunidade'),

  new SlashCommandBuilder()
    .setName('registro-geral')
    .setDescription('Mostra o painel completo de controle da loja'),

  new SlashCommandBuilder()
    .setName('auditoria')
    .setDescription('Consulta os últimos registros internos da loja')
    .addIntegerOption(o => o.setName('quantidade').setDescription('Quantidade de registros (5 a 20)').setMinValue(5).setMaxValue(20).setRequired(false)),

  new SlashCommandBuilder()
    .setName('desempenho')
    .setDescription('Compara atividade objetiva da equipe')
    .addStringOption(o => o.setName('periodo').setDescription('Período da análise').addChoices(
      { name: 'Últimos 7 dias', value: '7' },
      { name: 'Últimos 30 dias', value: '30' },
      { name: 'Últimos 90 dias', value: '90' },
      { name: 'Todo o histórico', value: 'all' }
    ).setRequired(false)),

  new SlashCommandBuilder()
    .setName('tema-loja')
    .setDescription('Escolhe o tema visual da loja')
    .addStringOption(o => o.setName('modo').setDescription('Tema da loja').addChoices(
      { name: 'Automático (Natal em dezembro)', value: 'auto' },
      { name: 'Natal', value: 'christmas' },
      { name: 'Clássico', value: 'classic' }
    ).setRequired(true)),

  new SlashCommandBuilder()
    .setName('sorteio-criar')
    .setDescription('Cria um sorteio gratuito para a comunidade')
    .addStringOption(o => o.setName('premio').setDescription('Prêmio do sorteio').setMaxLength(150).setRequired(true))
    .addIntegerOption(o => o.setName('horas').setDescription('Duração em horas (1 a 168)').setMinValue(1).setMaxValue(168).setRequired(true))
    .addIntegerOption(o => o.setName('vencedores').setDescription('Número de vencedores (1 a 5)').setMinValue(1).setMaxValue(5).setRequired(true))
    .addChannelOption(o => o.setName('canal').setDescription('Canal para publicar').addChannelTypes(ChannelType.GuildText).setRequired(false)),

  new SlashCommandBuilder()
    .setName('sorteio-encerrar')
    .setDescription('Encerra um sorteio antes do prazo')
    .addStringOption(o => o.setName('id').setDescription('ID exibido no sorteio').setRequired(true)),

  new SlashCommandBuilder()
    .setName('evento-criar')
    .setDescription('Publica um encontro ou atividade da comunidade')
    .addStringOption(o => o.setName('titulo').setDescription('Nome do evento').setMaxLength(100).setRequired(true))
    .addStringOption(o => o.setName('quando').setDescription('Data e horário, por exemplo sábado às 20h').setMaxLength(100).setRequired(true))
    .addStringOption(o => o.setName('descricao').setDescription('O que vai acontecer').setMaxLength(800).setRequired(true))
    .addChannelOption(o => o.setName('canal').setDescription('Canal para publicar').addChannelTypes(ChannelType.GuildText).setRequired(false)),

  new SlashCommandBuilder()
    .setName('evento-encerrar')
    .setDescription('Encerra as confirmações de um evento')
    .addStringOption(o => o.setName('id').setDescription('ID do evento').setRequired(true)),

  new SlashCommandBuilder()
    .setName('sugestao')
    .setDescription('Envia uma ideia para a comunidade votar')
    .addStringOption(o => o.setName('ideia').setDescription('Sua sugestão para a DAWN STORE').setMaxLength(800).setRequired(true)),

  new SlashCommandBuilder()
    .setName("favorito-adicionar")
    .setDescription("Salva uma fruta nos seus favoritos")
    .addStringOption(o => o.setName("fruta").setDescription("Nome da fruta").setMaxLength(30).setRequired(true)),

  new SlashCommandBuilder()
    .setName("favorito-remover")
    .setDescription("Remove uma fruta dos seus favoritos")
    .addStringOption(o => o.setName("fruta").setDescription("Nome da fruta").setMaxLength(30).setRequired(true)),

  new SlashCommandBuilder()
    .setName("favoritos")
    .setDescription("Mostra suas frutas favoritas"),

  new SlashCommandBuilder()
    .setName("buscar-fruta")
    .setDescription("Pesquisa frutas por nome no catálogo")
    .addStringOption(o => o.setName("nome").setDescription("Nome ou parte do nome da fruta").setMaxLength(60).setRequired(true)),

  new SlashCommandBuilder()
    .setName("meus-pedidos")
    .setDescription("Acompanha seus pedidos e o andamento dos tickets"),

  new SlashCommandBuilder()
    .setName("alerta-preco")
    .setDescription("Receba uma mensagem quando a fruta chegar ao preço desejado")
    .addStringOption(o => o.setName("fruta").setDescription("Fruta que deseja acompanhar").setMaxLength(30).setRequired(true))
    .addNumberOption(o => o.setName("valor_maximo").setDescription("Avise quando custar este valor ou menos").setMinValue(0.01).setMaxValue(MAX_FRUIT_PRICE).setRequired(true)),

  new SlashCommandBuilder()
    .setName("alertas-remover")
    .setDescription("Cancela seu alerta de preço para uma fruta")
    .addStringOption(o => o.setName("fruta").setDescription("Fruta do alerta").setMaxLength(30).setRequired(true)),

  new SlashCommandBuilder()
    .setName("meus-alertas")
    .setDescription("Lista seus alertas de preço ativos"),

  new SlashCommandBuilder()
    .setName("votar-reposicao")
    .setDescription("Vote na fruta que você quer ver voltar ao estoque")
    .addStringOption(o => o.setName("fruta").setDescription("Fruta desejada").setMaxLength(30).setRequired(true)),

  new SlashCommandBuilder()
    .setName("demanda-reposicao")
    .setDescription("Mostra as frutas mais pedidas pela comunidade"),

  new SlashCommandBuilder()
    .setName("duvidas")
    .setDescription("Mostra respostas rápidas sobre compras e atendimento"),

  new SlashCommandBuilder()
    .setName('configurar-duvidas')
    .setDescription('Configura o canal público de entrada para dúvidas')
    .addChannelOption(o => o.setName('canal').setDescription('Canal público de dúvidas').addChannelTypes(ChannelType.GuildText).setRequired(true)),

  new SlashCommandBuilder()
    .setName('duvidas-painel')
    .setDescription('Publica ou atualiza o painel para abrir tickets privados')
    .addChannelOption(o => o.setName('canal').setDescription('Canal de dúvidas; usa o configurado se vazio').addChannelTypes(ChannelType.GuildText).setRequired(false)),

  new SlashCommandBuilder()
    .setName('staff-trilha')
    .setDescription('Atualiza a trilha de acordo com a etapa e a escolha entre Suporte e Moderação')
    .addUserOption(o => o.setName('membro').setDescription('Membro da equipe').setRequired(true))
    .addStringOption(o => o.setName('trilha').setDescription('Função que será atribuída').addChoices(
      { name: 'Recruta (Vigilante)', value: 'recruit' },
      { name: 'Recruta (Mod)', value: 'recruit_mod' },
      { name: 'Moderadores (Punidores)', value: 'moderator' },
      { name: 'Moderador Sênior', value: 'mod_senior' },
      { name: 'Chefe de Moderação', value: 'mod_chief' },
      { name: 'Supervisor dos Recrutas', value: 'supervisor_recruits' },
      { name: 'Suporte de Dúvidas', value: 'support_doubts' },
      { name: 'Inspetor de Membros Dedicados (mantém Suporte de Dúvidas)', value: 'dedicated_inspector' },
      { name: 'Suporte Geral', value: 'support_general' },
      { name: 'Remover cargos da trilha', value: 'remove' }
    ).setRequired(true)),

  new SlashCommandBuilder()
    .setName('staff-cargos-configurar')
    .setDescription('Confere e cria somente os cargos da hierarquia que estiverem faltando'),

  new SlashCommandBuilder()
    .setName('staff-permissoes-configurar')
    .setDescription('Atualiza permissões dos punidores, tickets e análise de formulários'),

  new SlashCommandBuilder()
    .setName('manual-staff')
    .setDescription('Publica o manual completo da equipe, com cargos e comandos')
    .addChannelOption(o => o.setName('canal').setDescription('Canal privado do manual; usa o canal atual se vazio').addChannelTypes(ChannelType.GuildText).setRequired(false)),

  new SlashCommandBuilder()
    .setName('suporte-assumir')
    .setDescription('Assume o ticket de suporte aberto neste canal'),
  new SlashCommandBuilder()
    .setName('suporte-escalar')
    .setDescription('Encaminha o ticket para o Suporte Geral')
    .addStringOption(o => o.setName('motivo').setDescription('Motivo do encaminhamento').setMaxLength(500).setRequired(false)),
  new SlashCommandBuilder()
    .setName('suporte-resolver')
    .setDescription('Marca o ticket de suporte atual como resolvido')
    .addStringOption(o => o.setName('resolucao').setDescription('Resumo de como foi resolvido').setMaxLength(700).setRequired(false)),
  new SlashCommandBuilder()
    .setName('suporte-reabrir')
    .setDescription('Reabre um ticket de suporte resolvido')
    .addStringOption(o => o.setName('motivo').setDescription('Motivo da reabertura').setMaxLength(500).setRequired(false)),
  new SlashCommandBuilder()
    .setName('suporte-nota')
    .setDescription('Salva uma nota interna que não aparece ao cliente')
    .addStringOption(o => o.setName('nota').setDescription('Nota privada para a equipe').setMaxLength(1000).setRequired(true)),
  new SlashCommandBuilder()
    .setName('suporte-prioridade')
    .setDescription('Altera a prioridade de um ticket')
    .addStringOption(o => o.setName('prioridade').setDescription('Prioridade').addChoices(
      { name: 'Normal', value: 'normal' },
      { name: 'Alta', value: 'alta' },
      { name: 'Urgente', value: 'urgente' }
    ).setRequired(true)),
  new SlashCommandBuilder()
    .setName('suporte-fila')
    .setDescription('Consulta tickets que aguardam atendimento')
    .addStringOption(o => o.setName('equipe').setDescription('Fila para consultar').addChoices(
      { name: 'Suporte de Dúvidas', value: 'duvidas' },
      { name: 'Suporte Geral', value: 'geral' },
      { name: 'Todas que posso ver', value: 'todas' }
    ).setRequired(false)),
  new SlashCommandBuilder()
    .setName('suporte-status')
    .setDescription('Mostra indicadores gerais do suporte'),
  new SlashCommandBuilder()
    .setName('suporte-pedir-geral')
    .setDescription('Solicita voluntariamente entrar no Suporte Geral')
    .addStringOption(o => o.setName('motivo').setDescription('Por que deseja assumir a coordenação?').setMaxLength(500).setRequired(true)),
  new SlashCommandBuilder()
    .setName('suporte-solicitacoes')
    .setDescription('Lista pedidos voluntários de entrada no Suporte Geral'),
  new SlashCommandBuilder()
    .setName('suporte-aprovar-geral')
    .setDescription('Aprova a mudança voluntária para Suporte Geral')
    .addUserOption(o => o.setName('membro').setDescription('Membro que solicitou a mudança').setRequired(true)),
  new SlashCommandBuilder()
    .setName('suporte-recusar-geral')
    .setDescription('Recusa uma solicitação voluntária para Suporte Geral')
    .addUserOption(o => o.setName('membro').setDescription('Membro que solicitou a mudança').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo da decisão').setMaxLength(500).setRequired(false)),
  new SlashCommandBuilder()
    .setName('suporte-etiqueta')
    .setDescription('Adiciona uma etiqueta ao ticket atual')
    .addStringOption(o => o.setName('etiqueta').setDescription('Etiqueta curta, por exemplo pix, entrega ou estoque').setMaxLength(24).setRequired(true)),
  new SlashCommandBuilder()
    .setName('suporte-historico')
    .setDescription('Consulta o histórico de ações do ticket atual'),
  new SlashCommandBuilder()
    .setName('suporte-notas')
    .setDescription('Lista as notas internas e privadas do ticket atual'),
  new SlashCommandBuilder()
    .setName('suporte-transferir')
    .setDescription('Transfere o atendimento para outro membro do suporte')
    .addUserOption(o => o.setName('membro').setDescription('Novo responsável do atendimento').setRequired(true)),
  new SlashCommandBuilder()
    .setName('suporte-sla')
    .setDescription('Define o prazo de atendimento do suporte em minutos')
    .addIntegerOption(o => o.setName('minutos').setDescription('Prazo entre 5 e 1440 minutos').setMinValue(5).setMaxValue(1440).setRequired(true)),
  new SlashCommandBuilder()
    .setName("fidelidade")
    .setDescription("Consulta seu total acumulado, nível e desconto do Clube DAWN"),

  new SlashCommandBuilder()
    .setName("fidelidade-creditar")
    .setDescription("Supervisor: importa compras antigas confirmadas")
    .addUserOption(o => o.setName("cliente").setDescription("Cliente").setRequired(true))
    .addNumberOption(o => o.setName("valor").setDescription("Valor em reais").setMinValue(0.01).setMaxValue(1000000).setRequired(true))
    .addStringOption(o => o.setName("motivo").setDescription("Referência única da compra anterior").setMaxLength(150).setRequired(true)),

  new SlashCommandBuilder()
    .setName("estoque-limite-baixo")
    .setDescription("Configura alerta automático quando uma fruta ficar com pouco estoque")
    .addStringOption(o => o.setName("fruta").setDescription("Fruta monitorada").setMaxLength(30).setRequired(true))
    .addIntegerOption(o => o.setName("limite").setDescription("Alertar com este número disponível; 0 desativa").setMinValue(0).setMaxValue(10).setRequired(true)),

  new SlashCommandBuilder()
    .setName("historico-estoque")
    .setDescription("Supervisor: consulta entradas e saídas recentes do inventário")
    .addStringOption(o => o.setName("fruta").setDescription("Filtrar por fruta (opcional)").setMaxLength(30).setRequired(false))
    .addIntegerOption(o => o.setName("quantidade").setDescription("Registros (1 a 15)").setMinValue(1).setMaxValue(15).setRequired(false)),

  new SlashCommandBuilder()
    .setName("historico-precos")
    .setDescription("Consulta alterações recentes de preço de uma fruta")
    .addStringOption(o => o.setName("fruta").setDescription("Fruta").setMaxLength(30).setRequired(true)),

  new SlashCommandBuilder()
    .setName("cupom-criar")
    .setDescription("Supervisor: cria um cupom promocional")
    .addStringOption(o => o.setName("codigo").setDescription("Código (3 a 20 letras, números ou hífen)").setMinLength(3).setMaxLength(20).setRequired(true))
    .addIntegerOption(o => o.setName("desconto").setDescription("Desconto percentual (1 a 50%)").setMinValue(1).setMaxValue(50).setRequired(true))
    .addIntegerOption(o => o.setName("usos").setDescription("Quantidade máxima de utilizações").setMinValue(1).setMaxValue(500).setRequired(true))
    .addIntegerOption(o => o.setName("validade_horas").setDescription("Validade em horas (1 a 720)").setMinValue(1).setMaxValue(720).setRequired(true))
    .addNumberOption(o => o.setName("pedido_minimo").setDescription("Valor mínimo do pedido (opcional)").setMinValue(0).setMaxValue(1000).setRequired(false)),

  new SlashCommandBuilder()
    .setName("cupom-aplicar")
    .setDescription("Aplica um cupom ao seu pedido aberto neste ticket")
    .addStringOption(o => o.setName("codigo").setDescription("Código do cupom").setMinLength(3).setMaxLength(20).setRequired(true)),

  new SlashCommandBuilder()
    .setName("cupom-desativar")
    .setDescription("Supervisor: desativa um cupom")
    .addStringOption(o => o.setName("codigo").setDescription("Código do cupom").setMinLength(3).setMaxLength(20).setRequired(true)),

  new SlashCommandBuilder()
    .setName("cupons")
    .setDescription("Mostra cupons promocionais atualmente ativos"),

  new SlashCommandBuilder()
    .setName("ranking-vendas")
    .setDescription("Supervisor: ranking de frutas e atendentes por período")
    .addStringOption(o => o.setName("periodo").setDescription("Janela do relatório").addChoices(
      { name: "Últimos 7 dias", value: "7d" },
      { name: "Últimos 30 dias", value: "30d" },
      { name: "Todo o histórico", value: "all" }
    ).setRequired(true))
];

// =========================================================
// PIX: cobrança criada pela equipe e pagamento conferido manualmente
// =========================================================

async function handlePixButton(interaction) {
  const [, action, orderId] = interaction.customId.split(':');
  await interaction.deferReply();
  const member = await interaction.guild.members.fetch(interaction.user.id);
  const order = data.orders[orderId];
  if (!order || order.channelId !== interaction.channelId || order.status !== 'open') {
    return await interaction.editReply({ content: 'Pedido não encontrado ou já encerrado.' });
  }
  if (!isSalesStaff(member)) {
    return await interaction.editReply({ content: 'Somente a equipe pode confirmar o recebimento do Pix.' });
  }
  if (order.assignedTo && order.assignedTo !== interaction.user.id && !isOrderManager(member)) {
    return await interaction.editReply({ content: `Este pedido está sob responsabilidade de <@${order.assignedTo}>. Um supervisor pode conferir o Pix no lugar dele.` });
  }
  if (action === 'paid') {
    if (!order.pixIssuedAt) {
      return await interaction.editReply({ content: 'Gere a cobrança Pix antes de confirmar o pagamento.' });
    }
    if (order.pixPaidAt) {
      return await interaction.editReply({ content: 'Este Pix já foi marcado como conferido.' });
    }
    order.pixPaidAt = new Date().toISOString();
    order.pixPaidBy = interaction.user.id;
    saveData();
    recordAudit(interaction.guild, 'pix_verified', interaction.user.id, `Pix do pedido ${order.id} conferido manualmente.`, {
      orderId: order.id, targetId: order.userId, meta: { amount: order.price || null }
    });
    await interaction.message.edit({ components: [] }).catch(() => {});
    const orderMessage = order.messageId
      ? await interaction.channel.messages.fetch(order.messageId).catch(() => null)
      : null;
    if (orderMessage) await orderMessage.edit({ embeds: [buildOrderEmbed(order)] }).catch(() => {});
    await log(interaction.guild, embed('💸 PIX CONFERIDO', `Pedido **${order.id}** (${order.fruit}) teve o pagamento conferido por <@${interaction.user.id}>.`));
    await refreshQueueDisplays(interaction.guild);
    return await interaction.editReply({ content: '✅ Pagamento marcado como conferido manualmente.' });
  }
  return await interaction.editReply({ content: 'Ação Pix desconhecida.' });
}

async function handlePixProductSelect(interaction) {
  const [, , orderId] = interaction.customId.split(':');
  await interaction.deferUpdate();
  const member = await interaction.guild.members.fetch(interaction.user.id);
  if (!isSalesStaff(member)) {
    return await interaction.editReply({ content: 'Somente a equipe pode gerar cobranças Pix.', components: [] });
  }
  const order = data.orders[orderId];
  if (!order || order.channelId !== interaction.channelId || order.status !== 'open') {
    return await interaction.editReply({ content: 'Pedido não encontrado ou já encerrado.', components: [] });
  }
  if (order.assignedTo && order.assignedTo !== interaction.user.id && !isOrderManager(member)) {
    return await interaction.editReply({ content: `Este pedido está sob responsabilidade de <@${order.assignedTo}>.`, components: [] });
  }
  if (!order.friendConfirmedAt) {
    return await interaction.editReply({ content: 'Antes do Pix, a equipe precisa conferir a solicitação de amizade Roblox no botão “Confirmar amizade”.', components: [] });
  }
  if (order.pixIssuedAt) {
    return await interaction.editReply({ content: 'Já existe uma cobrança Pix emitida para este pedido. Confira a mensagem anterior para evitar pagamento duplicado.', components: [] });
  }
  const selectedFruit = interaction.values[0];
  if (selectedFruit !== order.fruit) {
    return await interaction.editReply({ content: 'A fruta selecionada não corresponde a este pedido.', components: [] });
  }
  const price = Number.isFinite(Number(order.price)) && Number(order.price) > 0
    ? Number(order.price)
    : fruitPrice(order.fruit);
  const pixKey = process.env.PIX_KEY;
  const pixHolder = String(process.env.PIX_HOLDER || '').trim();
  const pixMerchantCity = String(process.env.PIX_MERCHANT_CITY || '').trim();
  if (!price) {
    return await interaction.editReply({ content: 'Esta fruta ainda está sem preço cadastrado. Um supervisor pode usar /preco-definir.', components: [] });
  }
  if (!pixKey || !pixHolder || !pixMerchantCity) {
    return await interaction.editReply({ content: 'Os dados Pix estão incompletos. Configure PIX_KEY, PIX_HOLDER e PIX_MERCHANT_CITY no .env do bot.', components: [] });
  }

  let pixPayload;
  let qrAttachment;
  const qrFileName = 'pix-' + (String(order.id).replace(/[^A-Za-z0-9_-]/g, '') || 'pedido') + '.png';
  try {
    pixPayload = buildPixPayload({ key: pixKey, holder: pixHolder, city: pixMerchantCity, amount: price, orderId: order.id });
    const qrBuffer = await QRCode.toBuffer(pixPayload, {
      type: 'png', errorCorrectionLevel: 'M', width: 520, margin: 3
    });
    qrAttachment = new AttachmentBuilder(qrBuffer, { name: qrFileName });
  } catch (error) {
    console.error('Falha ao gerar QR Code Pix:', error.message);
    return await interaction.editReply({
      content: 'Não consegui gerar o QR Code Pix. Confira PIX_KEY, PIX_HOLDER e PIX_MERCHANT_CITY no .env.',
      components: []
    });
  }
  // Marca a emissão antes do envio para bloquear cliques simultâneos.
  // Se o Discord rejeitar a mensagem, o estado é revertido e o staff pode tentar de novo.
  order.price = price;
  order.pixIssuedAt = new Date().toISOString();
  order.pixIssuedBy = interaction.user.id;
  saveData();

  const payment = embed(
    '💸 DAWN STORE | PAGAMENTO VIA PIX',
    `Olá <@${order.userId}>! Use os dados abaixo para pagar seu pedido. Depois, envie o comprovante neste ticket. A equipe fará a conferência manual.`
  );
  payment.addFields(
    { name: '🍈 Produto', value: order.fruit, inline: true },
    { name: '💰 Valor', value: money(price), inline: true },
    { name: '👤 Titular', value: pixHolder.slice(0, 100), inline: true },
    { name: '🔑 Chave Pix', value: `\`${String(pixKey).slice(0, 200)}\``, inline: false },
    { name: '📲 Pix copia e cola', value: '```' + pixPayload + '```', inline: false },
    { name: '📎 Comprovante', value: 'Escaneie o QR Code ou use o Pix copia e cola. Depois, envie o comprovante aqui no ticket. A equipe fará a conferência manual.' }
  );
  payment.setImage('attachment://' + qrFileName);
  if (Number(order.loyaltyDiscountPercent) > 0) {
    payment.addFields({
      name: "🎖️ Desconto Clube DAWN",
      value: order.loyaltyDiscountPercent + "% OFF • De " +
        money(order.basePrice || price) + " por " +
        money(Number(order.loyaltyPriceBeforeCoupon) > 0 ? order.loyaltyPriceBeforeCoupon : Math.max(0, Number(order.basePrice || price) - Number(order.loyaltyDiscountAmount || 0))) +
        " • Economia de " + money(order.loyaltyDiscountAmount || 0),
      inline: false
    });
  }
  if (order.couponCode) {
    payment.addFields({
      name: "🎟️ Cupom " + order.couponCode,
      value: order.couponDiscountPercent + "% OFF • Economia adicional de " +
        money(order.couponDiscountAmount || 0) + " • Total final " + money(price),
      inline: false
    });
  }
  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`pix:paid:${order.id}`)
      .setLabel('Marcar Pix conferido')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success)
  );
  try {
    await interaction.channel.send({
      content: `<@${order.userId}>`,
      embeds: [payment],
      files: [qrAttachment],
      components: [buttons],
      allowedMentions: { users: [order.userId] }
    });
  } catch (error) {
    order.pixIssuedAt = null;
    order.pixIssuedBy = null;
    saveData();
    console.error('Falha ao enviar cobrança Pix:', error.message);
    return await interaction.editReply({ content: '❌ Não consegui publicar a cobrança no ticket. Nenhum Pix foi emitido; confira as permissões e tente novamente.', components: [] });
  }
  recordAudit(interaction.guild, 'pix_issued', interaction.user.id, `Cobrança Pix emitida para o pedido ${order.id}.`, {
    orderId: order.id, targetId: order.userId, meta: { amount: price, fruit: order.fruit }
  });
  await refreshQueueDisplays(interaction.guild);
  return await interaction.editReply({ content: `✅ Cobrança de ${money(price)} enviada no ticket.`, components: [] });
}

// =========================================================
// BOTÕES DOS PEDIDOS
// =========================================================

async function handleOrderButton(interaction) {
  const [, action, orderId] = interaction.customId.split(':');

  // Clique duplo: o segundo recebe este aviso em vez de baixar o estoque de novo.
  if (busyOrders.has(orderId)) {
    return await interaction.reply({
      content: '⏳ Este pedido já está sendo atualizado. Aguarde um instante.',
      flags: MessageFlags.Ephemeral
    });
  }

  busyOrders.add(orderId);

  try {
    // Responde logo, para o botão não expirar enquanto o bot trabalha.
    await interaction.deferReply();

    const member = await interaction.guild.members.fetch(
      interaction.user.id
    );

    // Lê o pedido só depois das esperas, para pegar o estado mais recente.
    const order = data.orders[orderId];

    if (!order || order.channelId !== interaction.channelId) {
      return await interaction.editReply({
        content: 'Pedido não encontrado neste canal.'
      });
    }

    if (order.deleteScheduledAt) {
      return await interaction.editReply({ content: 'O cliente já confirmou a exclusão deste ticket. As ações do pedido foram bloqueadas.' });
    }

    if (order.status !== 'open') {
      return await interaction.editReply({
        content: 'Este pedido já foi encerrado.'
      });
    }

    const staff = isSalesStaff(member);
    const isCustomer = order.userId === interaction.user.id;

    if (action === 'claim') {
      if (!staff) {
        return await interaction.editReply({
          content: 'Somente Moderador Sênior, Coordenadores e Supervisores autorizados podem assumir pedidos.'
        });
      }

      if (order.assignedTo && order.assignedTo !== interaction.user.id) {
        return await interaction.editReply({
          content: `Este pedido já foi assumido por <@${order.assignedTo}>.`
        });
      }

      if (order.assignedTo === interaction.user.id) {
        return await interaction.editReply({
          content: `Você já é responsável pelo pedido **${orderId}**.`
        });
      }

      order.assignedTo = interaction.user.id;
      order.claimedAt = new Date().toISOString();

      saveData();
      recordAudit(interaction.guild, 'ticket_claimed', interaction.user.id, `Pedido ${orderId} assumido por <@${interaction.user.id}>.`, { orderId, meta: { fruit: order.fruit } });

      // Aviso público dentro do ticket para o cliente saber quem está atendendo.
      await interaction.channel.send({
        content: `🙋 <@${order.userId}>, este pedido foi assumido por <@${interaction.user.id}>. Essa pessoa será responsável pelo seu atendimento neste ticket.`,
        allowedMentions: { users: [order.userId, interaction.user.id] }
      }).catch(error => {
        console.error(`Não consegui publicar o aviso de responsável do pedido ${orderId}:`, error.message);
      });

      await refreshQueueDisplays(interaction.guild);

      await log(
        interaction.guild,
        embed(
          '🙋 PEDIDO ASSUMIDO',
          `Pedido **${orderId}** assumido por <@${interaction.user.id}>.`
        )
      );

      return await interaction.editReply({
        content: `✅ Você assumiu o pedido **${orderId}**.`
      });
    }

    if (action === 'friend') {
      if (!staff) {
        return await interaction.editReply({
          content: 'Somente a equipe pode confirmar que a solicitação de amizade foi aceita.'
        });
      }
      if (order.assignedTo && order.assignedTo !== interaction.user.id && !isOrderManager(member)) {
        return await interaction.editReply({ content: `Este pedido está sob responsabilidade de <@${order.assignedTo}>.` });
      }
      if (order.friendConfirmedAt) {
        return await interaction.editReply({ content: 'A amizade já foi confirmada neste pedido.' });
      }
      order.friendConfirmedAt = new Date().toISOString();
      order.friendConfirmedBy = interaction.user.id;
      saveData();
      recordAudit(interaction.guild, 'friend_confirmed', interaction.user.id, `Amizade Roblox do pedido ${orderId} conferida.`, { orderId, targetId: order.userId });
      await log(interaction.guild, embed('🤝 AMIZADE CONFIRMADA', `A equipe confirmou a amizade Roblox do pedido **${orderId}**.`));
      await interaction.message.edit({ embeds: [buildOrderEmbed(order)] }).catch(() => {});
      return await interaction.editReply({ content: '✅ Amizade confirmada. Agora a equipe pode gerar a cobrança com /chave-pix.' });
    }

    if (action === 'confirm') {
      if (!staff) {
        return await interaction.editReply({
          content: 'Somente a equipe autorizada pode confirmar que a troca foi concluída.'
        });
      }

      if (
        order.assignedTo &&
        order.assignedTo !== interaction.user.id &&
        !isOrderManager(member)
      ) {
        return await interaction.editReply({
          content: `Este pedido está sob responsabilidade de <@${order.assignedTo}>. Um supervisor pode confirmar no lugar dele.`
        });
      }

      if (!order.friendConfirmedAt) {
        return await interaction.editReply({ content: '⛔ Confirme a solicitação de amizade Roblox antes de concluir a troca.' });
      }
      if (!order.pixPaidAt) {
        return await interaction.editReply({ content: '⛔ O pagamento Pix ainda não foi conferido pela equipe.' });
      }

      const orderItems = orderStockItems(order);
      const missingStock = orderItems.filter(item => totalUnits(item.account, item.fruit) < 1);

      if (missingStock.length) {
        return await interaction.editReply({
          content: `O estoque não tem mais: ${missingStock.map(item => item.fruit).join(', ')}. Confira o inventário antes de confirmar.`
        });
      }

      // Tudo que muda o estado acontece antes do primeiro await.
      for (const item of orderItems) {
        const amount = totalUnits(item.account, item.fruit);
        const remaining = amount - 1;
        data.inventories[item.account] ||= {};
        if (remaining > 0) {
          data.inventories[item.account][item.fruit] = remaining;
        } else {
          delete data.inventories[item.account][item.fruit];
        }
        recordStockMovement({
          fruit: item.fruit, account: item.account, quantity: 1,
          operation: 'Venda', source: 'Pedido concluído',
          actorId: interaction.user.id, orderId
        });
      }

      order.status = 'completed';
      order.completedBy = interaction.user.id;
      order.completedAt = new Date().toISOString();
      redeemCouponForCompletedOrder(order);
      const loyaltyCredit = creditCompletedOrderToLoyalty(order);

      saveData();
      recordAudit(interaction.guild, 'order_completed', interaction.user.id, `Pedido ${orderId} de ${order.fruit} concluído.`, {
        orderId, targetId: order.userId, meta: { fruit: order.fruit, items: orderItems, amount: order.price || null, assignedTo: order.assignedTo || interaction.user.id, confirmedBy: interaction.user.id }
      });
      if (loyaltyCredit) {
        const roleSync = await syncLoyaltyRole(interaction.guild, order.userId, loyaltyCredit);
        let rewardNotice = "";
        if (loyaltyCredit.tier.discount > 0 && roleSync.ok) {
          rewardNotice = "Seu cargo **" + (roleSync.roleName || loyaltyCredit.tier.roleName) + "** foi atualizado.";
        } else if (roleSync.missingRoleName) {
          rewardNotice = "O desconto já está salvo; falta criar o cargo **" + roleSync.missingRoleName + "**.";
        } else if (loyaltyCredit.tier.discount > 0) {
          rewardNotice = "O desconto já está salvo; confira Gerenciar Cargos e a hierarquia do bot.";
        } else {
          rewardNotice = "Faltam **" + money(loyaltyCredit.amountToNext) + "** para o próximo nível (" + loyaltyCredit.nextTier.discount + "%).";
        }
        await interaction.channel.send({
          content: "<@" + order.userId + "> 🎖️ **CLUBE DAWN atualizado!**\nCompra creditada: **" +
            money(loyaltyCredit.added) + "** • Total acumulado: **" + money(loyaltyCredit.after) +
            "**\nNível: **" + loyaltyCredit.tier.label + "** • Desconto nos próximos pedidos: **" +
            loyaltyCredit.tier.discount + "%**.\n" + rewardNotice,
          allowedMentions: { users: [order.userId] }
        }).catch(error => console.error("Falha ao avisar cliente sobre fidelidade:", error.message));
      }
      await refreshQueueDisplays(interaction.guild);
      for (const item of orderItems) await checkLowStock(interaction.guild, item.fruit);

      await interaction.channel.permissionOverwrites.edit(
        order.userId,
        {
          SendMessages: false,
          AttachFiles: false
        }
      ).catch(console.error);

      await interaction.channel.setName(
        `concluido-${interaction.channel.name}`.slice(0, 95)
      ).catch(console.error);

      await interaction.message.edit({
        components: [buildCloseTicketRow(orderId)]
      }).catch(console.error);

      const ratingRow = new ActionRowBuilder().addComponents(
        ...[1, 2, 3, 4, 5].map(score => new ButtonBuilder()
          .setCustomId(`rating:${score}:${orderId}`)
          .setLabel(String(score))
          .setEmoji('⭐')
          .setStyle(score >= 4 ? ButtonStyle.Success : score <= 2 ? ButtonStyle.Danger : ButtonStyle.Secondary))
      );
      await interaction.channel.send({
        content: `<@${order.userId}>`,
        embeds: [
          embed(
            '✅ TROCA CONCLUÍDA',
            `A equipe confirmou a conclusão do pedido **${orderId}**. Obrigado por utilizar a DAWN STORE!\n\nAvalie o atendimento de 1 a 5 estrelas; somente você pode registrar a nota deste pedido.`
          )
        ],
        components: [ratingRow],
        allowedMentions: { users: [order.userId] }
      }).catch(console.error);

      await log(
        interaction.guild,
        embed(
          '✅ TROCA CONFIRMADA',
          `Pedido **${orderId}** de **${order.fruit}** concluído por <@${interaction.user.id}>.\n` +
          `Itens baixados: ${orderItems.map(item => `${item.fruit} em ${item.account}`).join('; ')}.`
        )
      );
      await announceCompletedDelivery(interaction.guild, order, interaction.user.id);

      return await interaction.editReply({
        content: '✅ Troca confirmada. O estoque foi atualizado e o pedido foi concluído.'
      });
    }

    if (action === 'cancel') {
      if (!isCustomer && !staff) {
        return await interaction.editReply({
          content: 'Você não tem permissão para cancelar este pedido.'
        });
      }
      if (staff && order.assignedTo && order.assignedTo !== interaction.user.id && !isOrderManager(member)) {
        return await interaction.editReply({ content: `Este pedido está sob responsabilidade de <@${order.assignedTo}>.` });
      }

      order.status = 'cancelled';
      order.cancelledBy = interaction.user.id;
      order.cancelledAt = new Date().toISOString();
      releaseCouponReservation(order);

      saveData();
      recordAudit(interaction.guild, 'order_cancelled', interaction.user.id, `Pedido ${orderId} cancelado.`, { orderId, targetId: order.userId, meta: { fruit: order.fruit } });
      await refreshQueueDisplays(interaction.guild);
      for (const item of orderStockItems(order)) await checkLowStock(interaction.guild, item.fruit);

      await interaction.channel.permissionOverwrites.edit(
        order.userId,
        {
          SendMessages: false,
          AttachFiles: false
        }
      ).catch(console.error);

      await interaction.channel.setName(
        `cancelado-${interaction.channel.name}`.slice(0, 95)
      ).catch(console.error);

      await interaction.message.edit({
        components: [buildCloseTicketRow(orderId)]
      }).catch(console.error);

      await log(
        interaction.guild,
        embed(
          '❌ PEDIDO CANCELADO',
          `Pedido **${orderId}** cancelado por <@${interaction.user.id}>. A reserva foi liberada.`
        )
      );

      return await interaction.editReply({
        content: '❌ Pedido cancelado. A unidade reservada voltou a ficar disponível no estoque.'
      });
    }

    return await interaction.editReply({
      content: 'Ação desconhecida.'
    });

  } finally {
    busyOrders.delete(orderId);
  }
}

// =========================================================
// INICIALIZAÇÃO
// =========================================================

client.once(Events.ClientReady, async bot => {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`🌅 DAWN STORE BOT | ${bot.user.tag}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  if (isTicketEvidenceEnabled()) {
    console.log('🔐 Registro criptografado de mensagens dos tickets: ATIVO.');
  } else {
    console.warn('⚠️ Registro criptografado de tickets DESATIVADO. Configure TICKET_EVIDENCE_KEY no .env.');
  }

  const rest = new REST({ version: '10' })
    .setToken(DISCORD_TOKEN);

  try {
    // Registra somente os comandos deste servidor; não apaga comandos globais
    // que possam pertencer a outras integrações do aplicativo.
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      {
        body: commands.map(command => command.toJSON())
      }
    );

    console.log('✅ Comandos registrados no servidor!');
    console.log('✅ Catálogo, reservas e pedidos carregados!');

  } catch (error) {
    console.error('❌ Erro ao registrar comandos:', error);
  }

  // Corrige automaticamente as permissões dos canais de eventos que já estavam salvos.
  const configuredGuild = bot.guilds.cache.get(GUILD_ID)
    || await bot.guilds.fetch(GUILD_ID).catch(() => null);
  if (configuredGuild) {
    await configuredGuild.channels.fetch().catch(() => null);
    const configuredDoubts = data.settings?.doubtsChannelId
      ? (configuredGuild.channels.cache.get(data.settings.doubtsChannelId) || await configuredGuild.channels.fetch(data.settings.doubtsChannelId).catch(() => null))
      : findTextChannelByName(configuredGuild, 'duvidas');
    if (configuredDoubts?.type === ChannelType.GuildText) {
      try {
        await configurePublicReadOnlyChannel(configuredGuild, configuredDoubts, 'entrada pública de dúvidas');
        data.settings.doubtsChannelId = configuredDoubts.id;
        saveData();
        console.log('📨 Canal público de dúvidas protegido: #' + configuredDoubts.name + '. Publique o painel com /duvidas-painel.');
      } catch (error) {
        console.error('Falha ao configurar o canal de dúvidas:', error.message);
      }
    }
    for (const [channelId, purpose, roleKeys] of [
      [data.settings?.performanceChannelId, 'funcionamento da loja', Object.keys(ROLE_ALIASES)],
      [data.settings?.deliveryChannelId, 'entregas concluídas', SALES_TICKET_ROLE_KEYS]
    ]) {
      if (!channelId) continue;
      const channel = configuredGuild.channels.cache.get(channelId)
        || await configuredGuild.channels.fetch(channelId).catch(() => null);
      if (!channel) {
        console.error(`Canal de ${purpose} salvo não encontrado: ${channelId}`);
        continue;
      }
      try {
        await configureStaffOnlyChannel(configuredGuild, channel, purpose, roleKeys);
        console.log(`🔒 Canal de ${purpose} atualizado para acesso exclusivo da STAFF: #${channel.name}`);
      } catch (error) {
        console.error(`Falha ao restringir o canal de ${purpose} à STAFF:`, error.message);
      }
    }
  }

  // Mantém o painel público da loja sincronizado sem alterar pedidos ou inventário.
  const storePanelTimer = setInterval(() => {
    const guild = bot.guilds.cache.get(GUILD_ID);
    if (guild) {
      refreshPublishedStorePanel(guild).catch(error => {
        console.error('Falha ao atualizar o painel público da loja:', error.message);
      });
    }
  }, 120_000);
  storePanelTimer.unref?.();
  await refreshPublishedStorePanel(bot.guilds.cache.get(GUILD_ID)).catch(error => {
    console.error('Falha na primeira sincronização do painel público:', error.message);
  });
});

// Se o canal de um ticket for apagado, o pedido é cancelado e a unidade volta ao estoque.
client.on(Events.ChannelDelete, channel => {
  const removedSessions = Object.entries(data.formSessions || {})
    .filter(([, session]) => session.channelId === channel.id);
  if (removedSessions.length) {
    for (const [userId] of removedSessions) delete data.formSessions[userId];
    saveData();
  }

  const order = Object.values(data.orders).find(o =>
    o.channelId === channel.id &&
    o.status === 'open'
  );

  if (!order) return;

  try {
    const released = releaseOrder(order.id, 'canal do ticket apagado', 'canal apagado');
    if (released) {
      recordAudit(channel.guild, 'order_cancelled', null, `Pedido ${order.id} cancelado pelo sistema porque o canal do ticket foi apagado; reserva liberada.`, {
        orderId: order.id, targetId: order.userId, meta: { fruit: order.fruit, reason: 'channel_deleted' }
      });
    }
  } catch (error) {
    console.error('Erro liberando pedido de canal apagado:', error);
    return;
  }

  if (channel.guild) {
    refreshQueueDisplays(channel.guild).catch(console.error);
    log(
      channel.guild,
      embed(
        '🗑️ PEDIDO LIBERADO',
        `O canal do pedido **${order.id}** foi apagado. A reserva de **${order.fruit}** em **${order.account}** foi liberada.`
      )
    ).catch(console.error);
  }
});

// =========================================================
// INTERAÇÕES
// =========================================================

client.on(Events.InteractionCreate, async interaction => {
  try {

    if (interaction.isButton() && interaction.customId === 'support:open') return await handleSupportOpenButton(interaction);
    if (interaction.isButton() && interaction.customId.startsWith('support:')) return await handleSupportButton(interaction);
    if (interaction.isModalSubmit() && interaction.customId === 'support:submit') return await openSupportTicket(interaction);
    if (interaction.isButton() && interaction.customId.startsWith('application:')) return await handleApplicationButton(interaction);
    if (interaction.isButton() && interaction.customId.startsWith('order:close:')) return await handleOrderCloseButton(interaction);
    if (interaction.isButton() && interaction.customId.startsWith('order:delete:')) return await handleOrderDeleteDecision(interaction);

    // AVISO DE REPOSIÇÃO DE FRUTA
    if (interaction.isButton() && interaction.customId.startsWith('stock:watch:')) {
      return await handleStockWatchButton(interaction);
    }

    // AÇÕES PÚBLICAS DE COMUNIDADE E AVALIAÇÃO
    if (interaction.isButton() && interaction.customId.startsWith('giveaway:join:')) {
      return await handleGiveawayJoin(interaction);
    }
    if (interaction.isButton() && interaction.customId.startsWith('event:')) {
      return await handleEventRsvp(interaction);
    }
    if (interaction.isButton() && interaction.customId.startsWith('suggestion:vote:')) {
      return await handleSuggestionVote(interaction);
    }
    if (interaction.isButton() && interaction.customId.startsWith('rating:')) {
      return await handleCustomerRating(interaction);
    }

    // PAINEL STAFF

    if (
      interaction.isButton() &&
      interaction.customId.startsWith('staff:')
    ) {
      const action = interaction.customId.split(':')[1];

      const actor = await interaction.guild.members.fetch(
        interaction.user.id
      );

      if (!isStaffManager(actor)) {
        return await interaction.reply({
          content: '⛔ Somente supervisores autorizados podem gerenciar a equipe.',
          flags: MessageFlags.Ephemeral
        });
      }

      const labels = {
        promote: 'Selecione quem deseja promover',
        demote: 'Selecione quem deseja rebaixar',
        dismiss: 'Selecione quem deseja desligar'
      };

      const picker = new UserSelectMenuBuilder()
        .setCustomId(`staff-select:${action}`)
        .setPlaceholder(labels[action])
        .setMinValues(1)
        .setMaxValues(1);

      return await interaction.reply({
        content: labels[action],
        components: [
          new ActionRowBuilder().addComponents(picker)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    if (
      interaction.isUserSelectMenu() &&
      interaction.customId.startsWith('staff-select:')
    ) {
      await interaction.deferUpdate();

      const action = interaction.customId.split(':')[1];

      const actor = await interaction.guild.members.fetch(
        interaction.user.id
      );

      const target = await interaction.guild.members.fetch(
        interaction.values[0]
      ).catch(() => null);

      if (!target) {
        return await interaction.editReply({
          content: 'Membro não encontrado.',
          components: []
        });
      }

      const result = await changeStaff(actor, target, action);

      return await interaction.editReply({
        content: result.message,
        components: [],
        allowedMentions: {
          users: [target.id]
        }
      });
    }

    // ESCOLHA VOLUNTÁRIA DA TRILHA DO RECRUTA (MOD)
    if (interaction.isButton() && interaction.customId.startsWith('staff:recruit-choice:')) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const choice = interaction.customId.split(':')[2];
      const actingMember = await guild.members.fetch(interaction.user.id).catch(() => null);
      if (!actingMember) {
        return await interaction.editReply('❌ Não consegui localizar seu membro no servidor. Tente novamente.');
      }
      const recruitModRole = findRole(guild, 'recruitMod');
      const recruitRole = findRole(guild, 'recruit');
      const destinationKey = choice === 'moderators' ? 'moderators' : choice === 'support' ? 'support' : null;
      const destinationRole = destinationKey ? findRole(guild, destinationKey) : null;
      if (!recruitModRole || !actingMember.roles.cache.has(recruitModRole.id)) {
        return await interaction.editReply('⛔ Somente quem está no cargo Recruta (Mod) pode escolher a trilha por este painel.');
      }
      if (!destinationRole) {
        return await interaction.editReply('❌ Não encontrei o cargo da trilha escolhida. Avise o Supervisor dos Recrutas.');
      }
      const botMember = await guild.members.fetchMe();
      if (!destinationRole.editable || !recruitModRole.editable ||
          (recruitRole && !recruitRole.editable) ||
          botMember.roles.highest.position <= destinationRole.position) {
        return await interaction.editReply('❌ O cargo do bot precisa ficar acima de Recruta (Mod), Recruta (Vigilante) e do cargo de destino.');
      }
      try {
        // Adiciona o novo cargo antes de remover a etapa anterior para não deixar
        // o membro sem função caso o Discord recuse a remoção.
        await actingMember.roles.add(destinationRole, 'DAWN STORE: trilha escolhida pelo Recruta (Mod)');
        const remove = [recruitModRole, recruitRole].filter(Boolean)
          .filter(role => actingMember.roles.cache.has(role.id));
        if (remove.length) {
          await actingMember.roles.remove(remove, 'DAWN STORE: escolha de trilha feita pelo próprio Recruta (Mod)');
        }
        const label = choice === 'moderators' ? 'Moderadores (Punidores)' : 'Suporte de Dúvidas';
        recordAudit(guild, 'recruit_path_self_selected', interaction.user.id,
          interaction.user.tag + ' escolheu a trilha ' + label + '.',
          { targetId: interaction.user.id, meta: { track: choice } }
        );
        await log(guild, embed(
          '🧭 RECRUTA ESCOLHEU SUA TRILHA',
          'Membro: <@' + interaction.user.id + '>\nTrilha escolhida: **' + label + '**\nSupervisor dos Recrutas: acompanhe a transição.'
        ));
        return await interaction.editReply('✅ Sua escolha foi registrada: **' + label + '**. Bem-vindo à nova etapa!');
      } catch (error) {
        console.error('Falha ao registrar escolha de trilha do Recruta (Mod):', error);
        return await interaction.editReply('❌ Não consegui atualizar seu cargo. Avise o Supervisor dos Recrutas e confira a posição do bot.');
      }
    }

    // CARRINHO DE ATÉ QUATRO FRUTAS
    if (interaction.isButton() && interaction.customId.startsWith('store:cart:')) {
      return await handleStoreCartButton(interaction);
    }
    if (interaction.isStringSelectMenu() &&
        (interaction.customId === 'store:cart:category' ||
         interaction.customId.startsWith('store:cart:fruit:'))) {
      return await handleStoreCartSelect(interaction);
    }

    // ESCOLHA DA RARIDADE

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === 'store:rarity'
    ) {
      if (interaction.values[0] === "favorites") {
        const favorites = customerFavoriteList(interaction.user.id);
        if (!favorites.length) {
          return await interaction.reply({
            content: "⭐ Você ainda não salvou frutas. Use **/favorito-adicionar** para montar sua lista pessoal.",
            flags: MessageFlags.Ephemeral
          });
        }
        const favoriteMenu = new StringSelectMenuBuilder()
          .setCustomId("store:favorites-fruit")
          .setPlaceholder("⭐ Escolha uma das suas frutas favoritas")
          .addOptions(favorites.map(fruit => {
            const priced = loyaltyPriceFor(interaction.user.id, fruitPrice(fruit));
            return {
              label: fruit,
              value: fruit,
              description: money(priced.finalPrice || 0) +
                (priced.discountPercent ? " (-" + priced.discountPercent + "% Clube DAWN)" : "") +
                " • " + availableAcrossAccounts(fruit) + " disponível(is)"
            };
          }));
        return await interaction.reply({
          embeds: [embed("⭐ DAWN STORE | SEUS FAVORITOS", "Escolha uma fruta salva. O estoque será conferido novamente antes de abrir o ticket.")],
          components: [new ActionRowBuilder().addComponents(favoriteMenu)],
          flags: MessageFlags.Ephemeral
        });
      }

      if (interaction.values[0] === 'bundles') {
        const bundleMenu = new StringSelectMenuBuilder()
          .setCustomId('store:bundle')
          .setPlaceholder('🎁 Escolha um combo')
          .addOptions(
            Object.entries(STORE_BUNDLES).map(([key, bundle]) => {
              const priced = loyaltyPriceFor(interaction.user.id, bundle.price);
              return {
                label: bundle.name,
                value: key,
                description: (money(priced.finalPrice) +
                  (priced.discountPercent ? " (-" + priced.discountPercent + "% Clube DAWN)" : "") +
                  " • " + bundle.description).slice(0, 100)
              };
            })
          );
        return await interaction.reply({
          embeds: [embed('🆕🎁 DAWN STORE | BUNDLES • VALE A PENA', 'Combos em destaque! Escolha seu pacote: o bot confere e reserva cada fruta antes de abrir o ticket.')],
          components: [new ActionRowBuilder().addComponents(bundleMenu)],
          flags: MessageFlags.Ephemeral
        });
      }

      const group = FRUITS[interaction.values[0]];

      if (!group) {
        return await interaction.reply({
          content: 'Raridade inválida.',
          flags: MessageFlags.Ephemeral
        });
      }

      const menu = new StringSelectMenuBuilder()
        .setCustomId(`store:fruit:${interaction.values[0]}`)
        .setPlaceholder(`Escolha uma fruta ${group.label.toLowerCase()}`)
        .addOptions(
          group.fruits.map(fruit => {
            const available = availableAcrossAccounts(fruit);
            const priced = loyaltyPriceFor(interaction.user.id, fruitPrice(fruit));
            const availabilityText = available > 0
              ? `${available} disponível(is)`
              : 'Sem estoque • clique para receber aviso';
            const priceText = priced.finalPrice !== null
              ? money(priced.finalPrice) + (priced.discountPercent ? " (-" + priced.discountPercent + "% Clube DAWN)" : "")
              : "Preço em atualização";
            const description = priceText + " • " + availabilityText;
            return {
              label: fruit,
              value: fruit,
              description: description.slice(0, 100),
              default: false
            };
          })
        );

      return await interaction.reply({
        embeds: [
          embed(
            `${group.emoji} FRUTAS ${group.label.toUpperCase()}`,
            'Escolha a primeira fruta. Depois você poderá adicionar até quatro frutas no mesmo pedido.'
          )
        ],
        components: [
          new ActionRowBuilder().addComponents(menu)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "store:favorites-fruit") {
      const fruit = interaction.values[0];
      if (!customerFavoriteList(interaction.user.id).includes(fruit)) {
        return await interaction.reply({ content: "Essa fruta não está mais nos seus favoritos.", flags: MessageFlags.Ephemeral });
      }
      return await addFruitToStoreCart(interaction, fruit);
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "store:search-fruit") {
      const fruit = interaction.values[0];
      const info = fruitInfo(fruit);
      if (!info) return await interaction.reply({ content: "Fruta não encontrada no catálogo.", flags: MessageFlags.Ephemeral });
      return await addFruitToStoreCart(interaction, fruit);
    }

    // ESCOLHA DE UM COMBO
    if (interaction.isStringSelectMenu() && interaction.customId === 'store:bundle') {
      const bundle = STORE_BUNDLES[interaction.values[0]];
      if (!bundle) {
        return await interaction.reply({ content: 'Combo inválido.', flags: MessageFlags.Ephemeral });
      }
      return await openOrder(interaction, {
        fruit: bundle.name,
        items: bundle.fruits,
        price: bundle.price,
        rarity: 'Bundle'
      });
    }

    // ESCOLHA DA FRUTA

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId.startsWith('store:fruit:')
    ) {
      const rarityKey = interaction.customId.split(':')[2];
      const fruit = interaction.values[0];

      if (!FRUITS[rarityKey]?.fruits.includes(fruit)) {
        return await interaction.reply({
          content: 'Fruta inválida para essa raridade.',
          flags: MessageFlags.Ephemeral
        });
      }

      return await addFruitToStoreCart(interaction, fruit);
    }

    // MENU DE COBRANÇA PIX
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('pix:product:')) {
      return await handlePixProductSelect(interaction);
    }

    // BOTÃO DE CONFERÊNCIA PIX
    if (interaction.isButton() && interaction.customId.startsWith('pix:')) {
      return await handlePixButton(interaction);
    }

    // BOTÕES DOS PEDIDOS

    if (
      interaction.isButton() &&
      interaction.customId.startsWith('order:')
    ) {
      return await handleOrderButton(interaction);
    }

    if (!interaction.isChatInputCommand()) return;

    const command = interaction.commandName;
    const guild = interaction.guild;

    const member = guild
      ? await guild.members.fetch(interaction.user.id)
      : null;

    // FERRAMENTAS DO CLIENTE: FAVORITOS, PESQUISA, PEDIDOS E ALERTAS

    if (command === "fidelidade") {
      const profile = getLoyaltyProfile(interaction.user.id);
      const details = loyaltyProgressDescription(profile);
      let roleLine = "Seu primeiro cargo será liberado ao alcançar R$ 50.";
      if (profile.tier.discount > 0) {
        const roleSync = await syncLoyaltyRole(guild, interaction.user.id, profile);
        if (roleSync.ok) {
          roleLine = "Cargo sincronizado: " + (roleSync.roleName || profile.tier.roleName);
        } else if (roleSync.missingRoleName) {
          roleLine = "Crie o cargo com este nome exato: " + roleSync.missingRoleName;
        } else {
          roleLine = "Confira se o bot tem Gerenciar Cargos e está acima dos cargos de cliente.";
        }
      }
      const description = "💰 Gasto acumulado: " + money(profile.spend) + "\n" +
        "🏅 Seu nível: " + details.current + "\n" + details.next + "\n" +
        roleLine + "\n\nTabela de benefícios:\n" + details.ladder +
        "\n\nSó contam compras com Pix conferido e troca concluída. O desconto vale nos próximos pedidos.";
      return await interaction.reply({
        embeds: [embed("🎖️ DAWN STORE | CLUBE DAWN", description)],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === "fidelidade-creditar") {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: "⛔ Apenas supervisores autorizados podem importar compras anteriores.", flags: MessageFlags.Ephemeral });
      }
      const customer = interaction.options.getUser("cliente", true);
      const amount = roundMoney(interaction.options.getNumber("valor", true));
      const reason = interaction.options.getString("motivo", true).trim();
      if (customer.bot || amount <= 0 || !reason) {
        return await interaction.reply({ content: "Cliente, valor ou referência inválida.", flags: MessageFlags.Ephemeral });
      }
      data.settings.loyaltyManualCreditRefs ||= {};
      const referenceKey = customer.id + ":" + norm(reason);
      if (data.settings.loyaltyManualCreditRefs[referenceKey]) {
        return await interaction.reply({ content: "⚠️ Essa referência já foi usada para creditar compras deste cliente. Use uma referência única para evitar crédito duplicado.", flags: MessageFlags.Ephemeral });
      }
      const credit = creditLoyaltySpend(customer.id, amount);
      data.settings.loyaltyManualCreditRefs[referenceKey] = {
        userId: customer.id,
        reason: reason.slice(0, 150),
        amount,
        creditedBy: interaction.user.id,
        creditedAt: new Date().toISOString()
      };
      saveData();
      const roleSync = await syncLoyaltyRole(guild, customer.id, credit);
      recordAudit(guild, "loyalty_manual_credit", interaction.user.id,
        "Crédito manual de " + money(amount) + " para <@" + customer.id + ">: " + reason + ".",
        { targetId: customer.id, meta: { amount, totalSpend: credit.after, tier: credit.tier.key } });
      let roleNotice = "";
      if (credit.tier.discount > 0 && roleSync.ok) {
        roleNotice = " Cargo atualizado: " + (roleSync.roleName || credit.tier.roleName) + ".";
      } else if (roleSync.missingRoleName) {
        roleNotice = " Crie o cargo " + roleSync.missingRoleName + " para o bot atribuí-lo.";
      } else if (credit.tier.discount > 0) {
        roleNotice = " Confira Gerenciar Cargos e a hierarquia do bot.";
      }
      return await interaction.reply({
        content: "✅ Crédito de " + money(amount) + " registrado para <@" + customer.id + ">. Total: " + money(credit.after) + ". Nível: " + credit.tier.label + " • " + credit.tier.discount + "%." + roleNotice,
        flags: MessageFlags.Ephemeral,
        allowedMentions: { users: [customer.id] }
      });
    }

    if (command === "favorito-adicionar" || command === "favorito-remover") {
      const info = fruitInfo(interaction.options.getString("fruta", true));
      if (!info) return await interaction.reply({ content: "Fruta não encontrada. Confira o nome no catálogo.", flags: MessageFlags.Ephemeral });
      data.settings.customerFavorites ||= {};
      const favorites = customerFavoriteList(interaction.user.id);
      if (command === "favorito-adicionar") {
        if (favorites.includes(info.fruit)) return await interaction.reply({ content: "⭐ **" + info.fruit + "** já está nos seus favoritos.", flags: MessageFlags.Ephemeral });
        if (favorites.length >= 10) return await interaction.reply({ content: "Sua lista já chegou ao limite de 10 frutas. Remova uma antes de adicionar outra.", flags: MessageFlags.Ephemeral });
        favorites.push(info.fruit);
      } else {
        if (!favorites.includes(info.fruit)) return await interaction.reply({ content: "Essa fruta não está na sua lista de favoritos.", flags: MessageFlags.Ephemeral });
        data.settings.customerFavorites[interaction.user.id] = favorites.filter(fruit => fruit !== info.fruit);
        saveData();
        return await interaction.reply({ content: "🗑️ **" + info.fruit + "** removida dos seus favoritos.", flags: MessageFlags.Ephemeral });
      }
      data.settings.customerFavorites[interaction.user.id] = favorites;
      saveData();
      return await interaction.reply({ content: "⭐ **" + info.fruit + "** salva nos seus favoritos. Ela também aparecerá no menu da loja.", flags: MessageFlags.Ephemeral });
    }

    if (command === "favoritos") {
      const favorites = customerFavoriteList(interaction.user.id);
      const lines = favorites.map(fruit =>
        "• **" + fruit + "** — " + money(fruitPrice(fruit) || 0) +
        " • " + availableAcrossAccounts(fruit) + " disponível(is)"
      );
      return await interaction.reply({
        embeds: [embed("⭐ DAWN STORE | MEUS FAVORITOS", lines.length ? lines.join("\n") : "Você ainda não salvou frutas. Use /favorito-adicionar para criar sua lista.")],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === "buscar-fruta") {
      const query = interaction.options.getString("nome", true);
      const matches = fruitSearchMatches(query);
      if (!matches.length) return await interaction.reply({ content: "Não encontrei frutas com esse nome. Tente outro termo ou use /loja para ver o catálogo.", flags: MessageFlags.Ephemeral });
      const menu = new StringSelectMenuBuilder()
        .setCustomId("store:search-fruit")
        .setPlaceholder("🔎 Escolha a fruta encontrada")
        .addOptions(matches.map(fruit => {
          const info = fruitInfo(fruit);
          const priced = loyaltyPriceFor(interaction.user.id, fruitPrice(fruit));
          return {
            label: fruit,
            value: fruit,
            description: info.rarity + " • " + money(priced.finalPrice || 0) +
              (priced.discountPercent ? " (-" + priced.discountPercent + "% Clube DAWN)" : "") +
              " • " + availableAcrossAccounts(fruit) + " disponível(is)"
          };
        }));
      return await interaction.reply({
        embeds: [embed("🔎 DAWN STORE | RESULTADOS DA PESQUISA", "Encontrei **" + matches.length + "** opção(ões) para **" + query + "**. Escolha uma para conferir o estoque e abrir o ticket.")],
        components: [new ActionRowBuilder().addComponents(menu)],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === "meus-pedidos") {
      const ownOrders = Object.values(data.orders)
        .filter(order => order.guildId === guild.id && order.userId === interaction.user.id && order.type === "trade")
        .sort((a, b) => (Date.parse(b.createdAt || "") || 0) - (Date.parse(a.createdAt || "") || 0))
        .slice(0, 5);
      const lines = ownOrders.map(order => {
        let stage = "🕐 Aguardando na fila";
        if (order.status === "completed") stage = "✅ Troca concluída";
        else if (order.status === "cancelled") stage = "❌ Pedido cancelado";
        else if (order.pixPaidAt) stage = "💳 Pagamento confirmado";
        else if (order.friendConfirmedAt) stage = "🤝 Amizade confirmada";
        else if (order.assignedTo) stage = "🙋 Em atendimento";
        const position = order.status === "open" ? queuePosition(order.id) : null;
        return "**" + order.id + "** — " + order.fruit + "\n" + stage +
          (position ? " • posição " + position + " na fila" : "") +
          (order.channelId ? " • <#" + order.channelId + ">" : "");
      });
      return await interaction.reply({
        embeds: [embed("🎫 DAWN STORE | MEUS PEDIDOS", lines.length ? lines.join("\n\n") : "Você ainda não possui pedidos registrados.")],
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] }
      });
    }

    if (command === "alerta-preco") {
      const info = fruitInfo(interaction.options.getString("fruta", true));
      const maxPrice = Math.round(interaction.options.getNumber("valor_maximo", true) * 100) / 100;
      if (!info) return await interaction.reply({ content: "Fruta não encontrada no catálogo.", flags: MessageFlags.Ephemeral });
      const currentPrice = fruitPrice(info.fruit);
      if (currentPrice !== null && currentPrice <= maxPrice) {
        return await interaction.reply({ content: "🔔 **" + info.fruit + "** já custa " + money(currentPrice) + ", abaixo do seu limite de " + money(maxPrice) + ". Confira no /loja.", flags: MessageFlags.Ephemeral });
      }
      data.settings.priceAlerts ||= {};
      const activeCount = customerPriceAlerts(interaction.user.id).length;
      const existing = Array.isArray(data.settings.priceAlerts[info.fruit]) ? data.settings.priceAlerts[info.fruit] : [];
      const prior = existing.find(alert => alert.userId === interaction.user.id);
      if (!prior && activeCount >= 10) return await interaction.reply({ content: "Você já tem 10 alertas ativos. Remova um antes de criar outro.", flags: MessageFlags.Ephemeral });
      if (prior) prior.maxPrice = maxPrice;
      else existing.push({ userId: interaction.user.id, maxPrice, createdAt: new Date().toISOString() });
      data.settings.priceAlerts[info.fruit] = existing;
      saveData();
      return await interaction.reply({ content: "✅ Alerta salvo! Vou te enviar uma mensagem quando **" + info.fruit + "** baixar para **" + money(maxPrice) + "** ou menos.", flags: MessageFlags.Ephemeral });
    }

    if (command === "alertas-remover") {
      const info = fruitInfo(interaction.options.getString("fruta", true));
      if (!info) return await interaction.reply({ content: "Fruta não encontrada no catálogo.", flags: MessageFlags.Ephemeral });
      data.settings.priceAlerts ||= {};
      const existing = Array.isArray(data.settings.priceAlerts[info.fruit]) ? data.settings.priceAlerts[info.fruit] : [];
      const filtered = existing.filter(alert => alert.userId !== interaction.user.id);
      if (filtered.length === existing.length) return await interaction.reply({ content: "Você não tinha alerta ativo para **" + info.fruit + "**.", flags: MessageFlags.Ephemeral });
      if (filtered.length) data.settings.priceAlerts[info.fruit] = filtered;
      else delete data.settings.priceAlerts[info.fruit];
      saveData();
      return await interaction.reply({ content: "🔕 Alerta de preço de **" + info.fruit + "** removido.", flags: MessageFlags.Ephemeral });
    }

    if (command === "meus-alertas") {
      const alerts = customerPriceAlerts(interaction.user.id);
      const lines = alerts.map(item => "• **" + item.fruit + "** — avisar em " + money(item.maxPrice));
      return await interaction.reply({
        embeds: [embed("🔔 DAWN STORE | MEUS ALERTAS", lines.length ? lines.join("\n") : "Você não tem alertas de preço ativos.")],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === "votar-reposicao") {
      const info = fruitInfo(interaction.options.getString("fruta", true));
      if (!info) return await interaction.reply({ content: "Fruta não encontrada no catálogo.", flags: MessageFlags.Ephemeral });
      data.settings.restockVotes ||= {};
      const votes = restockVoteList(info.fruit);
      const alreadyVoted = votes.includes(interaction.user.id);
      const nextVotes = alreadyVoted ? votes.filter(id => id !== interaction.user.id) : [...votes, interaction.user.id];
      data.settings.restockVotes[info.fruit] = nextVotes;
      saveData();
      return await interaction.reply({
        content: (alreadyVoted ? "Seu voto foi retirado" : "✅ Seu voto foi registrado") +
          " para **" + info.fruit + "**. Total: **" + nextVotes.length + "** voto(s).",
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === "demanda-reposicao") {
      data.settings.restockVotes ||= {};
      const ranking = Object.keys(data.settings.restockVotes)
        .map(fruit => ({ fruit, votes: restockVoteList(fruit).length, available: availableAcrossAccounts(fruit) }))
        .filter(item => item.votes > 0)
        .sort((a, b) => b.votes - a.votes || a.fruit.localeCompare(b.fruit, "pt-BR"))
        .slice(0, 10);
      const lines = ranking.map((item, index) =>
        "**" + (index + 1) + ". " + item.fruit + "** — " + item.votes + " voto(s)" +
        (item.available > 0 ? " • já disponível" : " • aguardando reposição")
      );
      return await interaction.reply({
        embeds: [embed("📊 DAWN STORE | FRUTAS MAIS PEDIDAS", lines.length ? lines.join("\n") : "Ainda não há votos. Use /votar-reposicao para pedir uma fruta.")],
        allowedMentions: { parse: [] }
      });
    }

    if (command === "duvidas") {
      return await interaction.reply({
        embeds: [embed("💬 DAWN STORE | CENTRAL DE DÚVIDAS",
          "**Como faço um pedido?**\nUse /loja, escolha a categoria e a fruta. Também pode pesquisar com /buscar-fruta.\n\n" +
          "**Quando o estoque é reservado?**\nAssim que o ticket do pedido é criado; o bot confere as unidades disponíveis antes da reserva.\n\n" +
          "**Quando a equipe atende?**\nA fila funciona no horário configurado no servidor. Fora dele, o pedido permanece registrado.\n\n" +
          "**Como funciona o pagamento?**\nA equipe orienta pelo ticket oficial. Só considere o Pix confirmado depois da conferência da equipe no próprio pedido.\n\n" +
          "**Como recebo aviso de reposição?**\nSelecione uma fruta sem estoque na loja e clique no botão de aviso.\n\n" +
          "**Como salvo uma fruta?**\nUse /favorito-adicionar. Para preço, use /alerta-preco.\n\n" +
          "**Tem cupom promocional?**\nConsulte /cupons e aplique com /cupom-aplicar dentro do seu ticket, antes de a equipe emitir o Pix.")
        ],
        flags: MessageFlags.Ephemeral
      });
    }


    if (command === 'staff-trilha') {
      const targetUser = interaction.options.getUser('membro', true);
      const target = await guild.members.fetch(targetUser.id).catch(() => null);
      if (!target) return await interaction.reply({ content: 'Membro não encontrado.', flags: MessageFlags.Ephemeral });
      const track = interaction.options.getString('trilha', true);
      const result = await changeStaffTrack(member, target, track);
      return await interaction.reply({ content: result.message, flags: MessageFlags.Ephemeral, allowedMentions: { users: [target.id] } });
    }

    if (command === 'staff-cargos-configurar') {
      if (!member || !isAdminOrAbove(member)) {
        return await interaction.reply({ content: '⛔ A criação e a reorganização dos cinco cargos novos são restritas ao Supervisor Admin e cargos acima.', flags: MessageFlags.Ephemeral });
      }
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      try {
        const result = await ensureModerationRoles(guild);
        const names = result.roles.map(role => '• ' + role.name).join('\n');
        const createdLine = result.created.length
          ? 'Criados agora: **' + result.created.length + '**.'
          : 'Os cargos já existiam; a ordem manual do servidor foi preservada.';
        recordAudit(guild, 'moderation_roles_configured', interaction.user.id, 'Hierarquia de cinco cargos de moderação criada/organizada.', { meta: { created: result.created.length } });
        return await interaction.editReply('✅ **Trilha de moderação configurada.**\n' + createdLine + '\n\n' + names + '\n\nOs cargos foram criados sem permissões administrativas ou de punição automáticas. Configure somente os acessos necessários nas configurações de cargos do Discord.');
      } catch (error) {
        return await interaction.editReply('❌ Não consegui concluir a configuração: ' + String(error.message || error).slice(0, 350));
      }
    }

    if (command === 'staff-permissoes-configurar') {
      if (!member || !isAdminOrAbove(member)) {
        return await interaction.reply({
          content: '⛔ Somente Supervisor Admin e cargos acima podem alterar as permissões globais da STAFF.',
          flags: MessageFlags.Ephemeral
        });
      }
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      try {
        const result = await configureDawnStaffPermissions(guild);
        recordAudit(guild, 'staff_permissions_configured', interaction.user.id,
          'Permissões de punidores, tickets e análise de formulários atualizadas.',
          { meta: {
            updatedOrders: result.updatedOrders,
            updatedSupportTickets: result.updatedSupportTickets,
            reviewChannel: result.reviewChannel
          } }
        );
        const reviewLine = result.reviewChannel
          ? '📨 Análise de formulários: **' + result.reviewChannel + '** (supervisores e Inspetor de Membros Dedicados podem visualizar).'
          : '📨 Canal análise-formulários: não encontrado; será atualizado quando existir.';
        return await interaction.editReply(
          '✅ **Permissões da STAFF atualizadas.**\n' +
          '🔨 **' + result.punisherRole + '**: timeout, expulsão, gerenciar mensagens e ver auditoria. Sem Administrador, Gerenciar Cargos ou banimento.\n' +
          '🎫 Tickets de compra/troca: **' + result.updatedOrders + '** ticket(s) atualizado(s); Moderador Sênior, Coordenadores e Supervisores têm acesso. Punidores ficam de fora.\n' +
          '🗂️ Categoria de tickets: ' + (result.updatedCategory ? 'atualizada.' : 'ainda não existe; será criada com as permissões novas.') + '\n' +
          '💬 Tickets de suporte: **' + result.updatedSupportTickets + '** atualizado(s).\n' +
          reviewLine + '\n' +
          '🛷 Canal de entregas: ' + (result.updatedDeliveryChannel ? 'permissões atualizadas.' : 'não configurado; nada foi alterado.')
        );
      } catch (error) {
        console.error('Falha ao configurar permissões da STAFF:', error);
        return await interaction.editReply('❌ Não consegui atualizar as permissões: ' + String(error.message || error).slice(0, 350));
      }
    }

    if (command === 'manual-staff') {
      if (!member || !isStaffManager(member)) {
        return await interaction.reply({ content: '⛔ Somente a liderança e a chefia de moderação podem publicar o manual.', flags: MessageFlags.Ephemeral });
      }

      // A configuração de permissões e o envio de várias páginas podem levar mais
      // de 3 segundos. Reconhece a interação antes de iniciar as operações.
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const channel = interaction.options.getChannel('canal') || interaction.channel;
      try {
        await configureStaffOnlyChannel(guild, channel, 'manual oficial da equipe');
        const pages = await publishStaffManual(channel);
        return await interaction.editReply({
          content: '✅ Manual publicado em ' + channel + ' (' + pages + ' páginas). O canal agora é privado para os cargos oficiais da equipe. O manual não contém nomes de membros nem o cargo pessoal de proprietário.',
          allowedMentions: { parse: [] }
        });
      } catch (error) {
        console.error('Falha ao publicar o manual da STAFF:', error);
        return await interaction.editReply({
          content: '❌ Não consegui publicar o manual: ' + String(error.message || error).slice(0, 300),
          allowedMentions: { parse: [] }
        });
      }
    }

    if (command === 'configurar-duvidas') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Somente supervisores autorizados podem configurar o canal de dúvidas.', flags: MessageFlags.Ephemeral });
      const channel = interaction.options.getChannel('canal', true);
      try {
        await configurePublicReadOnlyChannel(guild, channel, 'entrada pública de dúvidas');
      } catch (error) {
        return await interaction.reply({ content: '❌ Não consegui configurar o canal: ' + error.message, flags: MessageFlags.Ephemeral });
      }
      data.settings.doubtsChannelId = channel.id;
      saveData();
      recordAudit(guild, 'doubts_channel_set', interaction.user.id, 'Canal público de dúvidas configurado: #' + channel.name + '.');
      return await interaction.reply({ content: channel + ' configurado como canal público de leitura. Os clientes vão abrir tickets privados pelo painel.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'duvidas-painel') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Somente supervisores autorizados podem publicar o painel de dúvidas.', flags: MessageFlags.Ephemeral });
      const channel = interaction.options.getChannel('canal') ||
        (data.settings.doubtsChannelId ? guild.channels.cache.get(data.settings.doubtsChannelId) : null) ||
        findTextChannelByName(guild, 'duvidas');
      if (!channel?.isTextBased()) return await interaction.reply({ content: '❌ Configure o canal com /configurar-duvidas ou escolha um canal válido.', flags: MessageFlags.Ephemeral });
      try {
        await configurePublicReadOnlyChannel(guild, channel, 'entrada pública de dúvidas');
      } catch (error) {
        return await interaction.reply({ content: '❌ ' + error.message, flags: MessageFlags.Ephemeral });
      }
      const panelEmbed = embed('🎄 DAWN STORE | CENTRAL DE DÚVIDAS',
        'Precisa de ajuda? Abra um atendimento privado com nossa equipe.\n\n' +
        '🎫 **Suporte de Dúvidas:** responde perguntas comuns sobre compras, pedidos, pagamento e funcionamento.\n' +
        '🎧 **Suporte Geral:** coordena a equipe e assume casos complexos encaminhados pela primeira equipe.\n\n' +
        '🔒 O atendimento fica visível somente para você, a equipe responsável e a liderança. Nunca envie senhas, códigos de verificação ou dados bancários.',
        0xB93838);
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('support:open').setLabel('Abrir ticket de dúvida').setEmoji('🎫').setStyle(ButtonStyle.Primary)
      );
      const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null);
      const oldPanel = recent?.find(message => message.author.id === client.user.id &&
        message.embeds.some(item => item.title === '🎄 DAWN STORE | CENTRAL DE DÚVIDAS'));
      const panel = oldPanel
        ? await oldPanel.edit({ embeds: [panelEmbed], components: [row] })
        : await channel.send({ embeds: [panelEmbed], components: [row], allowedMentions: { parse: [] } });
      data.settings.doubtsChannelId = channel.id;
      data.settings.supportPanelMessageId = panel.id;
      saveData();
      recordAudit(guild, 'support_panel_published', interaction.user.id, 'Painel de dúvidas publicado em #' + channel.name + '.');
      return await interaction.reply({ content: '✅ Painel de dúvidas publicado/atualizado em ' + channel + '.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'suporte-pedir-geral') {
      const doubtsRole = findRole(guild, 'support');
      const generalRole = findRole(guild, 'supportGeneral');
      if (!member || !doubtsRole || !member.roles.cache.has(doubtsRole.id) || (generalRole && member.roles.cache.has(generalRole.id))) {
        return await interaction.reply({ content: '⛔ Este pedido voluntário está disponível somente para membros do Suporte de Dúvidas.', flags: MessageFlags.Ephemeral });
      }
      let request;
      try {
        request = requestSupportGeneral(data, member.id, interaction.options.getString('motivo', true));
      } catch (error) {
        return await interaction.reply({ content: 'ℹ️ ' + error.message, flags: MessageFlags.Ephemeral });
      }
      saveData();
      recordAudit(guild, 'support_general_requested', member.id, 'Solicitação voluntária para Suporte Geral enviada.', { targetId: member.id, meta: { requestId: request.id } });
      const destination = staffLogChannel(guild);
      const publicIds = [data.settings?.performanceChannelId, data.settings?.deliveryChannelId, data.settings?.doubtsChannelId, data.settings?.newStockChannelId, data.settings?.communityChannelId, data.settings?.storePanelChannelId].filter(Boolean);
      const publicToEveryone = destination?.permissionsFor(guild.roles.everyone)?.has(PermissionFlagsBits.ViewChannel);
      if (destination?.isTextBased() && !publicIds.includes(destination.id) && !publicToEveryone) {
        await destination.send({
          content: generalRole ? '<@&' + generalRole.id + '>' : '',
          embeds: [embed('📨 SOLICITAÇÃO VOLUNTÁRIA | SUPORTE GERAL',
            'Membro: <@' + member.id + '>\nProtocolo: **' + request.id + '**\nMotivo: ' + request.reason +
            '\n\nA mudança de cargo não é automática. A liderança deve avaliar e usar /staff-trilha somente se a pessoa continuar interessada.',
            0xD5A52B)],
          allowedMentions: { roles: generalRole ? [generalRole.id] : [], users: [] }
        }).catch(error => console.error('Falha ao notificar solicitação de Suporte Geral:', error.message));
      }
      return await interaction.reply({ content: '✅ Solicitação registrada. Você continua no Suporte de Dúvidas até a liderança avaliar. A mudança é voluntária e não acontece automaticamente.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'suporte-solicitacoes') {
      if (!member || !isSupportGeneral(member)) return await interaction.reply({ content: '⛔ Somente Suporte Geral e liderança podem consultar solicitações.', flags: MessageFlags.Ephemeral });
      const requests = listSupportGeneralRequests(data, 'pending').slice(0, 15);
      const lines = requests.map((item, index) =>
        (index + 1) + '. <@' + item.userId + '> • **' + item.id + '**\n' +
        (item.reason || 'Sem justificativa') + ' • <t:' + Math.floor(Date.parse(item.createdAt) / 1000) + ':R>');
      return await interaction.reply({
        embeds: [embed('📨 SOLICITAÇÕES PARA SUPORTE GERAL', lines.length ? lines.join('\n\n').slice(0, 3900) : 'Não há solicitações pendentes.')],
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] }
      });
    }

    if (command === 'suporte-aprovar-geral') {
      if (!member || !isSupportGeneral(member)) return await interaction.reply({ content: '⛔ Somente Suporte Geral e liderança podem aprovar solicitações.', flags: MessageFlags.Ephemeral });
      const target = await guild.members.fetch(interaction.options.getUser('membro', true).id).catch(() => null);
      if (!target) return await interaction.reply({ content: 'Membro não encontrado.', flags: MessageFlags.Ephemeral });
      if (target.id === member.id) return await interaction.reply({ content: '⛔ Você não pode aprovar a própria solicitação.', flags: MessageFlags.Ephemeral });
      const doubtsRole = findRole(guild, 'support');
      const generalRole = findRole(guild, 'supportGeneral');
      if (!doubtsRole || !generalRole || !target.roles.cache.has(doubtsRole.id)) return await interaction.reply({ content: 'O membro precisa estar no cargo Suporte de Dúvidas.', flags: MessageFlags.Ephemeral });
      if (!listSupportGeneralRequests(data).some(item => item.userId === target.id)) {
        return await interaction.reply({ content: 'Não existe solicitação voluntária pendente deste membro.', flags: MessageFlags.Ephemeral });
      }
      const moderationRoles = STAFF_ORDER.map(key => findRole(guild, key)).filter(role => role && target.roles.cache.has(role.id));
      const rolesToRemove = [...moderationRoles, doubtsRole];
      if ([...rolesToRemove, generalRole].some(role => !role.editable)) return await interaction.reply({ content: '❌ O cargo do bot precisa ficar acima dos cargos da equipe que serão alterados.', flags: MessageFlags.Ephemeral });
      try {
        await target.roles.remove(rolesToRemove, 'Solicitação voluntária aprovada por ' + interaction.user.tag);
        await target.roles.add(generalRole, 'Solicitação voluntária aprovada por ' + interaction.user.tag);
      } catch (error) {
        return await interaction.reply({ content: '❌ Não consegui atualizar os cargos: ' + String(error.message || error).slice(0, 180), flags: MessageFlags.Ephemeral });
      }
      decideSupportGeneralRequest(data, target.id, member.id, true, 'Aprovado pelo Suporte Geral/liderança.');
      saveData();
      recordAudit(guild, 'staff_track_changed', member.id, target.user.tag + ': Suporte de Dúvidas → Suporte Geral (solicitação voluntária aprovada).', { targetId: target.id, meta: { track: 'support_general' } });
      return await interaction.reply({ content: '✅ <@' + target.id + '> entrou no **Suporte Geral** por solicitação própria, aprovada por <@' + member.id + '>.', flags: MessageFlags.Ephemeral, allowedMentions: { users: [target.id, member.id] } });
    }

    if (command === 'suporte-recusar-geral') {
      if (!member || !isSupportGeneral(member)) return await interaction.reply({ content: '⛔ Somente Suporte Geral e liderança podem decidir solicitações.', flags: MessageFlags.Ephemeral });
      const target = await guild.members.fetch(interaction.options.getUser('membro', true).id).catch(() => null);
      if (!target) return await interaction.reply({ content: 'Membro não encontrado.', flags: MessageFlags.Ephemeral });
      const reason = interaction.options.getString('motivo') || 'Solicitação não aprovada neste momento.';
      try {
        decideSupportGeneralRequest(data, target.id, member.id, false, reason);
      } catch (error) {
        return await interaction.reply({ content: 'ℹ️ ' + error.message, flags: MessageFlags.Ephemeral });
      }
      saveData();
      recordAudit(guild, 'support_general_request_declined', member.id, 'Solicitação de Suporte Geral recusada para ' + target.user.tag + '.', { targetId: target.id });
      return await interaction.reply({ content: 'Solicitação de <@' + target.id + '> recusada. O membro permanece no cargo atual.', flags: MessageFlags.Ephemeral, allowedMentions: { users: [target.id] } });
    }

    if (command === 'suporte-sla') {
      if (!member || !isSupportGeneral(member)) return await interaction.reply({ content: '⛔ Somente Suporte Geral e liderança podem configurar o SLA.', flags: MessageFlags.Ephemeral });
      const minutes = interaction.options.getInteger('minutos', true);
      try { setSupportSla(data, minutes); }
      catch (error) { return await interaction.reply({ content: '❌ ' + error.message, flags: MessageFlags.Ephemeral }); }
      saveData();
      recordAudit(guild, 'support_sla_changed', member.id, 'SLA global do suporte alterado para ' + minutes + ' minutos.');
      return await interaction.reply({ content: '⏱️ SLA do suporte atualizado para **' + minutes + ' minutos**.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'suporte-fila' || command === 'suporte-status') {
      if (!member || !isSupportStaff(member)) return await interaction.reply({ content: '⛔ Este painel é exclusivo da equipe de suporte.', flags: MessageFlags.Ephemeral });
      if (command === 'suporte-status' && !isSupportGeneral(member)) {
        return await interaction.reply({ content: '⛔ Indicadores gerais são exclusivos do Suporte Geral e liderança.', flags: MessageFlags.Ephemeral });
      }
      if (command === 'suporte-fila') {
        const requested = interaction.options.getString('equipe') || 'todas';
        const queue = isSupportGeneral(member) ? (requested === 'todas' ? null : requested) : 'duvidas';
        const tickets = listOpenSupportTickets(data, guild.id, queue)
          .filter(item => isSupportGeneral(member) || item.queue === 'duvidas')
          .slice(0, 15);
        const lines = tickets.map((item, index) =>
          (index + 1) + '. **' + item.id + '** • ' + item.title + ' • <@' + item.userId + '> • ' +
          (item.assignedTo ? 'com <@' + item.assignedTo + '>' : 'aguardando') + ' • ' + item.priority + ' • ' + (isSupportTicketOverdue(item, data.settings?.supportSlaMinutes || 60) ? '🔴 FORA DO PRAZO' : '🟢 no prazo') + ' • ' + (item.channelId ? '<#' + item.channelId + '>' : 'sem canal'));
        return await interaction.reply({
          embeds: [embed('🎫 FILA DO SUPORTE', lines.length ? lines.join('\n') : 'Nenhum ticket aberto nesta fila.')],
          flags: MessageFlags.Ephemeral,
          allowedMentions: { parse: [] }
        });
      }
      const stats = summarizeSupportTickets(data, guild.id);
      const slaMinutes = Number(data.settings?.supportSlaMinutes) || 60;
      return await interaction.reply({
        embeds: [embed('📊 INDICADORES DO SUPORTE',
          'Tickets: **' + stats.total + '**\\nAbertos: **' + stats.open + '**\\nResolvidos: **' + stats.resolved +
          '**\\nAguardando Suporte de Dúvidas: **' + stats.waitingDoubts + '**\\nAguardando Suporte Geral: **' + stats.waitingGeneral +
          '**\\nEm atendimento: **' + stats.assigned + '**\\nFora do SLA: **' + stats.overdue + '**\\nSLA configurado: **' + slaMinutes + ' min**\\n**Prioridade alta: **' + stats.high + '**\\nUrgentes: **' + stats.urgent + '**\\nTempo médio de resolução: **' +
          (stats.averageResolutionMinutes === null ? '—' : stats.averageResolutionMinutes.toFixed(1) + ' min') +
          '\\n**Avaliação média: **' + (stats.averageRating === null ? '—' : stats.averageRating.toFixed(1) + '/5') + '**')],
        flags: MessageFlags.Ephemeral
      });
    }

    const supportCommands = ['suporte-assumir', 'suporte-escalar', 'suporte-resolver', 'suporte-reabrir', 'suporte-nota', 'suporte-notas', 'suporte-transferir', 'suporte-prioridade', 'suporte-etiqueta', 'suporte-historico'];
    if (supportCommands.includes(command)) {
      const ticket = await getSupportTicketFromCurrentChannel(interaction);
      if (!ticket || ticket.guildId !== guild.id) {
        return await interaction.reply({ content: 'Use este comando dentro de um ticket de suporte da DAWN STORE.', flags: MessageFlags.Ephemeral });
      }
      if (!member || !isSupportStaff(member)) {
        return await interaction.reply({ content: '⛔ Este comando é exclusivo da equipe de suporte.', flags: MessageFlags.Ephemeral });
      }
      if (ticket.queue === 'geral' && !isSupportGeneral(member)) {
        return await interaction.reply({ content: '⛔ Este ticket está sob responsabilidade do Suporte Geral.', flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-assumir') {
        if (ticket.queue === 'geral' && !isSupportGeneral(member)) return await interaction.reply({ content: 'Este ticket já está com o Suporte Geral.', flags: MessageFlags.Ephemeral });
        if (ticket.assignedTo && ticket.assignedTo !== member.id && !isSupportGeneral(member)) return await interaction.reply({ content: 'O ticket já está com <@' + ticket.assignedTo + '>.', flags: MessageFlags.Ephemeral });
        assignSupportTicket(data, ticket.id, member.id, staffRoleLabel(member));
        saveData();
        await updateSupportTicketMessage(guild, ticket);
        recordAudit(guild, 'support_ticket_claimed', member.id, 'Ticket de suporte ' + ticket.id + ' assumido.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
        return await interaction.reply({ content: '✅ Você assumiu o ticket **' + ticket.id + '**.', flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-escalar') {
        const doubtsRole = findRole(guild, 'support');
        if (!isSupportGeneral(member) && (!doubtsRole || !member.roles.cache.has(doubtsRole.id))) return await interaction.reply({ content: 'Somente Suporte de Dúvidas ou Suporte Geral pode encaminhar um caso.', flags: MessageFlags.Ephemeral });
        if (ticket.queue === 'geral') return await interaction.reply({ content: 'Este ticket já está na fila do Suporte Geral.', flags: MessageFlags.Ephemeral });
        const reason = interaction.options.getString('motivo') || 'Encaminhado para análise superior.';
        escalateSupportTicket(data, ticket.id, member.id, reason);
        await applySupportTicketPermissions(guild, interaction.channel, ticket);
        saveData();
        recordAudit(guild, 'support_ticket_escalated', member.id, 'Ticket ' + ticket.id + ' encaminhado ao Suporte Geral.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
        await updateSupportTicketMessage(guild, ticket);
        const generalRole = findRole(guild, 'supportGeneral');
        await interaction.channel.send({
          content: '⬆️ Ticket encaminhado ao **Suporte Geral**. ' + (generalRole ? '<@&' + generalRole.id + '>' : '') + '\n**Motivo:** ' + reason,
          allowedMentions: { roles: generalRole ? [generalRole.id] : [] }
        });
        return await interaction.reply({ content: '✅ Encaminhado para o Suporte Geral.', flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-resolver') {
        if (ticket.queue === 'geral' && !isSupportGeneral(member)) return await interaction.reply({ content: 'Somente o Suporte Geral pode resolver um caso já escalado.', flags: MessageFlags.Ephemeral });
        if (ticket.assignedTo && ticket.assignedTo !== member.id && !isSupportGeneral(member)) return await interaction.reply({ content: 'O ticket está sob responsabilidade de <@' + ticket.assignedTo + '>.', flags: MessageFlags.Ephemeral });
        const resolution = interaction.options.getString('resolucao') || 'Atendimento resolvido pela equipe.';
        resolveSupportTicket(data, ticket.id, member.id, resolution);
        await applySupportTicketPermissions(guild, interaction.channel, ticket);
        await interaction.channel.setName(('resolvido-' + interaction.channel.name).slice(0, 95)).catch(() => {});
        saveData();
        await updateSupportTicketMessage(guild, ticket);
        await interaction.channel.send({ content: '✅ Atendimento marcado como resolvido. O cliente pode reabrir pelo botão se ainda precisar de ajuda.', allowedMentions: { parse: [] } });
        recordAudit(guild, 'support_ticket_resolved', member.id, 'Ticket ' + ticket.id + ' resolvido.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
        return await interaction.reply({ content: '✅ Ticket resolvido.', flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-reabrir') {
        const reason = interaction.options.getString('motivo') || 'Reaberto pela equipe.';
        reopenSupportTicket(data, ticket.id, member.id, reason);
        recordAudit(guild, 'support_ticket_reopened', member.id, 'Ticket ' + ticket.id + ' reaberto pela equipe.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
        await applySupportTicketPermissions(guild, interaction.channel, ticket);
        await interaction.channel.setName(('duvida-' + norm(ticket.username).replace(/\s+/g, '-')).slice(0, 95)).catch(() => {});
        saveData();
        await updateSupportTicketMessage(guild, ticket);
        return await interaction.reply({ content: '↩️ Ticket reaberto. Motivo: ' + reason, flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-nota') {
        if (!isSupportGeneral(member)) return await interaction.reply({ content: '⛔ Notas internas são exclusivas do Suporte Geral e da liderança.', flags: MessageFlags.Ephemeral });
        const note = interaction.options.getString('nota', true);
        addSupportNote(data, ticket.id, member.id, note);
        saveData();
        recordAudit(guild, 'support_internal_note', member.id, 'Nota interna adicionada ao ticket ' + ticket.id + '.', { targetId: ticket.userId, meta: { ticketId: ticket.id } });
        return await interaction.reply({ content: '🔐 Nota salva no banco interno. Ela não foi publicada no canal do cliente.', flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-notas') {
        if (!isSupportGeneral(member)) return await interaction.reply({ content: '⛔ Somente Suporte Geral e liderança podem consultar notas internas.', flags: MessageFlags.Ephemeral });
        const notes = getSupportNotes(data, ticket.id).slice(-10).reverse();
        const lines = notes.map((item, index) => (index + 1) + '. <@' + item.actorId + '> • <t:' + Math.floor(Date.parse(item.createdAt) / 1000) + ':R>\n' + item.note);
        return await interaction.reply({
          embeds: [embed('🔐 NOTAS INTERNAS • ' + ticket.id, lines.length ? lines.join('\n\n').slice(0, 3900) : 'Não há notas internas neste ticket.')],
          flags: MessageFlags.Ephemeral,
          allowedMentions: { parse: [] }
        });
      }

      if (command === 'suporte-transferir') {
        if (ticket.status !== 'open') return await interaction.reply({ content: 'Não é possível transferir um ticket resolvido.', flags: MessageFlags.Ephemeral });
        const target = await guild.members.fetch(interaction.options.getUser('membro', true).id).catch(() => null);
        if (!target || target.user.bot || !isSupportStaff(target)) return await interaction.reply({ content: 'Escolha um membro ativo do Suporte de Dúvidas, Suporte Geral ou liderança.', flags: MessageFlags.Ephemeral });
        if (ticket.queue === 'geral' && !isSupportGeneral(target)) return await interaction.reply({ content: 'Este atendimento está na fila do Suporte Geral; escolha alguém dessa equipe.', flags: MessageFlags.Ephemeral });
        transferSupportTicket(data, ticket.id, member.id, target.id, staffRoleLabel(target));
        saveData();
        recordAudit(guild, 'support_ticket_transferred', member.id, 'Ticket ' + ticket.id + ' transferido para ' + target.user.tag + '.', { targetId: target.id, meta: { ticketId: ticket.id } });
        await updateSupportTicketMessage(guild, ticket);
        await interaction.channel.send({ content: '🔁 Atendimento transferido para <@' + target.id + '>.', allowedMentions: { users: [target.id] } });
        return await interaction.reply({ content: '✅ Ticket transferido para <@' + target.id + '>.', flags: MessageFlags.Ephemeral, allowedMentions: { users: [target.id] } });
      }

      if (command === 'suporte-prioridade') {
        if (!isSupportGeneral(member)) return await interaction.reply({ content: '⛔ Apenas Suporte Geral e liderança podem alterar prioridades.', flags: MessageFlags.Ephemeral });
        const priority = interaction.options.getString('prioridade', true);
        setSupportPriority(data, ticket.id, member.id, priority);
        saveData();
        recordAudit(guild, 'support_ticket_priority', member.id, 'Prioridade do ticket ' + ticket.id + ' alterada para ' + priority + '.', { targetId: ticket.userId, meta: { ticketId: ticket.id, priority } });
        await updateSupportTicketMessage(guild, ticket);
        return await interaction.reply({ content: '✅ Prioridade alterada para **' + priority + '**.', flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-etiqueta') {
        const tag = interaction.options.getString('etiqueta', true);
        addSupportTag(data, ticket.id, member.id, tag);
        saveData();
        await updateSupportTicketMessage(guild, ticket);
        recordAudit(guild, 'support_ticket_tagged', member.id, 'Etiqueta ' + tag + ' adicionada ao ticket ' + ticket.id + '.', { targetId: ticket.userId, meta: { ticketId: ticket.id, tag } });
        return await interaction.reply({ content: '🏷️ Etiqueta **' + tag + '** adicionada ao ticket.', flags: MessageFlags.Ephemeral });
      }

      if (command === 'suporte-historico') {
        const history = (ticket.history || []).slice(-15).reverse();
        const lines = history.map(item => {
          const time = Date.parse(item.createdAt);
          return '• **' + item.action + '** — ' + (item.actorId ? '<@' + item.actorId + '>' : 'Sistema') +
            (item.details ? '\n  ' + item.details : '') +
            (Number.isFinite(time) ? ' • <t:' + Math.floor(time / 1000) + ':R>' : '');
        });
        return await interaction.reply({
          embeds: [embed('📚 HISTÓRICO DO TICKET ' + ticket.id, lines.length ? lines.join('\n').slice(0, 3900) : 'Sem histórico disponível.')],
          flags: MessageFlags.Ephemeral,
          allowedMentions: { parse: [] }
        });
      }
    }

    // PING

    if (command === 'ping') {
      return await interaction.reply({
        content: `🏓 Pong! ${client.ws.ping} ms`,
        flags: MessageFlags.Ephemeral
      });
    }

    // LOJA

    if (command === 'loja') {
      return await interaction.reply(buildStorePanel());
    }

    // PUBLICAR PAINEL DE COMPRA

    if (command === 'ticket-painel') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({
          content: '⛔ Somente supervisores autorizados podem publicar o painel.',
          flags: MessageFlags.Ephemeral
        });
      }

      const channel =
        interaction.options.getChannel('canal') ||
        interaction.channel;

      const recentMessages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
      const previousPanel = recentMessages?.find(message =>
        message.author.id === client.user.id &&
        message.embeds.some(item =>
          item.title === '🌅 DAWN STORE | CATÁLOGO' ||
          item.title === '🎄 DAWN STORE | NATAL MÁGICO' ||
          item.title === '🌅 DAWN STORE | EXPERIÊNCIA DE COMPRA' ||
          item.title === '🎄 DAWN STORE | EXPERIÊNCIA DE COMPRA'
        )
      );
      const publishedPanel = previousPanel
        ? await previousPanel.edit(buildStorePanel())
        : await channel.send(buildStorePanel());

      data.settings.storePanelChannelId = channel.id;
      data.settings.storePanelMessageId = publishedPanel.id;
      saveData();

      return await interaction.reply({
        content: previousPanel
          ? `✅ Painel atualizado em ${channel}. Estoque, disponibilidade e preços serão sincronizados automaticamente a cada 2 minutos.`
          : `✅ Painel publicado em ${channel}. Estoque, disponibilidade e preços serão sincronizados automaticamente a cada 2 minutos.`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'ticket-formulario') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Somente supervisores autorizados podem publicar o formulário.', flags: MessageFlags.Ephemeral });
      await guild.channels.fetch().catch(() => null);
      const panelChannel = findTextChannelByName(guild, 'fazer formulário');
      const destination = findTextChannelByName(guild, 'analise formularios');
      if (!panelChannel || !destination) return await interaction.reply({ content: '❌ Preciso encontrar ❄️・fazer-formulário e ❄️・analise-formularios. Confira os nomes dos canais.', flags: MessageFlags.Ephemeral });
      try {
        await secureApplicationResultsChannel(guild, destination);
        data.settings.applicationResultsChannelId = destination.id;
        saveData();
      } catch (error) {
        return await interaction.reply({ content: `🔒 Não consegui preparar o canal de resultados: ${error.message}`, flags: MessageFlags.Ephemeral });
      }
      const botMember = await guild.members.fetchMe();
      if (!panelChannel.permissionsFor(botMember)?.has(PermissionFlagsBits.SendMessages) ||
          !panelChannel.permissionsFor(botMember)?.has(PermissionFlagsBits.EmbedLinks)) {
        return await interaction.reply({ content: 'Não tenho permissão para publicar no canal ❄️・fazer-formulário. Libere Ver Canal, Enviar Mensagens e Inserir Links para o bot.', flags: MessageFlags.Ephemeral });
      }
      const panelEmbed = embed(
        '❄️ DAWN STORE | RECRUTAMENTO',
        'Quer fazer parte da equipe? Escolha como deseja participar.\n\n' +
        '🤖 **Formulário pelo bot:** abre um ticket privado com as 20 perguntas; você responde no próprio canal e envia tudo para análise.\n\n' +
        '🎙️ **Entrevista pelo Discord:** abre um ticket privado e chama Supervisor Dawn, Supervisor Head e Supervisor Admin para conversar com você.\n\n' +
        '🔒 As candidaturas são encaminhadas para o canal privado da liderança.',
        isChristmasTheme() ? 0xB93838 : GOLD
      );
      const panelRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('application:bot')
          .setLabel('Fazer formulário pelo bot')
          .setEmoji('🤖')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId('application:personal')
          .setLabel('Fazer entrevista pelo Discord')
          .setEmoji('🎙️')
          .setStyle(ButtonStyle.Primary)
      );
      const recentPanels = await panelChannel.messages.fetch({ limit: 50 }).catch(() => null);
      const oldPanelMessage = recentPanels?.find(message =>
        message.author.id === client.user.id &&
        message.embeds.some(item => item.title === '❄️ DAWN STORE | RECRUTAMENTO')
      );
      if (oldPanelMessage) {
        await oldPanelMessage.edit({ embeds: [panelEmbed], components: [panelRow] });
      } else {
        await panelChannel.send({ embeds: [panelEmbed], components: [panelRow] });
      }
      return await interaction.reply({
        content: `✅ Painel de recrutamento atualizado em ${panelChannel}. O envio automático vai para ${destination}, com acesso protegido à liderança.`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'publicar-regras') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({
          content: '⛔ Apenas o dono ou a liderança autorizada (Supervisor Dawn, Head, Admin e Supervisores) pode publicar as regras.',
          flags: MessageFlags.Ephemeral
        });
      }

      const channel = interaction.options.getChannel('canal') || interaction.channel;
      if (!channel?.isTextBased() || typeof channel.send !== 'function') {
        return await interaction.reply({
          content: '❌ Escolha um canal de texto válido para publicar as regras.',
          flags: MessageFlags.Ephemeral
        });
      }

      const botMember = await guild.members.fetchMe();
      const permissions = channel.permissionsFor(botMember);
      const missing = [];
      if (!permissions?.has(PermissionFlagsBits.ViewChannel)) missing.push('Ver Canal');
      if (!permissions?.has(PermissionFlagsBits.SendMessages)) missing.push('Enviar Mensagens');
      if (!permissions?.has(PermissionFlagsBits.EmbedLinks)) missing.push('Inserir Links');

      if (missing.length) {
        return await interaction.reply({
          content: `🔒 Não consegui publicar em ${channel}. Libere estas permissões para o bot: **${missing.join(', ')}**. Você também pode escolher outro canal no campo \`canal\`.`,
          flags: MessageFlags.Ephemeral
        });
      }

      const color = isChristmasTheme() ? 0xB93838 : GOLD;
      const rulesDescription = [
        '**1. Respeito a todos**',
        '— Trate clientes e equipe com educação. Ofensas, provocações e ataques pessoais não serão tolerados.',
        '',
        '**2. Proibido preconceito e assédio**',
        '— Discriminação, racismo, homofobia, assédio e ameaças são proibidos.',
        '',
        '**3. Sem spam ou flood**',
        '— Evite mensagens repetidas, marcações excessivas, divulgação não autorizada e tumulto nos canais.',
        '',
        '**4. Use os canais corretamente**',
        '— Publique dúvidas, pedidos, sugestões e comprovantes somente nos canais indicados.',
        '',
        '**5. Divulgação somente com permissão**',
        '— Não divulgue outras lojas, servidores, links ou serviços sem autorização da administração.',
        '',
        '**6. Não se passe por outras pessoas**',
        '— É proibido fingir ser cliente, membro da equipe, supervisor ou representante da DAWN STORE.',
        '',
        '**7. Proteja seus dados**',
        '— Não publique dados pessoais seus ou de terceiros. Nunca compartilhe senha, código de verificação ou acesso à conta Roblox.',
        '',
        '**8. Cuidado com links e arquivos**',
        '— Não envie links suspeitos, arquivos maliciosos, phishing ou conteúdos que coloquem alguém em risco.',
        '',
        '**9. Negociações somente pelo ticket**',
        '— Todo pedido e combinação de troca devem acontecer no ticket oficial da DAWN STORE.',
        '',
        '**10. Pix somente pela equipe**',
        '— Pague apenas a cobrança Pix enviada pela equipe dentro do ticket. Nunca transfira dinheiro para terceiros.',
        '',
        '**11. Comprovantes verdadeiros**',
        '— É proibido falsificar, editar ou reutilizar comprovantes, ou mentir sobre pagamentos.',
        '',
        '**12. Respeite o estoque e a fila**',
        '— A disponibilidade é controlada pelo bot. Não abra pedidos duplicados nem tente furar a fila.',
        '',
        '**13. Confirme a entrega corretamente**',
        '— Confira a troca antes de confirmar o recebimento. Não confirme uma entrega que ainda não aconteceu.',
        '',
        '**14. Não explore erros do sistema**',
        '— Não abuse de bugs, falhas do bot ou brechas para obter vantagem. Avise a equipe caso encontre um problema.',
        '',
        '**15. Respeite a equipe e o processo de avaliação**',
        '— Siga as orientações dos atendentes e use os canais oficiais para dúvidas, reclamações ou avaliações. Discordâncias devem ser tratadas com respeito.'
      ].join('\n');

      const rulesEmbed = embed(
        '🎄 DAWN STORE | 15 REGRAS DA LOJA',
        rulesDescription,
        color
      );
      const disciplineEmbed = embed(
        '⚖️ DAWN STORE | SISTEMA DE PUNIÇÕES',
        [
          '**1. Advertência**',
          '— Para infrações leves ou ocorrências iniciais.',
          '',
          '**2. Silenciamento temporário**',
          '— Para reincidência, spam ou infrações de gravidade moderada.',
          '',
          '**3. Banimento**',
          '— Para golpes, fraudes, roubo, phishing, ameaças, exposição de dados, ataques ao servidor, evasão de punição ou reincidência grave.',
          '',
          '**Aplicação das punições**',
          '— A liderança avaliará a gravidade, o histórico e as provas. Casos graves podem receber punição imediata. A equipe deve agir com consistência e registrar as ocorrências.',
          '',
          'Dúvidas ou problemas? Utilize os canais oficiais da DAWN STORE.'
        ].join('\n'),
        color
      );

      try {
        await channel.send({
          embeds: [rulesEmbed, disciplineEmbed],
          allowedMentions: { parse: [] }
        });
      } catch (error) {
        console.error('Falha ao publicar as regras da DAWN STORE:', error);
        return await interaction.reply({
          content: `❌ O Discord recusou a publicação em ${channel}. Verifique Ver Canal, Enviar Mensagens e Inserir Links. Detalhe: ${String(error.message || error).slice(0, 300)}`,
          flags: MessageFlags.Ephemeral
        });
      }

      return await interaction.reply({
        content: `✅ As 15 regras e o sistema de punições da DAWN STORE foram publicados em ${channel}.`,
        flags: MessageFlags.Ephemeral
      });
    }

    // PUBLICAR HIERARQUIA

    if (command === 'hierarquia') {
      if (!member || !isStaffManager(member)) {
        return await interaction.reply({
          content: '⛔ Somente supervisores autorizados podem publicar a hierarquia.',
          flags: MessageFlags.Ephemeral
        });
      }

      const channel =
        interaction.options.getChannel('canal') ||
        interaction.channel;

      await publishHierarchy(guild, channel);

      return await interaction.reply({
        content: `✅ Hierarquia publicada em ${channel}, sem nomes individuais.`,
        flags: MessageFlags.Ephemeral
      });
    }

    // PAINEL STAFF

    if (command === 'staff-painel') {
      if (!member || !isStaffManager(member)) {
        return await interaction.reply({
          content: '⛔ Somente supervisores autorizados podem publicar o painel da equipe.',
          flags: MessageFlags.Ephemeral
        });
      }

      const channel =
        interaction.options.getChannel('canal') ||
        interaction.channel;

      const panel = embed(
        '👑 DAWN STAFF CENTER',
        'Use os botões para gerenciar a equipe.\n\n' +
        '⬆️ Promover • ⬇️ Rebaixar • 🚫 Desligar funcionário.\n\n' +
        'As ações são limitadas pela hierarquia e registradas no canal de logs.'
      );

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('staff:promote')
          .setLabel('Promover')
          .setEmoji('⬆️')
          .setStyle(ButtonStyle.Success),

        new ButtonBuilder()
          .setCustomId('staff:demote')
          .setLabel('Rebaixar')
          .setEmoji('⬇️')
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId('staff:dismiss')
          .setLabel('Desligar')
          .setEmoji('🚫')
          .setStyle(ButtonStyle.Danger)
      );

      await channel.send({
        embeds: [panel],
        components: [row]
      });

      return await interaction.reply({
        content: `✅ Painel da equipe publicado em ${channel}.`,
        flags: MessageFlags.Ephemeral
      });
    }

    // COMANDOS DE FUNCIONÁRIOS

    if (
      [
        'staff-promover',
        'staff-rebaixar',
        'staff-demitir'
      ].includes(command)
    ) {
      const targetUser = interaction.options.getUser(
        'membro',
        true
      );

      const target = await guild.members.fetch(
        targetUser.id
      ).catch(() => null);

      if (!target) {
        return await interaction.reply({
          content: 'Membro não encontrado.',
          flags: MessageFlags.Ephemeral
        });
      }

      const action =
        command === 'staff-promover'
          ? 'promote'
          : command === 'staff-rebaixar'
            ? 'demote'
            : 'dismiss';

      const result = await changeStaff(
        member,
        target,
        action
      );

      return await interaction.reply({
        content: result.message,
        allowedMentions: {
          users: [target.id]
        }
      });
    }

    // CONFIGURAR LOGS

    if (command === 'configurar-logs') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({
          content: '⛔ Somente supervisores autorizados podem configurar logs.',
          flags: MessageFlags.Ephemeral
        });
      }

      const channel = interaction.options.getChannel('canal', true);

      setLogChannelId(data, channel.id);
      saveData();
      recordAudit(guild, 'staff_log_channel_set', interaction.user.id, `Canal de logs da equipe definido: #${channel.name}.`);

      return await interaction.reply({
        content: `✅ Canal de logs definido: ${channel}. Deixe o canal privado para a equipe.`,
        flags: MessageFlags.Ephemeral
      });
    }

    // CONFIGURAR CANAL DE NOVIDADES DE ESTOQUE
    if (command === 'configurar-estoque-novo') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({
          content: '⛔ Apenas supervisores autorizados podem configurar o canal de estoque novo.',
          flags: MessageFlags.Ephemeral
        });
      }
      const channel = interaction.options.getChannel('canal', true);
      try {
        await configurePublicReadOnlyChannel(guild, channel, 'novidades de estoque');
      } catch (error) {
        return await interaction.reply({ content: `❌ Não consegui configurar o canal: ${error.message}`, flags: MessageFlags.Ephemeral });
      }
      data.settings.newStockChannelId = channel.id;
      saveData();
      recordAudit(guild, 'new_stock_channel_set', interaction.user.id, `Canal público de novidades de estoque definido: #${channel.name}.`);
      return await interaction.reply({
        content: `✅ Canal ${channel} configurado como **público e somente leitura**. Cada adição de estoque será anunciada lá.`,
        flags: MessageFlags.Ephemeral
      });
    }

    // ESTOQUE

    if (command === 'estoque') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({
          content: '⛔ Apenas a equipe de atendimento pode consultar o estoque.',
          flags: MessageFlags.Ephemeral
        });
      }

      const result = [];

      for (const [account, fruits] of Object.entries(data.inventories)) {
        const lines = Object.entries(fruits).map(([fruit, amount]) =>
          `• **${fruit}**: ${amount} total / ${availableUnits(account, fruit)} disponível`
        );

        result.push({
          name: `📦 ${account}`,
          value: lines.length
            ? lines.join('\n').slice(0, 1024)
            : 'Nenhuma fruta cadastrada.'
        });
      }

      return await interaction.reply({
        embeds: [
          embed(
            '📦 DAWN STORE | ESTOQUE',
            'Estoque interno, incluindo unidades reservadas em pedidos abertos.'
          ).addFields(result.slice(0, 25))
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    // ADICIONAR OU REMOVER ESTOQUE

    if (
      command === 'estoque-adicionar' ||
      command === 'estoque-remover'
    ) {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({
          content: '⛔ Apenas supervisores autorizados podem alterar o estoque.',
          flags: MessageFlags.Ephemeral
        });
      }

      const info = fruitInfo(
        interaction.options.getString('fruta', true)
      );

      if (!info) {
        return await interaction.reply({
          content: 'Fruta não encontrada.',
          flags: MessageFlags.Ephemeral
        });
      }

      const account = interaction.options
        .getString('conta', true)
        .trim();

      if (!ACCOUNT_PRIORITY.includes(account)) {
        return await interaction.reply({
          content: 'Conta inválida. Use Conta 1 (Principal) ou Conta 2 (Alt).',
          flags: MessageFlags.Ephemeral
        });
      }

      const quantity = interaction.options.getInteger(
        'quantidade',
        true
      );

      data.inventories[account] ||= {};

      const current = totalUnits(account, info.fruit);
      const source = command === 'estoque-adicionar'
        ? (interaction.options.getString('origem') || 'Reposição')
        : 'Ajuste manual';

      if (command === 'estoque-adicionar') {
        data.inventories[account][info.fruit] =
          current + quantity;
        recordStockMovement({
          fruit: info.fruit, account, quantity,
          operation: 'Entrada', source, actorId: interaction.user.id
        });

      } else {
        if (current - reservedUnits(account, info.fruit) < quantity) {
          return await interaction.reply({
            content: 'Essa quantidade está reservada em pedidos abertos ou não existe no estoque disponível.',
            flags: MessageFlags.Ephemeral
          });
        }

        const next = current - quantity;

        if (next <= 0) {
          delete data.inventories[account][info.fruit];
        } else {
          data.inventories[account][info.fruit] = next;
        }
        recordStockMovement({
          fruit: info.fruit, account, quantity,
          operation: 'Saída manual', source: 'Ajuste manual', actorId: interaction.user.id
        });
      }

      saveData();
      recordAudit(guild, 'stock_changed', interaction.user.id, `${command === 'estoque-adicionar' ? 'Adicionado' : 'Removido'} ${quantity} unidade(s) de ${info.fruit} em ${account}${command === 'estoque-adicionar' ? ` (origem: ${source})` : ''}.`, {
        meta: { fruit: info.fruit, account, quantity, operation: command, source: command === 'estoque-adicionar' ? source : null }
      });

      if (command === 'estoque-adicionar') {
        await announceNewStock(guild, info.fruit, quantity, source);
      }
      await checkLowStock(guild, info.fruit);

      await log(
        guild,
        embed(
          '📦 ESTOQUE ALTERADO',
          `**${info.fruit}** em **${account}** alterado por <@${interaction.user.id}>. Total: ${totalUnits(account, info.fruit)}.${command === 'estoque-adicionar' ? ` Origem: ${source}.` : ''}`
        )
      );

      return await interaction.reply({
        content: `✅ Estoque atualizado. **${info.fruit}** em **${account}**: ${totalUnits(account, info.fruit)}.`,
        flags: MessageFlags.Ephemeral
      });
    }

    // PAINEL DE CONTROLE RESTRITO A SUPERVISOR ADMIN OU SUPERIOR

    if (['configurar-desempenho', 'configurar-funcionamento', 'configurar-entregas'].includes(command)) {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({
          content: '⛔ Somente o dono, administradores e supervisores podem configurar os canais da loja.',
          flags: MessageFlags.Ephemeral
        });
      }
    }

    if (command === 'tema-loja' && (!member || !isAdminOrAbove(member))) {
      return await interaction.reply({
        content: '⛔ Este painel é restrito a Supervisor Admin e cargos acima.',
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'status-canais') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ Somente o dono, administradores e supervisores podem consultar esta configuração.', flags: MessageFlags.Ephemeral });
      }
      const show = id => id ? `<#${id}>` : '❌ Não configurado';
      return await interaction.reply({
        content:
          '**📋 CANAIS DA DAWN STORE**\n' +
          `🛷 Entregas (STAFF): ${show(data.settings?.deliveryChannelId)}\n` +
          `🎅 Funcionamento (STAFF): ${show(data.settings?.performanceChannelId)}\n` +
          `🔒 Logs internos: ${show(getLogChannelId(data))}`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (['configurar-desempenho', 'configurar-funcionamento'].includes(command)) {
      const channel = interaction.options.getChannel('canal', true);
      if (channel.id === data.settings?.deliveryChannelId) {
        return await interaction.reply({ content: '❌ O canal de funcionamento precisa ser diferente do canal de entregas.', flags: MessageFlags.Ephemeral });
      }
      try {
        await configureStaffOnlyChannel(guild, channel, 'funcionamento da loja');
      } catch (error) {
        return await interaction.reply({ content: `❌ Não consegui restringir o canal à equipe: ${error.message}`, flags: MessageFlags.Ephemeral });
      }
      data.settings.performanceChannelId = channel.id;
      saveData();
      recordAudit(guild, 'performance_channel_set', interaction.user.id, `Canal interno de funcionamento configurado: #${channel.name}.`);
      return await interaction.reply({ content: `${channel} agora é **privado para a STAFF**. Somente os cargos oficiais da equipe, o dono e o bot podem ver o canal. Ele receberá: novo pedido, amizade confirmada, Pix conferido e pedido cancelado.`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'configurar-entregas') {
      const channel = interaction.options.getChannel('canal', true);
      if (channel.id === data.settings?.performanceChannelId) {
        return await interaction.reply({ content: '❌ O canal de entregas precisa ser diferente do canal de funcionamento.', flags: MessageFlags.Ephemeral });
      }
      try {
        await configureStaffOnlyChannel(guild, channel, 'entregas concluídas', SALES_TICKET_ROLE_KEYS);
      } catch (error) {
        return await interaction.reply({ content: `❌ Não consegui restringir o canal à equipe: ${error.message}`, flags: MessageFlags.Ephemeral });
      }
      data.settings.deliveryChannelId = channel.id;
      saveData();
      recordAudit(guild, 'delivery_channel_set', interaction.user.id, `Canal interno de entregas configurado: #${channel.name}.`);
      return await interaction.reply({ content: `${channel} agora está liberado para **Moderador Sênior, Coordenadores e Supervisores** autorizados, além do dono do servidor e do bot. Moderadores (Punidores) não recebem acesso ao canal de entregas.`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'configurar-comunidade') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Apenas supervisores autorizados podem configurar a comunidade.', flags: MessageFlags.Ephemeral });
      const channel = interaction.options.getChannel('canal', true);
      data.settings.communityChannelId = channel.id;
      saveData();
      recordAudit(guild, 'community_channel_set', interaction.user.id, `Canal da comunidade configurado: #${channel.name}.`);
      return await interaction.reply({ content: `✅ Canal da comunidade definido: ${channel}. Use-o para sorteios, eventos e sugestões.`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'puxar-resenha') {
      return await handleResenhaCommand(interaction);
    }

    if (command === 'tema-loja') {
      const mode = interaction.options.getString('modo', true);
      data.settings.themeMode = mode;
      saveData();
      recordAudit(guild, 'theme_changed', interaction.user.id, `Tema da loja alterado para ${mode}.`);
      return await interaction.reply({ content: `✅ Tema salvo como **${mode === 'christmas' ? 'Natal' : mode === 'classic' ? 'Clássico' : 'Automático'}**. Execute /loja ou publique um novo painel para aplicar o visual.`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'auditoria') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ A auditoria interna é restrita à direção da loja.', flags: MessageFlags.Ephemeral });
      }
      const amount = interaction.options.getInteger('quantidade') || 10;
      const entries = recentAuditEntries(data, amount);
      const lines = entries.map(entry => {
        const when = new Date(entry.createdAt).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
        return `• **${auditActionLabel(entry.action)}** — ${entry.actorId ? `<@${entry.actorId}>` : 'Sistema'}\n  ${entry.details || 'Sem detalhes'}\n  <t:${Math.floor(Date.parse(entry.createdAt) / 1000)}:R>`;
      });
      return await interaction.reply({ embeds: [embed('🧾 DAWN STORE | AUDITORIA PÚBLICA', lines.length ? lines.join('\n\n').slice(0, 4000) : 'Ainda não existem registros.\nA auditoria começa a registrar as próximas ações.')], allowedMentions: { parse: [] } });
    }

    if (command === 'desempenho') {
      const moderationChief = findRole(guild, 'modChief');
      const canReviewStaff = Boolean(member && (
        isOrderManager(member) ||
        (moderationChief && member.roles.cache.has(moderationChief.id))
      ));
      if (!canReviewStaff) {
        return await interaction.reply({ content: '⛔ O painel de dedicação da equipe é restrito à liderança e ao Chefe de Moderação.', flags: MessageFlags.Ephemeral });
      }
      const period = interaction.options.getString('periodo') || '30';
      const sinceMs = period === 'all' ? 0 : Date.now() - Number(period) * 24 * 60 * 60 * 1000;
      const members = [...guild.members.cache.values()].filter(isRecognizedStaff).map(m => ({
        id: m.id,
        name: m.user.tag,
        role: staffRoleLabel(m)
      }));
      const metrics = summarizeStaffPerformance(data, members, sinceMs);
      const report = formatStaffPerformance(members, metrics);
      const label = period === 'all' ? 'todo o histórico' : `últimos ${period} dias`;
      return await interaction.reply({
        embeds: [embed(`📈 DAWN STORE | DESEMPENHO (${label})`, 'Ranking por entregas concluídas, primeiras respostas, avaliações e pedidos assumidos. Os dados são indicadores para análise humana, não decisões automáticas de promoção ou demissão.')
          .addFields(
            { name: '🏆 Mais ativos no período', value: report.top.slice(0, 1024) },
            { name: '🕵️ Sem atividade registrada', value: report.inactive.slice(0, 1024) },
            { name: '⚖️ Como interpretar', value: '“Sem atividade registrada” significa apenas que não há ação capturada pelo bot no período. Não prova falta de trabalho: confira escalas, ausências e tarefas fora dos tickets antes de avaliar alguém.' }
          )],
        allowedMentions: { parse: [] }
      });
    }

    if (command === 'registro-geral') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ O painel geral da loja é restrito à direção.', flags: MessageFlags.Ephemeral });
      }
      const snapshot = summarizeStore(data);
      const staffMembers = [...guild.members.cache.values()].filter(isRecognizedStaff).map(m => ({ id: m.id, name: m.user.tag, role: staffRoleLabel(m) }));
      const allMetrics = summarizeStaffPerformance(data, staffMembers, 0);
      const active = allMetrics.filter(item => item.completed || item.firstResponses || item.claimed || item.friendChecks || item.pixVerified);
      const top = active.slice(0, 5).map((item, index) => `${index + 1}. <@${item.id}> — ${item.completed} entregas`).join('\n') || 'Ainda sem dados suficientes.';
      const latest = recentAuditEntries(data, 5).map(entry => `• ${auditActionLabel(entry.action)} — ${entry.actorId ? `<@${entry.actorId}>` : 'Sistema'}`).join('\n') || 'Sem registros.';
      const card = embed('🧭 DAWN STORE | REGISTRO GERAL PÚBLICO', 'Painel público consolidado de pedidos, receita registrada, inventário, fila e atividade da equipe.')
        .addFields(
          { name: '🛒 Pedidos', value: `Abertos: **${snapshot.open}**\nConcluídos: **${snapshot.completed}**\nCancelados: **${snapshot.cancelled}**`, inline: true },
          { name: '💰 Receita registrada', value: `**${money(snapshot.gross)}**\nSomente pedidos concluídos`, inline: true },
          { name: '📦 Estoque', value: `Total: **${snapshot.stockTotal}**\nReservado: **${snapshot.stockReserved}**\nDisponível estimado: **${snapshot.stockAvailable}**`, inline: true },
          { name: '⏳ Atendimento', value: `Fila: **${snapshot.waiting}**\nAuditoria salva: **${snapshot.auditCount}** eventos`, inline: true },
          { name: '🥇 Destaques históricos', value: top.slice(0, 1024) },
          { name: '🧾 Últimas atividades', value: latest.slice(0, 1024) }
        );
      return await interaction.reply({ embeds: [card], allowedMentions: { parse: [] } });
    }

    // COMUNIDADE: SORTEIOS, EVENTOS E SUGESTÕES

    if (command === 'sorteio-criar') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Apenas supervisores podem criar sorteios.', flags: MessageFlags.Ephemeral });
      const prize = interaction.options.getString('premio', true).trim();
      const hours = interaction.options.getInteger('horas', true);
      const winnerCount = interaction.options.getInteger('vencedores', true);
      const channel = interaction.options.getChannel('canal') || (data.settings.communityChannelId ? guild.channels.cache.get(data.settings.communityChannelId) : null) || interaction.channel;
      if (!channel?.isTextBased()) return await interaction.reply({ content: 'Canal de sorteio inválido.', flags: MessageFlags.Ephemeral });
      const giveaway = {
        id: makeFeatureId('DSR'), guildId: guild.id, prize, createdBy: interaction.user.id,
        createdAt: new Date().toISOString(), endsAt: new Date(Date.now() + hours * 3600000).toISOString(),
        winnerCount, entries: [], winners: [], status: 'active', channelId: channel.id, messageId: null
      };
      data.giveaways.push(giveaway);
      saveData();
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`giveaway:join:${giveaway.id}`).setLabel('Participar grátis').setEmoji('🎟️').setStyle(ButtonStyle.Success));
      try {
        const message = await channel.send({ embeds: [buildGiveawayEmbed(giveaway)], components: [row], allowedMentions: { parse: [] } });
        giveaway.messageId = message.id;
        saveData();
      } catch (error) {
        data.giveaways = data.giveaways.filter(item => item.id !== giveaway.id);
        saveData();
        return await interaction.reply({ content: `❌ Não consegui publicar o sorteio: ${error.message}`, flags: MessageFlags.Ephemeral });
      }
      recordAudit(guild, 'giveaway_created', interaction.user.id, `Sorteio ${giveaway.id} criado para o prêmio: ${prize}.`, { meta: { giveawayId: giveaway.id, durationHours: hours, winnerCount } });
      return await interaction.reply({ content: `✅ Sorteio publicado em ${channel}. ID: **${giveaway.id}**`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'sorteio-encerrar') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Apenas supervisores podem encerrar sorteios.', flags: MessageFlags.Ephemeral });
      const id = interaction.options.getString('id', true).trim();
      const giveaway = data.giveaways.find(item => item.id.toLowerCase() === id.toLowerCase());
      if (!giveaway || giveaway.status !== 'active') return await interaction.reply({ content: 'Sorteio ativo não encontrado.', flags: MessageFlags.Ephemeral });
      const closed = await finishGiveaway(guild, giveaway, interaction.user.id);
      return await interaction.reply({ content: closed ? `✅ Sorteio **${giveaway.id}** encerrado.` : 'Este sorteio já está sendo encerrado.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'evento-criar') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Apenas supervisores podem criar eventos.', flags: MessageFlags.Ephemeral });
      const channel = interaction.options.getChannel('canal') || (data.settings.communityChannelId ? guild.channels.cache.get(data.settings.communityChannelId) : null) || interaction.channel;
      if (!channel?.isTextBased()) return await interaction.reply({ content: 'Canal de evento inválido.', flags: MessageFlags.Ephemeral });
      const event = {
        id: makeFeatureId('DSE'),
        guildId: guild.id,
        title: interaction.options.getString('titulo', true).trim(),
        when: interaction.options.getString('quando', true).trim(),
        description: interaction.options.getString('descricao', true).trim(),
        createdBy: interaction.user.id, createdAt: new Date().toISOString(),
        status: 'open', attendees: [], declined: [], channelId: channel.id, messageId: null
      };
      data.communityEvents.push(event);
      saveData();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`event:join:${event.id}`).setLabel('Vou participar').setEmoji('✅').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`event:leave:${event.id}`).setLabel('Não vou').setEmoji('❌').setStyle(ButtonStyle.Secondary)
      );
      try {
        const message = await channel.send({ embeds: [buildCommunityEventEmbed(event)], components: [row], allowedMentions: { parse: [] } });
        event.messageId = message.id;
        saveData();
      } catch (error) {
        data.communityEvents = data.communityEvents.filter(item => item.id !== event.id);
        saveData();
        return await interaction.reply({ content: `❌ Não consegui publicar o evento: ${error.message}`, flags: MessageFlags.Ephemeral });
      }
      recordAudit(guild, 'community_event_created', interaction.user.id, `Evento ${event.id}: ${event.title} (${event.when}).`, { meta: { eventId: event.id } });
      return await interaction.reply({ content: `✅ Evento publicado em ${channel}. ID: **${event.id}**`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'evento-encerrar') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Apenas supervisores podem encerrar eventos.', flags: MessageFlags.Ephemeral });
      const id = interaction.options.getString('id', true).trim();
      const event = data.communityEvents.find(item => item.id.toLowerCase() === id.toLowerCase());
      if (!event || event.status !== 'open') return await interaction.reply({ content: 'Evento aberto não encontrado.', flags: MessageFlags.Ephemeral });
      event.status = 'closed';
      event.closedAt = new Date().toISOString();
      event.closedBy = interaction.user.id;
      saveData();
      const stored = await fetchStoredMessage(guild, event.channelId, event.messageId);
      if (stored) await stored.message.edit({ embeds: [buildCommunityEventEmbed(event)], components: [] }).catch(() => {});
      recordAudit(guild, 'community_event_ended', interaction.user.id, `Evento ${event.id} encerrado: ${event.title}.`, { meta: { eventId: event.id, attendees: event.attendees.length } });
      return await interaction.reply({ content: `✅ Evento **${event.id}** encerrado.`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'sugestao') {
      const channelId = data.settings.communityChannelId;
      const channel = channelId ? (guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null)) : null;
      if (!channel?.isTextBased()) return await interaction.reply({ content: 'A comunidade ainda não foi configurada. Peça a um supervisor para usar /configurar-comunidade.', flags: MessageFlags.Ephemeral });
      const oneHourAgo = Date.now() - 60 * 60 * 1000;
      const recentUserSuggestions = data.suggestions.filter(item =>
        item.guildId === guild.id && item.userId === interaction.user.id && Date.parse(item.createdAt || '') >= oneHourAgo
      );
      if (recentUserSuggestions.length >= 2) {
        return await interaction.reply({ content: '⏳ Você já enviou duas sugestões na última hora. Aguarde um pouco para publicar outra.', flags: MessageFlags.Ephemeral });
      }
      const suggestion = {
        id: makeFeatureId('DSI'),
        guildId: guild.id,
        text: interaction.options.getString('ideia', true).trim(),
        userId: interaction.user.id,
        createdAt: new Date().toISOString(),
        status: 'open', voters: [], channelId: channel.id, messageId: null
      };
      data.suggestions.push(suggestion);
      saveData();
      const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`suggestion:vote:${suggestion.id}`).setLabel('Apoiar ideia').setEmoji('👍').setStyle(ButtonStyle.Primary));
      try {
        const message = await channel.send({ embeds: [buildSuggestionEmbed(suggestion)], components: [row], allowedMentions: { parse: [] } });
        suggestion.messageId = message.id;
        saveData();
      } catch (error) {
        data.suggestions = data.suggestions.filter(item => item.id !== suggestion.id);
        saveData();
        return await interaction.reply({ content: `❌ Não consegui publicar sua sugestão: ${error.message}`, flags: MessageFlags.Ephemeral });
      }
      recordAudit(guild, 'suggestion_created', interaction.user.id, `Nova sugestão ${suggestion.id} enviada à comunidade.`);
      return await interaction.reply({ content: `💡 Sua sugestão foi publicada em ${channel}.`, flags: MessageFlags.Ephemeral });
    }

    // HORÁRIO / FILA / RELATÓRIO

    if (command === 'status-loja') {
      const waiting = queueOrders().length;
      const offHours = !isQueueHours();
      return await interaction.reply({
        embeds: [embed(
          '🌅 DAWN STORE | STATUS',
          `${offHours ? '🕐 Atendimento em espera' : '🟢 Atendimento disponível'}\n` +
          `Horário de fila: ${data.settings.queueStartHour}h às ${data.settings.queueEndHour}h (Brasília).\n` +
          `Pedidos aguardando atendente: **${waiting}**.\n` +
          'Os pedidos só podem ser abertos quando houver estoque disponível.'
        )],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'fila') {
      if (!member || !isSalesStaff(member)) {
        return await interaction.reply({ content: '⛔ Apenas a equipe pode consultar a fila completa.', flags: MessageFlags.Ephemeral });
      }
      const waiting = queueOrders();
      const lines = waiting.map((order, index) =>
        `**${index + 1}.** ${order.fruit} • <@${order.userId}> • ${order.id}`
      );
      return await interaction.reply({
        embeds: [embed('📋 DAWN STORE | FILA DE ATENDIMENTO', lines.length ? lines.join('\n') : 'A fila está vazia.')],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'relatorio') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ Apenas supervisores podem consultar o relatório.', flags: MessageFlags.Ephemeral });
      }
      const orders = Object.values(data.orders);
      const completed = orders.filter(order => order.status === 'completed');
      const open = orders.filter(order => order.status === 'open');
      const cancelled = orders.filter(order => order.status === 'cancelled');
      const gross = completed.reduce((sum, order) => sum + (Number(order.price) || 0), 0);
      return await interaction.reply({
        embeds: [embed('📊 DAWN STORE | RELATÓRIO',
          `✅ Concluídos: **${completed.length}**\n` +
          `🎫 Em aberto: **${open.length}**\n` +
          `❌ Cancelados: **${cancelled.length}**\n` +
          `💰 Total registrado: **${money(gross)}**\n` +
          `⏳ Na fila: **${queueOrders().length}**`
        )],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'ranking-vendas') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ O ranking de vendas é restrito aos supervisores.', flags: MessageFlags.Ephemeral });
      }
      const period = interaction.options.getString('periodo', true);
      const windowMs = period === '7d' ? 7 * 24 * 60 * 60 * 1000 : period === '30d' ? 30 * 24 * 60 * 60 * 1000 : null;
      const cutoff = windowMs ? Date.now() - windowMs : 0;
      const completed = Object.values(data.orders).filter(order => {
        if (order.guildId !== guild.id || order.type !== 'trade' || order.status !== 'completed') return false;
        const completedAt = Date.parse(order.completedAt || '');
        return !windowMs || (Number.isFinite(completedAt) && completedAt >= cutoff);
      });
      const fruitSales = {};
      const staffSales = {};
      let revenue = 0;
      for (const order of completed) {
        revenue += Math.max(0, Number(order.price) || 0);
        for (const item of orderStockItems(order)) {
          if (!item?.fruit) continue;
          fruitSales[item.fruit] = (fruitSales[item.fruit] || 0) + 1;
        }
        if (order.completedBy) {
          staffSales[order.completedBy] ||= { count: 0, revenue: 0 };
          staffSales[order.completedBy].count += 1;
          staffSales[order.completedBy].revenue += Math.max(0, Number(order.price) || 0);
        }
      }
      const topFruits = Object.entries(fruitSales)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'))
        .slice(0, 8)
        .map(([fruit, count], index) => (index + 1) + '. ' + fruit + ' — ' + count + ' unidade(s)');
      const topStaff = Object.entries(staffSales)
        .sort((a, b) => b[1].revenue - a[1].revenue || b[1].count - a[1].count)
        .slice(0, 5)
        .map(([userId, stats], index) => (index + 1) + '. <@' + userId + '> — ' +
          stats.count + ' pedido(s) • ' + money(stats.revenue));
      const periodLabel = period === '7d' ? 'Últimos 7 dias' : period === '30d' ? 'Últimos 30 dias' : 'Todo o histórico';
      const report = [
        'Período: **' + periodLabel + '**',
        '✅ **Trocas concluídas:** ' + completed.length,
        '💰 **Receita registrada:** ' + money(revenue),
        '🍈 **Frutas mais entregues**\\n' + (topFruits.length ? topFruits.join('\\n') : 'Sem vendas concluídas neste período.'),
        '⭐ **Atendentes em destaque**\\n' + (topStaff.length ? topStaff.join('\\n') : 'Sem atendimentos concluídos neste período.'),
        '_Somente pedidos concluídos entram no ranking. Cancelamentos e tickets de teste ficam de fora._'
      ].join('\\n\\n');
      return await interaction.reply({
        embeds: [embed('🏆 DAWN STORE | RANKING DE VENDAS', report)],
        flags: MessageFlags.Ephemeral,
        allowedMentions: { parse: [] }
      });
    }

    if (command === 'estoque-limite-baixo') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ Apenas supervisores podem configurar alertas de estoque.', flags: MessageFlags.Ephemeral });
      }
      const info = fruitInfo(interaction.options.getString('fruta', true));
      const limit = interaction.options.getInteger('limite', true);
      if (!info) return await interaction.reply({ content: 'Fruta não encontrada.', flags: MessageFlags.Ephemeral });
      data.settings.stockLowThresholds ||= {};
      data.settings.lowStockAlerted ||= {};
      if (limit === 0) {
        delete data.settings.stockLowThresholds[info.fruit];
        data.settings.lowStockAlerted[info.fruit] = false;
        saveData();
        return await interaction.reply({ content: '🔕 Monitoramento de estoque baixo desativado para **' + info.fruit + '**.', flags: MessageFlags.Ephemeral });
      }
      data.settings.stockLowThresholds[info.fruit] = limit;
      data.settings.lowStockAlerted[info.fruit] = false;
      saveData();
      await checkLowStock(guild, info.fruit);
      return await interaction.reply({ content: '✅ Alerta configurado: vou avisar a equipe quando **' + info.fruit + '** chegar a **' + limit + '** unidade(s) disponíveis ou menos. O aviso vai para o canal de logs.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'historico-estoque') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ Histórico de inventário disponível apenas para supervisores.', flags: MessageFlags.Ephemeral });
      }
      const fruitValue = interaction.options.getString('fruta');
      const info = fruitValue ? fruitInfo(fruitValue) : null;
      if (fruitValue && !info) return await interaction.reply({ content: 'Fruta não encontrada.', flags: MessageFlags.Ephemeral });
      const amount = interaction.options.getInteger('quantidade') || 10;
      const history = Array.isArray(data.settings.stockHistory) ? data.settings.stockHistory : [];
      const entries = history.filter(entry => !info || entry.fruit === info.fruit).slice(0, amount);
      const lines = entries.map(entry => {
        const when = Date.parse(entry.createdAt);
        const timestamp = Number.isFinite(when) ? '<t:' + Math.floor(when / 1000) + ':R>' : 'data indisponível';
        const verb = entry.operation === 'Venda' ? '📤 Venda' : entry.operation === 'Entrada' ? '📥 Entrada' : '📦 Saída manual';
        return verb + ' • **' + entry.fruit + '** ×' + entry.quantity + ' • ' + entry.account +
          (entry.source ? ' • ' + entry.source : '') + (entry.orderId ? ' • Pedido ' + entry.orderId : '') + '\n' + timestamp;
      });
      return await interaction.reply({
        embeds: [embed('📚 DAWN STORE | HISTÓRICO DE ESTOQUE', lines.length ? lines.join('\n\n').slice(0, 3900) : 'Ainda não há movimentações registradas nesta versão. As próximas entradas, saídas e vendas serão salvas aqui.')],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'historico-precos') {
      const info = fruitInfo(interaction.options.getString('fruta', true));
      if (!info) return await interaction.reply({ content: 'Fruta não encontrada.', flags: MessageFlags.Ephemeral });
      const history = Array.isArray(data.settings.priceHistory?.[info.fruit]) ? data.settings.priceHistory[info.fruit] : [];
      const lines = history.slice(0, 10).map(entry => {
        const when = Date.parse(entry.createdAt);
        const timestamp = Number.isFinite(when) ? '<t:' + Math.floor(when / 1000) + ':R>' : 'data indisponível';
        return (entry.previousPrice ? money(entry.previousPrice) : 'Preço inicial') + ' → **' + money(entry.newPrice) + '** • ' + timestamp;
      });
      return await interaction.reply({
        embeds: [embed('📈 DAWN STORE | HISTÓRICO DE PREÇOS', '**' + info.fruit + '** • Preço atual: **' + money(fruitPrice(info.fruit) || 0) + '**\n\n' + (lines.length ? lines.join('\n') : 'Ainda não há alterações registradas. As próximas mudanças serão exibidas aqui.'))],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'cupom-criar') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Apenas supervisores podem criar cupons.', flags: MessageFlags.Ephemeral });
      const code = normalizeCouponCode(interaction.options.getString('codigo', true));
      const percent = interaction.options.getInteger('desconto', true);
      const maxUses = interaction.options.getInteger('usos', true);
      const validityHours = interaction.options.getInteger('validade_horas', true);
      const minOrder = roundMoney(interaction.options.getNumber('pedido_minimo') || 0);
      if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return await interaction.reply({ content: 'Código inválido. Use de 3 a 20 letras, números, hífen ou underline.', flags: MessageFlags.Ephemeral });
      data.settings.coupons ||= {};
      if (data.settings.coupons[code]) return await interaction.reply({ content: 'Esse código já existe. Desative o cupom antigo antes de reutilizar o nome.', flags: MessageFlags.Ephemeral });
      data.settings.coupons[code] = {
        code, percent, maxUses, uses: 0, minOrder,
        createdAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + validityHours * 60 * 60 * 1000).toISOString(),
        createdBy: interaction.user.id,
        active: true,
        reservations: {}
      };
      saveData();
      recordAudit(guild, 'coupon_created', interaction.user.id, 'Cupom ' + code + ' criado com ' + percent + '% de desconto.', { meta: { code, percent, maxUses, minOrder, validityHours } });
      return await interaction.reply({ content: '🎟️ Cupom **' + code + '** criado: **' + percent + '% OFF**, até **' + maxUses + '** uso(s), válido por **' + validityHours + 'h**' + (minOrder ? ' • pedido mínimo ' + money(minOrder) : '') + '.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'cupom-desativar') {
      if (!member || !isOrderManager(member)) return await interaction.reply({ content: '⛔ Apenas supervisores podem desativar cupons.', flags: MessageFlags.Ephemeral });
      const code = normalizeCouponCode(interaction.options.getString('codigo', true));
      const coupon = data.settings.coupons?.[code];
      if (!coupon || !coupon.active) return await interaction.reply({ content: 'Cupom não encontrado ou já desativado.', flags: MessageFlags.Ephemeral });
      coupon.active = false;
      coupon.disabledAt = new Date().toISOString();
      coupon.disabledBy = interaction.user.id;
      saveData();
      recordAudit(guild, 'coupon_disabled', interaction.user.id, 'Cupom ' + code + ' desativado.');
      return await interaction.reply({ content: '🔕 Cupom **' + code + '** desativado. Pedidos que já o aplicaram mantêm a condição registrada; novas aplicações estão bloqueadas.', flags: MessageFlags.Ephemeral });
    }

    if (command === 'cupons') {
      const now = Date.now();
      const coupons = Object.values(data.settings.coupons || {}).filter(coupon =>
        coupon.active && Date.parse(coupon.expiresAt) > now &&
        Number(coupon.maxUses || 0) - Number(coupon.uses || 0) - activeCouponReservationCount(coupon) > 0
      );
      const lines = coupons.slice(0, 15).map(coupon =>
        '🎟️ **' + coupon.code + '** — ' + coupon.percent + '% OFF • ' +
        Math.max(0, coupon.maxUses - coupon.uses - activeCouponReservationCount(coupon)) + ' uso(s) restante(s)' +
        (coupon.minOrder > 0 ? ' • mínimo ' + money(coupon.minOrder) : '') +
        ' • expira <t:' + Math.floor(Date.parse(coupon.expiresAt) / 1000) + ':R>'
      );
      return await interaction.reply({
        embeds: [embed('🎟️ DAWN STORE | CUPONS ATIVOS', lines.length ? lines.join('\n') + '\n\nUse **/cupom-aplicar** dentro do seu ticket aberto, antes da emissão do Pix.' : 'Não há cupons ativos neste momento.')],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'cupom-aplicar') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const code = normalizeCouponCode(interaction.options.getString('codigo', true));
      const order = Object.values(data.orders).find(item =>
        item.guildId === guild.id && item.type === 'trade' &&
        item.channelId === interaction.channelId && item.status === 'open'
      );
      if (!order || order.userId !== interaction.user.id) return await interaction.editReply({ content: 'Abra seu ticket de compra e aplique o cupom nele. Só o dono do pedido pode usar este comando.' });
      if (order.pixIssuedAt || order.pixPaidAt) return await interaction.editReply({ content: 'O cupom precisa ser aplicado antes da emissão da cobrança Pix.' });
      if (order.couponCode) return await interaction.editReply({ content: 'Este pedido já possui o cupom **' + order.couponCode + '**. Só é permitido um cupom por pedido.' });
      const coupon = data.settings.coupons?.[code];
      if (!coupon || !coupon.active || Date.parse(coupon.expiresAt) <= Date.now()) return await interaction.editReply({ content: 'Cupom inválido, expirado ou desativado. Confira /cupons.' });
      const reservations = activeCouponReservationCount(coupon);
      if (Number(coupon.uses || 0) + reservations >= Number(coupon.maxUses || 0)) return await interaction.editReply({ content: 'Esse cupom já atingiu o limite de utilizações reservadas.' });
      const subtotal = roundMoney(order.price);
      if (subtotal < Number(coupon.minOrder || 0)) return await interaction.editReply({ content: 'Este cupom exige um pedido mínimo de **' + money(coupon.minOrder) + '**. Seu pedido está em **' + money(subtotal) + '**.' });
      const discountAmount = roundMoney(subtotal * Number(coupon.percent) / 100);
      if (discountAmount <= 0 || discountAmount >= subtotal) return await interaction.editReply({ content: 'Não foi possível calcular o desconto deste cupom.' });
      order.couponCode = code;
      order.couponDiscountPercent = coupon.percent;
      order.couponDiscountAmount = discountAmount;
      order.couponBasePrice = subtotal;
      order.price = roundMoney(subtotal - discountAmount);
      coupon.reservations ||= {};
      coupon.reservations[order.id] = { userId: order.userId, createdAt: new Date().toISOString() };
      saveData();
      const orderMessage = order.messageId ? await interaction.channel.messages.fetch(order.messageId).catch(() => null) : null;
      if (orderMessage) await orderMessage.edit({ embeds: [buildOrderEmbed(order)] }).catch(() => {});
      await interaction.channel.send({
        content: '🎟️ <@' + order.userId + '> aplicou o cupom **' + code + '**: **' + coupon.percent + '% OFF**. Novo total: **' + money(order.price) + '**.',
        allowedMentions: { users: [order.userId] }
      }).catch(() => {});
      recordAudit(guild, 'coupon_applied', interaction.user.id, 'Cupom ' + code + ' aplicado ao pedido ' + order.id + '.', { orderId: order.id, targetId: order.userId, meta: { code, discountAmount, finalPrice: order.price } });
      return await interaction.editReply({ content: '✅ Cupom aplicado! Você economizou **' + money(discountAmount) + '**. Novo total: **' + money(order.price) + '**.' });
    }

    if (command === 'preco-definir') {
      if (!member || !isOrderManager(member)) {
        return await interaction.reply({ content: '⛔ Apenas supervisores podem alterar preços.', flags: MessageFlags.Ephemeral });
      }
      const info = fruitInfo(interaction.options.getString('fruta', true));
      const requestedValue = interaction.options.getNumber('valor', true);
      if (!info) return await interaction.reply({ content: 'Fruta não encontrada no catálogo.', flags: MessageFlags.Ephemeral });
      if (!Number.isFinite(requestedValue) || requestedValue < 0.01 || requestedValue > MAX_FRUIT_PRICE) return await interaction.reply({ content: `O preço precisa ficar entre R$ 0,01 e ${money(MAX_FRUIT_PRICE)}.`, flags: MessageFlags.Ephemeral });
      const value = Math.round(requestedValue * 100) / 100;
      if (info.fruit === 'Control' && value < 35) return await interaction.reply({ content: 'A Control precisa custar pelo menos R$ 35.', flags: MessageFlags.Ephemeral });
      const previousPrice = fruitPrice(info.fruit);
      data.prices[info.fruit] = value;
      recordPriceMovement({ fruit: info.fruit, previousPrice, newPrice: value, actorId: interaction.user.id });
      saveData();
      recordAudit(guild, 'price_updated', interaction.user.id, `${info.fruit}: ${previousPrice ? money(previousPrice) : 'sem preço'} → ${money(value)}.`, { meta: { fruit: info.fruit, previousPrice: previousPrice || null, value } });
      await log(guild, embed('💰 PREÇO ATUALIZADO', `${info.fruit}: **${money(value)}** definido por <@${interaction.user.id}>.`));
      await notifyPriceAlerts(guild, info.fruit, previousPrice, value);
      return await interaction.reply({ content: `✅ ${info.fruit} agora custa **${money(value)}**.`, flags: MessageFlags.Ephemeral });
    }

    if (command === 'chave-pix') {
      if (!member || !isSalesStaff(member)) {
        return await interaction.reply({ content: '⛔ Apenas a equipe pode gerar cobranças Pix.', flags: MessageFlags.Ephemeral });
      }
      const order = Object.values(data.orders).find(item => item.channelId === interaction.channelId && item.status === 'open' && item.type === 'trade');
      if (!order) return await interaction.reply({ content: 'Use /chave-pix dentro do ticket de um pedido aberto.', flags: MessageFlags.Ephemeral });
      if (order.assignedTo && order.assignedTo !== interaction.user.id && !isOrderManager(member)) {
        return await interaction.reply({ content: `Este pedido está sob responsabilidade de <@${order.assignedTo}>.`, flags: MessageFlags.Ephemeral });
      }
      if (!order.friendConfirmedAt) return await interaction.reply({ content: 'Primeiro confira a solicitação de amizade Roblox e clique em “Confirmar amizade”.', flags: MessageFlags.Ephemeral });
      if (order.pixIssuedAt) return await interaction.reply({ content: 'Já existe uma cobrança Pix emitida para este pedido. Confira a mensagem anterior para evitar pagamento duplicado.', flags: MessageFlags.Ephemeral });
      if (order.pixPaidAt) return await interaction.reply({ content: 'O pagamento deste pedido já foi conferido.', flags: MessageFlags.Ephemeral });
      if (!process.env.PIX_KEY || !String(process.env.PIX_HOLDER || '').trim() || !String(process.env.PIX_MERCHANT_CITY || '').trim()) return await interaction.reply({ content: 'Os dados Pix estão incompletos. Configure PIX_KEY, PIX_HOLDER e PIX_MERCHANT_CITY no .env do bot.', flags: MessageFlags.Ephemeral });
      const price = Number.isFinite(Number(order.price)) && Number(order.price) > 0
        ? Number(order.price)
        : fruitPrice(order.fruit);
      if (!price) return await interaction.reply({ content: `A fruta ${order.fruit} ainda está sem preço. Use /preco-definir primeiro.`, flags: MessageFlags.Ephemeral });
      if (!(Number(order.price) > 0)) {
        order.price = price;
        saveData();
      }
      const menu = new StringSelectMenuBuilder()
        .setCustomId(`pix:product:${order.id}`)
        .setPlaceholder('Selecione o produto deste pedido')
        .addOptions({ label: `${order.fruit} — ${money(price)}`, value: order.fruit, description: 'Gerar cobrança deste pedido' });
      return await interaction.reply({
        embeds: [embed('💳 DAWN STORE | GERAR PIX', `Pedido **${order.id}**\nProduto: **${order.fruit}**\nValor: **${money(price)}**\n\nSelecione para enviar os dados Pix ao cliente neste ticket.`)],
        components: [new ActionRowBuilder().addComponents(menu)],
        flags: MessageFlags.Ephemeral
      });
    }

    // PEDIDOS ABERTOS

    if (command === 'fechar-ticket') {
      const order = Object.values(data.orders).find(item =>
        item.guildId === guild.id &&
        item.channelId === interaction.channelId &&
        item.status === 'open' &&
        item.type === 'trade'
      );
      if (!order) {
        return await interaction.reply({
          content: '❌ Use /fechar-ticket dentro de um ticket de pedido aberto da DAWN STORE.',
          });
      }
      const result = await requestOrderClosure(guild, interaction.channel, member, interaction.user.id, order);
      return await interaction.reply({
        content: result.message,
      });
    }

    if (command === 'evidencia-ticket') {
      if (!member || (!isSalesStaff(member) && !isSupportStaff(member))) {
        return await interaction.reply({
          content: '⛔ Somente a STAFF autorizada pode exportar evidências de tickets.',
          flags: MessageFlags.Ephemeral
        });
      }
      if (!isTicketEvidenceEnabled()) {
        return await interaction.reply({
          content: '🔐 O registro criptografado não está ativo. Configure TICKET_EVIDENCE_KEY no .env e reinicie o bot.',
          flags: MessageFlags.Ephemeral
        });
      }

      const orderId = interaction.options.getString('pedido', true).trim();
      const order = data.orders?.[orderId] || data.supportTickets?.[orderId];
      if (!order || order.guildId !== guild.id || !['trade', 'support'].includes(order.type) ||
          (order.type === 'support' && !isSupportStaff(member)) || (order.type === 'trade' && !isSalesStaff(member))) {
        return await interaction.reply({
          content: '❌ Não encontrei esse pedido de venda neste servidor.',
          flags: MessageFlags.Ephemeral
        });
      }

      let evidence;
      try {
        evidence = readTicketEvidence(orderId);
      } catch (error) {
        console.error('Falha na verificação de evidências:', error.message);
        return await interaction.reply({
          content: '❌ A verificação falhou. O arquivo pode estar alterado, incompleto ou a chave pode não corresponder. Não vou exportar um registro sem validação.',
          flags: MessageFlags.Ephemeral
        });
      }
      if (!evidence.count) {
        return await interaction.reply({
          content: 'ℹ️ Ainda não há mensagens registradas para este pedido. O sistema só captura mensagens enviadas depois de ser ativado.',
          flags: MessageFlags.Ephemeral
        });
      }

      const transcript = buildTicketEvidenceTranscript(order, evidence);
      const fileBuffer = Buffer.from(transcript, 'utf8');
      if (fileBuffer.length > 7_500_000) {
        return await interaction.reply({
          content: '⚠️ O histórico é grande demais para um único arquivo. Peça a um administrador para exportar o registro em partes.',
          flags: MessageFlags.Ephemeral
        });
      }

      const attachment = new AttachmentBuilder(fileBuffer, {
        name: 'DAWN-EVIDENCIA-' + orderId + '.txt'
      });
      return await interaction.reply({
        content: '🔐 Evidência exportada. **Integridade verificada: OK.** Eventos registrados: **' +
          evidence.count + '**. Esta resposta é visível somente para você.',
        files: [attachment],
        flags: MessageFlags.Ephemeral
      });
    }

    if (command === 'pedidos') {
      if (!member || !isSalesStaff(member)) {
        return await interaction.reply({
          content: '⛔ Apenas a equipe autorizada pode consultar os pedidos.',
          flags: MessageFlags.Ephemeral
        });
      }

      const open = Object.values(data.orders)
        .filter(o => o.status === 'open')
        .slice(-15);

      const text = open.length
        ? open.map(o =>
            `• **${o.id}** | ${o.fruit} | <@${o.userId}> | ${o.channelId ? `<#${o.channelId}>` : 'criando ticket'}`
          ).join('\n')
        : 'Nenhum pedido aberto.';

      return await interaction.reply({
        embeds: [
          embed('🎫 PEDIDOS EM ABERTO', text)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

  } catch (error) {
    console.error('❌ Erro na interação:', error);

    const message = '❌ Ocorreu um erro. Confira as permissões do bot e o terminal.';

    if (interaction.deferred) {
      await interaction.editReply({ content: message }).catch(() => {});
    } else if (interaction.isRepliable() && !interaction.replied) {
      await interaction.reply({
        content: message,
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

function findTicketForEvidence(channelId) {
  const trade = Object.values(data.orders || {}).find(item => item.channelId === channelId && item.type === 'trade');
  if (trade) return trade;
  return getSupportTicketByChannel(data, channelId);
}

function ticketMessageSnapshot(message, order) {
  const author = message.author || null;
  return {
    authorId: author?.id || null,
    authorTag: author?.tag || author?.username || 'Autor indisponível',
    authorType: author?.id === order.userId ? 'CLIENTE' : author?.bot ? 'BOT' : 'STAFF/OUTRO',
    isBot: Boolean(author?.bot),
    content: typeof message.content === 'string' ? message.content : '',
    createdAt: message.createdAt?.toISOString?.() || null,
    editedAt: message.editedAt?.toISOString?.() || null,
    attachments: [...(message.attachments?.values?.() || [])].map(file => ({
      name: file.name || 'arquivo',
      url: file.url || null,
      contentType: file.contentType || null,
      size: Number(file.size) || 0
    })),
    embeds: [...(message.embeds || [])].map(item => ({
      title: item.title || null,
      description: item.description || null,
      url: item.url || null,
      fields: (item.fields || []).map(field => ({
        name: field.name || '',
        value: field.value || ''
      }))
    }))
  };
}

function recordTicketEvidenceSafely(order, message, event, payload, timestamp) {
  if (!order || !isTicketEvidenceEnabled()) return;
  try {
    appendTicketEvidence({
      orderId: order.id,
      channelId: order.channelId,
      messageId: message?.id || '',
      event,
      timestamp: timestamp || new Date().toISOString(),
      payload
    });
  } catch (error) {
    console.error(`Falha ao registrar evidência do pedido ${order.id}:`, error.message);
  }
}

function appendEvidenceSnapshot(lines, label, snapshot) {
  if (!snapshot) {
    lines.push(label + ': versão anterior não estava disponível no cache do Discord.');
    return;
  }
  lines.push(label + ': ' + (snapshot.authorType || 'AUTOR') + ' — ' +
    (snapshot.authorTag || 'Autor indisponível') +
    (snapshot.authorId ? ' (' + snapshot.authorId + ')' : ''));
  lines.push(snapshot.content ? snapshot.content : '[mensagem sem texto]');
  for (const file of snapshot.attachments || []) {
    lines.push('[ANEXO] ' + file.name + ' | ' + (file.contentType || 'tipo desconhecido') +
      ' | ' + (file.size || 0) + ' bytes | ' + (file.url || 'URL indisponível'));
  }
  for (const item of snapshot.embeds || []) {
    lines.push('[EMBED] ' + (item.title || '') +
      (item.description ? '\n' + item.description : '') +
      (item.url ? '\\n' + item.url : ''));
    for (const field of item.fields || []) {
      lines.push((field.name || 'Campo') + ': ' + (field.value || ''));
    }
  }
}

function buildTicketEvidenceTranscript(order, evidence) {
  const customer = order.username || order.userId || 'Cliente desconhecido';
  const items = order.type === 'support'
    ? (order.title || 'Dúvida de suporte')
    : (order.items?.length ? order.items.map(item => item.fruit).join(' + ') : order.fruit);
  const lines = [
    'DAWN STORE — REGISTRO DE SEGURANÇA DO TICKET',
    'Pedido: ' + order.id,
    'Cliente: ' + customer + ' (ID ' + order.userId + ')',
    'Produto(s): ' + items,
    'Status atual: ' + order.status,
    'Eventos registrados: ' + evidence.count,
    'Verificação criptográfica: ' + evidence.integrity,
    'Hash encadeado final (HMAC-SHA-256): ' + evidence.finalHash,
    '',
    'Este arquivo foi descriptografado pelo bot após validar as assinaturas e a sequência dos registros.',
    'Mensagens editadas preservam a captura original e a versão posterior, quando disponível.',
    'A exclusão de uma mensagem é registrada como evento observado; o Discord não informa ao bot quem executou a exclusão.',
    'Anexos são registrados com nome, tipo, tamanho e URL; o conteúdo binário do arquivo não é copiado.',
    'O registro não é uma certificação jurídica nem prova identidade civil fora da conta Discord.',
    '',
    '================ CONVERSA ================'
  ];

  for (const entry of evidence.events) {
    const time = new Date(entry.timestamp).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo'
    });
    lines.push('');
    lines.push('[' + time + '] #' + entry.sequence + ' | ' + entry.event.toUpperCase() +
      ' | mensagem ' + (entry.messageId || 'sem ID'));

    const payload = entry.payload || {};
    if (entry.event === 'message') {
      appendEvidenceSnapshot(lines, 'MENSAGEM', payload);
    } else if (entry.event === 'message_edited') {
      lines.push('A mensagem foi editada. O registro original permanece salvo.');
      appendEvidenceSnapshot(lines, 'ANTES DA EDIÇÃO', payload.before);
      appendEvidenceSnapshot(lines, 'DEPOIS DA EDIÇÃO', payload.after);
    } else if (entry.event === 'message_deleted' || entry.event === 'message_bulk_deleted') {
      lines.push('EXCLUSÃO OBSERVADA. O bot não atribui a ação a uma pessoa, pois o evento do Discord não identifica quem removeu a mensagem.');
      appendEvidenceSnapshot(lines, 'DADOS DISPONÍVEIS DA MENSAGEM', payload);
    } else {
      lines.push(JSON.stringify(payload, null, 2));
    }
  }

  lines.push('');
  lines.push('================ FIM DO REGISTRO ================');
  lines.push('Hash final: ' + evidence.finalHash);
  return lines.join('\n');
}

// Registra mensagens de tickets de venda antes das métricas de primeira resposta.
// O conteúdo fica criptografado no disco; a exportação é restrita à equipe.
client.on(Events.MessageCreate, async message => {
  try {
    if (!message.guild) return;

    const order = findTicketForEvidence(message.channelId);
    if (order) {
      recordTicketEvidenceSafely(
        order,
        message,
        'message',
        ticketMessageSnapshot(message, order),
        message.createdAt?.toISOString?.() || new Date().toISOString()
      );
    }

    if (message.author.bot) return;
    if (await storeApplicationResponseMessage(message)) return;
    if (!order || order.type !== 'trade' || order.status !== 'open' || order.firstResponseAt) return;

    const member = message.member || await message.guild.members.fetch(message.author.id).catch(() => null);
    if (!member || !isSalesStaff(member)) return;
    if (order.assignedTo && order.assignedTo !== message.author.id && !isOrderManager(member)) return;

    const now = new Date();
    const responseMs = Math.max(0, now.getTime() - (Date.parse(order.createdAt) || now.getTime()));
    order.firstResponseAt = now.toISOString();
    order.firstResponseBy = message.author.id;
    if (!order.assignedTo) {
      order.assignedTo = message.author.id;
      order.claimedAt = order.firstResponseAt;
    }
    saveData();
    recordAudit(message.guild, 'ticket_first_response', message.author.id, `Primeira resposta ao pedido ${order.id}.`, {
      orderId: order.id, targetId: order.userId, meta: { responseMs, fruit: order.fruit }
    });
    const original = order.messageId ? await message.channel.messages.fetch(order.messageId).catch(() => null) : null;
    if (original) await original.edit({ embeds: [buildOrderEmbed(order)] }).catch(() => {});
    await refreshQueueDisplays(message.guild);
  } catch (error) {
    console.error('Falha ao registrar mensagem ou primeira resposta do ticket:', error);
  }
});

// Preserva o estado anterior e o novo conteúdo quando alguém edita uma mensagem.
client.on(Events.MessageUpdate, async (oldMessage, newMessage) => {
  try {
    const message = newMessage.partial ? await newMessage.fetch().catch(() => null) : newMessage;
    if (!message?.guild) return;
    const order = findTicketForEvidence(message.channelId);
    if (!order || !isTicketEvidenceEnabled()) return;

    const after = ticketMessageSnapshot(message, order);
    const before = oldMessage.partial ? null : ticketMessageSnapshot(oldMessage, order);
    if (before &&
        before.content === after.content &&
        JSON.stringify(before.attachments) === JSON.stringify(after.attachments) &&
        JSON.stringify(before.embeds) === JSON.stringify(after.embeds)) return;

    recordTicketEvidenceSafely(order, message, 'message_edited', {
      authorId: after.authorId,
      authorTag: after.authorTag,
      authorType: after.authorType,
      before,
      after,
      note: 'O registro original da mensagem permanece preservado.'
    });
  } catch (error) {
    console.error('Falha ao registrar edição de mensagem do ticket:', error.message);
  }
});

// Registra que uma mensagem foi removida. O evento do Discord não informa
// com segurança quem executou a remoção; por isso o bot não atribui autoria.
client.on(Events.MessageDelete, message => {
  try {
    if (!message.guild) return;
    const order = findTicketForEvidence(message.channelId);
    if (!order || !isTicketEvidenceEnabled()) return;
    const snapshot = ticketMessageSnapshot(message, order);
    recordTicketEvidenceSafely(order, message, 'message_deleted', {
      ...snapshot,
      contentAvailableAtDeletion: !message.partial,
      note: 'Remoção observada pelo bot. O Discord não informa neste evento quem executou a exclusão; a mensagem original permanece no registro, se já havia sido capturada.'
    });
  } catch (error) {
    console.error('Falha ao registrar exclusão de mensagem do ticket:', error.message);
  }
});

// Também registra exclusões em massa, preservando uma entrada por mensagem.
client.on(Events.MessageBulkDelete, (messages, channel) => {
  try {
    const channelId = channel?.id || messages.first()?.channelId;
    const order = findTicketForEvidence(channelId);
    if (!order || !isTicketEvidenceEnabled()) return;
    for (const message of messages.values()) {
      const snapshot = ticketMessageSnapshot(message, order);
      recordTicketEvidenceSafely(order, message, 'message_bulk_deleted', {
        ...snapshot,
        contentAvailableAtDeletion: !message.partial,
        note: 'Mensagem removida em exclusão em massa. O Discord não informa neste evento quem executou a exclusão.'
      });
    }
  } catch (error) {
    console.error('Falha ao registrar exclusão em massa do ticket:', error.message);
  }
});

// Recupera sorteios vencidos depois de reinícios e verifica novos vencimentos.
client.once(Events.ClientReady, bot => {
  processDueGiveaways(bot).catch(error => console.error('Falha ao recuperar sorteios vencidos:', error));
  const timer = setInterval(() => processDueGiveaways(bot).catch(error => console.error('Falha ao encerrar sorteios:', error)), GIVEAWAY_CHECK_INTERVAL_MS);
  timer.unref?.();
  processDueTicketClosures(bot).catch(error => console.error('Falha ao recuperar exclusões de tickets:', error));
  const ticketTimer = setInterval(() => processDueTicketClosures(bot).catch(error => console.error('Falha ao excluir tickets encerrados:', error)), 5_000);
  ticketTimer.unref?.();
});

// =========================================================
// CONEXÃO
// =========================================================

client.login(DISCORD_TOKEN).catch(error => {
  console.error('❌ Falha ao conectar o bot:', error.message);
});