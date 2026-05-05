const sqlite3 = require("sqlite3");
const { open } = require("sqlite");
const path = require("path");

const cache = new Map();
let db;

async function initDb() {
  const dbPath =
    process.env.DB_PATH || path.join(__dirname, "..", "..", "configs.db");
  db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS configs (
      config_id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_name VARCHAR(100) NOT NULL,
      environment VARCHAR(20) NOT NULL,
      key VARCHAR(200) NOT NULL,
      value TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      is_active BOOLEAN DEFAULT TRUE,
      updated_by VARCHAR(100),
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_active_config 
    ON configs (service_name, environment, key) WHERE is_active = 1;

    CREATE INDEX IF NOT EXISTS idx_fetch_config 
    ON configs (service_name, environment);
  `);
}

function nowIso() {
  return new Date().toISOString();
}

function normalizeValue(value) {
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function envKey(service, env) {
  return `${service}::${env}`;
}

async function getActiveRow(service, env, key) {
  return await db.get(
    `SELECT * FROM configs 
     WHERE service_name = ? AND environment = ? AND key = ? AND is_active = 1
     ORDER BY version DESC LIMIT 1`,
    [service, env, key],
  );
}

function invalidateCache(service, env) {
  cache.delete(envKey(service, env));
}

async function buildConfigObject(service, env) {
  const activeRows = await db.all(
    `SELECT key, value FROM configs 
     WHERE service_name = ? AND environment = ? AND is_active = 1`,
    [service, env],
  );

  const config = {};
  for (const row of activeRows) {
    config[row.key] = row.value;
  }
  return config;
}

async function getConfig(service, env) {
  const key = envKey(service, env);

  if (cache.has(key)) {
    const cachedItem = cache.get(key);
    // Check if TTL has expired
    if (Date.now() < cachedItem.expiresAt) {
      return {
        source: "cache",
        config: cachedItem.data,
      };
    } else {
      // Cache expired, remove it
      cache.delete(key);
    }
  }

  const config = await buildConfigObject(service, env);

  // Set cache with 60 seconds TTL (configurable via .env)
  const ttlSeconds = parseInt(process.env.CACHE_TTL || "60", 10);
  cache.set(key, {
    data: config,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });

  return {
    source: "db",
    config,
  };
}

async function upsertConfig({
  service,
  env,
  key,
  value,
  updatedBy = "system",
}) {
  const current = await getActiveRow(service, env, key);
  const version = current ? current.version + 1 : 1;

  if (current) {
    await db.run(`UPDATE configs SET is_active = 0 WHERE config_id = ?`, [
      current.config_id,
    ]);
  }

  const normalizedValue = normalizeValue(value);
  const timestamp = nowIso();

  const result = await db.run(
    `INSERT INTO configs (service_name, environment, key, value, version, is_active, updated_by, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    [service, env, key, normalizedValue, version, updatedBy, timestamp],
  );

  invalidateCache(service, env);

  return await db.get(`SELECT * FROM configs WHERE config_id = ?`, [
    result.lastID,
  ]);
}

async function getVersions(service, env, key) {
  return await db.all(
    `SELECT * FROM configs 
     WHERE service_name = ? AND environment = ? AND key = ? 
     ORDER BY version DESC`,
    [service, env, key],
  );
}

async function getVersion(service, env, key, version) {
  return await db.get(
    `SELECT * FROM configs 
     WHERE service_name = ? AND environment = ? AND key = ? AND version = ?`,
    [service, env, key, Number(version)],
  );
}

async function rollbackConfig({
  service,
  env,
  key,
  version,
  updatedBy = "system",
}) {
  const target = await getVersion(service, env, key, version);

  if (!target) {
    return null;
  }

  return await upsertConfig({
    service,
    env,
    key,
    value: target.value,
    updatedBy,
  });
}

async function getAllConfigs() {
  return await db.all(
    `SELECT * FROM configs 
     WHERE is_active = 1
     ORDER BY service_name, environment, key`
  );
}

module.exports = {
  initDb,
  getConfig,
  getAllConfigs,
  upsertConfig,
  getVersions,
  getVersion,
  rollbackConfig,
  invalidateCache,
};
