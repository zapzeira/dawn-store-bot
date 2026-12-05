// db.js: persistência do DAWN STORE BOT
// Lê, valida, migra e grava o store-data.json.
// Nunca sobrescreve o arquivo principal com dados inválidos,
// sempre copia antes de alterar e grava por arquivo temporário + renomeação.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.env.DAWN_DATA_DIR || __dirname;
const DATA_FILE = path.join(ROOT, 'store-data.json');
const TMP_FILE = `${DATA_FILE}.tmp`;
const BACKUP_DIR = path.join(ROOT, 'backups');

const SCHEMA_VERSION = 6;
const ACCOUNTS = ['Conta 1', 'Conta 2'];
const OBJECT_KEYS = ['inventories', 'prices', 'orders', 'watchers', 'settings', 'formSessions', 'supportTickets'];
const ARRAY_KEYS = [
  'reports',
  'staffHistory',
  'ratings',
  'auditLogs',
  'giveaways',
  'communityEvents',
  'suggestions',
  'applications'
];

class DbError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DbError';
  }
}

const isPlainObject = value =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const isCount = value => Number.isInteger(value) && value >= 0;

const stamp = () =>
  `${new Date().toISOString().replace(/[:.]/g, '-')}-${Math.random().toString(36).slice(2, 6)}`;

function defaultDb() {
  return {
    schemaVersion: SCHEMA_VERSION,
    inventories: Object.fromEntries(ACCOUNTS.map(account => [account, {}])),
    prices: {},
    orders: {},
    watchers: {},
    reports: [],
    staffHistory: [],
    ratings: [],
    auditLogs: [],
    giveaways: [],
    communityEvents: [],
    suggestions: [],
    applications: [],
    formSessions: {},
    supportTickets: {},
    settings: {
      staffLogChannelId: null,
      logChannelId: null,
      deliveryChannelId: null,
      queueStartHour: 13,
      queueEndHour: 18,
      queueTimeZone: 'America/Sao_Paulo',
      performanceChannelId: null,
      communityChannelId: null,
      newStockChannelId: null,
      themeMode: 'auto',
      applicationResultsChannelId: null,
      doubtsChannelId: null,
      supportPanelMessageId: null,
      supportGeneralRequests: [],
      supportSlaMinutes: 60
    }
  };
}

// ---------- validação e migração ----------

function migrate(raw) {
  if (!isPlainObject(raw)) {
    throw new DbError('store-data.json não é um objeto JSON. Nada foi alterado.');
  }

  if (
    raw.schemaVersion !== undefined &&
    (!Number.isInteger(raw.schemaVersion) || raw.schemaVersion > SCHEMA_VERSION)
  ) {
    throw new DbError(
      `schemaVersion ${raw.schemaVersion} não é suportado por esta versão do bot. Nada foi alterado.`
    );
  }

  const defaults = defaultDb();
  const db = { ...raw };
  const changes = [];
  const warnings = [];

  for (const key of OBJECT_KEYS) {
    if (db[key] === undefined) {
      db[key] = defaults[key];
      changes.push(`adicionado: ${key}`);
    } else if (!isPlainObject(db[key])) {
      throw new DbError(`"${key}" deveria ser um objeto. Nada foi alterado.`);
    }
  }

  for (const key of ARRAY_KEYS) {
    if (db[key] === undefined) {
      db[key] = [];
      changes.push(`adicionado: ${key}`);
    } else if (!Array.isArray(db[key])) {
      throw new DbError(`"${key}" deveria ser uma lista. Nada foi alterado.`);
    }
  }

  db.inventories = { ...db.inventories };

  // Conta 3 foi descontinuada. Não apagamos estoque inesperado silenciosamente.
  if (db.inventories['Conta 3'] !== undefined) {
    const conta3 = db.inventories['Conta 3'];

    if (!isPlainObject(conta3)) {
      throw new DbError('O estoque da Conta 3 está inválido. Nada foi alterado.');
    }

    const hasStock = Object.values(conta3).some(value => Number(value) > 0);
    const hasOpenOrder = Object.values(db.orders).some(order =>
      order &&
      order.account === 'Conta 3' &&
      !['completed', 'cancelled'].includes(order.status)
    );

    if (hasStock || hasOpenOrder) {
      throw new DbError(
        'A Conta 3 ainda possui estoque ou pedidos abertos. Transfira/resolva esses dados antes de removê-la.'
      );
    }

    delete db.inventories['Conta 3'];
    changes.push('removida: Conta 3 vazia');
  }

  for (const account of ACCOUNTS) {
    if (db.inventories[account] === undefined) {
      db.inventories[account] = {};
      changes.push(`adicionada: ${account}`);
    }

    if (!isPlainObject(db.inventories[account])) {
      throw new DbError(`O estoque de ${account} está inválido. Nada foi alterado.`);
    }

    for (const [fruit, quantity] of Object.entries(db.inventories[account])) {
      if (!isCount(quantity)) {
        throw new DbError(
          `Quantidade inválida para ${fruit} em ${account}. Nada foi alterado.`
        );
      }
    }
  }

  // Ajuste confirmado pelo dono da loja.
  if (db.inventories['Conta 1'].Shadow === 1) {
    db.inventories['Conta 1'].Shadow = 2;
    changes.push('Shadow da Conta 1 ajustada para 2');
  }

  const settingDefaults = defaults.settings;

  for (const [key, value] of Object.entries(settingDefaults)) {
    if (db.settings[key] === undefined) {
      db.settings[key] = value;
      changes.push(`configuração adicionada: ${key}`);
    }
  }

  if (!Number.isInteger(db.settings.queueStartHour) ||
      db.settings.queueStartHour < 0 ||
      db.settings.queueStartHour > 23) {
    db.settings.queueStartHour = 13;
    changes.push('horário inicial da fila corrigido');
  }

  if (!Number.isInteger(db.settings.queueEndHour) ||
      db.settings.queueEndHour < 0 ||
      db.settings.queueEndHour > 23) {
    db.settings.queueEndHour = 18;
    changes.push('horário final da fila corrigido');
  }

  db.schemaVersion = SCHEMA_VERSION;

  return { db, changes, warnings };
}

