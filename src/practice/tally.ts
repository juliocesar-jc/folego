import type { Heard } from '../audio/listener.ts'

/** Som mais curto que isto é estalo, e silêncio mais curto é só a língua passando, em milissegundos. */
const [LONG, GAP] = [90, 70]

/** Conta as notas tocadas, sem julgar quais. */
export class Tally {
  notes = 0
  private sound: string | null = null
  private since = 0
  private counted = false
  private quiet = 0

  push(heard: Heard, now: number) {
    const sound = heard.kind === 'silence' || heard.kind === 'unclear' ? null : heard.kind === 'two' ? `two${heard.holes.join()}` : heard.kind === 'chord' ? `chord${heard.midis.join()}` : String(heard.midi)
    if (!sound) {
      this.quiet ||= now
      if (now - this.quiet >= GAP) this.sound = null
      return
    }
    this.quiet = 0
    if (sound !== this.sound) {
      this.sound = sound
      this.since = now
      this.counted = false
    } else if (!this.counted && now - this.since >= LONG) {
      this.counted = true
      this.notes++
    }
  }
}
