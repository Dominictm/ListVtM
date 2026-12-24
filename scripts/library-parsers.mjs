// Чистые функции парсера библиотеки Librari (без fs — тестируются из tests/).
// Используются scripts/build-library-index.mjs и unit-тестами (F1–F6, F11–F13).

const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
}

/** Транслит + безопасный слаг для id (латиница, [a-z0-9-]). */
export function slugify(text) {
  const mapped = String(text)
    .toLowerCase()
    .split('')
    .map((ch) => TRANSLIT[ch] ?? ch)
    .join('')
  const slug = mapped
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'item'
}

/** Срезает эмодзи/символы-украшения из начала заголовка. */
export function stripEmoji(text) {
  return String(text)
    .replace(
      /^[\p{Extended_Pictographic}\uFE0F\u200D\u2600-\u27BF\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}]+\s*/gu,
      '',
    )
    .trim()
}

/** «Анимализм (Animalism)» → { name: 'Анимализм', nameEn: 'Animalism' }. */
export function splitHeading(heading) {
  const clean = stripEmoji(heading)
  const en = clean.match(/^(.*?)\s*\(([^)]+)\)\s*$/)
  if (en) return { name: en[1].trim(), nameEn: en[2].trim() }
  return { name: clean, nameEn: '' }
}

/** Текст секции: trim + без финальных разделителей md (`---`). */
export function cleanBody(text) {
  return String(text)
    .replace(/\n?-{3,}\s*$/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\s+|\s+$/g, '')
}

/**
 * Поля шапки вида `- **Ключ:** значение`; многострочные значения
 * (отступ, пустые строки-абзацы) склеиваются в одно поле.
 */
export function parseListFields(text) {
  const fields = new Map()
  let current = null
  let buffer = null
  const flush = () => {
    if (current !== null && buffer !== null) {
      const value = buffer.join('\n').trim()
      if (value) fields.set(current, value)
      buffer = null
    }
  }
  for (const line of String(text).split(/\r?\n/)) {
    const m = line.match(/^-\s+\*\*(.+?):\*\*\s*(.*)$/)
    if (m) {
      flush()
      current = m[1].trim()
      if (m[2].trim()) fields.set(current, m[2].trim())
      else buffer = []
      continue
    }
    if (current !== null && buffer !== null) {
      if (line.trim() === '') {
        buffer.push('')
        continue
      }
      if (/^\s+\S/.test(line)) {
        buffer.push(line.trim())
        continue
      }
      flush()
    }
  }
  flush()
  return fields
}

/** Первая цитата `> ...` после шапки (подзаголовок карточки). */
export function parseQuote(text) {
  const lines = String(text).split(/\r?\n/)
  const quote = []
  let started = false
  for (const line of lines) {
    if (line.startsWith('>')) {
      started = true
      quote.push(line.replace(/^>\s?/, ''))
    } else if (started && line.trim() === '') break
    else if (started) break
  }
  return quote.join(' ').trim()
}

/** Разбивает текст на верхнеуровневые H2-секции: [{ title, body }]. */
export function splitSections(text, level = 2) {
  const re = new RegExp(`^#{${level}}\\s+(.+)$`, 'gm')
  const raw = String(text)
  const matches = [...raw.matchAll(re)]
  if (!matches.length) return []
  return matches.map((m, i) => {
    const start = m.index + m[0].length
    const end = i + 1 < matches.length ? matches[i + 1].index : raw.length
    return { title: m[1].trim(), body: raw.slice(start, end).replace(/^\s+|\s+$/g, '') }
  })
}

