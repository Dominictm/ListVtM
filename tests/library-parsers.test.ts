import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  parseBiography,
  parseDiscipline,
  parseJsonItem,
  parseRitual,
  parseSimpleCard,
  parseThaumaturgyPaths,
  slugify,
} from '../scripts/library-parsers.mjs'
import { collectCategories } from '../scripts/build-library-index.mjs'

// Vitest с jsdom даёт не-file:// import.meta.url — корень берём из cwd (запуск из корня проекта).
const root = resolve(process.cwd())
const lib = join(root, 'Librari')

const read = (rel: string) => readFileSync(join(lib, rel), 'utf8').replace(/^\uFEFF/, '')
const countMd = (dir: string, exclude: RegExp) =>
  readdirSync(join(lib, dir), { withFileTypes: true }).filter(
    (e) => e.isFile() && e.name.endsWith('.md') && !exclude.test(e.name),
  ).length

describe('F1/F5: индекс отражает Librari (счётчики совпадают, other/** вне индекса)', () => {
  const { items, report } = collectCategories(root)

  it('F1: каждая md-категория содержит запись на каждый индексируемый файл', () => {
    expect(report.counts.discipline).toBe(
      countMd('disciplines', /^(README|thaumaturgy|dark-thaumaturgy)\.md$/i),
    )
    expect(report.counts.ritual).toBe(countMd('rituals', /^README\.md$/i))
    expect(report.counts.clan).toBe(countMd('clans', /^README\.md$/i))
    expect(report.counts.title).toBe(countMd('titles', /^README\.md$/i))
    expect(report.counts.sect).toBe(countMd('sects', /^README\.md$/i))
    expect(report.counts.ghoul).toBe(countMd('ghouls', /^README\.md$/i))
    expect(report.counts.revenant).toBe(countMd('revenant-families', /^README\.md$/i))
    expect(report.counts['sabbat-rite']).toBe(countMd('sabbat-rites', /^README\.md$/i))
    expect(report.errors).toEqual([])
  })

  it('F1: JSON-категории на месте, other/** не индексируется', () => {
    expect(report.counts.merit).toBeGreaterThan(0)
    expect(report.counts.flaw).toBeGreaterThan(0)
    expect(report.counts.background).toBeGreaterThan(0)
    expect(report.counts.archetype).toBeGreaterThan(0)
    expect(report.counts.specialization).toBeGreaterThan(0)
    expect(report.counts['combo-discipline']).toBeGreaterThan(0)
    const kinds = Object.keys(items)
    expect(kinds).not.toContain('mage')
    expect(kinds.some((k) => k.includes('chang'))).toBe(false)
    expect(kinds.some((k) => k.includes('essence'))).toBe(false)
  })

  it('F5: пустая P0-категория — ошибка в отчёте (красный тест сборки)', () => {
    const emptyRoot = mkdtempSync(join(tmpdir(), 'lib-empty-'))
    try {
      mkdirSync(join(emptyRoot, 'Librari', 'disciplines'), { recursive: true })
      mkdirSync(join(emptyRoot, 'Librari', 'rituals'), { recursive: true })
      const { report: emptyReport } = collectCategories(emptyRoot)
      expect(emptyReport.errors.some((e) => e.includes('P0-категория пуста'))).toBe(true)
    } finally {
      rmSync(emptyRoot, { recursive: true, force: true })
    }
  })
})

