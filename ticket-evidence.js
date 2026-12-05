'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual
} = require('node:crypto');
const { DATA_FILE } = require('./db');

const EVIDENCE_FILE = path.join(path.dirname(DATA_FILE), 'ticket-evidence.jsonl');
const RAW_KEY = String(process.env.TICKET_EVIDENCE_KEY || '').trim();

function getKey() {
  if (!RAW_KEY) return null;
  if (!/^[a-fA-F0-9]{64}$/.test(RAW_KEY)) {
    throw new Error('TICKET_EVIDENCE_KEY inválida. Ela precisa ter exatamente 64 caracteres hexadecimais.');
  }
  return Buffer.from(RAW_KEY, 'hex');
}

function isTicketEvidenceEnabled() {
  try {
    return Boolean(getKey());
  } catch {
    return false;
  }
}

let loaded = false;
let loadedFileSize = 0;
let entriesByOrder = new Map();
let lastByOrder = new Map();

function coreOf(entry) {
  return {
    version: entry.version,
    orderId: entry.orderId,
    channelId: entry.channelId,
    messageId: entry.messageId,
    sequence: entry.sequence,
    event: entry.event,
    timestamp: entry.timestamp,
    previousHash: entry.previousHash,
    iv: entry.iv,
    authTag: entry.authTag,
    ciphertext: entry.ciphertext
  };
}

function macFor(core, key) {
  return createHmac('sha256', key)
    .update(JSON.stringify(core), 'utf8')
    .digest();
}

function decryptPayload(entry, key) {
  const decipher = createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(entry.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(entry.authTag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(entry.ciphertext, 'base64')),
    decipher.final()
  ]);
  return JSON.parse(plaintext.toString('utf8'));
}

function ensureLoaded() {
  const key = getKey();
  if (!key) {
    throw new Error('Registro de evidências desativado. Configure TICKET_EVIDENCE_KEY no .env.');
  }
  if (loaded) {
    const currentSize = fs.existsSync(EVIDENCE_FILE) ? fs.statSync(EVIDENCE_FILE).size : 0;
    if (currentSize === loadedFileSize) return key;
    loaded = false;
  }

  fs.mkdirSync(path.dirname(EVIDENCE_FILE), { recursive: true });
  entriesByOrder = new Map();
  lastByOrder = new Map();

  if (fs.existsSync(EVIDENCE_FILE)) {
    const content = fs.readFileSync(EVIDENCE_FILE, 'utf8');
    const lines = content.split('\n');

    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (!line.trim()) continue;

      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        throw new Error('Arquivo de evidências inválido na linha ' + (index + 1) + '. O registro foi preservado e novas gravações foram bloqueadas.');
      }

      if (!entry || typeof entry.orderId !== 'string' || !Number.isInteger(entry.sequence) ||
          typeof entry.hash !== 'string' || !/^[a-f0-9]{64}$/i.test(entry.hash)) {
        throw new Error('Estrutura inválida no arquivo de evidências, linha ' + (index + 1) + '.');
      }

      const previous = lastByOrder.get(entry.orderId) || { sequence: 0, hash: null };
      if (entry.sequence !== previous.sequence + 1 || entry.previousHash !== previous.hash) {
        throw new Error('Quebra na sequência de integridade do pedido ' + entry.orderId + ', linha ' + (index + 1) + '.');
      }

      const expected = macFor(coreOf(entry), key);
      const actual = Buffer.from(entry.hash, 'hex');
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        throw new Error('Assinatura inválida no registro do pedido ' + entry.orderId + ', linha ' + (index + 1) + '.');
      }

      let payload;
      try {
        payload = decryptPayload(entry, key);
      } catch {
        throw new Error('Não foi possível descriptografar o registro do pedido ' + entry.orderId + ', linha ' + (index + 1) + '. Verifique a chave e a integridade do arquivo.');
      }

      if (!entriesByOrder.has(entry.orderId)) entriesByOrder.set(entry.orderId, []);
      entriesByOrder.get(entry.orderId).push({
        sequence: entry.sequence,
        event: entry.event,
        timestamp: entry.timestamp,
        messageId: entry.messageId,
        payload
      });
      lastByOrder.set(entry.orderId, { sequence: entry.sequence, hash: entry.hash });
    }
  }

  loadedFileSize = fs.existsSync(EVIDENCE_FILE) ? fs.statSync(EVIDENCE_FILE).size : 0;
  loaded = true;
  return key;
}

function appendTicketEvidence({ orderId, channelId, messageId, event, timestamp, payload }) {
  const key = ensureLoaded();
  const id = String(orderId || '').trim();
  if (!id) throw new Error('Pedido sem identificador; evidência não registrada.');

  const previous = lastByOrder.get(id) || { sequence: 0, hash: null };
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(Buffer.from(JSON.stringify(payload || {}), 'utf8')),
    cipher.final()
  ]);

  const core = {
    version: 1,
    orderId: id,
    channelId: String(channelId || ''),
    messageId: String(messageId || ''),
    sequence: previous.sequence + 1,
    event: String(event || 'message'),
    timestamp: timestamp || new Date().toISOString(),
    previousHash: previous.hash,
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
    ciphertext: encrypted.toString('base64')
  };
  const hash = macFor(core, key).toString('hex');
  const entry = { ...core, hash };

  const fd = fs.openSync(EVIDENCE_FILE, 'a', 0o600);
  try {
    fs.writeSync(fd, JSON.stringify(entry) + '\n', null, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.chmodSync(EVIDENCE_FILE, 0o600);
  } catch {
    // Alguns sistemas de arquivos não oferecem suporte a chmod.
  }

  if (!entriesByOrder.has(id)) entriesByOrder.set(id, []);
  entriesByOrder.get(id).push({
    sequence: core.sequence,
    event: core.event,
    timestamp: core.timestamp,
    messageId: core.messageId,
    payload: payload || {}
  });
  lastByOrder.set(id, { sequence: core.sequence, hash });
  loadedFileSize = fs.statSync(EVIDENCE_FILE).size;
  return { sequence: core.sequence, hash };
}

function readTicketEvidence(orderId) {
  // Releitura obrigatória na exportação: valida novamente o arquivo em disco,
  // inclusive alterações ocorridas depois que o bot iniciou.
  loaded = false;
  entriesByOrder = new Map();
  lastByOrder = new Map();
  ensureLoaded();
  const id = String(orderId || '').trim();
  const entries = entriesByOrder.get(id) || [];
  const last = lastByOrder.get(id) || { sequence: 0, hash: null };

  return {
    orderId: id,
    events: entries.map(item => ({ ...item, payload: structuredClone(item.payload) })),
    count: entries.length,
    finalHash: last.hash,
    integrity: 'OK'
  };
}

module.exports = {
  isTicketEvidenceEnabled,
  appendTicketEvidence,
  readTicketEvidence,
  EVIDENCE_FILE
};
