---
name: library
description: Библиотека вампиров: build-time индекс Librari + биографии Sanguine, ленивая загрузка категорий и read-only карточки.
---

`scripts/build-library-index.mjs` (+ `scripts/library-parsers.mjs`) читает `Librari/` и карточки `../VTM-project-Claude/cities/**/characters/vampires` и генерирует `src/data/library/index.json` (оглавление) + `<category>.json`; шаг — `npm run library:index`, контракт — `src/data/library/schema.ts` (Zod), UI — `src/features/library/Library.tsx`.

Парсеры чистые (без fs) и покрыты unit-тестами; BOM срезается при чтении, P0-категории (discipline, ritual) обязаны быть непустыми — иначе генератор падает. Файл без H1 пропускается с записью в отчёт, без исключения. Статус: пустой источник или «не сверено»/⚠️ → «Требует проверки»; «Авторское» — только запись пользователя. `other/**`, `_deleted/`, `README.md` и `relation-types.json` вне индекса; пути тауматургии — отдельная категория из H2-секций `thaumaturgy*.md`, пути морали (`moralPaths`) не мигрируются.

Категории грузятся лениво (dynamic import по выбору в фильтре, default «Дисциплины», «Все» — слияние с лимитом 100 и «Показать ещё»); библиотечные записи read-only («На лист» копирует Entry в `owned` персонажа), пользовательский CRUD — в `snapshot.library` без изменений. Актуальность индекса — красный тест F10 (`tests/library-index.test.ts`): изменил `Librari/` → пересобери `npm run library:index`. Тесты: `tests/library-parsers.test.ts` (F1–F6, F11–F13), `tests/library-ui.test.tsx` (U1–U4, U7–U12, F7), `tests/e2e/offline.spec.ts` (U13, U6), F8 — в `tests/migration.test.ts`.

Категория специализаций использует `src/data/specializationLibrary.ts` и `src/features/library/SpecializationLibrary.tsx`: встроенные 49 карточек преобразуются в каталог по ID способностей, локальные записи/изменения/архив — `snapshot.specializationLibrary`. «На лист» связывает запись с существующей характеристикой, а не `owned`. Отдельный импорт/экспорт JSON, клонирование, фильтр по ID, архив без удаления связей. `tests/specialization-list.test.ts`, `tests/e2e/specialization-list.spec.ts`.
