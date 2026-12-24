# AGENTS.md

**Проект:** «List VTM» — VtM V20 Companion, архитектурная миграция 0.2. Bootstrap проверен техническим каркасом; рабочее состояние — doc/bootstrap/status.json. Ограничения: общий git-репозиторий `F:\GitHUbe` (ветка `master`), коммиты/пуши только по просьбе пользователя.

**Процесс — скилл `agent-rules`** (`.agent/skills/agent-rules/SKILL.md`): конвейер ролей, спеки, фиксация, Definition of Done. Читай его перед любой задачей, кроме чистых правок без конвейера (раздел 9 правил).

**Ответы по существу, только проверенные факты; гипотезы, допущения и ограничения обозначать явно — обязательные правила `agent-rules`, раздел 2.1** (`[ПРОВЕРЕНО]`, `[НЕ ПРОВЕРЕНО]`, `[ГИПОТЕЗА]`, `[ДОПУЩЕНИЕ: …]`, `[БЛОКИРОВКА]`).

**Поиск по коду — сначала граф:** graphify установлен (0.9.127). Если есть `graphify-out/graph.json` — начинай с `graphify query "…"`, связи — `graphify path "A" "B"`, обзор — `graphify-out/wiki/index.md`. Факты сверяй с исходниками. Обновление графа — после правок кода.

## Структура репозитория

```
F:\GitHUbe\List VTM\
├── project_rules_v3_1.md        # исходник регламента (не редактировать)
├── AGENTS.md                    # этот файл — точка входа
├── README.md                    # назначение, запуск, тесты (заполняется на инициализации)
├── skills-lock.json             # фактические версии сторонних инструментов
├── .gitignore
├── .agent/
│   ├── adapter.md               # профиль клиента и способ загрузки скиллов
│   └── skills/
│       ├── agent-rules/SKILL.md       # главный источник правил процесса
│       ├── role-analyst/SKILL.md      # …
│       ├── role-system-analyst/SKILL.md
│       ├── role-designer/SKILL.md
│       ├── role-developer/SKILL.md
│       ├── role-tester/SKILL.md
│       ├── role-system-developer/SKILL.md
│       ├── role-final-analyst/SKILL.md
│       └── testing/SKILL.md           # тестовый харнесс
├── doc/                         # рабочие документы (в релиз не входят)
│   ├── bootstrap/               # inventory.md, plan.md, status.json, report.md
│   ├── project-context.md, session-state.md, tools.md, specs-status.md, nfr.md
│   ├── specs/<фича>/spec.md
│   └── adr/NNNN-<тема>.md
└── docs/                        # пользовательская документация (в релиз)
```

## Команды

| Действие | Команда |
|---|---|
| Запуск | `npm run dev` |
| Автономный HTML | `npm run build:standalone` |
| PWA | `npm run build:pwa` |
| Тесты | `npm run test:coverage`, `npm run test:e2e` (после сборок) |
| Линтер/типы | `npm run lint`, `npm run typecheck`, `npm run format:check` |

## Скиллы модулей

Модульные скиллы: `.agent/skills/engine-resources/SKILL.md`, `.agent/skills/database-companion/SKILL.md`, `.agent/skills/character-sheet/SKILL.md`. Правило актуальности: правка, меняющая ключевые файлы, публичный интерфейс, формат данных или связи модуля, обновляет его `SKILL.md` в том же изменении (`agent-rules`, раздел 6.3).

Ролевые скиллы (загружаются вручную или нативно, см. `.agent/adapter.md`): `role-analyst`, `role-system-analyst`, `role-designer`, `role-developer`, `role-tester`, `role-system-developer`, `role-final-analyst`.

## Фронтенд

Утверждённый визуальный источник — `legacy/vtm_sheet_design.html` (копия актуального макета). Правила и токены — `docs/DESIGN_SYSTEM.md`, актуальные требования — `docs/requirements/REQUIREMENTS-design-update.md`; базовое ТЗ — `docs/REQUIREMENTS.md`. При расхождении визуальных указаний приоритет последних требований пользователя. Сохранять классический двухстраничный лист и шесть вкладок, эмблему клана только фоном. Изменения утверждённого оформления — после согласования. Расшифровка проверки содержит только фактически применённые сторонние эффекты; базовые характеристики и ручной ввод отображаются в собственных полях. Оригиналы legacy сохраняются без изменений. Материалы `Librari/` использовать после проверки источников и редакции; демонстрационные механики маркировать.
