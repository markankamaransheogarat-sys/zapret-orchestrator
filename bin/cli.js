#!/usr/bin/env node

const pkg = require('../package.json');
const { StrategyManager } = require('../src/strategies');
const { HealthMonitor } = require('../src/health');

function printHelp() {
  console.log(`
zapret-orc v${pkg.version} — Cross-Platform TSPU / DPI Bypass Orchestrator

Usage:
  zapret-orc [options]

Options:
  --help, -h             Show this help message
  --version, -v          Show version
  --list-presets         List available DPI desync presets
  --preset <id>          Select active preset on startup
  --port <port>          Dashboard HTTP port (default: 8090)
  --socks-port <port>    Local SOCKS5 port (default: 10808)
  --nfqws-cmd [id]       Print generated nfqws command line for preset
  --probe                Run one-shot target healthcheck and exit
`);
}

function getArgValue(args, flag) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length && !args[idx + 1].startsWith('-')) {
    return args[idx + 1];
  }
  return null;
}

async function run() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  if (args.includes('--version') || args.includes('-v')) {
    console.log(pkg.version);
    return;
  }

  const manager = new StrategyManager();

  if (args.includes('--list-presets')) {
    for (const preset of manager.getAllPresets()) {
      console.log(`- ${preset.id}: ${preset.name}`);
      console.log(`  ${preset.description}`);
      console.log(`  Targets: ${preset.targetServices.join(', ')}`);
    }
    return;
  }

  if (args.includes('--nfqws-cmd')) {
    const targetId = getArgValue(args, '--nfqws-cmd') || getArgValue(args, '--preset');
    console.log(manager.generateNfqwsCommandLine(targetId));
    return;
  }

  if (args.includes('--probe')) {
    const monitor = new HealthMonitor(30);
    const summary = await monitor.runFullCheck();
    console.log(JSON.stringify(summary, null, 2));
    process.exit(summary.overallHealthy ? 0 : 1);
  }

  const port = getArgValue(args, '--port');
  const socksPort = getArgValue(args, '--socks-port');
  const presetId = getArgValue(args, '--preset');

  if (port) process.env.ORC_PORT = port;
  if (socksPort) process.env.SOCKS_PORT = socksPort;

  const app = require('../src/index');
  if (presetId) {
    app.strategies.setActivePreset(presetId);
  }
  await app.main();
}

run().catch((err) => {
  console.error(`[zapret-orc] Error: ${err.message}`);
  process.exit(1);
});
