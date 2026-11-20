const https = require('https');
const http = require('http');
const net = require('net');

const PROBE_TARGETS = [
  { id: 'youtube', name: 'YouTube Video CDN', host: 'rr1---sn-4g5edn6e.googlevideo.com', path: '/generate_204', port: 443 },
  { id: 'discord', name: 'Discord API Gateway', host: 'discord.com', path: '/api/v9/experiments', port: 443 },
  { id: 'instagram', name: 'Instagram Web', host: 'www.instagram.com', path: '/', port: 443 },
  { id: 'rutracker', name: 'Rutracker (HTTP/TLS)', host: 'rutracker.org', path: '/forum/index.php', port: 443 }
];

class HealthMonitor {
  constructor(checkIntervalSec = 30) {
    this.checkIntervalSec = checkIntervalSec;
    this.timer = null;
    this.latestResults = new Map();
    this.onHealthChange = null;
    this.isRunning = false;
  }

  async checkSingleTarget(target, timeoutMs = 4500) {
    return new Promise((resolve) => {
      const startTime = Date.now();
      const options = {
        host: target.host,
        port: target.port,
        path: target.path,
        method: 'GET',
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        rejectUnauthorized: false
      };

      const req = https.request(options, (res) => {
        const latency = Date.now() - startTime;
        res.resume();
        resolve({
          id: target.id,
          name: target.name,
          host: target.host,
          statusCode: res.statusCode,
          accessible: res.statusCode < 500,
          latencyMs: latency,
          checkedAt: new Date().toISOString()
        });
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({
          id: target.id,
          name: target.name,
          host: target.host,
          statusCode: null,
          accessible: false,
          latencyMs: Date.now() - startTime,
          error: 'ETIMEDOUT (Blocked / Filtered by TSPU)',
          checkedAt: new Date().toISOString()
        });
      });

      req.on('error', (err) => {
        resolve({
          id: target.id,
          name: target.name,
          host: target.host,
          statusCode: null,
          accessible: false,
          latencyMs: Date.now() - startTime,
          error: err.code || err.message,
          checkedAt: new Date().toISOString()
        });
      });

      req.end();
    });
  }

  async runFullCheck() {
    const checks = await Promise.all(PROBE_TARGETS.map(t => this.checkSingleTarget(t)));
    let passedCount = 0;

    for (const r of checks) {
      this.latestResults.set(r.id, r);
      if (r.accessible) passedCount++;
    }

    const overallHealthy = passedCount === PROBE_TARGETS.length;
    const summary = {
      overallHealthy,
      passedCount,
      totalCount: PROBE_TARGETS.length,
      timestamp: new Date().toISOString(),
      targets: checks
    };

    if (this.onHealthChange) {
      this.onHealthChange(summary);
    }

    return summary;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.runFullCheck(); // Immediate first run
    this.timer = setInterval(() => {
      this.runFullCheck();
    }, this.checkIntervalSec * 1000);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.isRunning = false;
  }

  getSnapshot() {
    return Array.from(this.latestResults.values());
  }
}

module.exports = {
  HealthMonitor,
  PROBE_TARGETS
};