/** Все заголовки H2/H3 в порядке следования: [{ level, title, start, end }]. */
export function splitHeadings(text) {
  const raw = String(text)
  const matches = [...raw.matchAll(/^#{2,3}\s+(.+)$/gm)]
  return matches.map((m, i) => ({
    level: m[0].startsWith('###') ? 3 : 2,
    title: m[1].trim(),
    start: m.index,
    end: i + 1 < matches.length ? matches[i + 1].index : raw.length,
  }))
}

/** «Уровень 3 — Имя (EN)» → { level: 3, name, nameEn } либо null. */
export function parseLevelHeading(title) {
  const m = String(title).match(/^Уровень\s+(\d+)\s*(?:[—–-]\s*(.*))?$/i)
  if (!m) return null
  const rest = (m[2] ?? '').trim()
  const heading = rest ? splitHeading(rest) : { name: '', nameEn: '' }
  return { level: Number(m[1]), name: heading.name, nameEn: heading.nameEn }
}

/**
 * Статус записи по источнику (§7/§8): пусто, «не сверено» или маркер ⚠️
 * → «Требует проверки»; иначе «Проверено». Явный статус (opts.status) — приоритетен.
 */
export function statusFromSource(source, opts = {}) {
  if (opts.status) return opts.status
  const s = String(source ?? '').trim()
  if (!s || /не\s+сверено|требует|⚠/i.test(s)) return 'Требует проверки'
  return 'Проверено'
}

/** Сборка элемента индекса с id вида `<category>-<slug>`. */
export function makeItem(category, slug, data) {
  const source = (data.source ?? '').trim()
  return {
    id: `${category}-${slug}`,
    category,
    name: data.name,
    nameEn: data.nameEn ?? '',
    ...(data.level !== undefined && data.level !== null ? { level: data.level } : {}),
    description: data.description ?? '',
    source,
    status: statusFromSource(source, data),
    ...(data.meta?.length ? { meta: data.meta } : {}),
    ...(data.levels?.length ? { levels: data.levels } : {}),
    ...(data.sections?.length ? { sections: data.sections } : {}),
  }
}

/** Мета-поля из Map шапки, кроме исключённых ключей. */
export function metaFromHeader(fields, exclude = ['Источник']) {
  const meta = []
  for (const [label, value] of fields) {
    if (exclude.includes(label)) continue
    if (value) meta.push({ label, value })
  }
  return meta
}

/** Простая карточка: H1, шапка, цитата, секции H2 (кланы, титулы, секты, гули…). */
export function parseSimpleCard(category, slug, text) {
  const heading = String(text).match(/^#\s+(.+)$/m)
  if (!heading) return null
  const { name, nameEn } = splitHeading(heading[1])
  const fields = parseListFields(text)
  const source = fields.get('Источник') ?? ''
  const body = String(text).slice(heading.index + heading[0].length)
  const description = parseQuote(body)
  const sections = splitSections(body)
    .filter((s) => s.body.trim())
    .map((s) => ({ title: s.title, text: cleanBody(s.body) }))
  return makeItem(category, slug, {
    name,
    nameEn,
    source,
    description,
    meta: metaFromHeader(fields),
    sections,
  })
}

/** Ритуал (формат rituals/README.md): Традиция, Уровень, Источник, Литературное описание, Система. */
export function parseRitual(slug, text) {
  const heading = String(text).match(/^#\s+(.+)$/m)
  if (!heading) return null
  const { name, nameEn } = splitHeading(heading[1])
  const fields = parseListFields(text)
  const level = Number.parseInt(fields.get('Уровень') ?? '', 10)
  const tradition = fields.get('Традиция') ?? ''
  const source = fields.get('Источник') ?? ''
  const body = String(text).slice(heading.index + heading[0].length)
  const literary = body.match(/\*\*Литературное описание\.\*\*\s*([\s\S]*?)\*\*Система\.\*\*/)
  const system = body.match(/\*\*Система\.\*\*\s*([\s\S]*?)(?:\n\s*\n|$)/)
  const description = literary
    ? literary[1].trim()
    : body.replace(/^[\s\S]*?(?:\*\*Система\.\*\*)?/, '').trim() || body.trim()
  const sections = []
  if (system && system[1].trim()) sections.push({ title: 'Система', text: cleanBody(system[1]) })
  const meta = []
  if (tradition) meta.push({ label: 'Традиция', value: tradition })
  if (Number.isFinite(level)) meta.push({ label: 'Уровень', value: String(level) })
  return makeItem('ritual', slug, {
    name,
    nameEn,
    ...(Number.isFinite(level) ? { level } : {}),
    source,
    description: cleanBody(description.replace(/\s+/g, ' ')),
    meta,
    sections,
  })
}

/**
 * Дисциплина: H1 + шапка + цитата; уровни «Уровень N» из H2/H3
 * (H3-уровни группируются по H2-путям), прочие H2-секции — sections.
 */
export function parseDiscipline(slug, text) {
  const heading = String(text).match(/^#\s+(.+)$/m)
  if (!heading) return null
  const { name, nameEn } = splitHeading(heading[1])
  const fields = parseListFields(text)
  const source = fields.get('Источник') ?? ''
  const body = String(text).slice(heading.index + heading[0].length)
  const description = parseQuote(body)
  const headings = splitHeadings(body)
  const levels = []
  const sections = []
  // H2-путь группирует последующие H3-уровни (necromancy/assamite-sorcery);
  // у animalism уровни — самостоятельные H2, группа не назначается.
  let currentGroup = ''
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i]
    const inner = body.slice(h.start, h.end).replace(/^#{2,3}\s+.+$/m, '').trim()
    const info = parseLevelHeading(h.title)
    if (info) {
      levels.push({
        level: info.level,
        name: info.name,
        ...(info.nameEn ? { nameEn: info.nameEn } : {}),
        ...(h.level === 3 && currentGroup ? { group: currentGroup } : {}),
        description: cleanBody(inner),
      })
      continue
    }
    const next = headings[i + 1]
    const childLevels =
      h.level === 2 && next?.level === 3 && parseLevelHeading(next.title) !== null
    if (childLevels) {
      currentGroup = splitHeading(h.title).name
      // Проза между путём и первым уровнем — секция группы.
      const prose = cleanBody(body.slice(h.end, next.start))
      if (prose) sections.push({ title: currentGroup, text: prose })
      continue
    }
    if (h.level === 2) currentGroup = ''
    sections.push({ title: h.title, text: cleanBody(inner) })
  }
  return makeItem('discipline', slug, {
    name,
    nameEn,
    source,
    description,
    meta: metaFromHeader(fields),
    levels,
    sections,
  })
}

/**
 * Пути тауматургии (P2.1): каждая H2-секция thaumaturgy.md/dark-thaumaturgy.md —
 * отдельная запись; уровни H3 внутри секции не обрезаются (F13).
 */
export function parseThaumaturgyPaths(fileSlug, text) {
  const heading = String(text).match(/^#\s+(.+)$/m)
  if (!heading) return []
  const parent = splitHeading(heading[1])
  const fields = parseListFields(text)
  const source = fields.get('Источник') ?? ''
  const body = String(text).slice(heading.index + heading[0].length)
  const items = []
  for (const section of splitSections(body)) {
    const { name, nameEn } = splitHeading(section.title)
    const levelHeadings = splitHeadings(section.body).filter((h) => h.level === 3)
    const levels = levelHeadings
      .map((h) => parseLevelHeading(h.title))
      .filter(Boolean)
      .map((info, i) => ({
        level: info.level,
        name: info.name,
        ...(info.nameEn ? { nameEn: info.nameEn } : {}),
        description: cleanBody(
          section.body
            .slice(levelHeadings[i].start, levelHeadings[i].end)
            .replace(/^###\s+.+$/m, ''),
        ),
      }))
    const description = cleanBody(
      section.body
        .replace(/^###\s+.+$/gm, '')
        .replace(/^(?:\*\*Литературное описание\.\*\*)?/i, ''),
    )
    items.push(
      makeItem('thaumaturgy-path', `${fileSlug}-${slugify(name)}`, {
        name,
        nameEn,
        source,
        description,
        meta: [{ label: 'Дисциплина', value: parent.name }],
        levels,
      }),
    )
  }
  return items
}

/** Запись из JSON-категории (merits/flaws/backgrounds/archetypes/specializations/combo). */
export function parseJsonItem(category, raw, kind) {
  const slug = slugify(raw.slug ?? raw.name ?? 'item')
  if (kind === 'merit' || kind === 'flaw') {
    const meta = []
    if (raw.points !== undefined) meta.push({ label: 'Стоимость', value: String(raw.points) })
    if (raw.restriction?.note) meta.push({ label: 'Ограничение', value: raw.restriction.note })
    return makeItem(category, slug, {
      name: raw.name ?? slug,
      description: raw.description ?? '',
      source: '',
      meta,
    })
  }
  if (kind === 'background') {
    const groupNames = { vampire: 'Вампиры', ghoul: 'Гули', general: 'Общие' }
    const meta = []
    if (raw.category && groupNames[raw.category])
      meta.push({ label: 'Категория', value: groupNames[raw.category] })
    return makeItem(category, slug, {
      name: raw.name ?? slug,
      description: raw.description ?? '',
      source: '',
      meta,
      ...(raw.system ? { sections: [{ title: 'Система', text: raw.system }] } : {}),
    })
  }
  if (kind === 'archetype') {
    return makeItem(category, slug, {
      name: raw.name ?? slug,
      nameEn: raw.name_en ?? '',
      description: raw.description ?? '',
      source: '',
      ...(raw.willpower
        ? { meta: [{ label: 'Восстановление воли', value: raw.willpower }] }
        : {}),
    })
  }
  if (kind === 'specialization') {
    const ability = raw.ability ?? ''
    return makeItem(category, slug, {
      name: ability ? `${ability}: ${raw.name ?? slug}` : (raw.name ?? slug),
      description: raw.description ?? '',
      source: '',
      ...(ability ? { meta: [{ label: 'Способность', value: ability }] } : {}),
    })
  }
  if (kind === 'combo-discipline') {
    const heading = splitHeading(raw.name ?? slug)
    const meta = []
    if (raw.prereq) meta.push({ label: 'Требования', value: raw.prereq })
    if (raw.clans) meta.push({ label: 'Кланы', value: raw.clans })
    return makeItem(category, slug, {
      name: heading.name,
      nameEn: heading.nameEn,
      description: raw.literary ?? '',
      source: '',
      meta,
      ...(raw.system ? { sections: [{ title: 'Система', text: raw.system }] } : {}),
    })
  }
  return makeItem(category, slug, {
    name: raw.name ?? slug,
    description: raw.description ?? '',
    source: '',
  })
}

/**
 * Карточка биографии Sanguine (P2.2): только поля §7 —
 * имя, клан, секта, поколение, биография, внешность, статус.
 * Промты, ссылки и отношения не импортируются.
 */
export function parseBiography(slug, text) {
  const heading = String(text).match(/^#\s+(.+)$/m)
  if (!heading) return null
  const name = stripEmoji(heading[1])
  if (!name) return null
  const fields = parseListFields(text)
  const meta = []
  const pick = (label) => fields.get(label) ?? ''
  for (const label of ['Клан', 'Секта', 'Поколение', 'Статус']) {
    const value = pick(label)
    if (value) meta.push({ label, value })
  }
  const biography = pick('Биография')
  const looks = pick('Внешность')
  const placeholder = /Требуется уточнение/.test(biography + ' ' + looks)
  const sections = []
  if (biography) sections.push({ title: 'Биография', text: biography })
  if (looks) sections.push({ title: 'Внешность', text: looks })
  return makeItem('biography', slug, {
    name,
    description: '',
    source: 'Sanguine · VTM-project-Claude',
    // §7/§8: «Авторское» — только запись пользователя; карточка с источником —
    // «Проверено», плейсхолдер «⚠️ Требуется уточнение» — «Требует проверки».
    status: placeholder ? 'Требует проверки' : 'Проверено',
    meta,
    sections,
  })
}
