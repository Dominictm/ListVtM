# Реестр спек (doc/specs-status.md)

Формат: одна запись на фичу; статусы: DRAFT → REVIEW → FROZEN → AUTHORIZED → IMPLEMENTING → VERIFYING → AWAITING_ACCEPTANCE → DONE; BLOCKED — с причиной и предыдущим статусом. После приёмки запись переносится в раздел архива, комплект — в `doc/specs/archive/`.

## Рабочие фичи

| Фича | Статус | Документ | Следующее действие |
|---|---|---|---|
| Кровь, Человечность и Пути | AWAITING_ACCEPTANCE | [spec.md](specs/blood-morality/spec.md), [отчёт](specs/blood-morality/implementation-report.md) | Пользовательская приёмка первой вертикали |
| Специализации, проверки и эффекты | VERIFYING | [spec.md](specs/specializations-rolls/spec.md), [отчёт](specs/specializations-rolls/implementation-report.md) | Этап 1 реализован; общий порог покрытия не достигнут |
| Боевые и ресурсные эффекты | VERIFYING | [spec.md](specs/combat-resource-effects/spec.md) | Этап 2 реализован; общий порог покрытия не достигнут |
| Сверка библиотечных эффектов | IMPLEMENTING | [spec.md](specs/library-effects-verification/spec.md) | Этап 3: продолжение индивидуальной сверки источников (16/984 имеют подключённый проверенный объём) |
| Структурированный список специализаций | VERIFYING | [spec.md](specs/specialization-list/spec.md) | Vitest 83/83, Playwright 15/15; общий порог покрытия не достигнут |
| Проверки без способностей | VERIFYING | [spec.md](specs/untrained-abilities/spec.md) | Проверка категорий и разрешения Рассказчика |

## Архив

| Фича | Статус | Документ | Приёмка |
|---|---|---|---|
| Библиотека вампиров (интеграция Librari + новые категории) | DONE | [spec.md](archive/library-vampire/spec.md) | 2026-12-23: 4/4 критериев §14, Vitest 46/46, Playwright 10/10; известное ограничение — `test:coverage` ниже порога из-за `src/components/ui` (вне скоупа, решение пользователя) |

Сводка: 6 рабочих фич (1 AWAITING_ACCEPTANCE, 1 IMPLEMENTING, 4 VERIFYING), 1 в архиве (1 DONE).
