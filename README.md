# VtM V20 Companion

Русскоязычный автономный лист персонажа Vampire: The Masquerade V20 для планшетов HarmonyOS, Windows и Android.

## Запуск 0.1
Откройте [HTML-прототип](legacy/vtm_v20_companion.html) в браузере. Для переноса персонажей экспортируйте JSON из текущего браузерного профиля.

Утверждённый внешний вид и демонстрационные взаимодействия находятся в [классическом макете](legacy/vtm_sheet_design.html). Он хранит паспорт, портрет, текстовые поля и прозрачность отдельно от функционального прототипа.

## 0.2
Рабочая версия 0.2-dev на TypeScript/React/Vite. Первая вертикаль реализует поколения, маркеры крови, Человечность и Пути, Столп, постоянную и текущую Волю, локальных персонажей и импорт/экспорт. Механики из Sanguine отмечены как требующие проверки по V20. Общая миграция 0.2 продолжается.

- Быстрый запуск без сервера: открыть [dist/standalone/index.html](dist/standalone/index.html).
- Разработка: `npm ci`, `npm run dev`.
- Сборки: `npm run build`, `npm run build:standalone`, `npm run build:pwa`.
- Проверки: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test:coverage`, `npm run test:e2e` (после сборок standalone/PWA и установки Chromium). Браузерный кэш проекта: .npm/playwright.

- [Техническое задание](docs/REQUIREMENTS.md)
- [Актуальное дополнение к ТЗ](docs/requirements/REQUIREMENTS-design-update.md)
- [Утверждённый дизайн и план переноса](docs/DESIGN_SYSTEM.md)
- [Дополнительный аудит дизайна](doc/bootstrap/design-audit.md)
- [Архитектура](docs/ARCHITECTURE.md)
- [Отчёт диагностики](doc/bootstrap/report.md)
- [План задач 0.2](doc/bootstrap/backlog-0.2.md)
- [Дорожная карта](ROADMAP.md)

Процесс: AGENTS.md и .agent/skills/agent-rules/SKILL.md.
