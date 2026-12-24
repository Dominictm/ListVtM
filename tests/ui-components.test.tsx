import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Badge } from '../src/components/ui/badge'
import { Button } from '../src/components/ui/button'
import { Input } from '../src/components/ui/input'
import { Spinner } from '../src/components/ui/spinner'

// Подключение coss.com/ui: проверка, что скопированные компоненты
// рендерятся в проекте (типы и стиль — typecheck/lint).
describe('UI-компоненты coss.com/ui', () => {
  it('Button: variant/size, data-slot, клик и loading', () => {
    const onClick = vi.fn()
    const { rerender } = render(
      <Button variant="outline" size="sm" onClick={onClick}>
        Продолжить
      </Button>,
    )
    const button = screen.getByRole('button', { name: 'Продолжить' })
    expect(button.getAttribute('data-slot')).toBe('button')
    expect(button.getAttribute('type')).toBe('button')
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)

    rerender(<Button loading>Продолжить</Button>)
    // В состоянии loading спиннер добавляет aria-label "Loading" к имени кнопки
    const loading = screen.getByRole('button', { name: /Продолжить/ })
    expect((loading as HTMLButtonElement).disabled).toBe(true)
    expect(loading.getAttribute('aria-disabled')).toBe('true')
  })

  it('Badge: рендерится с variant', () => {
    render(<Badge variant="success">Проверено</Badge>)
    expect(screen.getByText('Проверено').getAttribute('data-slot')).toBe('badge')
  })

  it('Input: доступен по aria-label, значение вводится', () => {
    render(<Input aria-label="Поиск" defaultValue="" />)
    const input = screen.getByLabelText('Поиск') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'ritual' } })
    expect(input.value).toBe('ritual')
  })

  it('Spinner: индикатор доступен с aria-label', () => {
    render(<Spinner aria-label="Загрузка" />)
    expect(screen.getByLabelText('Загрузка')).toBeTruthy()
  })
})
