# Контекст проекта

Актуально на 2026-12-23.

## Назначение
VtM V20 Companion — русскоязычное автономное приложение игрока V20 для планшетов HarmonyOS, Windows и Android. Требования сохранены в docs/REQUIREMENTS.md. Несколько персонажей, лист, библиотека, броски, офлайн, авторские правила; будущая интеграция с Sanguine System через обмен данными.

## Стек и архитектура
Утверждено и установлено: TypeScript, React, Vite, IndexedDB/Dexie, Zustand, Zod, Vitest, Testing Library, Playwright. См. ADR-0001/0002, docs/ARCHITECTURE.md, package-lock.json.

## Исходный код и состояние
HTML 0.1 в legacy/vtm_v20_companion.html. Актуальный утверждённый классический макет vtm_sheet_design.html и идентичная резервная копия legacy/vtm_sheet_design.html; новая инструкция docs/requirements/REQUIREMENTS-design-update.md. Локальная библиотека Librari/ содержит 1140 файлов. Первая вертикаль 0.2 реализована в src/ с движком крови и морали, React-листом, IndexedDB, обменом JSON и сборками. Спека doc/specs/blood-morality/spec.md, backlog — doc/bootstrap/backlog-0.2.md. Граф обновляется после изменений.

## Ограничения
Общий Git F:\GitHUbe, master. Коммит/пуш только по просьбе. Перед основной разработкой требуется READY и согласованная спека. Источники V20 и браузер HarmonyOS требуют проверки.
