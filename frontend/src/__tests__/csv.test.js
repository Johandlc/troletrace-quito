import { describe, expect, it } from 'vitest'
import { partirCsv } from '../lib/csv'

describe('lectura de CSV', () => {
  it('acepta coma, punto y coma, comillas y BOM de Excel', () => {
    expect(partirCsv('codigo,personas\nTR-28,142\n')).toEqual([['codigo', 'personas'], ['TR-28', '142']])
    expect(partirCsv('﻿codigo;personas\r\n"TR-14";"96"\r\n')).toEqual([['codigo', 'personas'], ['TR-14', '96']])
  })
  it('ignora líneas vacías', () => {
    expect(partirCsv('a,b\n\n1,2\n\n')).toHaveLength(2)
  })
})