// ---------- leitura e gravação ----------

function ensureDirectories() {
  fs.mkdirSync(ROOT, { recursive: true });
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

function readRaw() {
  if (!fs.existsSync(DATA_FILE)) {
    return defaultDb();
  }

  let content;

  try {
    content = fs.readFileSync(DATA_FILE, 'utf8');
  } catch (error) {
    throw new DbError(`Não foi possível ler store-data.json: ${error.message}`);
  }

  try {
    return JSON.parse(content);
  } catch {
    throw new DbError('store-data.json contém JSON inválido. Nada foi alterado.');
  }
}

function createBackup() {
  if (!fs.existsSync(DATA_FILE)) return null;

  ensureDirectories();

  const backupFile = path.join(BACKUP_DIR, `store-data-${stamp()}.json`);
  fs.copyFileSync(DATA_FILE, backupFile);

  return backupFile;
}

function writeAtomic(db) {
  ensureDirectories();

  const serialized = JSON.stringify(db, null, 2);
  const fd = fs.openSync(TMP_FILE, 'w');

  try {
    fs.writeFileSync(fd, serialized, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }

  fs.renameSync(TMP_FILE, DATA_FILE);
}

function loadDb() {
  ensureDirectories();

  const raw = readRaw();
  const { db, changes, warnings } = migrate(raw);

  if (changes.length > 0 || !fs.existsSync(DATA_FILE)) {
    createBackup();
    writeAtomic(db);

    console.log('🌅 DAWN STORE | Banco atualizado:');
    for (const change of changes) console.log(` • ${change}`);
  }

  for (const warning of warnings) {
    console.warn(`⚠️ ${warning}`);
  }

  return db;
}

function saveDb(db) {
  if (!isPlainObject(db)) {
    throw new DbError('Tentativa de salvar banco inválido.');
  }

  const { db: validated } = migrate(db);

  createBackup();
  writeAtomic(validated);

  return validated;
}

// ---------- funções auxiliares ----------

function getLogChannelId(db) {
  return db.settings?.logChannelId || null;
}

function setLogChannelId(db, channelId) {
  if (!isPlainObject(db.settings)) {
    db.settings = defaultDb().settings;
  }

  db.settings.logChannelId = channelId || null;
  return db;
}

module.exports = {
  DbError,
  defaultDb,
  migrate,
  loadDb,
  saveDb,
  getLogChannelId,
  setLogChannelId,
  DATA_FILE,
  BACKUP_DIR,
  SCHEMA_VERSION
};