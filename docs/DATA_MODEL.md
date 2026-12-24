# Модель данных

[ПРОВЕРЕНО по legacy, строки 148–151, 192–193] Корневой JSON 0.1 содержит characters, currentId, library, history, settings. Ключ локального хранилища vtm20_companion, версии схемы нет.

| legacy | Проектируемая модель 0.2 |
|---|---|
| characters[]: id,name,player,chronicle,clan,generation,sire,nature,demeanor,concept,pathName,pathRating,backgrounds,notes,traits,owned,resources,virtues,extras | Character с исходными полями, стабильным id; generation сохраняется с нормализацией только после проверки |
| traits и virtues — словари значений | значения по stable traitId; definitions отдельно, неизвестные ключи сохраняются |
| owned[]: id,name,category,rating,note,formula,difficulty,bonus | OwnedEntry, снимок исходной записи и необязательная связь с библиотекой |
| library[]: id,name,category,level,description,formula,difficulty,bonus,author | LibraryEntry + edition/source/reviewStatus |
| resources: blood,will,health | исходные числовые значения без пересчёта по непроверенным правилам |
| history[]: formula,pool,diff,special,dice,extra,success,ones,net,botch,outcome,time,id,character | RollRecord с сохранением исходного времени и имени; characterId только если однозначен |
| settings: difficulty,ones; currentId | Settings и ActiveCharacter |

Предлагаемый экспорт: schemaVersion, exportedAt, characters, library, history, settings, activeCharacterId, traitDefinitions, legacyExtensions. Сначала читать и валидировать весь JSON, показать отчёт и ошибки, только после подтверждения писать в единой транзакции. Неизвестные поля сохранить в расширениях; невалидные записи не терять молча. Повторный импорт должен быть предсказуемым; политика слияния/замены согласуется. Резервная копия обязательна до замены. Исходный файл и старое хранилище сохраняются. Не сохранённые названия авторских характеристик восстановить из числовых ключей только с участием пользователя. Данные реальных персонажей не предоставлены.

## Миграция актуального дизайна

[ПРОВЕРЕНО по исходнику, строки 304–335,356–408,471–473] В макете четыре отдельных ключа localStorage.

| Ключ | Данные | Целевая сущность |
|---|---|---|
| vtm-sheet-design.profile.v2 | name, clan, customClan, fields с passportPlayer, passportNature, passportSire, passportDemeanor, passportConcept, sect, chronicle | Character паспорт, исходные строки и стабильный clanId |
| vtm-sheet-design.portrait.v2 | data:image/jpeg/png/webp;base64 | Asset с MIME, blob и ссылкой characterId |
| vtm-sheet-design.classic-notes.v3 | словарь ID полей data-save-note → string | Dossier, неизвестные ключи в legacyExtensions |
| vtm-sheet-design.background.v4 | visibility 0…100 | глобальные настройки оформления |

Значения групп, дисциплин, ресурсов и повреждений макета — JS-переменные, не сохраняются в localStorage. Пользовательские символы — object URL в памяти, восстановить их из закрытой вкладки невозможно. Не импортировать демонстрационные значения как реальные данные игрока. В оригинальном прототипе generation хранится строкой, в макете поле поколения не входит в passportFields.

Импорт исходного JSON 0.1 и четырёх ключей макета выполняется отдельными декодерами. Если доступны оба формата, показать отдельные снимки и предложить связать паспорт/портрет/досье с выбранным персонажем или создать нового; совпадение имени не является основанием для автоматического слияния. Предусмотреть безопасный локальный способ выгрузки ключей из исходного origin (макет не содержит кнопки экспорта). Не читать реальные данные без согласования. Для HTML/PWA с разными origin — перенос через JSON, без доступа к чужому localStorage. После успешной миграции записать версию и идентификатор исходного снимка, повторная миграция того же снимка идемпотентна; ошибки/сбой транзакции сохраняют старую БД.

Новые сущности: Character (паспорт, Dossier, permanent/temporary attributes/abilities/resources, damage slots, inventory, experience, effects, portraitAssetId), LibraryEntry (edition/source/status), RuleSet, EffectInstance, RollRecord (снимок расчёта, appliedModifiers, characterId), Asset (портреты и пользовательские символы, MIME/размер/контроль целостности), Settings (глобальные, включая назначение символов кланов). Экспорт одного персонажа включает связанные активы и данные; экспорт библиотеки/набора правил/полной базы имеет явный type и schemaVersion. Проверка ссылок, размеров и MIME, атомарная запись, восстановление и обратная совместимость обязательны. Политика разрешения конфликта импорта ожидает согласования.

Проектируемый контракт крови и морали уточнён в doc/specs/blood-morality/spec.md, §7. Источник Sanguine System (vampire-1) хранит bloodPool[] и отдельный bloodPoolCount для 3-го поколения, название path, рейтинг humanity, bearing.name/mod, постоянную и временную Волю. В List VTM предлагается единый числовой запас крови с производной сеткой и явным расходом за ход, ID морального пути и независимым рейтингом. Импорт vampire-1 — вопрос к согласованию, чтение файлов пользователей не проводилось.

