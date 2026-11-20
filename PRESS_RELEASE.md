# Пресс-релиз: Zapret Orchestrator v1.0.0

**Дата:** 20 ноября 2026  
**Репозиторий:** https://github.com/markankamaransheogarat-sys/zapret-orchestrator  
**Лицензия:** MIT  

## Заголовок
**Вышел Zapret Orchestrator v1.0.0 — лёгкий кроссплатформенный оркестратор стратегий обхода DPI/ТСПУ с авто-фейловером и веб-панелью**

## О проекте
**Zapret Orchestrator** решает главную проблему инструментов обхода DPI: необходимость вручную подбирать параметры, перезапускать процессы и следить за деградацией соединения у разных провайдеров.

### Ключевые возможности релиза v1.0.0:
- **Zero-dependency ядро на Node.js** — мгновенный запуск без тяжёлых зависимостей.
- **Встроенный SOCKS5-супервизор** с поддержкой десинхронизации TLS (`split`, `disorder`, `fake`).
- **4 готовых профиля** под различные конфигурации ТСПУ (включая YouTube 4K и Discord).
- **Генерация конфигураций** для `nfqws` и фильтров `WinDivert`.
- **HealthMonitor с авто-переключением** пресетов при недоступности целевых сервисов.
- **Веб-дашборд и CLI (`zapret-orc`)** для управления и диагностики (`--probe`).

## Быстрый старт
```bash
git clone https://github.com/markankamaransheogarat-sys/zapret-orchestrator.git
cd zapret-orchestrator
npm test
npm start
```
