/**
 * Standard Presets for Zapret (NFQWS / TPWS / WinDivert / ByeDPI)
 * Tuned for Russian ISPs against current TSPU DPI configurations.
 */

const PRESETS = [
  {
    id: 'general-rkn-balanced',
    name: 'General TSPU Balanced (Default)',
    description: 'Universal preset for Rostelecom, Beeline and MTS. Splits SNI at 2 bytes with fake packet and TTL 3.',
    targetServices: ['YouTube', 'Discord Voice', 'Instagram', 'Twitter / X'],
    engineType: 'nfqws',
    params: {
      dpiDesync: 'split2',
      dpiDesyncSplitPos: 2,
      dpiDesyncFooling: 'badseq,badsum',
      dpiDesyncTtl: 3,
      dpiDesyncAnyProtocol: false,
      wsize: 4,
      wssize: 1
    },
    windivertFilter: 'outbound and ip and (tcp.DstPort == 443 or tcp.DstPort == 80) and tcp.PayloadLength > 0',
    byedpiArgs: '-s 1 -q 1 -e 2 -o 1+s --fake -1 --ttl 3'
  },
  {
    id: 'youtube-4k-speed-fix',
    name: 'YouTube 4K & Discord Voice Stream',
    description: 'Specifically targets Google Video (googlevideo.com) and Discord UDP/TCP media gateways. Overcomes severe throttling without buffering.',
    targetServices: ['YouTube 4K', 'Discord Screenshare / Voice', 'Twitch'],
    engineType: 'nfqws',
    params: {
      dpiDesync: 'fake,split2',
      dpiDesyncSplitPos: 'midsni',
      dpiDesyncFooling: 'datanoack,badseq',
      dpiDesyncTtl: 4,
      dpiDesyncRepeats: 2,
      wsize: 8,
      wssize: 2
    },
    windivertFilter: 'outbound and ip and (tcp.DstPort == 443 or udp.DstPort == 50000:65535)',
    byedpiArgs: '-s 2 -e 3 -o 2+s --fake -1 --ttl 4'
  },
  {
    id: 'aggressive-fake-disorder',
    name: 'Aggressive Multi-Disorder & Fake SNI',
    description: 'Designed for harsh ISP filtering (Megafon, Tele2, regional cable). Reverses TCP sequence order and injects corrupted ClientHello.',
    targetServices: ['All Blocked Services', 'Strict Regional Filters'],
    engineType: 'nfqws',
    params: {
      dpiDesync: 'disorder2',
      dpiDesyncSplitPos: 1,
      dpiDesyncFooling: 'badseq',
      dpiDesyncTtl: 2,
      dpiDesyncAnyProtocol: true,
      wsize: 2,
      wssize: 1
    },
    windivertFilter: 'outbound and ip and (tcp.DstPort == 443 or tcp.DstPort == 80)',
    byedpiArgs: '-s 1 -q 1 -e 1 -o 1+s --disorder 1 --fake -1 --ttl 2'
  },
  {
    id: 'http-proxy-compat',
    name: 'Transparent SOCKS / ByeDPI Fallback',
    description: 'User-space tunneling mode. Requires zero kernel drivers and zero root/admin rights. Ideal for mobile tethering and restricted accounts.',
    targetServices: ['Web Browsing', 'Telegram Web', 'Torrent Trackers'],
    engineType: 'byedpi',
    params: {
      dpiDesync: 'split',
      dpiDesyncSplitPos: 2,
      dpiDesyncFooling: 'none',
      dpiDesyncTtl: 0,
      wsize: 1,
      wssize: 0
    },
    windivertFilter: null,
    byedpiArgs: '-s 2 -q 1 -e 2 -o 1'
  }
];

class StrategyManager {
  constructor(defaultPresetId = 'general-rkn-balanced') {
    this.presets = new Map();
    for (const p of PRESETS) {
      this.presets.set(p.id, p);
    }
    this.activePreset = this.presets.get(defaultPresetId) || PRESETS[0];
  }

  getAllPresets() {
    return Array.from(this.presets.values());
  }

  getPreset(id) {
    return this.presets.get(id);
  }

  getActivePreset() {
    return this.activePreset;
  }

  setActivePreset(id) {
    const p = this.presets.get(id);
    if (!p) throw new Error(`Preset with ID ${id} not found`);
    this.activePreset = p;
    return this.activePreset;
  }

  addCustomPreset(customPreset) {
    if (!customPreset.id || !customPreset.name) {
      throw new Error('Preset must have an id and a name');
    }
    this.presets.set(customPreset.id, customPreset);
    return customPreset;
  }

  generateNfqwsCommandLine(presetId = null) {
    const p = presetId ? this.presets.get(presetId) : this.activePreset;
    if (!p) throw new Error('Preset not found');

    const args = [
      'nfqws',
      `--qnum=200`,
      `--dpi-desync=${p.params.dpiDesync}`,
      `--dpi-desync-split-pos=${p.params.dpiDesyncSplitPos}`,
      `--dpi-desync-fooling=${p.params.dpiDesyncFooling}`
    ];

    if (p.params.dpiDesyncTtl > 0) {
      args.push(`--dpi-desync-ttl=${p.params.dpiDesyncTtl}`);
    }
    if (p.params.dpiDesyncRepeats) {
      args.push(`--dpi-desync-repeats=${p.params.dpiDesyncRepeats}`);
    }
    if (p.params.wsize) {
      args.push(`--wsize=${p.params.wsize}`);
    }

    return args.join(' ');
  }

  generateWinDivertFilter(presetId = null) {
    const p = presetId ? this.presets.get(presetId) : this.activePreset;
    return p ? p.windivertFilter : null;
  }
}

module.exports = {
  PRESETS,
  StrategyManager
};
