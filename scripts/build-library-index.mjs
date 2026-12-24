// Генератор индекса библиотеки: Librari/ (+ карточки Sanguine) → src/data/library/*.json.
// Шаг: npm run library:index. Актуальность ловит тест F10 (tests/library-index.test.ts).
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
  parseBiography,
  parseDiscipline,
  parseJsonItem,
  parseRitual,
  parseSimpleCard,
  parseThaumaturgyPaths,
  slugify,
} from './library-parsers.mjs'

/** Порядок категорий = порядок фильтра в UI. LABELS — подписи RU. */
export const CATEGORY_ORDER = [
  'discipline',
  'thaumaturgy-path',
  'ritual',
  'clan',
  'sect',
  'title',
  'ghoul',
  'revenant',
  'sabbat-rite',
  'merit',
  'flaw',
  'background',
  'combo-discipline',
  'archetype',
  'specialization',
  'biography',
]

export const CATEGORY_LABELS = {
  discipline: 'Дисциплины',
  'thaumaturgy-path': 'Пути тауматургии',
  ritual: 'Ритуалы',
  clan: 'Кланы',
  sect: 'Секты',
  title: 'Титулы',
  ghoul: 'Гули',
  revenant: 'Ревенанты',
  'sabbat-rite': 'Обряды шабаша',
  merit: 'Достоинства',
  flaw: 'Недостатки',
  background: 'Дополнения',
  'combo-discipline': 'Комбо-дисциплины',
  archetype: 'Архетипы',
  specialization: 'Специализации',
  biography: 'Биографии',
}

/** P0-категории: пустая — ошибка сборки/теста (§8, F5). */
export const P0_CATEGORIES = ['discipline', 'ritual']

const MD_CARD_DIRS = [
  ['clan', 'clans'],
  ['sect', 'sects'],
  ['title', 'titles'],
  ['ghoul', 'ghouls'],
  ['revenant', 'revenant-families'],
  ['sabbat-rite', 'sabbat-rites'],
]

const THAUMATURGY_FILES = [
  ['thaumaturgy', 'disciplines/thaumaturgy.md'],
  ['dark-thaumaturgy', 'disciplines/dark-thaumaturgy.md'],
]

const JSON_SOURCES = [
  ['merit', 'merits', true],
  ['flaw', 'flaws', true],
  ['background', 'backgrounds', true],
  ['archetype', 'archetypes/archetypes.json', false],
  ['specialization', 'specializations/specializations.json', false],
  ['combo-discipline', 'combo_disciplines.json', false],
]

const ATTRIBUTION =
  'Биографии предоставлены проектом Sanguine (VTM-project-Claude, cities/**/characters/vampires). ' +
  'Справочник Librari/ — V20 и дополнительные источники; статусы сверки — в карточках записей.'

function readText(path) {
  // BOM в начале файла ломает поиск H1 — срезаем (§8, кириллица/кодировки).
  return readFileSync(path, 'utf8').replace(/^﻿/, '')
}

