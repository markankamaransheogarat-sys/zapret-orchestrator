const http = require('http');
const { StrategyManager, PRESETS } = require('./strategies');
const { HealthMonitor } = require('./health');
const { ProcessSupervisor } = require('./supervisor');

const API_PORT = process.env.ORC_PORT || 8090;
const SOCKS_PORT = process.env.SOCKS_PORT || 10808;

const strategies = new StrategyManager('general-rkn-balanced');
const supervisor = new ProcessSupervisor(strategies, SOCKS_PORT);
const health = new HealthMonitor(20);

// Auto-failover: If health degradation occurs, test and shift to alternative preset
health.onHealthChange = (summary) => {
  if (!summary.overallHealthy && supervisor.status === 'running') {
    console.warn(`[Zapret-Orchestrator] Service degradation detected (${summary.passedCount}/${summary.totalCount} accessible). Evaluating failover...`);
    const allPresets = strategies.getAllPresets();
    const currentId = strategies.getActivePreset().id;
    const nextPreset = allPresets.find(p => p.id !== currentId);
    if (nextPreset) {
      console.log(`[Zapret-Orchestrator] Auto-switching to fallback profile: ${nextPreset.name}`);
      strategies.setActivePreset(nextPreset.id);
    }
  }
};

function renderDashboardHtml() {
  const status = supervisor.getStatus();
  const activePreset = strategies.getActivePreset();
  const presets = strategies.getAllPresets();
  const healthResults = health.getSnapshot();

  return `
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Zapret Orchestrator | Enterprise TSPU Bypass Hub</title>
  <style>
    :root {
      --bg: #090d16;
      --card-bg: #111726;
      --card-border: #1e293b;
      --primary: #38bdf8;
      --primary-glow: rgba(56, 189, 248, 0.2);
      --success: #10b981;
      --danger: #ef4444;
      --warning: #f59e0b;
      --text: #f8fafc;
      --text-muted: #94a3b8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    body { background: var(--bg); color: var(--text); padding: 24px 16px; min-height: 100vh; }
    .container { max-width: 820px; margin: 0 auto; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid var(--card-border); }
    .logo-group { display: flex; align-items: center; gap: 12px; }
    .logo-badge { background: var(--primary-glow); border: 1px solid var(--primary); color: var(--primary); padding: 8px 12px; border-radius: 10px; font-size: 20px; }
    h1 { font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
    .sub { color: var(--text-muted); font-size: 13px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
    @media(max-width: 640px) { .grid { grid-template-columns: 1fr; } }
    .card { background: var(--card-bg); border: 1px solid var(--card-border); border-radius: 14px; padding: 20px; }
    .card-title { font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); margin-bottom: 14px; font-weight: 700; }
    .status-badge { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 9999px; font-size: 12px; font-weight: 700; }
    .status-badge.running { background: rgba(16, 185, 129, 0.15); color: var(--success); }
    .status-badge.stopped { background: rgba(239, 68, 68, 0.15); color: var(--danger); }
    .stat-val { font-size: 28px; font-weight: 800; color: var(--text); margin-top: 4px; }
    .btn { display: inline-flex; justify-content: center; align-items: center; gap: 8px; padding: 12px 18px; border-radius: 8px; font-size: 14px; font-weight: 700; cursor: pointer; border: none; transition: 0.2s ease; }
    .btn-primary { background: var(--primary); color: #020617; }
    .btn-primary:hover { opacity: 0.9; }
    .btn-danger { background: rgba(239, 68, 68, 0.2); color: var(--danger); border: 1px solid rgba(239, 68, 68, 0.3); }
    .btn-secondary { background: #1e293b; color: var(--text); }
    .btn-secondary:hover { background: #334155; }
    .preset-list { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
    .preset-item { display: flex; justify-content: space-between; align-items: center; background: #0b1120; border: 1px solid var(--card-border); padding: 14px 16px; border-radius: 10px; cursor: pointer; transition: 0.2s; }
    .preset-item:hover { border-color: var(--primary); }
    .preset-item.active { border-color: var(--primary); background: rgba(56, 189, 248, 0.05); }
    .preset-meta h4 { font-size: 15px; margin-bottom: 4px; }
    .preset-meta p { font-size: 12px; color: var(--text-muted); }
    .health-table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px; }
    .health-table th, .health-table td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--card-border); }
    .health-table th { color: var(--text-muted); font-weight: 600; }
    .code-box { background: #070a12; border: 1px solid var(--card-border); padding: 12px; border-radius: 8px; font-family: monospace; font-size: 12px; color: var(--primary); overflow-x: auto; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="logo-group">
        <div class="logo-badge">⚡</div>
        <div>
          <h1>Zapret Orchestrator</h1>
          <div class="sub">Cross-Platform TSPU Bypass & WinDivert/NFQWS Process Supervisor</div>
        </div>
      </div>
      <div>
        <span class="status-badge ${status.status}">● ${status.status.toUpperCase()}</span>
      </div>
    </header>

    <div class="grid">
      <div class="card">
        <div class="card-title">Статус службы обхода</div>
        <div class="stat-val">${status.status === 'running' ? '0.0.0.0:' + status.port : 'Остановлен'}</div>
        <p class="sub" style="margin-top: 8px;">Локальный SOCKS5 интерфейс для всех приложений</p>
        <div style="margin-top: 16px; display: flex; gap: 8px;">
          ${status.status === 'running' 
            ? `<button class="btn btn-danger" onclick="toggleEngine('stop')">Остановить</button>` 
            : `<button class="btn btn-primary" onclick="toggleEngine('start')">Запустить</button>`
          }
          <button class="btn btn-secondary" onclick="runHealthCheck()">Тест сервисов</button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">Активная стратегия десинхронизации</div>
        <div style="font-size: 18px; font-weight: 700; color: var(--primary);">${activePreset.name}</div>
        <p class="sub" style="margin-top: 6px;">${activePreset.description}</p>
        <div style="margin-top: 14px; font-size: 12px; color: var(--text-muted);">
          Обработано трафика: <strong>${(status.totalBytesProcessed / 1024 / 1024).toFixed(2)} MB</strong>
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom: 20px;">
      <div class="card-title">Пресеты обхода под провайдеров РФ (Zapret NFQWS)</div>
      <div class="preset-list">
        ${presets.map(p => `
          <div class="preset-item ${p.id === activePreset.id ? 'active' : ''}" onclick="applyPreset('${p.id}')">
            <div class="preset-meta">
              <h4>${p.name} ${p.id === activePreset.id ? '✓' : ''}</h4>
              <p>${p.description}</p>
              <div style="margin-top: 4px; font-size: 11px; color: var(--primary);">
                Цели: ${p.targetServices.join(', ')}
              </div>
            </div>
            <button class="btn btn-secondary" style="font-size: 12px; padding: 6px 12px;">Выбрать</button>
          </div>
        `).join('')}
      </div>

      <div style="margin-top: 16px;">
        <span class="sub">Сгенерированный флаг NFQWS:</span>
        <div class="code-box">${strategies.generateNfqwsCommandLine()}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Монитор доступности заблокированных ресурсов (Live Healthcheck)</div>
      <table class="health-table">
        <thead>
          <tr>
            <th>Сервис</th>
            <th>Хост</th>
            <th>Статус</th>
            <th>Задержка</th>
          </tr>
        </thead>
        <tbody>
          ${healthResults.length === 0 ? `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">Проверка еще не запускалась. Нажмите «Тест сервисов».</td></tr>` : ''}
          ${healthResults.map(r => `
            <tr>
              <td><strong>${r.name}</strong></td>
              <td style="color: var(--text-muted); font-family: monospace;">${r.host}</td>
              <td>
                <span class="status-badge ${r.accessible ? 'running' : 'stopped'}">
                  ${r.accessible ? 'Доступен (200 OK)' : 'Блокируется ТСПУ'}
                </span>
              </td>
              <td>${r.latencyMs} мс</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  </div>

  <script>
    async function toggleEngine(action) {
      await fetch('/api/engine/' + action, { method: 'POST' });
      window.location.reload();
    }

    async function applyPreset(id) {
      await fetch('/api/presets/' + id, { method: 'POST' });
      window.location.reload();
    }

    async function runHealthCheck() {
      await fetch('/api/healthcheck', { method: 'POST' });
      window.location.reload();
    }
  </script>
</body>
</html>
  `;
}

// REST API Server
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(renderDashboardHtml());
  }

  if (req.method === 'GET' && url.pathname === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(supervisor.getStatus()));
  }

  if (req.method === 'POST' && url.pathname === '/api/engine/start') {
    await supervisor.start();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ success: true, status: 'running' }));
  }

  if (req.method === 'POST' && url.pathname === '/api/engine/stop') {
    await supervisor.stop();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ success: true, status: 'stopped' }));
  }

  if (req.method === 'POST' && url.pathname.startsWith('/api/presets/')) {
    const presetId = url.pathname.split('/')[3];
    try {
      strategies.setActivePreset(presetId);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ success: true, activePreset: strategies.getActivePreset() }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/healthcheck') {
    const summary = await health.runFullCheck();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(summary));
  }

  res.writeHead(404);
  res.end('Not Found');
});

async function main() {
  await supervisor.start();
  health.start();
  server.listen(API_PORT, '0.0.0.0', () => {
    console.log(`[Zapret-Orchestrator] Management Dashboard: http://localhost:${API_PORT}`);
    console.log(`[Zapret-Orchestrator] Local SOCKS5 Bypass: 0.0.0.0:${SOCKS_PORT}`);
  });
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  strategies,
  supervisor,
  health,
  server,
  main
};
