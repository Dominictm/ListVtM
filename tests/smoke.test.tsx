import 'fake-indexeddb/auto'
import { render, screen, cleanup } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { App } from '../src/app/App'

afterEach(cleanup)

test('приложение запускается', async () => {
  render(<App />)
  expect(await screen.findByLabelText('Активный персонаж')).toBeTruthy()
})
