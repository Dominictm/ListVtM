import { create } from 'zustand'
import { liveQuery } from 'dexie'
import { db } from '../database/repository'
import { snapshotSchema, type Character, type Snapshot } from '../database/model'

type State = {
  snapshot: Snapshot | null
  error: string
  busy: boolean
  setError: (s: string) => void
  load: () => Promise<void>
  update: (fn: (s: Snapshot) => Snapshot) => Promise<boolean>
  edit: (id: string, fn: (c: Character) => Character) => Promise<boolean>
}
let pending = 0
const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err))
export const useCompanion = create<State>((set, get) => ({
  snapshot: null,
  error: '',
  busy: false,
  setError: (error) => set({ error }),
  load: async () => {
    try {
      set({ snapshot: await db.load(), error: '' })
    } catch (e) {
      set({ error: errorText(e) })
    }
  },
  update: async (fn) => {
    pending++
    set({ busy: true, error: '' })
    try {
      const snapshot = await db.update(fn)
      set({ snapshot })
      return true
    } catch (e) {
      set({ error: errorText(e) })
      return false
    } finally {
      pending--
      set({ busy: pending > 0 })
    }
  },
  edit: async (id, fn) =>
    get().update((s) => {
      if (!s.characters.some((c) => c.id === id)) throw new Error('Персонаж не найден.')
      return { ...s, characters: s.characters.map((c) => (c.id === id ? fn(c) : c)) }
    }),
}))
export function subscribeDatabase() {
  const subscription = liveQuery(() => db.records.get('snapshot')).subscribe({
    next: (row) => {
      if (row) {
        const parsed = snapshotSchema.safeParse(row.value)
        if (parsed.success) useCompanion.setState({ snapshot: parsed.data })
        else useCompanion.setState({ error: errorText(parsed.error) })
      }
    },
    error: (err) => useCompanion.setState({ error: errorText(err) }),
  })
  return () => subscription.unsubscribe()
}