function listMdFiles(dirPath) {
  if (!existsSync(dirPath)) return []
  return readdirSync(dirPath, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.md') && !/^_/i.test(e.name))
    .map((e) => e.name)
    .filter((name) => !/^README\.md$/i.test(name))
    .sort()
}

function listJsonFiles(dirPath) {
  if (!existsSync(dirPath)) return []
  return readdirSync(dirPath, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith('.json') && !/^_/i.test(e.name))
    .map((e) => e.name)
    .sort()
}

function walkMdFiles(dirPath, acc = []) {
  if (!existsSync(dirPath)) return acc
  for (const entry of readdirSync(dirPath, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const full = join(dirPath, entry.name)
    if (entry.isDirectory()) {
      if (/^_/.test(entry.name)) continue
      walkMdFiles(full, acc)
    } else if (entry.name.endsWith('.md')) acc.push(full)
  }
  return acc
}

/**
 * Собирает все категории из источников. Возвращает
 * { items: Record<kind, LibraryItem[]>, report: { counts, skipped, missing[] } }.
 */
export function collectCategories(root) {
  const lib = join(root, 'Librari')
  const items = {}
  const skipped = []
  const missing = []
  const add = (kind, list) => {
    items[kind] = [...(items[kind] ?? []), ...list]
  }

  // Дисциплины (кроме файлов путей тауматургии и README).
  const disciplineFiles = listMdFiles(join(lib, 'disciplines')).filter(
    (name) => !/^README\.md$/i.test(name) && !/^(thaumaturgy|dark-thaumaturgy)\.md$/i.test(name),
  )
  add(
    'discipline',
    disciplineFiles.flatMap((name) => {
      const slug = name.replace(/\.md$/i, '')
      const item = parseDiscipline(slug, readText(join(lib, 'disciplines', name)))
      if (!item) skipped.push(`disciplines/${name} (нет H1)`)
      return item ? [item] : []
    }),
  )

  // Пути тауматургии (P2.1): H2-секции thaumaturgy*.md.
  add(
    'thaumaturgy-path',
    THAUMATURGY_FILES.flatMap(([fileSlug, rel]) => {
      const path = join(lib, rel)
      if (!existsSync(path)) {
        missing.push(rel)
        return []
      }
      return parseThaumaturgyPaths(fileSlug, readText(path))
    }),
  )

  // Ритуалы.
  add(
    'ritual',
    listMdFiles(join(lib, 'rituals')).flatMap((name) => {
      const slug = name.replace(/\.md$/i, '')
      const item = parseRitual(slug, readText(join(lib, 'rituals', name)))
      if (!item) skipped.push(`rituals/${name} (нет H1)`)
      return item ? [item] : []
    }),
  )

  // Простые карточки (кланы, секты, титулы, гули, ревенанты, обряды шабаша).
  for (const [kind, dir] of MD_CARD_DIRS) {
    add(
      kind,
      listMdFiles(join(lib, dir)).flatMap((name) => {
        const slug = name.replace(/\.md$/i, '')
        const item = parseSimpleCard(kind, slug, readText(join(lib, dir, name)))
        if (!item) skipped.push(`${dir}/${name} (нет H1)`)
        return item ? [item] : []
      }),
    )
  }

  // JSON-категории (мериты, недостатки, фоны, архетипы, специализации, комбо).
  for (const [kind, rel, isDir] of JSON_SOURCES) {
    const path = join(lib, rel)
    const names = isDir ? listJsonFiles(path) : existsSync(path) ? [rel.split('/').at(-1)] : []
    if (!names.length && !existsSync(path)) missing.push(rel)
    add(
      kind,
      names.flatMap((name) => {
        const full = isDir ? join(path, name) : path
        const raw = JSON.parse(readText(full))
        if (!Array.isArray(raw)) {
          skipped.push(`${rel} (не массив)`)
          return []
        }
        return raw.map((entry) => parseJsonItem(kind, entry, kind))
      }),
    )
  }

  // Биографии Sanguine (P2.2): cities/**/characters/vampires/**/*.md без _deleted.
  const bioRoot = resolve(root, '..', 'VTM-project-Claude', 'cities')
  if (!existsSync(bioRoot)) {
    missing.push('../VTM-project-Claude/cities')
  } else {
    const cards = walkMdFiles(bioRoot).filter(
      (p) => /[\\/]characters[\\/]vampires[\\/]/.test(p) && !/[\\/]_deleted[\\/]/.test(p),
    )
    add(
      'biography',
      cards.flatMap((path) => {
        const base = path.replace(/\.md$/i, '').split(/[\\/]/).at(-1)
        const city = path.split(/[\\/]/).at(-3) ?? ''
        const slug = slugify(`${city}-${base}`)
        const item = parseBiography(slug, readText(path))
        if (!item) skipped.push(`biography/${base} (нет H1)`)
        return item ? [item] : []
      }),
    )
  }

  // Детерминизм: сортировка по id, уникальность id (§8 — конфликт → ошибка).
  const errors = []
  for (const kind of Object.keys(items)) {
    items[kind].sort((a, b) => a.id.localeCompare(b.id))
    const seen = new Set()
    for (const item of items[kind]) {
      if (seen.has(item.id)) errors.push(`Дубль id в ${kind}: ${item.id}`)
      seen.add(item.id)
    }
  }
  for (const kind of P0_CATEGORIES) {
    if (!items[kind]?.length) errors.push(`P0-категория пуста: ${kind}`)
  }

  const counts = {}
  for (const kind of CATEGORY_ORDER) counts[kind] = items[kind]?.length ?? 0
  return { items, report: { counts, skipped, missing, errors } }
}

/**
 * Строит файлы индекса в памяти (детерминированно).
 * Возвращает { files: Record<'index.json'|'<kind>.json', string>, report }.
 */
export function buildIndex(root) {
  const { items, report } = collectCategories(root)
  const categories = CATEGORY_ORDER.filter((kind) => report.counts[kind] > 0).map((kind) => ({
    kind,
    label: CATEGORY_LABELS[kind],
    count: report.counts[kind],
  }))
  const index = { attribution: ATTRIBUTION, categories }
  const files = { 'index.json': `${JSON.stringify(index, null, 2)}\n` }
  for (const { kind } of categories) {
    files[`${kind}.json`] = `${JSON.stringify(items[kind], null, 2)}\n`
  }
  return { files, report }
}

function isMain() {
  const entry = process.argv[1]
  return entry && import.meta.url === pathToFileURL(entry).href
}

if (isMain()) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const out = join(root, 'src', 'data', 'library')
  const { files, report } = buildIndex(root)
  mkdirSync(out, { recursive: true })
  for (const [name, content] of Object.entries(files)) writeFileSync(join(out, name), content, 'utf8')
  console.log(`Библиотека: записано ${Object.keys(files).length} файлов в src/data/library/`)
  for (const kind of CATEGORY_ORDER) {
    if (report.counts[kind]) console.log(`  ${kind}: ${report.counts[kind]}`)
  }
  for (const line of report.skipped) console.warn(`  пропущен: ${line}`)
  for (const line of report.missing) console.warn(`  источник не найден: ${line}`)
  if (report.errors.length) {
    for (const line of report.errors) console.error(`  ОШИБКА: ${line}`)
    process.exit(1)
  }
}
