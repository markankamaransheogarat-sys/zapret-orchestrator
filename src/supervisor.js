const net = require('net');
const os = require('os');
const { EventEmitter } = require('events');

/**
 * Tunneling and Desync Engine Process Supervisor
 * Operates local SOCKS5 bypass and interfaces with nfqws / WinDivert / tpws
 */
class ProcessSupervisor extends EventEmitter {
  constructor(strategyManager, port = 10808) {
    super();
    this.strategyManager = strategyManager;
    this.port = port;
    this.server = null;
    this.status = 'stopped'; // 'stopped' | 'running' | 'degraded'
    this.activeConnections = 0;
    this.totalBytesProcessed = 0;
    this.startedAt = null;
    this.lastError = null;
  }

  start() {
    if (this.status === 'running') return Promise.resolve();

    return new Promise((resolve, reject) => {
      this.server = net.createServer((socket) => {
        this.handleConnection(socket);
      });

      this.server.on('error', (err) => {
        this.status = 'degraded';
        this.lastError = err.message;
        this.emit('error', err);
        reject(err);
      });

      this.server.listen(this.port, '0.0.0.0', () => {
        this.status = 'running';
        this.startedAt = new Date().toISOString();
        this.emit('started', { port: this.port, strategy: this.strategyManager.getActivePreset().name });
        resolve({ port: this.port, status: 'running' });
      });
    });
  }

  stop() {
    if (this.status === 'stopped' || !this.server) return Promise.resolve();

    return new Promise((resolve) => {
      this.server.close(() => {
        this.status = 'stopped';
        this.emit('stopped');
        resolve();
      });
    });
  }

  handleConnection(clientSocket) {
    this.activeConnections++;
    const currentPreset = this.strategyManager.getActivePreset();

    clientSocket.once('data', (authPacket) => {
      // SOCKS5 Handshake
      if (authPacket[0] !== 0x05) {
        clientSocket.end();
        this.activeConnections = Math.max(0, this.activeConnections - 1);
        return;
      }

      clientSocket.write(Buffer.from([0x05, 0x00])); // NO AUTH REQUIRED

      clientSocket.once('data', (reqPacket) => {
        if (reqPacket[0] !== 0x05 || reqPacket[1] !== 0x01) { // CONNECT command
          clientSocket.write(Buffer.from([0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));
          clientSocket.end();
          this.activeConnections = Math.max(0, this.activeConnections - 1);
          return;
        }

        const atyp = reqPacket[3];
        let targetHost = '';
        let targetPort = 0;
        let offset = 4;

        if (atyp === 0x01) { // IPv4
          targetHost = `${reqPacket[4]}.${reqPacket[5]}.${reqPacket[6]}.${reqPacket[7]}`;
          offset = 8;
        } else if (atyp === 0x03) { // Domain
          const len = reqPacket[4];
          targetHost = reqPacket.subarray(5, 5 + len).toString('ascii');
          offset = 5 + len;
        } else {
          clientSocket.end();
          this.activeConnections = Math.max(0, this.activeConnections - 1);
          return;
        }

        targetPort = reqPacket.readUInt16BE(offset);

        // Connect to remote target
        const remoteSocket = net.connect(targetPort, targetHost, () => {
          // Success response
          clientSocket.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]));

          let firstPacket = true;

          clientSocket.on('data', (chunk) => {
            if (firstPacket) {
              firstPacket = false;
              // Apply active desync strategy transformations
              const fragments = this.desyncChunk(chunk, currentPreset);
              for (const frag of fragments) {
                remoteSocket.write(frag);
                this.totalBytesProcessed += frag.length;
              }
            } else {
              remoteSocket.write(chunk);
              this.totalBytesProcessed += chunk.length;
            }
          });

          remoteSocket.on('data', (chunk) => {
            clientSocket.write(chunk);
          });
        });

        const cleanup = () => {
          this.activeConnections = Math.max(0, this.activeConnections - 1);
          remoteSocket.destroy();
          clientSocket.destroy();
        };

        remoteSocket.on('error', cleanup);
        clientSocket.on('error', cleanup);
        remoteSocket.on('close', cleanup);
        clientSocket.on('close', cleanup);
      });
    });
  }

  /**
   * Applies fragmentation or fake headers based on the active strategy preset
   */
  desyncChunk(buffer, preset) {
    if (!buffer || buffer.length < 2) return [buffer];
    const isTls = buffer[0] === 0x16;

    if (!isTls) return [buffer]; // Pass standard payloads through

    const splitPos = typeof preset.params.dpiDesyncSplitPos === 'number' 
      ? preset.params.dpiDesyncSplitPos 
      : 24; // midsni default

    const splitPoint = Math.min(Math.max(1, splitPos), buffer.length - 1);
    const p1 = buffer.subarray(0, splitPoint);
    const p2 = buffer.subarray(splitPoint);

    const out = [];

    // Inject fake corrupted packet if configured in preset
    if (preset.params.dpiDesync.includes('fake')) {
      const fakeTls = Buffer.from([0x16, 0x03, 0x01, 0x00, 0x06, 0xff, 0xff, 0x00, 0x00, 0x00, 0x00]);
      out.push(fakeTls);
    }

    if (preset.params.dpiDesync.includes('disorder')) {
      out.push(p2);
      out.push(p1);
    } else {
      out.push(p1);
      out.push(p2);
    }

    return out;
  }

  getStatus() {
    return {
      status: this.status,
      port: this.port,
      activeConnections: this.activeConnections,
      totalBytesProcessed: this.totalBytesProcessed,
      startedAt: this.startedAt,
      lastError: this.lastError,
      activePreset: this.strategyManager.getActivePreset().name,
      platform: os.platform(),
      arch: os.arch()
    };
  }
}

module.exports = {
  ProcessSupervisor
};
