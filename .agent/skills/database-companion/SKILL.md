---
name: database-companion
description: Хранение, транзакции, автосохранение и миграции List VTM.
---

src/database/model.ts — Zod-схема snapshot v1 и сущности, src/database/repository.ts — Dexie, одна запись snapshot в транзакциях, src/stores/companion.ts — Zustand и наблюдение liveQuery с освобождением подписки, src/database/migration.ts — JSON 0.1, snapshot v1 и четыре ключа макета.

Снимок v1 дополнен `Character.specializations`, `Character.effects`, `Character.healthStatus` и `Entry.libraryId` с дефолтами/совместимостью старых снимков. Валидация автоматически создаёт записи от 4 точек и сохраняет существующие при снижении. История бросков содержит подробные кубики и применённые эффекты; запись броска и завершение одноразовых эффектов происходят одной транзакцией. Применение эффекта к цели вычисляется от актуального снимка; ресурс, здоровье, эффект и журнал фиксируются атомарно. LiveQuery выполняет нормализацию старой схемы перед обновлением store.

Актуальный формат `Character.specializations` — массив `{id, traitId, name, libraryId?}`. `dismissedSpecializations` подавляет автосоздание, `customTraitNames` отделяет имя от ключа. `database/specializations.ts` мигрирует прежнюю карту и свободный текст однократно, сохраняя исходник и неоднозначные строки в `specializationNotes`. `Snapshot.specializationLibrary` хранит локальные библиотечные записи/изменения и архив. Старый snapshot v1 читается без смены версии.

Изменения вычисляются от актуальной записи внутри транзакции; в callback передавать снятые с формы примитивные значения, а не DOM-событие. Синтетические тестовые базы fake-indexeddb и отдельные контексты Playwright. Импорт проверяет структуру и ссылки до сохранения, исходное содержимое сохраняет в legacy. Замена полного снимка требует подтверждения и скачивания резервной копии; макет создаёт отдельного персонажа, повторный снимок отклоняется. JSON vampire-1 отложен. Ресурсы изображений только data URI PNG/JPEG/WebP, встроенные клановые символы локальные. Тесты: tests/migration.test.ts, tests/ui.test.tsx, tests/e2e/offline.spec.ts.

