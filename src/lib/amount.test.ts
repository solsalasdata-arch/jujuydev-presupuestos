import { describe, expect, it } from 'vitest'
import { parseAmount } from './amount'

describe('parseAmount', () => {
  it.each([
    ['1.500.000,50', 1500000.5],
    ['1500000.5', 1500000.5],
    ['1,500,000.50', 1500000.5],
    ['1.500.000', 1500000],
    ['1,500,000', 1500000],
    [' 25,05 ', 25.05],
    ['0', 0],
    ['.50', 0.5],
    [',50', 0.5],
    ['-25,05', -25.05],
    ['999999999999,99', 999999999999.99],
  ])('interpreta %s como %d', (input, value) => {
    expect(parseAmount(input)).toBe(value)
  })

  it.each(['1.234.567.89', '1,500', '1,234,56', '12.34,56', 'abc123', '1e5', '5,1234', '1000000000000', ''])(
    'rechaza un importe mal formado o fuera del rango: %s',
    (input) => {
      expect(parseAmount(input)).toBeNaN()
    },
  )
})
