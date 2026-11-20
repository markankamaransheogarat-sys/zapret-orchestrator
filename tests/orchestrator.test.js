const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');

const { PRESETS, StrategyManager } = require('../src/strategies');
const { ProcessSupervisor } = require('../src/supervisor');
const { HealthMonitor } = require('../src/health');

test('StrategyManager initializes with default preset and lists all presets', () => {
  const manager = new StrategyManager();
  assert.equal(manager.getActivePreset().id, 'general-rkn-balanced');
  assert.equal(manager.getAllPresets().length, PRESETS.length);
});

test('StrategyManager switches active preset and rejects unknown IDs', () => {
  const manager = new StrategyManager();
  const updated = manager.setActivePreset('youtube-4k-speed-fix');
  assert.equal(updated.id, 'youtube-4k-speed-fix');
  assert.throws(() => manager.setActivePreset('non-existent'), /not found/);
});

test('StrategyManager generates nfqws CLI and WinDivert filter', () => {
  const manager = new StrategyManager();
  const cmd = manager.generateNfqwsCommandLine('general-rkn-balanced');
  assert.match(cmd, /^nfqws --qnum=200 --dpi-desync=split2/);
  assert.match(cmd, /--dpi-desync-ttl=3/);

  const filter = manager.generateWinDivertFilter('general-rkn-balanced');
  assert.match(filter, /tcp\.DstPort == 443/);
  assert.equal(manager.generateWinDivertFilter('http-proxy-compat'), null);
});

test('StrategyManager validates custom presets', () => {
  const manager = new StrategyManager();
  assert.throws(() => manager.addCustomPreset({ name: 'Missing ID' }), /id and a name/);
  const custom = manager.addCustomPreset({
    id: 'custom-1',
    name: 'Custom Strategy',
    description: 'Test',
    targetServices: ['Test'],
    engineType: 'byedpi',
    params: { dpiDesync: 'split', dpiDesyncSplitPos: 3, dpiDesyncFooling: 'none', dpiDesyncTtl: 0 },
    windivertFilter: null,
    byedpiArgs: '-s 3'
  });
  assert.equal(manager.getPreset('custom-1').name, custom.name);
});

test('ProcessSupervisor.desyncChunk splits TLS ClientHello and respects disorder/fake', () => {
  const manager = new StrategyManager();
  const supervisor = new ProcessSupervisor(manager, 0);

  const nonTls = Buffer.from('GET / HTTP/1.1\r\n\r\n');
  const plainOut = supervisor.desyncChunk(nonTls, manager.getPreset('general-rkn-balanced'));
  assert.equal(plainOut.length, 1);
  assert.deepEqual(plainOut[0], nonTls);

  const tlsHello = Buffer.from([0x16, 0x03, 0x01, 0x00, 0x10, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const splitOut = supervisor.desyncChunk(tlsHello, manager.getPreset('general-rkn-balanced'));
  assert.equal(splitOut.length, 2);
  assert.equal(splitOut[0].length, 2);
  assert.deepEqual(Buffer.concat(splitOut), tlsHello);

  const disorderOut = supervisor.desyncChunk(tlsHello, manager.getPreset('aggressive-fake-disorder'));
  assert.equal(disorderOut.length, 2);
  assert.equal(disorderOut[0].length, tlsHello.length - 1);
  assert.equal(disorderOut[1].length, 1);

  const fakeSplitOut = supervisor.desyncChunk(tlsHello, manager.getPreset('youtube-4k-speed-fix'));
  assert.equal(fakeSplitOut.length, 3);
  assert.equal(fakeSplitOut[0][0], 0x16);

  const tiny = Buffer.from([0x16]);
  assert.deepEqual(supervisor.desyncChunk(tiny, manager.getPreset('general-rkn-balanced')), [tiny]);
});

test('ProcessSupervisor starts, handles SOCKS5 handshake rejection for non-SOCKS5, and stops cleanly', async () => {
  const manager = new StrategyManager();
  const supervisor = new ProcessSupervisor(manager, 0);

  const started = await supervisor.start();
  assert.equal(started.status, 'running');
  const port = supervisor.server.address().port;

  await new Promise((resolve) => {
    const client = net.connect(port, '127.0.0.1', () => {
      client.write(Buffer.from([0x04, 0x01])); // SOCKS4 -> should close
    });
    client.on('close', resolve);
  });

  await supervisor.stop();
  assert.equal(supervisor.getStatus().status, 'stopped');
});

test('HealthMonitor initializes empty snapshot and stops safely', () => {
  const monitor = new HealthMonitor(60);
  assert.deepEqual(monitor.getSnapshot(), []);
  monitor.stop();
  assert.equal(monitor.isRunning, false);
});