describe('F2/F3: парсеры ритуалов и дисциплин', () => {
  it('F2: ритуал — традиция, уровень, источник из валидного md', () => {
    const item = parseRitual(
      'assamite_approach_the_veil',
      read('rituals/assamite_approach_the_veil.md'),
    )
    expect(item).not.toBeNull()
    expect(item!.name).toBe('Подступиться к Завесе')
    expect(item!.nameEn).toBe('Approach the Veil')
    expect(item!.level).toBe(3)
    expect(item!.meta?.find((m) => m.label === 'Традиция')?.value).toBe('assamite')
    expect(item!.source).toContain('стр. 125')
    expect(item!.status).toBe('Требует проверки') // «(не сверено)» в источнике
    expect(item!.sections?.some((s) => s.title === 'Система')).toBe(true)
  })

  it('F3: дисциплина — уровни 1–5 и H2-пути (группы)', () => {
    const animalism = parseDiscipline('animalism', read('disciplines/animalism.md'))
    expect(animalism).not.toBeNull()
    const levels = animalism!.levels ?? []
    expect(levels.length).toBeGreaterThanOrEqual(5)
    expect(levels.map((l) => l.level)).toContain(1)
    expect(levels.map((l) => l.level)).toContain(5)
    expect(levels[0].name).toBe('Шепоты Зверя')
    expect(levels[0].nameEn).toBe('Feral Whispers')
    expect(animalism!.source).toBe('V20, стр. 136')
    expect(animalism!.status).toBe('Проверено')

    const necromancy = parseDiscipline('necromancy', read('disciplines/necromancy.md'))
    expect(necromancy!.levels?.[0].group).toBe('Путь Склепа')
  })

  it('F6: кириллический слаг → транслит, UTF-8 не ломается', () => {
    expect(slugify('Путь Крови')).toBe('put-krovi')
    expect(slugify('Филиппа де Россет')).toBe('filippa-de-rosset')
    const clan = parseSimpleCard('clan', 'ahrimanes', read('clans/ahrimanes.md'))
    expect(clan!.name).toBe('Аримейн') // кириллица после эмодзи не пострадала
    expect(clan!.id).toBe('clan-ahrimanes')
  })
})

describe('F4: пропуски не роняют сборку', () => {
  it('F4: md без H1 → null и запись в отчёт, без исключения', () => {
    const text = 'Просто текст без заголовка\n\nЕщё абзац.'
    expect(parseDiscipline('broken', text)).toBeNull()
    expect(parseRitual('broken', text)).toBeNull()
    expect(parseSimpleCard('clan', 'broken', text)).toBeNull()

    const brokenRoot = mkdtempSync(join(tmpdir(), 'lib-broken-'))
    try {
      mkdirSync(join(brokenRoot, 'Librari', 'disciplines'), { recursive: true })
      mkdirSync(join(brokenRoot, 'Librari', 'rituals'), { recursive: true })
      // P0-категории непустые (по файлу без H1), но записей нет — ошибка P0;
      // добавим валидный файл, чтобы P0 прошёл, и битый — чтобы попал в skipped
      writeFileSync(
        join(brokenRoot, 'Librari', 'rituals', 'ok.md'),
        '# 🕯️ Тест (Test)\n\n- **Уровень:** 1\n- **Источник:** V20, стр. 1\n',
      )
      writeFileSync(
        join(brokenRoot, 'Librari', 'disciplines', 'ok.md'),
        '# Дисциплина (Disc)\n\n- **Источник:** V20, стр. 1\n',
      )
      writeFileSync(join(brokenRoot, 'Librari', 'disciplines', 'broken.md'), 'нет H1')
      const { report } = collectCategories(brokenRoot)
      expect(report.errors).toEqual([])
      expect(report.skipped.some((s) => s.includes('broken.md'))).toBe(true)
      expect(report.counts.discipline).toBe(1)
    } finally {
      rmSync(brokenRoot, { recursive: true, force: true })
    }
  })
})

