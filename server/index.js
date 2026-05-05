const express = require('express');
const http = require('http');
const cors = require('cors');
const dotenv = require('dotenv');
const WebSocket = require('ws');
const {
  initDb,
  getConfig,
  getAllConfigs,
  upsertConfig,
  getVersions,
  getVersion,
  rollbackConfig,
} = require('./store/configStore');

dotenv.config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());

const subscriptions = new Map();

function topicKey(service, env) {
  return `${service}::${env}`;
}

function broadcast(service, env, payload) {
  const topic = topicKey(service, env);
  const clients = subscriptions.get(topic);
  const adminClients = subscriptions.get('admin::dashboard');
  
  const message = JSON.stringify(payload);

  if (clients) {
    for (const ws of clients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    }
  }

  if (adminClients) {
    for (const ws of adminClients) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    }
  }
}

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/config', async (req, res) => {
  try {
    const { service, env } = req.query;

    if (!service || !env) {
      return res.status(400).json({
        error: 'service and env are required',
      });
    }

    const result = await getConfig(service, env);

    return res.json({
      service,
      env,
      source: result.source,
      config: result.config,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/configs/all', async (req, res) => {
  try {
    const configs = await getAllConfigs();
    return res.json(configs);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/config', async (req, res) => {
  try {
    const { service, env, key, value, updatedBy } = req.body;

    if (!service || !env || !key || value === undefined) {
      return res.status(400).json({
        error: 'service, env, key, and value are required',
      });
    }

    const row = await upsertConfig({
      service,
      env,
      key,
      value,
      updatedBy: updatedBy || 'admin',
    });

    broadcast(service, env, {
      event: 'CONFIG_UPDATED',
      service,
      env,
      key,
      value: row.value,
      version: row.version,
      updated_at: row.updated_at,
    });

    return res.status(201).json({
      message: 'Config saved successfully',
      record: row,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/config/versions', async (req, res) => {
  try {
    const { service, env, key } = req.query;

    if (!service || !env || !key) {
      return res.status(400).json({
        error: 'service, env, and key are required',
      });
    }

    const versions = await getVersions(service, env, key);

    return res.json({
      service,
      env,
      key,
      versions,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/config/diff', async (req, res) => {
  try {
    const { service, env, key, v1, v2 } = req.query;

    if (!service || !env || !key || !v1 || !v2) {
      return res.status(400).json({
        error: 'service, env, key, v1, and v2 are required',
      });
    }

    const row1 = await getVersion(service, env, key, v1);
    const row2 = await getVersion(service, env, key, v2);

    if (!row1 || !row2) {
      return res.status(404).json({ error: 'One or both versions not found' });
    }

    return res.json({
      service,
      env,
      key,
      v1: { version: row1.version, value: row1.value },
      v2: { version: row2.version, value: row2.value },
      changed: row1.value !== row2.value
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/config/rollback', async (req, res) => {
  try {
    const { service, env, key, version, updatedBy } = req.body;

    if (!service || !env || !key || version === undefined) {
      return res.status(400).json({
        error: 'service, env, key, and version are required',
      });
    }

    const row = await rollbackConfig({
      service,
      env,
      key,
      version,
      updatedBy: updatedBy || 'admin',
    });

    if (!row) {
      return res.status(404).json({
        error: 'Target version not found',
      });
    }

    broadcast(service, env, {
      event: 'CONFIG_ROLLED_BACK',
      service,
      env,
      key,
      value: row.value,
      version: row.version,
      updated_at: row.updated_at,
    });

    return res.json({
      message: 'Rollback successful',
      record: row,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://\${req.headers.host}`);
  const service = url.searchParams.get('service');
  const env = url.searchParams.get('env');

  if (!service || !env) {
    ws.send(JSON.stringify({
      event: 'ERROR',
      message: 'service and env query params are required',
    }));
    ws.close();
    return;
  }

  const topic = topicKey(service, env);

  if (!subscriptions.has(topic)) {
    subscriptions.set(topic, new Set());
  }

  subscriptions.get(topic).add(ws);

  ws.send(JSON.stringify({
    event: 'CONNECTED',
    message: `Subscribed to ${service}.${env}`,
  }));

  console.log(`WebSocket client subscribed to ${topic}`);

  ws.on('close', () => {
    const set = subscriptions.get(topic);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        subscriptions.delete(topic);
      }
    }
    console.log(`WebSocket client disconnected from ${topic}`);
  });
});

const PORT = process.env.PORT || 3000;

initDb().then(() => {
  server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}).catch(err => {
  console.error("Failed to initialize database:", err);
  process.exit(1);
});
