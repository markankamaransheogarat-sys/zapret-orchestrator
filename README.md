# Zapret Orchestrator ⚡

> **Cross-Platform TSPU / DPI Bypass Orchestrator & Strategy Supervisor**  
> Автоматическое управление стратегиями обхода DPI (NFQWS / WinDivert / ByeDPI), локальный SOCKS5-прокси, мониторинг доступности сервисов и авто-переключение пресетов при деградации.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)

---

## ✨ Возможности

- **Локальный SOCKS5-прокси (`0.0.0.0:10808`)** — десинхронизация TLS ClientHello (`split2`, `fake`, `disorder2`, `midsni`) без внешних VPN-серверов.
- **Пресеты под российских провайдеров** — `general-rkn-balanced`, `youtube-4k-speed-fix`, `aggressive-fake-disorder`, `http-proxy-compat`.
- **Генератор команд `nfqws` и фильтров `WinDivert`** — готовые аргументы для интеграции с системными драйверами.
- **HealthMonitor + Auto-Failover** — периодическая проверка YouTube CDN, Discord API, Instagram и Rutracker с автоматическим переключением стратегии при сбое.
- **Web Dashboard (`http://localhost:8090`)** — управление службой, переключение стратегий и ручной запуск диагностики из браузера.
- **CLI (`zapret-orc`)** — быстрый запуск, список пресетов, генерация команд и одноразовый `--probe`.

---

## 🚀 Быстрый старт

```bash
git clone https://github.com/markankamaransheogarat-sys/zapret-orchestrator.git
cd zapret-orchestrator
npm start
```

После запуска:
- **Панель управления**: `http://localhost:8090`
- **Локальный SOCKS5**: `127.0.0.1:10808`

### CLI-команды

```bash
node bin/cli.js --help
node bin/cli.js --list-presets
node bin/cli.js --nfqws-cmd youtube-4k-speed-fix
node bin/cli.js --probe
node bin/cli.js --port 8090 --socks-port 10808 --preset general-rkn-balanced
```

---

## 🧪 Тестирование

Проект не требует внешних npm-зависимостей (используется стандартная библиотека Node.js):

```bash
npm test
```

---

## 📄 Лицензия

[MIT](LICENSE) © 2026 markankamaransheogarat-sys
