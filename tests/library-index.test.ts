import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildIndex } from '../scripts/build-library-index.mjs'

// F10 (guard): индекс на диске обязан совпадать с пересборкой из Librari/.
// Изменение md в Librari/ без `npm run library:index` → красный тест (забытая пересборка).
const root = resolve(process.cwd())
const out = join(root, 'src', 'data', 'library')

describe('F10: актуальность сгенерированного индекса', () => {
  const { files } = buildIndex(root)
  const onDisk = readdirSync(out)
    .filter((n) => n.endsWith('.json'))
    .sort()

  it('состав файлов совпадает (лишние/недостающие JSON — ошибка)', () => {
    expect(onDisk).toEqual(Object.keys(files).sort())
  })

  it('содержимое каждого файла совпадает с пересборкой побайтово', () => {
    const stale: string[] = []
    for (const [name, content] of Object.entries(files)) {
      const path = join(out, name)
      const current = readFileSync(path, 'utf8')
      if (current !== content) stale.push(name)
    }
    expect(stale).toEqual([])
  })
})
