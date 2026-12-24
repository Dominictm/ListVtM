import { z } from 'zod'

export const virtueNames = {
  conscience: 'Совесть',
  conviction: 'Убеждённость',
  selfcontrol: 'Самоконтроль',
  instinct: 'Инстинкты',
  courage: 'Смелость',
} as const
export type Virtue = keyof typeof virtueNames

export const moralPathSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  virtues: z.tuple([z.enum(['conscience', 'conviction']), z.enum(['selfcontrol', 'instinct'])]),
  pillar: z.string(),
  source: z.string(),
  description: z.string(),
  sins: z.array(
    z.object({ rating: z.number().int().min(1).max(10), sin: z.string(), reason: z.string() }),
  ),
  status: z.enum(['Требует проверки', 'Авторское']),
})
export type MoralPath = z.infer<typeof moralPathSchema>

function parsePath(id: string, text: string): MoralPath {
  const get = (label: string) =>
    text.match(new RegExp('^- \\*\\*' + label + ':\\*\\* (.*)$', 'm'))?.[1].trim() ?? ''
  const virtues = get('Добродетели')
  const heading = text.match(/^#\s+(.+)$/m)?.[1] ?? id
  const name = heading.replace(/^\S+\s+/u, '').replace(/\s+\([^)]*\)$/, '')
  const description = text.split('## Описание')[1]?.split('## Иерархия грехов')[0].trim() ?? ''
  const sins = [...text.matchAll(/^\|\s*(10|[1-9])\s*\|\s*([^|]+)\|(?:\s*([^|]+)\|)?\s*$/gm)].map(
    (m) => ({ rating: Number(m[1]), sin: m[2].trim(), reason: m[3]?.trim() ?? '' }),
  )
  if (
    sins.length !== 10 ||
    new Set(sins.map((s) => s.rating)).size !== 10 ||
    !get('Источник') ||
    !virtues
  )
    throw new Error('Некорректная карточка пути: ' + id)
  return moralPathSchema.parse({
    id,
    name,
    virtues: [
      /Решимость|Убеждённость/i.test(virtues) ? 'conviction' : 'conscience',
      /Инстинкт/i.test(virtues) ? 'instinct' : 'selfcontrol',
    ],
    pillar: get('Столп'),
    source: get('Источник'),
    description,
    sins,
    status: 'Требует проверки',
  })
}

const sources = import.meta.glob('../../Librari/vampire-paths/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>
export const moralPaths = Object.entries(sources)
  .filter(([name]) => !name.endsWith('/README.md'))
  .map(([name, content]) => parsePath(name.split('/').at(-1)!.replace('.md', ''), content))
  .sort((a, b) =>
    a.id === 'chelovechnost'
      ? -1
      : b.id === 'chelovechnost'
        ? 1
        : a.name.localeCompare(b.name, 'ru'),
  )
