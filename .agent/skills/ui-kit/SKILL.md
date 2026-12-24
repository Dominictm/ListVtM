---
name: ui-kit
description: UI-компоненты coss.com/ui в проекте: расположение, токены Tailwind, правила подключения и обновления.
---

# UI-Kit: компоненты coss.com/ui

Компоненты скопированы из [cosscom/ui](https://github.com/cosscom/ui) (MIT, официальная дизайн-система Cal.com, бывш. Origin UI) по их правилу «copy, paste and own» — npm-пакета у библиотеки нет. Владелец кода — проект; обновления вручную, по необходимости.

## Расположение

`src/components/ui/` — 68 файлов: 56 компонентов (`button`, `dialog`, `select`, `table`, `tabs`, `toast`, `tooltip`, `sidebar`, `command`, `composer`, `calendar`…), `utils.ts` (функция `cn` = clsx + tailwind-merge), 3 хука (composer/media-query/copy-to-clipboard), 4 обёртки Base UI (merge-props, use-render, providers). Импорты апстрима `@/registry/default/*` переписаны на относительные `./`/`../` (алиаса `@/` в tsconfig нет).

## Стек и зависимости

- `@base-ui/react` — примитивы (фокус, клавиатура, aria);
- `class-variance-authority` — варианты (cva), `clsx` + `tailwind-merge` — `cn`;
- `lucide-react` — иконки, `@daypicker/react` — календарь;
- `@tailwindcss/vite` — Tailwind v4 в сборке (только `src/components/ui` использует его классы).

## Стили: src/styles/ui.css

- Подключены **только слои `theme` и `utilities`, БЕЗ `preflight`** — reset сломал бы утверждённые стили листа (`sheet.css`, `app.css` вне слоёв, поэтому всегда побеждают утилиты по каскаду).
- `@theme` переопределяет токены под палитру VTM (`docs/DESIGN_SYSTEM.md`): бумага `#f6f0e1`, текст `#24231f`, золото `#896c36`, бордо `#782c3a`, линия `#8d8170`; шрифт заголовков Georgia; радиусы острее дефолта. `success`/`warning`/`info` — производные отсутствующие в макете цвета, требуют визуальной приёмки.
- Тёмная тема отключена: `@custom-variant dark (&:where(.dark, .dark *))` — `dark:`-классы не срабатывают по `prefers-color-scheme`.
- Импорт в `src/main.tsx` (`./styles/ui.css`), после `app.css` не нужен — конфликта нет (утилиты в слое, стили листа — вне слоёв).

## Правила

1. **Компоненты пока не используются в `App`** — подключать в UI только по задаче; лист и шесть вкладок не трогать без согласования (AGENTS.md, утверждённый макет).
2. Новые компоненты: копировать из апстрима → переписать `@/`-импорты → `npm run format` (стиль проекта: одинарные кавычки, без `;`) → `npm run lint` + `npm run typecheck` + `npm run test`.
3. Тесты — в стиле проекта: `toBeTruthy`/`getAttribute`, **jest-dom не установлен**.
4. Апстрим-особенности: `Spinner` несёт `aria-label="Loading"` → accessible name кнопки с `loading` = «ТекстLoading»; тёмные варианты не работают (см. выше).
5. Доступность и ≥44px: в компонентах уже есть `pointer-coarse:after:min-h-11` и focus-visible; при правках сохранять.
6. `preflight` не включать — единственная гарантия, что утверждённый лист не изменится.

## Проверки

`npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test` (включая `tests/ui-components.test.tsx` — smoke рендера Button/Badge/Input/Spinner), `npm run build`, `npm run test:e2e` (после `build:pwa`).

Источник фактов: исходники апстрима (registry/default, проверено 2026-12-23).
