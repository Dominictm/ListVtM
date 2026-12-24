export function calculatePool(
  formula: string,
  traits: Record<string, number>,
  clamp = true,
): number {
  const exact = formula.trim()
  if (exact && !/^\d+$/.test(exact) && Object.hasOwn(traits, exact)) {
    const value = traits[exact]
    if (!Number.isSafeInteger(value)) throw new Error('Неверная характеристика: ' + exact)
    return clamp ? Math.max(0, value) : value
  }
  const tokens = formula
    .trim()
    .split(/([+-])/)
    .map((s) => s.trim())
  if (!tokens[0] || tokens.length % 2 === 0) throw new Error('Неверная формула.')
  let total = 0
  for (let i = 0; i < tokens.length; i += 2) {
    const token = tokens[i]
    const value = /^\d+$/.test(token)
      ? Number(token)
      : Object.hasOwn(traits, token)
        ? traits[token]
        : NaN
    if (!Number.isSafeInteger(value)) throw new Error('Неизвестная характеристика: ' + token)
    total += (i > 0 && tokens[i - 1] === '-' ? -1 : 1) * value
  }
  if (!Number.isSafeInteger(total)) throw new Error('Слишком большой пул.')
  return clamp ? Math.max(0, total) : total
}
export function rollPool(
  pool: number,
  difficulty: number,
  _ones: 'cancel' | 'ignore',
  random = Math.random,
  options: { specialization?: boolean; automaticSuccesses?: number } = {},
) {
  if (
    !Number.isInteger(pool) ||
    pool < 0 ||
    pool > 50 ||
    !Number.isInteger(difficulty) ||
    difficulty < 2 ||
    difficulty > 10
  )
    throw new Error('Проверьте пул и сложность.')
  const automaticSuccesses = options.automaticSuccesses ?? 0
  if (!Number.isSafeInteger(automaticSuccesses) || automaticSuccesses < 0)
    throw new Error('Неверное число автоматических успехов.')
  const details: DieResult[] = []
  const rollId =
    globalThis.crypto.randomUUID?.() ??
    Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join(
      '-',
    )
  function generate(count: number, iteration: number) {
    const group: DieResult[] = []
    for (let i = 0; i < count; i++) {
      const value = 1 + Math.floor(random() * 10)
      if (!Number.isInteger(value) || value < 1 || value > 10)
        throw new Error('Некорректный результат генератора кубиков.')
      const die: DieResult = {
        id: `${rollId}:${details.length + 1}`,
        value,
        type: iteration === 0 ? 'main' : 'extra',
        iteration,
        success: value >= difficulty,
        cancelled: false,
        exploded: false,
        ignoredOne: iteration > 0 && value === 1,
      }
      details.push(die)
      group.push(die)
    }
    return group
  }
  let group = generate(pool, 0)
  const dice = group.map((die) => die.value)
  const preliminary = group.filter((die) => die.success)
  const successes = preliminary.length
  const failures = dice.filter((n) => n === 1).length
  for (const die of preliminary.sort((a, b) => b.value - a.value).slice(0, failures)) {
    die.cancelled = true
    die.success = false
  }
  const mainSuccesses = group.filter((die) => die.success).length
  let iteration = 0
  while (options.specialization) {
    const tens = group.filter((die) => die.success && die.value === 10)
    if (!tens.length) break
    if (details.length - pool + tens.length > 1000)
      throw new Error('Превышен предел цепочки дополнительных бросков.')
    tens.forEach((die) => {
      die.exploded = true
    })
    group = generate(tens.length, ++iteration)
  }
  const extraSuccesses = details.filter((die) => die.type === 'extra' && die.success).length
  const net = mainSuccesses + extraSuccesses + automaticSuccesses
  if (!Number.isSafeInteger(net)) throw new Error('Слишком много успехов.')
  return {
    rollId,
    dice,
    successes,
    ones: failures,
    net,
    botch: net === 0 && successes === 0 && failures > 0,
    details,
    mainSuccesses,
    extraSuccesses,
    automaticSuccesses,
  }
}

export type DieResult = {
  id: string
  value: number
  type: 'main' | 'extra'
  iteration: number
  success: boolean
  cancelled: boolean
  exploded: boolean
  ignoredOne: boolean
}

export function formulaTraits(formula: string, traits: Record<string, number>): string[] {
  calculatePool(formula, traits)
  const exact = formula.trim()
  if (!/^\d+$/.test(exact) && Object.hasOwn(traits, exact)) return [exact]
  return [
    ...new Set(
      formula
        .split(/[+-]/)
        .map((s) => s.trim())
        .filter((s) => !/^\d+$/.test(s) && Object.hasOwn(traits, s)),
    ),
  ]
}
