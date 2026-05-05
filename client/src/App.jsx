import React, { useState, useEffect, useRef } from 'react';
import { Activity, Clock, Edit2, RotateCcw, Plus, X, Server, Moon, Sun } from 'lucide-react';
import './index.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const WS_BASE  = import.meta.env.VITE_WS_URL  || 'ws://localhost:3000';

function App() {
  const [theme, setTheme]                   = useState('light');
  const [configs, setConfigs]               = useState([]);
  const [notifications, setNotifications]   = useState([]);
  const [wsStatus, setWsStatus]             = useState('connecting');
  const [isEditModalOpen, setIsEditModalOpen]     = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [currentEdit, setCurrentEdit]       = useState(null);
  const [versionHistory, setVersionHistory] = useState([]);
  const [historyKey, setHistoryKey]         = useState(null);

  const [formService, setFormService] = useState('');
  const [formEnv, setFormEnv]         = useState('prod');
  const [formKey, setFormKey]         = useState('');
  const [formValue, setFormValue]     = useState('');

  const wsRef          = useRef(null);
  const reconnectTimer = useRef(null);
  const pollTimer      = useRef(null);
  const destroyed      = useRef(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    fetchConfigs();
    connectWebSocket();
    return () => {
      destroyed.current = true;
      wsRef.current?.close();
      clearTimeout(reconnectTimer.current);
      clearInterval(pollTimer.current);
    };
  }, []);

  // ── Fetch ─────────────────────────────────────
  const fetchConfigs = async () => {
    try {
      const res = await fetch(`${API_BASE}/configs/all`);
      const data = await res.json();
      setConfigs(data);
    } catch (err) {
      console.warn('fetchConfigs:', err.message);
    }
  };

  // ── WebSocket with safe reconnect ─────────────
  const startPolling = () => {
    if (pollTimer.current) return;
    setWsStatus('polling');
    pollTimer.current = setInterval(fetchConfigs, 5000);
  };

  const stopPolling = () => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  };

  const connectWebSocket = () => {
    if (destroyed.current) return;

    try {
      const ws = new WebSocket(`${WS_BASE}/?service=admin&env=dashboard`);

      ws.onopen = () => {
        setWsStatus('connected');
        stopPolling();
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'CONFIG_UPDATED' || data.event === 'CONFIG_ROLLED_BACK') {
            setNotifications(prev => [data, ...prev].slice(0, 15));
            fetchConfigs();
            setHistoryKey(prev => {
              if (prev && prev.service === data.service && prev.env === data.env && prev.key === data.key) {
                fetchVersions(data.service, data.env, data.key);
              }
              return prev;
            });
          }
        } catch (_) {}
      };

      ws.onclose = () => {
        if (destroyed.current) return;
        startPolling();
        reconnectTimer.current = setTimeout(() => {
          stopPolling();
          connectWebSocket();
        }, 8000);
      };

      // Don't call ws.close() here — let onclose handle reconnect
      ws.onerror = () => {};

      wsRef.current = ws;
    } catch (_) {
      startPolling();
    }
  };

  // ── Config CRUD ───────────────────────────────
  const handleSaveConfig = async (e) => {
    e.preventDefault();
    try {
      await fetch(`${API_BASE}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: formService,
          env: formEnv,
          key: formKey,
          value: formValue,
          updatedBy: 'admin_dashboard'
        })
      });
      setIsEditModalOpen(false);
      fetchConfigs();
    } catch (err) {
      console.error("Save failed", err);
    }
  };

  const openEditModal = (config = null) => {
    if (config) {
      setFormService(config.service_name);
      setFormEnv(config.environment);
      setFormKey(config.key);
      setFormValue(config.value);
      setCurrentEdit(config);
    } else {
      setFormService('');
      setFormEnv('dev');
      setFormKey('');
      setFormValue('');
      setCurrentEdit(null);
    }
    setIsEditModalOpen(true);
  };

  const fetchVersions = async (service, env, key) => {
    try {
      const res = await fetch(`${API_BASE}/config/versions?service=${service}&env=${env}&key=${key}`);
      const data = await res.json();
      setVersionHistory(data.versions || []);
      setHistoryKey({ service, env, key });
      setIsHistoryModalOpen(true);
    } catch (err) {
      console.error("Failed to fetch versions", err);
    }
  };

  const handleRollback = async (version) => {
    if (!historyKey) return;
    try {
      await fetch(`${API_BASE}/config/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: historyKey.service,
          env: historyKey.env,
          key: historyKey.key,
          version: version,
          updatedBy: 'admin_dashboard'
        })
      });
    } catch (err) {
      console.error("Rollback failed", err);
    }
  };

  const toggleTheme = () => setTheme(t => t === 'light' ? 'dark' : 'light');

  const wsLabel = wsStatus === 'connected' ? 'Connected' : wsStatus === 'polling' ? 'Polling' : 'Connecting…';

  return (
    <>
      {/* ── NAVBAR ───────────────────────── */}
      <nav className="navbar">
        <a className="navbar-brand" href="/">
          <img src="/logo.svg" alt="Envio Logo" className="navbar-logo" />
          <span className="navbar-name">Envio</span>
        </a>
        <div className="navbar-divider" />
        <span className="navbar-tag">Config Management</span>

        <div className="navbar-right">
          <div className="ws-status">
            <span className={`ws-dot ${wsStatus}`} />
            {wsLabel}
          </div>
          <button className="btn-ghost" onClick={toggleTheme} title="Toggle Theme">
            {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </nav>

      {/* ── BODY ─────────────────────────── */}
      <div className="app-layout">

        {/* Main */}
        <div className="main-content">
          <div className="page-header">
            <div>
              <h1>Configurations</h1>
              <p>All active keys across services and environments.</p>
            </div>
            <button className="btn btn-primary" onClick={() => openEditModal()}>
              <Plus size={16} /> New Config
            </button>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Environment</th>
                  <th>Key</th>
                  <th>Value</th>
                  <th>Version</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {configs.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
                      No configs yet. Click "New Config" to add one.
                    </td>
                  </tr>
                )}
                {configs.map((cfg) => (
                  <tr key={cfg.config_id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '500' }}>
                        <Server size={16} color="var(--text-secondary)" />
                        {cfg.service_name}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-env-${cfg.environment.toLowerCase()}`}>
                        {cfg.environment.toUpperCase()}
                      </span>
                    </td>
                    <td><code style={{ color: 'var(--sunset-purple)', fontSize: '0.85rem' }}>{cfg.key}</code></td>
                    <td>
                      <span style={{ color: 'var(--text-secondary)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-block', whiteSpace: 'nowrap', fontSize: '0.85rem' }}>
                        {cfg.value}
                      </span>
                    </td>
                    <td style={{ color: 'var(--sunset-blue)', fontWeight: '600' }}>v{cfg.version}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        <button className="btn-icon" onClick={() => openEditModal(cfg)} title="Edit Config">
                          <Edit2 size={15} />
                        </button>
                        <button className="btn-icon" onClick={() => fetchVersions(cfg.service_name, cfg.environment, cfg.key)} title="Version History">
                          <Clock size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sidebar */}
        <div className="sidebar">
          <div className="sidebar-header">
            <h2 className="sidebar-title">
              <Activity size={14} color="var(--sunset-coral)" />
              Event Stream
            </h2>
          </div>
          <div className="notifications-panel">
            {notifications.length === 0 ? (
              <div style={{ color: 'var(--text-secondary)', textAlign: 'center', marginTop: '40px', fontSize: '0.85rem', lineHeight: '1.6' }}>
                No events yet.<br />Updates will appear here in real time.
              </div>
            ) : (
              notifications.map((n, idx) => (
                <div key={idx} className="notification-item">
                  <div className="notification-header">
                    <span>{n.event}</span>
                    <span>{new Date(n.updated_at || Date.now()).toLocaleTimeString()}</span>
                  </div>
                  <div className="notification-body">
                    <strong style={{ fontSize: '0.8rem' }}>{n.service}.{n.env}.{n.key}</strong>
                    <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>v{n.version} →</span>
                      <span className="notification-value">{n.value}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ── EDIT MODAL ───────────────────── */}
      {isEditModalOpen && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setIsEditModalOpen(false)}>
          <div className="modal-content">
            <div className="modal-header">
              <h2>{currentEdit ? 'Update Configuration' : 'Create Configuration'}</h2>
              <button className="modal-close" onClick={() => setIsEditModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveConfig}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label className="form-label">Service Name</label>
                    <input className="form-control" value={formService} onChange={e => setFormService(e.target.value)} disabled={!!currentEdit} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Environment</label>
                    <select className="form-control" value={formEnv} onChange={e => setFormEnv(e.target.value)} disabled={!!currentEdit}>
                      <option value="dev">DEV</option>
                      <option value="staging">STAGING</option>
                      <option value="prod">PROD</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Config Key</label>
                  <input className="form-control" value={formKey} onChange={e => setFormKey(e.target.value)} disabled={!!currentEdit} required />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Config Value</label>
                  <textarea className="form-control" rows="4" value={formValue} onChange={e => setFormValue(e.target.value)} required />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsEditModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── HISTORY MODAL ────────────────── */}
      {isHistoryModalOpen && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setIsHistoryModalOpen(false)}>
          <div className="modal-content" style={{ maxWidth: '580px' }}>
            <div className="modal-header">
              <h2>Version History</h2>
              <button className="modal-close" onClick={() => setIsHistoryModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              {historyKey && (
                <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '0.9rem' }}>
                  <code style={{ color: 'var(--text-primary)', fontFamily: 'monospace' }}>{historyKey.service}.{historyKey.env}.{historyKey.key}</code>
                </p>
              )}

              <div className="timeline">
                {versionHistory.map((v) => (
                  <div key={v.version} className={`timeline-item ${v.is_active ? '' : 'inactive'}`}>
                    <div className="timeline-dot" />
                    <div className="timeline-content">
                      <div className="timeline-header">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontWeight: '600', color: 'var(--sunset-coral)' }}>v{v.version}</span>
                          <span className="timeline-date">{new Date(v.updated_at).toLocaleString()}</span>
                        </div>
                        {v.is_active ? (
                          <span style={{ fontSize: '0.7rem', fontWeight: '600', color: '#10B981', padding: '3px 8px', background: 'rgba(16,185,129,0.1)', borderRadius: '4px' }}>
                            CURRENT
                          </span>
                        ) : (
                          <button className="btn btn-rollback" onClick={() => handleRollback(v.version)}>
                            <RotateCcw size={12} /> Rollback
                          </button>
                        )}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        by {v.updated_by || 'system'}
                      </div>
                      <div className="value-box">{v.value}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
