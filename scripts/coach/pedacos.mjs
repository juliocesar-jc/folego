// Passo 1: que pedaços de palavra o português usa. uso: node pedacos.mjs <pasta do modelo> <frases.tsv> <saida.json>
// As frases (Tatoeba, CC BY 2.0) só dizem quais pedaços ficam: nenhuma vai para o app.
import { readFileSync, writeFileSync } from 'node:fs'
import { cut, prepare } from '../../src/coach/pieces.ts'
import { allLessonsOf } from '../../src/content/lessons.ts'
import { PHRASES_OF } from '../../src/coach/phrases.ts'
const [, , model, corpus, out] = process.argv
const { model: { vocab } } = JSON.parse(readFileSync(`${model}/tokenizer.json`, 'utf8'))
const whole = prepare(vocab.map((v) => v[0]), vocab.map((v) => v[1]))
const seen = new Map()
const count = (t) => { for (const id of cut(whole, t)) seen.set(id, (seen.get(id) ?? 0) + 1) }
for (const l of readFileSync(corpus, 'utf8').split('\n')) count((l.split('\t')[2] ?? '').toLowerCase())
const keep = new Set([0, 1, 2, 3, ...[...seen].filter(([, n]) => n > 1).map(([id]) => id)])
const own = ['gaita', 'flauta', 'escaleta'].flatMap((i) => allLessonsOf(i)).flatMap((l) => [l.title, l.goal, ...l.cards.map((c) => `${c.title} ${c.text}`), ...(PHRASES_OF[l.id] ?? '').split('|')])
for (const t of own) for (const id of cut(whole, t.toLowerCase())) keep.add(id)
// Os comuns do alfabeto latino, para nome próprio, inglês e erro de digitação.
vocab.forEach(([p], id) => { if (id < 30000 && /^▁?[\p{Script=Latin}\d\p{P}\p{S}]*$/u.test(p) && p === p.toLowerCase()) keep.add(id) })
vocab.forEach(([p], id) => { if ([...p].length === 1 && /[a-zà-ÿ0-9]/.test(p)) keep.add(id) })
const ids = [...keep].sort((a, b) => a - b)
writeFileSync(out, JSON.stringify({ ids, pieces: ids.map((i) => vocab[i][0]), scores: ids.map((i) => Math.round(vocab[i][1] * 100) / 100) }))
console.log('pedaços', ids.length, 'de', vocab.length)
