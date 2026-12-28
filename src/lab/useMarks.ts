import { useCallback, useMemo, useRef } from 'react'
import { useStore } from '../store/store.tsx'
import { parseMarks, type Marks } from './marks.ts'

export function useMarks(): [Marks, (change: (m: Marks) => Marks) => void] {
  const { settings: { lab }, set } = useStore()
  const marks = useMemo(() => parseMarks(lab), [lab])
  // Duas mudanças na mesma volta partem uma da outra, e não as duas da tela antiga.
  const latest = useRef(marks)
  latest.current = marks
  const change = useCallback((by: (m: Marks) => Marks) => set({ lab: (latest.current = by(latest.current)) }), [set])
  return [marks, change]
}