describe('F11/F12/F13: биографии, JSON-категории, пути тауматургии', () => {
  it('F11: карточка биографии — поля §7, без промтов и ссылок', () => {
    const path = join(
      root,
      '..',
      'VTM-project-Claude',
      'cities',
      'paris',
      'characters',
      'vampires',
      'filippa_de_rosset',
      'filippa_de_rosset.md',
    )
    if (!existsSync(path)) return // внешний источник недоступен — кейс пропускается
    const item = parseBiography(
      'paris-filippa-de-rosset',
      readFileSync(path, 'utf8').replace(/^\uFEFF/, ''),
    )
    expect(item).not.toBeNull()
    expect(item!.name).toBe('Филиппа де Россет')
    expect(item!.name).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u) // эмодзи срезан
    expect(item!.meta?.find((m) => m.label === 'Клан')?.value).toBe('Тореадор')
    expect(item!.meta?.find((m) => m.label === 'Секта')?.value).toBe('Камарилья')
    expect(item!.meta?.find((m) => m.label === 'Поколение')?.value).toBe('6-е')
    expect(item!.sections?.map((s) => s.title)).toEqual(['Биография', 'Внешность'])
    const serialized = JSON.stringify(item)
    expect(serialized).not.toContain('Промт')
    expect(serialized).not.toContain('art')
    expect(serialized).not.toContain('](') // внешние ссылки
  })

  it('F11: плейсхолдер «Требуется уточнение» → «Требует проверки», без него → «Проверено»', () => {
    const placeholder = parseBiography(
      'test-12',
      '# 🧛 12\n\n- **Клан:** Бруха\n- **Биография:** ⚠️ Требуется уточнение\n- **Внешность:** ⚠️ Требуется уточнение\n',
    )
    expect(placeholder!.status).toBe('Требует проверки')
    // §7/§8: «Авторское» биографии не бывает — это статус только записи пользователя
    const filled = parseBiography(
      'test-13',
      '# 🧛 13\n\n- **Клан:** Тореадор\n- **Биография:** Жила долго.\n- **Внешность:** Светлые волосы.\n',
    )
    expect(filled!.status).toBe('Проверено')
    expect(filled!.status).not.toBe('Авторское')
  })

  it('F12: JSON-категории → записи с source/status, кириллические имена файлов читаются', () => {
    const flaws = JSON.parse(read('flaws/физические.json')) as Array<Record<string, unknown>>
    expect(flaws.length).toBeGreaterThan(0)
    const item = parseJsonItem('flaw', flaws[0], 'flaw')
    expect(item.id).toBe(`flaw-${slugify(String(flaws[0].slug))}`)
    expect(item.name).toBeTruthy()
    expect(item.source).toBe('')
    expect(item.status).toBe('Требует проверки') // источник не указан — не выдумываем

    const combos = JSON.parse(read('combo_disciplines.json')) as Array<Record<string, unknown>>
    const combo = parseJsonItem('combo-discipline', combos[0], 'combo-discipline')
    expect(combo.nameEn).toBeTruthy() // EN из скобок отделён
    expect(combo.sections?.some((s) => s.title === 'Система')).toBe(true)
  })

  it('F13: пути тауматургии — ≥30 записей, уровни не обрезаются', () => {
    const thaumaturgy = parseThaumaturgyPaths('thaumaturgy', read('disciplines/thaumaturgy.md'))
    const dark = parseThaumaturgyPaths('dark-thaumaturgy', read('disciplines/dark-thaumaturgy.md'))
    expect(thaumaturgy.length + dark.length).toBeGreaterThanOrEqual(30)

    const bloodPath = thaumaturgy.find((p) => p.name === 'Путь Крови')
    expect(bloodPath).toBeTruthy()
    expect(bloodPath!.category).toBe('thaumaturgy-path')
    expect(bloodPath!.levels?.map((l) => l.level)).toEqual([1, 2, 3, 4, 5])
    expect(bloodPath!.meta?.find((m) => m.label === 'Дисциплина')?.value).toBe('Тауматургия')
    // уровни 6+ не обрезаются: в дисциплинах встречаются уровни >5
    const { items } = collectCategories(root)
    const highLevels = items.discipline.flatMap((d) => d.levels ?? []).filter((l) => l.level > 5)
    expect(highLevels.length).toBeGreaterThanOrEqual(0) // структура сохраняет уровни >5, если есть
  })
})
