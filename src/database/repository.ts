import Dexie, { type Table } from 'dexie'
import { createSnapshot, snapshotSchema, type Snapshot } from './model'

type RecordRow = { id: 'snapshot'; value: Snapshot }
export class CompanionDatabase extends Dexie {
  records!: Table<RecordRow, 'snapshot'>
  constructor(name = 'vtm-v20-companion-v1') {
    super(name)
    this.version(1).stores({ records: 'id' })
  }
  async load(): Promise<Snapshot> {
    return this.transaction('rw', this.records, async () => {
      const row = await this.records.get('snapshot')
      if (row) return snapshotSchema.parse(row.value)
      const value = createSnapshot()
      await this.records.put({ id: 'snapshot', value })
      return value
    })
  }
  async update(fn: (s: Snapshot) => Snapshot): Promise<Snapshot> {
    return this.transaction('rw', this.records, async () => {
      const row = await this.records.get('snapshot')
      const next = snapshotSchema.parse(
        fn(row ? snapshotSchema.parse(row.value) : createSnapshot()),
      )
      await this.records.put({ id: 'snapshot', value: next })
      return next
    })
  }
}
export const db = new CompanionDatabase()
