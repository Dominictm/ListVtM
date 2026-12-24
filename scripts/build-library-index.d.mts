// Типы для scripts/build-library-index.mjs (импорт из tests/*.test.ts).
import type { LibraryItem } from './library-parsers.mjs'

export interface LibraryReport {
  counts: Record<string, number>
  skipped: string[]
  missing: string[]
  errors: string[]
}
export interface BuiltIndex {
  files: Record<string, string>
  report: LibraryReport
}
export interface CollectedCategories {
  items: Record<string, LibraryItem[]>
  report: LibraryReport
}

export const CATEGORY_ORDER: string[]
export const CATEGORY_LABELS: Record<string, string>
export const P0_CATEGORIES: string[]

export function collectCategories(root: string): CollectedCategories
export function buildIndex(root: string): BuiltIndex
