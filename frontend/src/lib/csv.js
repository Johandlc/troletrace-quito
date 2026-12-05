// Lectura simple de CSV para importar conteos: acepta coma o punto y coma (Excel en español usa ";")
// y comillas alrededor de los valores.
export function partirCsv(texto) {
  const limpio = texto.replace(/^﻿/, '').replace(/\r/g, '')
  const sep = limpio.split('\n')[0].includes(';') ? ';' : ','
  return limpio.split('\n').filter((l) => l.trim()).map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')))
}
