import { useRef, useState } from 'react'
import clans from '../../assets/clans.json'
import {
  attributes,
  abilities,
  passportFields,
  dossierFields,
  traitLabels,
  abilityCategories,
  abilityCategoryLabels,
  type AbilityCategory,
} from '../../data/traits'
import { virtueNames } from '../../data/moralPaths'
import { type Character, newId } from '../../database/model'
import { generationFor, pathFor } from '../../engine/resources'
import { Markers } from '../../components/Markers'
import { Field } from '../../components/Field'
import { BloodPanel, GenerationEditor, MoralityPanel, type Edit } from './Resources'
import { Specializations } from './Specializations'
import { traitChoices, traitName } from '../../database/specializations'
import { Effects } from './Effects'
import { activateVerifiedPower } from '../../engine/combatEffects'
import { verifiedPower } from '../../engine/libraryEffects'

export const clanThemes = clans as Record<string, string>
export const clanImages = Object.fromEntries(
  Object.entries(
    import.meta.glob('../../assets/clans/*', {
      eager: true,
      query: '?url',
      import: 'default',
    }) as Record<string, string>,
  ).map(([name, url]) => [name.split('/').at(-1)!.split('.')[0], url]),
)
export function getClanKey(c: Character) {
  return Object.hasOwn(clanThemes, c.clan)
    ? c.clan
    : (Object.keys(clanThemes).find((k) => clanThemes[k].toLowerCase() === c.clan.toLowerCase()) ??
        'custom')
}
export async function toImage(file: File): Promise<string> {
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw new Error('Выберите PNG, JPG или WebP размером до 12 МБ.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const data = String(reader.result)
      const image = new Image()
      image.onload = () => resolve(data)
      image.onerror = () => reject(new Error('Не удалось открыть изображение.'))
      image.src = data
    }
    reader.onerror = () => reject(new Error('Ошибка чтения изображения.'))
    reader.readAsDataURL(file)
  })
}
export function Passport({
  c,
  edit,
  editing,
  onError,
}: {
  c: Character
  edit: Edit
  editing: boolean
  onError: (s: string) => void
}) {
  const clan = getClanKey(c)
  const portraitDialog = useRef<HTMLDialogElement>(null)
  return (
    <div className="identity">
      <h2 className="sheet-title">
        Лист персонажа<small>Vampire: The Masquerade · V20</small>
      </h2>
      <div className="profile">
        <div className="portrait-area">
          {c.portrait ? (
            <button
              className="portrait"
              onClick={() => portraitDialog.current?.showModal()}
              aria-label="Посмотреть портрет"
            >
              <img src={c.portrait} alt="Портрет персонажа" />
            </button>
          ) : (
            <div className="portrait portrait-empty">
              <strong>Портрет</strong>
            </div>
          )}
          {c.portrait && (
            <dialog ref={portraitDialog} aria-label="Просмотр портрета">
              <div className="dialogbody">
                <img
                  className="portrait-dialog-img"
                  src={c.portrait}
                  alt="Портрет в полном кадре"
                />
              </div>
              <div className="dialogfoot">
                <button onClick={() => portraitDialog.current?.close()}>Закрыть портрет</button>
              </div>
            </dialog>
          )}
          {editing && (
            <>
              <label className="portrait-upload">
                Загрузить портрет
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    try {
                      const portrait = await toImage(f)
                      await edit((v) => ({ ...v, portrait }))
                    } catch (err) {
                      onError(String(err))
                    }
                  }}
                />
              </label>
              {c.portrait && (
                <button
                  onClick={() => {
                    if (window.confirm('Удалить портрет?'))
                      void edit((v) => ({ ...v, portrait: '' }))
                  }}
                >
                  Удалить портрет
                </button>
              )}
            </>
          )}
        </div>
        <div className="identity-info">
          {editing ? (
            <Field
              label="Имя персонажа"
              value={c.name}
              onChange={(name) => void edit((v) => ({ ...v, name: name.trim() || 'Без имени' }))}
            />
          ) : (
            <h1>{c.name}</h1>
          )}
          <div className="meta">
            <label className="clan-field">
              Клан{' '}
              <select
                disabled={!editing}
                value={clan}
                onChange={(e) => {
                  const clan = e.target.value
                  void edit((v) => ({ ...v, clan }))
                }}
              >
                {Object.entries(clanThemes).map(([k, n]) => (
                  <option key={k} value={k}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            {clan === 'custom' && (
              <Field
                label="Авторский клан"
                disabled={!editing}
                value={c.customClan || c.clan}
                onChange={(customClan) => void edit((v) => ({ ...v, clan: 'custom', customClan }))}
              />
            )}
          </div>
          <div className="passport-grid">
            {passportFields.map(([k, label]) =>
              editing ? (
                <Field
                  key={k}
                  label={label}
                  value={c.passport[k] ?? ''}
                  onChange={(value) =>
                    void edit((v) => ({ ...v, passport: { ...v.passport, [k]: value } }))
                  }
                />
              ) : (
                <div className="passport-field" key={k}>
                  <span>{label}</span>
                  <strong>{c.passport[k] || '—'}</strong>
                </div>
              ),
            )}
            {editing ? (
              <GenerationEditor key={c.generation} c={c} edit={edit} />
            ) : (
              <div className="passport-field">
                <span>Поколение</span>
                <strong>{c.generation}</strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
export function OwnedEditor({
  c,
  edit,
  editing,
  category,
}: {
  c: Character
  edit: Edit
  editing: boolean
  category: string
}) {
  const entries = c.owned.filter((e) =>
    category === 'discipline'
      ? ['discipline', 'ritual', 'path'].includes(e.category)
      : category === 'other'
        ? !['discipline', 'ritual', 'path', 'merit', 'flaw'].includes(e.category)
        : e.category === category,
  )
  const [name, setName] = useState('')
  const [kind, setKind] = useState(category)
  const [actionCounts, setActionCounts] = useState<Record<string, number>>({})
  return (
    <div className="list">
      {entries.map((e) => (
        <div className="owned-row" key={e.id}>
          <strong>{e.name}</strong>
          <Markers
            name={e.name}
            value={e.rating}
            max={generationFor(c.generation, c.customLimits)?.maxTrait ?? 5}
            onChange={
              editing
                ? (n) =>
                    void edit((v) => ({
                      ...v,
                      owned: v.owned.map((x) => (x.id === e.id ? { ...x, rating: n } : x)),
                    }))
                : undefined
            }
          />
          {!editing && verifiedPower(e) === 'discipline-potence' && e.rating > 0 && (
            <button onClick={() => void edit((v) => activateVerifiedPower(v, e.id))}>
              Могущество: автоуспехи на ход (1 кровь)
            </button>
          )}
          {!editing && verifiedPower(e) === 'discipline-celerity' && e.rating > 0 && (
            <div className="resource-controls">
              <label>
                Дополнительные действия
                <input
                  type="number"
                  min="1"
                  max={Math.min(5, e.rating)}
                  value={actionCounts[e.id] ?? 1}
                  onChange={(event) =>
                    setActionCounts((v) => ({ ...v, [e.id]: Number(event.target.value) }))
                  }
                />
              </label>
              <button
                onClick={() =>
                  void edit((v) => activateVerifiedPower(v, e.id, actionCounts[e.id] ?? 1))
                }
              >
                Активировать Стремительность
              </button>
            </div>
          )}
          {editing ? (
            <Field
              label="Заметка"
              value={e.note}
              onChange={(note) =>
                void edit((v) => ({
                  ...v,
                  owned: v.owned.map((x) => (x.id === e.id ? { ...x, note } : x)),
                }))
              }
            />
          ) : (
            e.note && <p>{e.note}</p>
          )}
          {editing && (
            <button
              onClick={() => {
                if (window.confirm('Удалить запись?'))
                  void edit((v) => ({ ...v, owned: v.owned.filter((x) => x.id !== e.id) }))
              }}
            >
              Удалить с листа
            </button>
          )}
        </div>
      ))}
      {editing && (
        <div className="resource-controls">
          {category === 'discipline' && (
            <select
              aria-label="Тип способности"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="discipline">Дисциплина</option>
              <option value="ritual">Ритуал</option>
              <option value="path">Магический путь</option>
            </select>
          )}
          <input
            aria-label="Название записи"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button
            disabled={!name.trim()}
            onClick={async () => {
              if (
                await edit((v) => ({
                  ...v,
                  owned: [
                    ...v.owned,
                    {
                      id: newId(),
                      name: name.trim(),
                      category: kind,
                      rating: 0,
                      note: '',
                      formula: '',
                      difficulty: 6,
                      bonus: 0,
                      author: true,
                      source: '',
                    },
                  ],
                }))
              )
                setName('')
            }}
          >
            Добавить
          </button>
        </div>
      )}
    </div>
  )
}

export function Sheet({
  c,
  edit,
  editing,
  onRoll,
}: {
  c: Character
  edit: Edit
  editing: boolean
  onRoll: (seed?: string) => void
}) {
  const limit = generationFor(c.generation, c.customLimits)?.maxTrait ?? 5
  const path = pathFor(c)
  const extra = Object.entries(c.traits).filter(([key]) => !Object.hasOwn(traitLabels, key))
  const [extraName, setExtraName] = useState('')
  const groups = (groupsToRender: typeof attributes) => (
    <div className="groups">
      {groupsToRender.map((group) => (
        <div className="group" key={group.name}>
          <h3>{group.name}</h3>
          {group.entries.map(([key, label]) => (
            <div className="trait-row" key={key}>
              <button className="trait-name" disabled={editing} onClick={() => onRoll(key)}>
                {label}
              </button>
              <Markers
                name={label}
                value={c.traits[key] ?? 0}
                max={limit}
                onChange={
                  editing
                    ? (n) => void edit((v) => ({ ...v, traits: { ...v.traits, [key]: n } }))
                    : undefined
                }
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
  return (
    <main className="main">
      <section className="panel">
        <header className="sectionhead">
          <h2>Характеристики</h2>
        </header>
        {groups(attributes)}
      </section>
      <section className="panel">
        <header className="sectionhead">
          <h2>Способности</h2>
        </header>
        {groups(abilities)}
        {extra.map(([key, value]) => (
          <div key={key} className="trait-row">
            {editing ? (
              <input
                key={traitName(c, key)}
                className="lined-field custom-trait-name"
                aria-label={`Переименовать: ${traitName(c, key)}`}
                defaultValue={traitName(c, key)}
                onBlur={(e) => {
                  const input = e.currentTarget
                  const name = input.value.trim()
                  if (!name || name === traitName(c, key)) {
                    input.value = traitName(c, key)
                    return
                  }
                  void edit((v) => {
                    if (
                      traitChoices(v).some(
                        (trait) =>
                          trait.id !== key &&
                          (trait.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru') ||
                            trait.id === name),
                      )
                    )
                      throw new Error('Характеристика с таким названием уже существует.')
                    return { ...v, customTraitNames: { ...v.customTraitNames, [key]: name } }
                  }).then((saved) => {
                    if (!saved) input.value = traitName(c, key)
                  })
                }}
              />
            ) : (
              <button className="trait-name" onClick={() => onRoll(key)}>
                {traitName(c, key)}
              </button>
            )}
            <Markers
              name={traitName(c, key)}
              value={value}
              max={limit}
              onChange={
                editing
                  ? (n) => void edit((v) => ({ ...v, traits: { ...v.traits, [key]: n } }))
                  : undefined
              }
            />
            {editing && (
              <select
                aria-label={`Категория: ${traitName(c, key)}`}
                value={c.customAbilityCategories[key] ?? ''}
                onChange={(e) => {
                  const category = e.target.value as AbilityCategory | ''
                  void edit((v) => {
                    const customAbilityCategories = { ...v.customAbilityCategories }
                    if (category) customAbilityCategories[key] = category
                    else delete customAbilityCategories[key]
                    return { ...v, customAbilityCategories }
                  })
                }}
              >
                <option value="">Без категории</option>
                {abilityCategories.map((category) => (
                  <option key={category} value={category}>
                    {abilityCategoryLabels[category]}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
        {editing && (
          <div className="resource-controls">
            <input
              value={extraName}
              aria-label="Авторская характеристика"
              onChange={(e) => setExtraName(e.target.value)}
            />
            <button
              disabled={
                !extraName.trim() ||
                traitChoices(c).some(
                  (trait) =>
                    trait.id === extraName.trim() ||
                    trait.name.toLocaleLowerCase('ru') === extraName.trim().toLocaleLowerCase('ru'),
                )
              }
              onClick={async () => {
                const name = extraName.trim()
                const key = `custom_${newId().replaceAll('-', '')}`
                if (
                  await edit((v) => {
                    if (
                      traitChoices(v).some(
                        (trait) =>
                          trait.id === name ||
                          trait.name.toLocaleLowerCase('ru') === name.toLocaleLowerCase('ru'),
                      )
                    )
                      throw new Error('Характеристика с таким названием уже существует.')
                    return {
                      ...v,
                      traits: { ...v.traits, [key]: 0 },
                      customTraitNames: { ...v.customTraitNames, [key]: name },
                    }
                  })
                )
                  setExtraName('')
              }}
            >
              Добавить характеристику
            </button>
          </div>
        )}
      </section>
      <section className="panel">
        <header className="sectionhead">
          <h2>Преимущества</h2>
        </header>
        <div className="advantage-grid">
          <div className="subblock">
            <h3>Дисциплины</h3>
            <OwnedEditor c={c} edit={edit} editing={editing} category="discipline" />
          </div>
          <div className="subblock">
            <h3>Факты биографии</h3>
            <Field
              label="Дополнения"
              multiline
              disabled={!editing}
              value={c.backgrounds}
              onChange={(backgrounds) => void edit((v) => ({ ...v, backgrounds }))}
            />
          </div>
          <div className="subblock">
            <h3>Добродетели</h3>
            {[
              ...(path?.virtues ?? (['conscience', 'selfcontrol'] as const)),
              'courage' as const,
            ].map((key) => (
              <div className="trait-row" key={key}>
                <span>{virtueNames[key]}</span>
                <Markers
                  name={virtueNames[key]}
                  value={c.virtues[key]}
                  max={5}
                  onChange={
                    editing
                      ? (n) => void edit((v) => ({ ...v, virtues: { ...v.virtues, [key]: n } }))
                      : undefined
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="bottom-grid">
        <div className="subblock">
          <Specializations c={c} edit={edit} editing={editing} />
        </div>
        <div className="subblock">
          <MoralityPanel c={c} edit={edit} editing={editing} />
          <BloodPanel c={c} edit={edit} />
        </div>
        <div className="subblock">
          <h3 className="paper-subhead">Здоровье</h3>
          {c.healthStatus !== 'active' && (
            <p role="status">{c.healthStatus === 'torpor' ? 'Торпор' : 'Окончательная смерть'}</p>
          )}
          {editing && (
            <label className="text-field">
              Состояние здоровья
              <select
                value={c.healthStatus}
                onChange={(e) => {
                  const healthStatus = e.target.value as Character['healthStatus']
                  void edit((v) => ({ ...v, healthStatus }))
                }}
              >
                <option value="active">Активен</option>
                <option value="torpor">Торпор</option>
                <option value="dead">Окончательная смерть</option>
              </select>
            </label>
          )}
          {[
            'Помят',
            'Легко ранен',
            'Ранен',
            'Серьёзно ранен',
            'Тяжело ранен',
            'Едва жив',
            'При смерти',
          ].map((label, i) => (
            <button
              className="health-row"
              key={label}
              aria-label={label + ': ' + (c.damages[i] || 'нет урона')}
              onClick={() =>
                void edit((v) => {
                  const kinds = ['', 'bashing', 'lethal', 'aggravated'] as const
                  return {
                    ...v,
                    damages: v.damages.map((d, j) =>
                      j === i ? kinds[(kinds.indexOf(d) + 1) % 4] : d,
                    ),
                  }
                })
              }
            >
              <span>{label}</span>
              <span>{['0', '−1', '−1', '−2', '−2', '−5', '—'][i]}</span>
              <i className={'health ' + (c.damages[i] === 'aggravated' ? 'agg' : c.damages[i])}>
                {{ '': '', bashing: '/', lethal: '×', aggravated: '*' }[c.damages[i]]}
              </i>
            </button>
          ))}
          <p className="rule-note">Штрафы ранений применяются к физическим проверкам.</p>
          <Field
            label="Клановый изъян"
            disabled={!editing}
            value={c.flaw}
            onChange={(flaw) => void edit((v) => ({ ...v, flaw }))}
          />
          <Field
            label="Опыт"
            type="number"
            disabled={!editing}
            value={String(c.experience)}
            onChange={(n) => void edit((v) => ({ ...v, experience: Number(n) }))}
          />
          <details>
            <summary>Журнал ресурсов</summary>
            {c.journal
              .slice()
              .reverse()
              .map((e, i) => (
                <p key={i}>
                  {new Date(e.at).toLocaleString('ru')}: {e.detail} {e.reason && ' · ' + e.reason}
                </p>
              ))}
          </details>
        </div>
      </div>
    </main>
  )
}
export function Dossier({ c, edit, editing }: { c: Character; edit: Edit; editing: boolean }) {
  return (
    <div className="dossier">
      <div>
        <h3 className="paper-subhead">Достоинства и недостатки</h3>
        <OwnedEditor c={c} edit={edit} editing={editing} category="merit" />
        <OwnedEditor c={c} edit={edit} editing={editing} category="flaw" />
        <h3 className="paper-subhead">Другие параметры</h3>
        <OwnedEditor c={c} edit={edit} editing={editing} category="other" />
        <Effects c={c} edit={edit} editing={editing} />
      </div>
      <div>
        {dossierFields.map(([key, label]) => (
          <Field
            key={key}
            label={label}
            multiline={['biography', 'goals', 'appearance', 'allies', 'contacts', 'notes'].includes(
              key,
            )}
            disabled={!editing}
            value={c.dossier[key] ?? ''}
            onChange={(value) =>
              void edit((v) => ({ ...v, dossier: { ...v.dossier, [key]: value } }))
            }
          />
        ))}
        {Object.entries(c.dossier)
          .filter(([key]) => !dossierFields.some(([id]) => id === key) && key !== 'combatText')
          .map(([key, value]) => (
            <Field
              key={key}
              label={
                (
                  {
                    importNotice: 'Примечание миграции',
                    meritNotes: 'Достоинства и недостатки (макет)',
                    otherTraits: 'Другие параметры (макет)',
                    ritualNotes: 'Ритуалы (макет)',
                    hair: 'Волосы',
                    eyes: 'Глаза',
                    nationality: 'Национальность',
                    origin: 'Происхождение',
                  } as Record<string, string>
                )[key] ?? key
              }
              multiline
              disabled={!editing}
              value={value}
              onChange={(text) =>
                void edit((v) => ({ ...v, dossier: { ...v.dossier, [key]: text } }))
              }
            />
          ))}
      </div>
    </div>
  )
}
