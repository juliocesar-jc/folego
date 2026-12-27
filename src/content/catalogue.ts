import type { SongSource } from '../music/song.ts'

/**
 * Melodias em domínio público, conferidas uma a uma.
 *
 * Cantigas brasileiras: lidas da voz cantada em "Canções do Brasil", tomos I a III
 * (Instituto Villa-Lobos, UNIRIO). Só a melodia tradicional é usada, sem o arranjo do livro.
 * Demais: melodia extraída do acervo aberto PDMX, comparada entre partituras diferentes e revisada.
 */
export const CATALOGUE: SongSource[] = [
  {
    id: 'atirei', title: 'Atirei o Pau no Gato', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 100, beatsPerBar: 2,
    melody: `G5:1.5 F5:.5 | E5:.5 D5:.5 E5:.5 F5:.5 | G5 G5 | G5 A5:.5 G5:.5 | F5 F5 | F5 G5:.5 F5:.5 | E5 E5 | E5 C5:.5 C5:.5 | A5 A5 |
      A5 B5:.5 A5:.5 | G5 G5 | G5 E5:.5 F5:.5 | G5:.5 G5:.5 E5:.5 F5:.5 | G5:.5 F5:.5 E5:.5 D5:.5 | C5:2 | C6:2`,
  },
  {
    id: 'ciranda', title: 'Ciranda, Cirandinha', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 120, beatsPerBar: 4,
    melody: `r:3 G4 | C5 C5 E5 E5 | G5 G5 F5 E5 | D5 G5 E5 D5 | C5:2 E5 G5 | F5 E5 D5 C5 | B4 G4 F5 D5 | E5 C5 D5 B4 | C5:3 r`,
  },
  {
    id: 'pobre', title: 'Eu Sou Pobre, Pobre', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `r C5:.5 E5:.5 | G5:.5 G5:.5 G5:.5 A5:.5 | G5:.5 G5:.5 F5:.5 E5:.5 | D5:.5 E5:.5 F5:.5 D5:.5 | E5 C5:.5 E5:.5 |
      G5:.5 G5:.5 G5:.5 A5:.5 | G5:.5 G5:.5 F5:.5 E5:.5 | D5:1.5 G5:.5 | C5 r`,
  },
  {
    id: 'carneirinho', title: 'Carneirinho, Carneirão', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `r E5:.5 F5:.5 | G5:1.5 E5:.5 | A5:1.5 G5:.5 | F5:.5 E5:.5 D5:.5 E5:.5 | F5:.5 E5:.5 D5:.5 E5:.5 | F5:1.5 A5:.5 | G5:1.5 F5:.5 |
      E5:.5 D5:.5 C5:.5 D5:.5 | E5 C5:.5 D5:.5 | E5:1.5 C5:.5 | F5:1.5 E5:.5 | D5:.5 C5:.5 B4:.5 C5:.5 | D5 B5:.5 A5:.5 | G5 G5:.5 F5:.5 |
      E5 D5 | C5 C5`,
  },
  {
    id: 'ratao', title: 'João Ratão', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 96, beatsPerBar: 2,
    melody: `r A5 | F5 A5:.5 A5:.5 | F5 A5:.5 A5:.5 | F5:.5 F5:.5 A5:.5 A5:.5 | F5 A5:.5 A5:.5 | F5:.5 F5:.5 A5:.5 A5:.5 | E5 A5 |
      F5 A5:.5 A5:.5 | F5 A5:.5 A5:.5 | F5:.5 F5:.5 A5:.5 A5:.5 | F5 A5:.5 A5:.5 | F5:.5 F5:.5 A5:.5 A5:.5 | E5 F5`,
  },
  {
    id: 'itororo', title: 'Fui no Itororó', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `G5:.5 G5:.5 G5:.5 F5:.5 | E5 C6:.5 B5:.5 | A5:.5 A5:.5 A5:.5 G5:.5 | A5 r:.5 F5:.5 | F5:.5 F5:.5 F5:.5 E5:.5 |
      D5:.5 D5:.5 B5:.5 A5:.5 | G5:.5 G5:.5 G5:.5 A5:.5 | G5 E5:.5 F5:.5 | G5 A5 | G5:.5 F5:.5 D5:.5 B4:.5 | A5 B5 |
      A5:.5 G5:.5 E5:.5 C5:.5 | E5 F5 | E5:.5 D5:.5 B4:.5 C5:.5 | D5 E5 | C5:.5 C5:.5 r:.5 E5:.5 | G5:.5 G5:.5 A5:.5 A5:.5 |
      G5:.5 E5:.5 D5:.5 B4:.5 | A5 B5 | A5:.5 G5:.5 C5:.5 D5:.5 | E5:.5 E5:.5 F5 | E5:.5 D5:.5 B4:.5 C5:.5 | D5 E5 | C5:2`,
  },
  {
    id: 'margarida', title: 'Onde Está a Margarida', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `r C5:.5 C5:.5 | F5:.5 F5:.5 F5:.5 G5:.5 | F5 G5 | A5:.5 G5:.5 F5:.5 E5:.5 | D5:.5 C5:.5 C5:.5 C5:.5 | F5:.5 F5:.5 F5:.5 G5:.5 |
      F5 G5 | A5:2 | _:.5 G5:.5 D5:.5 E5:.5 | F5:.5 F5:.5 r`,
  },
  {
    id: 'angolinhas', title: 'Uma, Duas Angolinhas', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 96, beatsPerBar: 2,
    melody: `r E5:.5 F5:.5 | G5:.5 G5:.5 A5:.5 A5:.5 | G5:.5 G5:.5 A5:.5 A5:.5 | G5:.5 G5:.5 F5:.5 F5:.5 | E5 C5:.5 D5:.5 |
      E5:.5 E5:.5 F5:.5 F5:.5 | E5:.5 E5:.5 F5:.5 F5:.5 | E5:.5 E5:.5 D5:.5 D5:.5 | C5 E5:.5 F5:.5 | G5:.5 G5:.5 A5:.5 A5:.5 |
      G5 A5:.5 A5:.5 | G5:.5 G5:.5 F5:.5 F5:.5 | E5 C5:.5 D5:.5 | E5:.5 E5:.5 F5:.5 F5:.5 | E5:.5 E5:.5 F5:.5 F5:.5 |
      E5:.5 E5:.5 D5:.5 D5:.5 | C5 r`,
  },
  {
    id: 'trem', title: 'O Trem de Ferro', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 100, beatsPerBar: 2,
    melody: `r C5 | D5 C5 | F5:.5 F5:.5 C5:.5 C5:.5 | D5:.5 D5:.5 C5:.5 C5:.5 | F5:.5 F5:.5 C5:.5 C5:.5 | D5:.5 D5:.5 C5:.5 C5:.5 |
      F5:.5 F5:.5 C5:.5 C5:.5 | D5:.5 D5:.5 E5:.5 E5:.5 | F5 r`,
  },
  {
    id: 'lightly', title: 'Lightly Row (Hänschen Klein)', author: 'Tradicional', origin: 'Melodia alemã do século 19',
    style: 'infantil', bpm: 108, beatsPerBar: 4,
    melody: `G5 E5 E5:2 | F5 D5 D5:2 | C5 D5 E5 F5 | G5 G5 G5:2 | G5 E5 E5 E5 | F5 D5 D5 D5 | C5 E5 G5 G5 | E5 E5 E5:2 | D5 D5 D5 D5 |
      D5 E5 F5:2 | E5 E5 E5 E5 | E5 F5 G5:2 | G5 E5 E5 E5 | F5 D5 D5 D5 | C5 E5 G5 G5 | E5 E5 E5:2`,
  },
  {
    id: 'nobody', title: "Nobody Knows the Trouble I've Seen", author: 'Tradicional', origin: 'Spiritual norte-americano',
    style: 'blues', bpm: 80, beatsPerBar: 4,
    melody: `A5:.5 C5 D5:.5 F5:1.5 G5:.5 | A5:.5 A5:.5 A5:.5 A5:1.5 r | A5:.5 C5 D5:.5 F5 F5 | D5:.5 C5:2.5 r | A5:.5 C5 D5:.5 F5:1.5 G5:.5 |
      A5:.5 A5:.5 A5:.5 A5:1.5 r | C6:1.5 A5:.5 G5 A5 | F5:2 F5 F5 | C6 C6 C6 A5 | C6 C6 A5 r | C6:2 A5:2 | G5:2 r A5 | C6 C6 C6 A5 |
      C6 C6 A5 r | A5:2 G5:2 | F5:3 r`,
  },
  {
    id: 'long', title: 'Long, Long Ago', author: 'Thomas Haynes Bayly (1797–1839)', origin: 'Canção inglesa de 1833',
    style: 'folk', bpm: 92, beatsPerBar: 4,
    melody: `C5 C5:.5 D5:.5 E5 E5:.5 F5:.5 | G5 A5:.5 G5:.5 E5:2 | G5 F5:.5 E5:.5 D5:2 | F5 E5:.5 D5:.5 C5:2 | C5 C5:.5 D5:.5 E5 E5:.5 F5:.5 |
      G5 A5:.5 G5:.5 E5:2 | G5 F5:.5 E5:.5 D5 E5:.5 D5:.5 | C5:4 | G5 F5:.5 E5:.5 D5:2 | F5 E5:.5 D5:.5 C5:2 | G5 F5:.5 E5:.5 D5:2 |
      F5 E5:.5 D5:.5 C5:2 | C5 C5:.5 D5:.5 E5 E5:.5 F5:.5 | G5 A5:.5 G5:.5 E5:2 | G5 F5:.5 E5:.5 D5 E5:.5 D5:.5 | C5:4`,
  },
  {
    id: 'sakura', title: 'Sakura', author: 'Tradicional', origin: 'Canção tradicional japonesa',
    style: 'classica', bpm: 84, beatsPerBar: 4,
    melody: `A5 A5 B5:2 | A5 A5 B5:2 | A5 B5 C6 B5 | A5 B5:.5 A5:.5 F5:2 | E5 C5 E5 F5 | E5 E5:.5 C5:.5 B4:2 | A5 B5 C6 B5 |
      A5 B5:.5 A5:.5 F5:2 | E5 C5 E5 F5 | E5 E5:.5 C5:.5 B4:2 | A5 A5 B5:2 | A5 A5 B5:2 | E5 F5 B5:.5 A5:.5 F5 | E5:2 r:2`,
  },
  {
    id: 'noel', title: 'The First Noel', author: 'Tradicional', origin: 'Canção tradicional inglesa',
    style: 'natal', bpm: 100, beatsPerBar: 3,
    melody: `r:2 E5:.5 D5:.5 | C5:1.5 D5:.5 E5:.5 F5:.5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5 A5 B5 | C6 G5 F5 |
      E5:2 E5:.5 D5:.5 | C5:1.5 D5:.5 E5:.5 F5:.5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5:2 A5:.5 B5:.5 | C6 B5 A5 | G5 A5 B5 | C6 G5 F5 |
      E5:2 E5:.5 D5:.5 | C5:1.5 D5:.5 E5:.5 F5:.5 | G5:2 C6:.5 B5:.5 | A5:2 A5 | G5:3 | C6 B5 A5 | G5 A5 B5 | C6 G5 F5 | E5:2 r`,
  },
  {
    id: 'canoa', title: 'A Canoa Virou', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `r G5:.5 G5:.5 | G5 G5:.5 F5:.5 | E5 G5:.5 G5:.5 | C6 C6:.5 B5:.5 | A5 A5:.5 A5:.5 | D6:.5 D6:.5 D6:.5 C6:.5 |
      B5:.5 B5:.5 B5:.5 A5:.5 | G5 G5:.5 F5:.5 | E5 G5:.5 G5:.5 | G5 G5:.5 F5:.5 | E5 G5:.5 G5:.5 | C6 C6:.5 B5:.5 | A5 A5:.5 A5:.5 |
      D6:.5 D6:.5 D6:.5 C6:.5 | B5:.5 B5:.5 B5:.5 A5:.5 | G5 G5:.5 F5:.5 | C6:2`,
  },
  {
    id: 'escravos', title: 'Escravos de Jó', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 100, beatsPerBar: 2,
    melody: `r:1.5 G5:.5 | C6 B5:.5 A5:.5 | G5:1.5 A5:.5 | G5:.5 A5:.5 G5:.5 F5:.5 | E5:2 | G5 E5 | G5 E5 | G5:.5 E5:.5 G5:.5 C6:.5 |
      E6 E6:.5 D6:.5 | C6:1.5 G5:.5 | A5:.5 G5:.5 E5:.5 G5:.5 | A5:.5 G5:.5 E5:.5 G5:.5 | A5:.5 G5:.5 A5:.5 B5:.5 | C6:1.5 G5:.5 |
      A5:.5 G5:.5 E5:.5 G5:.5 | A5:.5 G5:.5 E5:.5 G5:.5 | A5:.5 G5:.5 A5:.5 B5:.5 | C6:2`,
  },
  {
    id: 'soldado', title: 'Marcha, Soldado', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 108, beatsPerBar: 4,
    melody: `r:2 G5 G5:.5 E5:.5 | C5 C5:.5 E5:.5 G5:.5 G5:.5 G5:.5 E5:.5 | D5:1.5 E5:.5 F5:.5 F5:.5 F5:.5 D5:.5 |
      G5 G5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 | C5 C5:.5 E5:.5 G5 G5:.5 E5:.5 | C5 C5:.5 E5:.5 G5:.5 G5:.5 G5:.5 E5:.5 |
      D5:1.5 E5:.5 F5:.5 F5:.5 F5:.5 D5:.5 | G5 G5:.5 A5:.5 G5:.5 F5:.5 E5:.5 D5:.5 | C5 r:3`,
  },
  {
    id: 'cravo', title: 'O Cravo Brigou com a Rosa', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 104, beatsPerBar: 3,
    melody: `r:2 G5 | G5 E5:.5 C6:.5 B5:.5 A5:.5 | G5 F5 A5 | A5 F5:.5 C6:.5 B5:.5 A5:.5 | G5:2 G5 | C6 C6:.5 C6:.5 D6:.5 C6:.5 | B5 A5 A5 |
      G5 B5:.5 A5:.5 F5:.5 D5:.5 | C5 C5 r`,
  },
  {
    id: 'lou', title: 'Skip to My Lou', author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'folk', bpm: 112, beatsPerBar: 4,
    melody: `E5 E5:.5 E5:.5 C5:.5 C5:.5 C5 | E5 E5:.5 E5:.5 G5:2 | D5 D5:.5 D5:.5 B4:.5 B4:.5 B4 | D5 D5:.5 D5:.5 F5:2 |
      E5 E5:.5 E5:.5 C5:.5 C5:.5 C5 | E5 E5:.5 E5:.5 G5:2 | D5 E5:.5 F5:.5 E5 D5 | C5:2 C5:2`,
  },
  {
    id: 'michael', title: 'Michael, Row the Boat Ashore', author: 'Tradicional', origin: 'Spiritual norte-americano',
    style: 'folk', bpm: 104, beatsPerBar: 4,
    melody: `r:2 C5 E5 | G5:1.5 E5:.5 G5 A5 | G5:2 E5 G5 | A5:4 | G5:2 E5 G5 | E5:1.5 E5:.5 F5 E5 | D5:2 C5 D5 | E5:2 D5:2 | C5:4`,
  },
  {
    id: 'mountain', title: "She'll Be Coming 'Round the Mountain", author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'folk', bpm: 160, beatsPerBar: 4,
    melody: `r:2 G5 A5 | C6 C6 C6 C6 | A5 G5 E5 G5 | C6:4 | _:2 C6 D6 | E6 E6 E6 E6 | G6 E6 D6 C6 | D6:4 | _:2 G6 F6 | E6 E6 E6 E6 |
      D6 C6 C6 C6 | A5 A5 A5 A5 | D6 C6 B5 A5 | G5 G5 G5 G5 | E6 D6 A5 B5 | C6:4 | _:2 r:2`,
  },
  {
    id: 'river', title: 'Red River Valley', author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'folk', bpm: 112, beatsPerBar: 4,
    melody: `r:2 G5 C6 | E6:2 E6 E6 | E6:2 D6 E6 | D6 C6:3 | G5 C6 E6:2 | C6 E6 G6:2 | F6 E6 D6:2 | _:4 | _:2 G6 F6 | E6:2 E6 D6 | C6:2 E6 G6 |
      G6 F6:3 | A5 A5 A5:2 | B5 C6 D6:2 | E6 D6 C6:2 | _:4 | _:2 r:.5 G5 C6:.5`,
  },
  {
    id: 'range', title: 'Home on the Range', author: 'Daniel E. Kelley (1843–1905)', origin: 'Canção norte-americana de 1873',
    style: 'folk', bpm: 112, beatsPerBar: 3,
    melody: `r:2 G5 | G5 C6 D6 | E6:2 C6:.5 B5:.5 | A5 F6 F6 | F6:2 E6:.5 F6:.5 | G6:1.5 C6:.5 C6 | C6 B5 C6 | D6:3 | _ r G5:.5 G5:.5 |
      G5 C6 D6 | E6:2 C6:.5 B5:.5 | A5 F6 F6 | F6:2 F6:.5 F6:.5 | E6:1.5 D6:.5 C6 | B5 C6 D6 | C6:3 | _ r:2 | G6:3 | F6 E6:1.5 D6:.5 |
      E6:3 | _ r G5:.5 G5:.5 | C6:1.5 C6:.5 C6 | C6 B5 C6 | D6:3 | _ r G5:.5 G5:.5 | G5 C6 D6 | E6:2 C6:.5 B5:.5 | A5 F6 F6 |
      F6:2 F6:.5 F6:.5 | E6:1.5 D6:.5 C6 | B5 C6 D6 | C6:3 | _ r:2`,
  },
  {
    id: 'swing', title: 'Swing Low, Sweet Chariot', author: 'Tradicional', origin: 'Spiritual norte-americano',
    style: 'folk', bpm: 84, beatsPerBar: 4,
    melody: `A5 F5:2 A5 | F5:1.5 F5:.5 D5:.5 C5:1.5 | F5:.5 F5:.5 F5:.5 F5:.5 A5:.5 A5:.5 C6 | C6:4 | D6:.5 C6:.5 A5:2 C6 |
      F5:1.5 F5:.5 D5:.5 C5:1.5 | F5:.5 F5:.5 F5:.5 F5:.5 A5:.5 A5:.5 G5 | F5:3 A5 | C6 F5:.5 C5:.5 F5 F5:.5 F5:.5 |
      F5:.5 F5:.5 F5 D5:.5 C5:1.5 | F5:.5 F5:.5 F5:.5 F5:.5 A5:.5 A5:.5 C6 | C6:3 C6 | D6:.5 C6:.5 A5 A5 F5 |
      F5:.5 F5:.5 F5:.5 F5:.5 D5:.5 C5:1.5 | F5:.5 F5:.5 F5:.5 F5:.5 A5:.5 A5:.5 G5 | F5:4`,
  },
  {
    id: 'wayfaring', title: 'Wayfaring Stranger', author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'folk', bpm: 80, beatsPerBar: 4,
    melody: `r:2.5 D5:.5 D5:.5 A5:.5 | A5:2.5 G5:.5 A5:.5 G5:.5 | F5:.5 D5:1.5 r:.5 D5:.5 D5:.5 A5:.5 | G5:2.5 D5:.5 F5:.5 G5:.5 |
      A5:2 r:.5 D5:.5 D5:.5 A5:.5 | A5:2.5 G5:.5 A5:.5 G5:.5 | F5:.5 D5:1.5 r:.5 D5:.5 D5:.5 A5:.5 | G5:2 G5:.5 F5:.5 D5:.5 D5:.5 |
      D5:2 r:.5 A5:.5 A5:.5 C6:.5 | D6:2.5 C6:.5 D6:.5 C6:.5 | A5:.5 F5:1.5 r:.5 A5:.5 A5:.5 C6:.5 | D6:2.5 C6:.5 D6:.5 C6:.5 |
      A5:2 r:.5 A5:.5 A5:.5 C6:.5 | A5:2.5 F5:.5 G5:.5 A5:.5 | F5:.5 E5:1.5 r:.5 D5:.5 D5:.5 A5:.5 | G5:2.5 F5:.5 D5:.5 C5:.5 | D5:2 r:2`,
  },
  {
    id: 'gifts', title: 'Simple Gifts', author: 'Joseph Brackett (1797–1882)', origin: 'Canção shaker de 1848',
    style: 'folk', bpm: 96, beatsPerBar: 4,
    melody: `r:3 G4:.5 G4:.5 | C5 C5:.5 D5:.5 E5:.5 C5:.5 E5:.5 F5:.5 | G5 G5:.5 F5:.5 E5 D5:.5 C5:.5 | D5 D5 D5 C5 |
      D5:.5 E5:.5 D5:.5 B4:.5 G4:.5 r:.5 G4 | C5:.5 B4:.5 C5:.5 D5:.5 E5:.5 D5:.5 E5:.5 F5:.5 | G5 G5:.5 F5:.5 E5 D5:.5 C5:.5 |
      D5 D5 E5 E5:.5 D5:.5 | C5 C5 C5 r | G5 r E5:1.5 D5:.5 | E5:.5 F5:.5 E5:.5 D5:.5 C5:1.5 D5:.5 | E5 E5:.5 F5:.5 G5 F5:.5 E5:.5 |
      D5 D5:.5 E5:.5 D5 G4 | C5:2 C5:1.5 D5:.5 | E5 E5:.5 F5:.5 G5 F5:.5 E5:.5 | D5 D5 E5 E5:.5 D5:.5 | C5 C5 C5:2`,
  },
  {
    id: 'joy', title: "Soldier's Joy", author: 'Tradicional', origin: 'Dança tradicional do século 18',
    style: 'folk', bpm: 120, beatsPerBar: 4,
    melody: `r:3 E5:.5 F5:.5 | G5:.5 E5:.5 C5:.5 E5:.5 G5:.5 E5:.5 C5:.5 E5:.5 | G5 C6 C6 B5:.5 A5:.5 |
      G5:.5 E5:.5 C5:.5 E5:.5 G5:.5 E5:.5 C5:.5 E5:.5 | F5 D5 D5 E5:.5 F5:.5 | G5:.5 E5:.5 C5:.5 E5:.5 G5:.5 E5:.5 C5:.5 E5:.5 |
      G5 C6 C6 E6:.5 F6:.5 | G6:.5 E6:.5 C6:.5 E6:.5 F6:.5 D6:.5 B5:.5 D6:.5 | C6 C6 C6 C6:.5 D6:.5`,
  },
  {
    id: 'auld', title: 'Valsa da Despedida (Auld Lang Syne)', author: 'Tradicional', origin: 'Melodia escocesa do século 18',
    style: 'celta', bpm: 88, beatsPerBar: 4,
    melody: `r:3 D5 | G5:1.5 F5:.5 G5 B5 | A5:1.5 G5:.5 A5 B5:.5 A5:.5 | G5:1.5 G5:.5 B5 D6 | E6:3 E6 | D6:1.5 B5:.5 B5 G5 |
      A5:1.5 G5:.5 A5 B5:.5 A5:.5 | G5:1.5 E5:.5 E5 D5 | G5:3 E6 | D6:1.5 B5:.5 B5 G5 | A5:1.5 G5:.5 A5 E6 | D6:1.5 B5:.5 B5 D6 |
      E6:3 E6 | D6:1.5 B5:.5 B5 G5 | A5:1.5 G5:.5 A5 B5:.5 A5:.5 | G5:1.5 E5:.5 E5 D5 | G5:3 r`,
  },
  {
    id: 'scarborough', title: 'Scarborough Fair', author: 'Tradicional', origin: 'Canção tradicional inglesa',
    style: 'celta', bpm: 120, beatsPerBar: 3,
    melody: `D5:2 D5 | A5 A5 A5 | E5:1.5 F5:.5 E5 | D5:2.75 r:.25 | r A5 C6 | D6:2 C6 | A5 B5 G5 | A5:3 | _:.75 r:1.25 D6 | D6:2 D6 | C6:2 A5 |
      A5:1.5 G5:.5 F5 | E5 C5:2 | D5:2 A5 | G5:2 F5 | E5:1.5 D5:.5 C5 | D5:3 | _:2.5 r:.5`,
  },
  {
    id: 'sailor', title: 'Drunken Sailor', author: 'Tradicional', origin: 'Canção de marinheiros do século 19',
    style: 'celta', bpm: 120, beatsPerBar: 4,
    melody: `A5 A5:.5 A5:.5 A5 A5:.5 A5:.5 | A5 D5 F5 A5 | G5 G5:.5 G5:.5 G5 G5:.5 G5:.5 | G5 C5 E5 G5 | A5 A5:.5 A5:.5 A5 A5:.5 A5:.5 |
      A5 B5 C6 D6 | C6 A5 G5 E5 | D5:2 D5:2`,
  },
  {
    id: 'lomond', title: 'Loch Lomond', author: 'Tradicional', origin: 'Melodia tradicional escocesa',
    style: 'celta', bpm: 88, beatsPerBar: 4,
    melody: `r:3 D5 | G5 G5:.5 A5:.5 B5 A5:.5 G5:.5 | A5 A5:.5 G5:.5 E5 D5 | G5 G5 G5 B5:.5 D6:.5 | E6:2 D6 D6 | E6 E6:.5 D6:.5 B5 B5:.5 D6:.5 |
      C6:.5 B5:.5 A5:.5 G5:.5 E5 D5:.5 E5:.5 | G5 B5:.5 D6:.5 E6 D6:.5 B5:.5 | A5:2 G5 D5 | G5 G5:.5 A5:.5 B5 A5:.5 G5:.5 |
      A5:.5 B5:.5 A5:.5 G5:.5 E5 D5:.5 E5:.5 | G5 G5 G5 B5:.5 D6:.5 | E6:2 D6 D6 | E6 G6:.5 E6:.5 D6 B5:.5 D6:.5 |
      C6:.5 B5:.5 A5:.5 G5:.5 E5 D5:.5 E5:.5 | G5:.5 G5:.5 B5:.5 D6:.5 E6 D6:.5 B5:.5 | A5:2 G5 r`,
  },
  {
    id: 'water', title: 'The Water Is Wide', author: 'Tradicional', origin: 'Melodia tradicional escocesa',
    style: 'celta', bpm: 92, beatsPerBar: 4,
    melody: `r:1.5 G5:.5 C6:.5 C6:.5 D6 | E6:4 | _:1.5 D6:.5 D6:.5 C6 A5:.5 | G5:4 | _:2 C6 B5 | C6:4 | _ D6:.5 E6:.5 F6 E6 | D6:4 |
      _:1.5 D6:.5 E6 F6 | G6:4 | _ F6:.5 E6:.5 D6 C6 | E6:4 | _ D6 C6 A5 | G5:4 | _ G5 A5:.5 C6 B5:.5 | C6:4 |
      _:1.5 G5:.5 C6:.5 C6:.5 D6`,
  },
  {
    id: 'county', title: 'The Star of the County Down', author: 'Tradicional', origin: 'Melodia tradicional irlandesa',
    style: 'celta', bpm: 144, beatsPerBar: 3,
    melody: `r:2 G5 | A5:2 A5 | A5 G5 A5 | C6:2 C6 | D6 C6 D6 | E6 D6 C6 | A5:2 A5 | G5:3 | _ C6 B5 | A5:2 A5 | A5 G5 A5 | C6:2 C6 | D6 C6 D6 |
      E6 D6 C6 | A5:2 G5 | A5:3 | _ E6 F6 | G6:2 E6 | E6 D6 C6 | D6:3 | D6 C6 D6 | E6 D6 C6 | A5:2 A5 | G5:3 | _ C6 B5 | A5:2 A5 |
      A5 G5 A5 | C6:2 C6 | D6 C6 D6 | E6 D6 C6 | A5:2 G5 | A5:3 | _:2 r`,
  },
  {
    id: 'sally', title: 'Down by the Sally Gardens', author: 'Tradicional', origin: 'Melodia tradicional irlandesa',
    style: 'celta', bpm: 84, beatsPerBar: 4,
    melody: `r:3 C5:.5 D5:.5 | E5 D5:.5 C5:.5 D5 E5:.5 G5:.5 | A5:2 G5 C6:.5 G5:.5 | A5 G5:.5 E5:.5 D5:1.5 C5:.5 | C5:2 r C5:.5 D5:.5 |
      E5 D5:.5 C5:.5 D5 E5:.5 G5:.5 | A5:2 G5 C6:.5 G5:.5 | A5 G5:.5 E5:.5 D5:1.5 C5:.5 | C5:2 r G5 | C6 B5:.5 G5:.5 A5 C6 |
      B5:2 G5 E5:.5 G5:.5 | A5 G5:.5 E5:.5 G5:.5 A5:.5 C6:.5 D6:.5 | C6:2 r C5:.5 D5:.5 | E5 D5:.5 C5:.5 D5 E5:.5 G5:.5 |
      A5:2 G5 C6:.5 G5:.5 | A5 G5:.5 E5:.5 D5:1.5 C5:.5 | C5:2 r:2`,
  },
  {
    id: 'vision', title: 'Be Thou My Vision (Slane)', author: 'Tradicional', origin: 'Melodia tradicional irlandesa',
    style: 'celta', bpm: 96, beatsPerBar: 3,
    melody: `r:2 C5 | F5 F5 G5:.5 F5:.5 | D5 C5 C5:.5 D5:.5 | F5 F5 G5 | A5:2 C6:.5 A5:.5 | G5 G5 G5 | G5 A5 C6 | D6 C6 A5 | C6:2 C6 |
      D6 D6:.5 E6:.5 F6:.5 E6:.5 | D6 C6 A5 | C6 F5 E5 | D5:2 C5 | F5 A5 C6 | D6:.5 C6:.5 A5 F5:.5 A5:.5 | G5 F5 F5 | F5:2 r`,
  },
  {
    id: 'korobeiniki', title: 'Korobeiniki', author: 'Tradicional', origin: 'Canção russa de 1861',
    style: 'classica', bpm: 116, beatsPerBar: 2,
    melody: `E6 B5:.5 C6:.5 | D6 C6:.5 B5:.5 | A5 A5:.5 C6:.5 | E6 D6:.5 C6:.5 | B5:1.5 C6:.5 | D6 E6 | C6 A5 | A5 r | D6:1.5 F6:.5 |
      A6 G6:.5 F6:.5 | E6:1.5 C6:.5 | E6 D6:.5 C6:.5 | B5 B5:.5 C6:.5 | D6 E6 | C6 A5 | A5 r`,
  },
  {
    id: 'noite', title: 'Noite Feliz', author: 'Franz Xaver Gruber (1787–1863)', origin: 'Canção austríaca de 1818',
    style: 'natal', bpm: 84, beatsPerBar: 3,
    melody: `G5:1.5 A5:.5 G5 | E5:3 | G5:1.5 A5:.5 G5 | E5:3 | D6:2 D6 | B5:3 | C6:2 C6 | G5:3 | A5:2 A5 | C6:1.5 B5:.5 A5 | G5:1.5 A5:.5 G5 |
      E5:3 | A5:2 A5 | C6:1.5 B5:.5 A5 | G5:1.5 A5:.5 G5 | E5:3 | D6:2 D6 | F6:1.5 D6:.5 B5 | C6:3 | E6:3 | C6 G5 E5 | F5:1.5 D5:.5 B4 |
      C5:3 | _:3`,
  },
  {
    id: 'deck', title: 'Deck the Halls', author: 'Tradicional', origin: 'Melodia galesa do século 16',
    style: 'natal', bpm: 120, beatsPerBar: 4,
    melody: `G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 | G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 |
      D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5 B4 C5:2 | D5:1.5 E5:.5 F5 D5 | E5:1.5 F5:.5 G5 D5 | E5:.5 F5:.5 G5 A5:.5 B5:.5 C6 |
      B5 A5 G5:2 | G5:1.5 F5:.5 E5 D5 | C5 D5 E5 C5 | A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 | E5 D5 C5:2`,
  },
  {
    id: 'mundo', title: 'Joy to the World', author: 'Lowell Mason (1792–1872)', origin: 'Hino publicado em 1839',
    style: 'natal', bpm: 112, beatsPerBar: 4,
    melody: `C6:2 B5:1.5 A5:.5 | G5:3 F5 | E5:2 D5:2 | C5:3 G5 | A5:3 A5 | B5:3 B5 | C6:4 | _:3 C6 | C6 B5 A5 G5 | G5:1.5 F5:.5 E5 C6 |
      C6 B5 A5 G5 | G5:1.5 F5:.5 E5 E5 | E5 E5 E5 E5:.5 F5:.5 | G5:3 F5:.5 E5:.5 | D5 D5 D5 D5:.5 E5:.5 | F5:3 E5:.5 D5:.5 | C5 C6:2 A5 |
      G5:1.5 F5:.5 E5 F5 | E5:2 D5:2 | C5:4`,
  },
  {
    id: 'wenceslas', title: 'Good King Wenceslas', author: 'Tradicional', origin: 'Melodia do século 13',
    style: 'natal', bpm: 112, beatsPerBar: 4,
    melody: `C6 C6 C6 D6 | C6 C6 G5:2 | A5 G5 A5 B5 | C6:2 C6:2 | C6 C6 C6 D6 | C6 C6 G5:2 | A5 G5 A5 B5 | C6:2 C6:2 | G6 F6 E6 D6 | E6 D6 C6:2 |
      A5 G5 A5 B5 | C6:2 C6:2 | G5 G5 A5 B5 | C6 C6 D6:2 | G6 F6 E6 D6 | C6:2 F6:2 | C6:4`,
  },
  {
    id: 'gentlemen', title: 'God Rest Ye Merry, Gentlemen', author: 'Tradicional', origin: 'Canção tradicional inglesa',
    style: 'natal', bpm: 120, beatsPerBar: 4,
    melody: `r:3 A5 | A5 E6 E6 D6 | C6 B5 A5 G5 | A5 B5 C6 D6 | E6:3 A5 | A5 E6 E6 D6 | C6 B5 A5 G5 | A5 B5 C6 D6 | E6:3 E6 | F6 D6 E6 F6 |
      G6 A6 E6 D6 | C6 A5 B5 C6 | D6:2 C6 D6 | E6:2 F6 E6 | E6 D6 C6 B5 | A5:2 C6:.5 B5:.5 A5 | D6:2 C6 D6 | E6 F6 G6 A6 | E6 D6 C6 B5 |
      A5:3 r`,
  },
  {
    id: 'adeste', title: 'Adeste Fideles', author: 'John Francis Wade (1711–1786)', origin: 'Hino do século 18',
    style: 'natal', bpm: 104, beatsPerBar: 4,
    melody: `r:3 C6 | C6:2 G5 C6 | D6:2 G5:2 | E6 D6 E6 F6 | E6:2 D6 C6 | C6:2 B5 A5 | B5 C6 D6 E6 | B5:2 A5:1.5 G5:.5 | G5:3 r | G6:2 F6 E6 |
      F6:2 E6:2 | D6 E6 C6 D6 | B5:1.5 A5:.5 G5 C6 | C6 B5 C6 D6 | C6:2 G5 E6 | E6 D6 E6 F6 | E6:2 D6 E6 | F6 E6 D6 C6 | B5:2 C6 F6 |
      E6:2 D6:1.5 C6:.5 | C6:3 r`,
  },
  {
    id: 'caranguejo', title: 'Caranguejo Não É Peixe', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 88, beatsPerBar: 2,
    melody: `r:1.5 E5:.25 F5:.25 | G5:.5 G5:.5 F5:.5 E5:.5 | A5:.5 A5 D5:.25 E5:.25 | F5:.5 F5:.5 E5:.5 D5:.5 | G5:1.5 E5:.25 F5:.25 |
      G5:.5 C6:.5 G5:.5 E5:.5 | D5:.5 A5:.5 F5:.5 D5:.5 | B4:.5 G5:.5 G5:.5 G5:.5 | C5 r:.5 E5:.25 F5:.25 | G5:.5 G5:.5 F5:.5 E5:.5 |
      A5:.5 A5:.5 r:.5 D5:.25 E5:.25 | F5 D5 | G5 r:.5 E5:.25 F5:.25 | G5:.5 C6:.5 G5:.5 E5:.5 | D5:.5 A5:.5 F5:.5 D5:.5 |
      B4:.5 G5:.5 G5:.5 G5:.5 | C5 r`,
  },
  {
    id: 'bahia', title: 'Na Bahia Tem', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 76, beatsPerBar: 2,
    melody: `C5:.5 C5:.5 E5:.5 E5:.5 | G5:2 | F5 E5 | D5:2 | A5:.5 A5:.5 C6:.5 C6:.5 | G5:.25 G5:.5 E5:.25 C5:.5 C5:.5 |
      E5:.5 E5:.5 D5:.5 D5:.5 | C5 r`,
  },
  {
    id: 'francisco', title: 'Pai Francisco', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 100, beatsPerBar: 2,
    melody: `C5:1.5 E5:.5 | G5:.5 G5:.5 G5:.5 A5:.5 | G5:1.5 E5:.5 | C5:2 | C5:1.5 E5:.5 | G5:.5 G5:.5 F5:.5 E5:.5 |
      D5:.5 G5:.25 G5:.25 G5:.5 G5:.5 | G5 B5:.5 A5:.5 | G5:1.5 F5:.5 | E5 D5 | A5:.5 G5 E5:.5 | C5 E5 | G5:.5 G5 F5:.5 | E5 D5 | C5 r`,
  },
  {
    id: 'gaviao', title: 'Passa, Passa, Gavião', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `r G5:.5 A5:.5 | G5:.5 D5:.5 G5:.5 A5:.5 | G5 G5:.5 C6:.5 | B5:1.5 A5:.5 | G5:.5 G5:.5 G5:.5 A5:.5 | G5:.5 D5:.5 G5:.5 A5:.5 |
      G5 G5:.5 C6:.5 | B5:1.5 A5:.5 | G5:.5 G5:.5 G5:.5 G5:.25 G5:.25 | A5:.5 A5:.5 D5:.5 D5:.25 D5:.25 | G5 G5:.5 G5:.25 G5:.25 |
      A5:.5 A5:.5 D5:.5 D5:.25 D5:.25 | G5 C6 | B5 A5 | G5 C6 | B5 A5 | G5 C6 | B5 A5 | G5 r`,
  },
  {
    id: 'lele', title: 'Samba Lelê', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 132, beatsPerBar: 4,
    melody: `C5:.5 C5 E5:.5 G5:.5 E5 C5:.5 | D5:2 F5:2 | B4:.5 B4 D5:.5 F5:.5 D5 B4:.5 | C5:2 E5:2 | C5:.5 C5 E5:.5 G5:.5 E5 C5:.5 | D5:2 F5:2 |
      B4:.5 B4 D5:.5 F5:.5 D5 B4:.5 | C5:2 E5:2 | C5 E5 C5 E5 | D5:.5 F5 F5:.5 F5:2 | B4:.5 B4 D5:.5 F5:.5 D5 B4:.5 |
      C5:.5 E5 E5:.5 E5:2 | C5 E5 C5 E5 | D5:.5 F5 F5:.5 F5:2 | B4:.5 B4 D5:.5 F5:.5 D5 B4:.5 | C5:.5 E5 E5:.5 E5:2`,
  },
  {
    id: 'bambalalao', title: 'Bam-ba-la-lão', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 66, beatsPerBar: 2,
    melody: `r F5:.5 F5:.25 F5:.25 | C5:.75 C5:.25 F5:.5 F5:.25 F5:.25 | C5:.75 C5:.25 F5:.5 F5:.25 F5:.25 |
      G5:.5 G5:.25 G5:.25 C5:.5 C5:.25 C5:.25 | F5 F5:.5 F5:.25 F5:.25 | C5:.75 C5:.25 F5:.5 F5:.25 F5:.25 |
      C5:.75 C5:.25 F5:.5 F5:.25 F5:.25 | G5:.5 G5:.25 G5:.25 C5:.5 C5:.25 C5:.25 | F5 r`,
  },
  {
    id: 'balao', title: 'Cai, Cai, Balão', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 84, beatsPerBar: 2,
    melody: `r:1.5 G5:.5 | G5:.75 F5:.25 E5:.5 G5:.5 | G5:.75 F5:.25 E5:.5 G5:.5 | A5:.5 G5:.5 F5:.5 E5:.5 | D5:1.5 D5:.25 E5:.25 |
      F5:.5 D5:.25 E5:.25 F5:.5 D5:.25 E5:.25 | F5 G5:.5 A5:.5 | G5:.5 F5:.5 E5:.5 D5:.5 | C5:1.5 r:.5`,
  },
  {
    id: 'periquito', title: 'Periquito Maracanã', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 84, beatsPerBar: 2,
    melody: `r:1.5 G5:.25 G5:.25 | C6:.25 B5:.5 A5:.25 G5:.5 A5:.5 | B5 r:.5 B5:.5 | C6:.25 B5:.5 A5:.25 G5:.5 F5:.5 | E5 E5:.5 G5:.5 |
      G5:.5 F5:.5 D5:.5 A5:.5 | A5:.5 G5:.5 E5:.5 G5:.5 | G5:.5 F5:.5 D5:.5 F5:.5 | E5 E5:.5 G5:.5 | G5:.5 F5:.5 D5:.5 A5:.5 |
      A5:.5 G5:.5 E5:.5 G5:.5 | G5:.5 F5:.5 D5:.5 F5:.5 | E5:.5 E5:.25 E5:.25 E5:.5 G5:.5 | G5:.5 F5:.25 E5:.25 D5:.5 A5:.5 |
      A5:.5 G5:.25 F5:.25 E5:.5 G5:.5 | G5:.5 F5:.5 D5:.5 F5:.5 | E5:.5 E5:.25 E5:.25 E5:.5 G5:.5 | G5:.5 F5:.25 E5:.25 D5:.5 A5:.5 |
      A5:.5 G5:.25 F5:.25 E5:.5 G5:.5 | G5:.5 F5:.5 D5:.5 F5:.5 | C5:2`,
  },
  {
    id: 'abobora', title: 'Vai, Abóbora', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `r:1.5 G4:.25 G4:.25 | C5:.5 C5:.25 C5:.25 E5:.5 E5:.5 | G5 F5:.5 E5:.5 | D5:.5 G5:.5 G5:.5 G5:.5 | E5:.5 C5 G4:.25 G4:.25 |
      C5:.5 C5:.25 C5:.25 E5:.5 E5:.5 | G5 F5:.5 E5:.5 | D5:.5 G5:.5 G5:.5 G5:.5 | E5:.5 C5 G5:.5 | F5:.25 F5:.5 E5:.25 D5:.5 F5:.5 |
      E5:.25 E5:.5 D5:.25 C5:.5 E5:.5 | D5:.25 D5:.5 D5:.25 G5:.5 G5:.5 | C5:.5 C5:.5 r:.5 G5:.5 | F5:.25 F5:.5 E5:.25 D5:.5 F5:.5 |
      E5:.25 E5:.5 D5:.25 C5:.5 E5:.5 | D5:.25 D5:.5 D5:.25 G5:.5 G5:.5 | C5:.5 C5:.5 r:.5 G4:.25 G4:.25 |
      C5:.5 C5:.25 C5:.25 E5:.5 E5:.25 E5:.25 | G5 F5:.5 E5:.5 | D5:.5 G5:.5 G5:.5 G5:.5 | E5:.5 C5 G5:.25 G5:.25 |
      F5:.5 D5 F5:.25 F5:.25 | E5:.5 C5 E5:.25 E5:.25 | D5:.5 D5:.5 G5:.5 G5:.5 | C5:.5 C5:.5 r`,
  },
  {
    id: 'borboletinha', title: 'Borboletinha', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 88, beatsPerBar: 2,
    melody: `r:.75 C5:.25 D5:.5 C5:.5 | F5:.25 F5:.5 C5:.25 D5:.5 C5:.5 | E5:.25 E5:.5 C5:.25 D5:.25 D5:.25 C5:.25 C5:.25 |
      E5:.25 E5:.5 C5:.25 D5:.5 E5:.5 | F5:.25 F5:.5 C5:.25 D5:.5 C5:.5 | F5:.75 C5:.25 D5:.5 C5:.5 | E5:.75 C5:.25 D5:.5 C5:.5 |
      E5:.25 E5:.5 C5:.25 D5:.25 D5:.25 E5:.25 E5:.25 | F5:.5 C5:.5 F5:.5 r:.5`,
  },
  {
    id: 'ponte', title: 'Fui Passar na Ponte', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 92, beatsPerBar: 2,
    melody: `C5:.5 C5:.5 D5:.5 D5:.5 | E5 E5 | G5:.5 G5:.5 F5:.5 F5:.5 | E5:1.5 r:.5 | G5:.5 G5:.5 F5:.5 F5:.5 |
      E5:.25 E5:.5 D5:.25 C5:.5 C5:.5 | E5:.5 E5:.5 D5:.5 D5:.5 | C5:1.5 r:.5`,
  },
  {
    id: 'sapo', title: 'Sapo Jururu', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 80, beatsPerBar: 2,
    melody: `G5:.75 A5:.25 G5:.5 E5:.5 | C6:2 | G5:.75 A5:.25 G5:.5 E5:.5 | C6 C6 | E6:.75 E6:.25 D6:.5 E6:.5 | F6:.25 D6:.5 B5:.25 G5:.5 G5:.5 |
      A5:.75 A5:.25 G5:.5 F5:.5 | E5 E5 | G5:.75 A5:.25 G5:.5 E5:.5 | C6:2 | G5:.75 A5:.25 G5:.5 E5:.5 | C6 C6 |
      E6:.75 E6:.25 D6:.5 E6:.5 | F6:.25 D6:.5 B5:.25 G5:.5 G5:.5 | G5:.75 G5:.25 A5:.5 B5:.5 | C6 C6`,
  },
  {
    id: 'maninha', title: 'Vamos, Maninha', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 84, beatsPerBar: 2,
    melody: `G5:.25 G5:.5 G5:.25 E5:.5 C6:.5 | A5 F5:.5 A5:.5 | C6:.5 C6:.5 B5:.5 A5:.5 | G5:1.5 G5:.25 G5:.25 | A5:.5 A5:.5 G5:.5 G5:.5 |
      F5:.5 F5:.5 D5:.5 D5:.5 | G5:.5 G5:.5 F5:.5 F5:.5 | E5:1.5 G5:.25 G5:.25 | A5:.5 A5:.5 G5:.5 G5:.5 | F5:.5 F5:.5 D5:.5 D5:.5 |
      G5:.5 G5:.5 F5:.5 F5:.5 | E5:2`,
  },
  {
    id: 'peixinhos', title: 'Peixinhos do Mar', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 80, beatsPerBar: 2,
    melody: `C5:.25 C5:.5 C5:.25 D5:.25 E5:.5 E5:.25 | E5 r | C5:.25 C5:.5 C5:.25 D5:.25 E5:.5 E5:.25 | E5 r | F5:2 |
      E5:.25 C5:.5 C5:.25 C5:.5 C5:.5 | E5:.25 E5:.5 E5:.25 D5:.25 D5:.5 C5:.25 | C5:2 | F5:2 | E5:.25 C5:.5 C5:.25 C5:.5 C5:.5 |
      E5:.25 E5:.5 E5:.25 D5:.25 D5:.5 C5:.25 | C5:2`,
  },
  {
    id: 'buns', title: 'Hot Cross Buns', author: 'Tradicional', origin: 'Cantiga inglesa do século 18',
    style: 'infantil', bpm: 72, beatsPerBar: 2,
    melody: `E5:.5 D5:.5 C5 | E5:.5 D5:.5 C5 | C5:.25 C5:.25 C5:.25 C5:.25 D5:.25 D5:.25 D5:.25 D5:.25 | E5:.5 D5:.5 C5 | E5:.5 D5:.5 C5 |
      E5:.5 D5:.5 C5 | C5:.25 C5:.25 C5:.25 C5:.25 D5:.25 D5:.25 D5:.25 D5:.25 | E5:.5 D5:.5 C5`,
  },
  {
    id: 'mice', title: 'Three Blind Mice', author: 'Tradicional', origin: 'Cânone inglês publicado em 1609',
    style: 'infantil', bpm: 132, beatsPerBar: 3, pulse: 1.5,
    melody: `E5:1.5 D5:1.5 | C5:1.5 r:1.5 | E5:1.5 D5:1.5 | C5:1.5 r:1.5 | G5:1.5 F5 F5:.5 | E5:1.5 r:1.5 | G5:1.5 F5 F5:.5 | E5:1.5 r G5:.5 |
      C6 C6:.5 B5:.5 A5:.5 B5:.5 | C6 G5:.5 G5 G5:.5 | C6:.5 C6:.5 C6:.5 B5:.5 A5:.5 B5:.5 | C6 G5:.5 G5 G5:.5 |
      C6:.5 C6:.5 C6:.5 B5:.5 A5:.5 B5:.5 | C6:.5 G5:.5 G5:.5 G5 F5:.5 | E5:1.5 D5:1.5 | C5:1.5 r:1.5`,
  },
  {
    id: 'row', title: 'Row, Row, Row Your Boat', author: 'Tradicional', origin: 'Cânone norte-americano do século 19',
    style: 'infantil', bpm: 132, beatsPerBar: 3, pulse: 1.5,
    melody: `C5:1.5 C5:1.5 | C5 D5:.5 E5:1.5 | E5 D5:.5 E5 F5:.5 | G5:3 | C6:.5 C6:.5 C6:.5 G5:.5 G5:.5 G5:.5 |
      E5:.5 E5:.5 E5:.5 C5:.5 C5:.5 C5:.5 | G5 F5:.5 E5 D5:.5 | C5:3`,
  },
  {
    id: 'clair', title: 'Au Clair de la Lune', author: 'Tradicional', origin: 'Canção francesa do século 18',
    style: 'infantil', bpm: 84, beatsPerBar: 2,
    melody: `C6:.5 C6:.5 C6:.5 D6:.5 | E6 D6 | C6:.5 E6:.5 D6:.5 D6:.25 E6:.25 | C6 r | C6:.5 C6:.5 C6:.5 D6:.5 | E6 D6 |
      C6:.5 E6:.5 D6:.5 D6:.25 E6:.25 | C6 r | D6:.5 D6:.5 D6:.5 D6:.5 | A5 A5 | D6:.5 C6:.5 B5:.5 A5:.5 | G5 r |
      C6:.5 C6:.5 C6:.5 D6:.5 | E6 D6 | C6:.5 E6:.5 D6:.5 D6:.25 E6:.25 | C6 r`,
  },
  {
    id: 'alouette', title: 'Alouette', author: 'Tradicional', origin: 'Canção tradicional do Canadá francês',
    style: 'infantil', bpm: 104, beatsPerBar: 2,
    melody: `C5:1.5 D5:.5 | E5 E5 | D5:.5 C5:.5 D5:.5 E5:.5 | C5 G4 | C5:1.5 D5:.5 | E5 E5 | D5:.5 C5:.5 D5:.5 E5:.5 | C5:2 | C5:1.5 D5:.5 |
      E5 E5 | D5:.5 C5:.5 D5:.5 E5:.5 | C5 G4 | C5:1.5 D5:.5 | E5 E5 | D5:.5 C5:.5 D5:.5 E5:.5 | C5:2 | C5:.5 C5:.5 C5:.5 C5:.5 |
      C5:.5 E5:.5 G5:.25 r:.75 | G5:.5 A5:.5 G5:.5 F5:.5 | E5:.5 D5:.5 C5:.25 r:.75 | G5:.5 G5:.5 G5 | G4:.5 G4:.5 G4 | G5:.5 G5:.5 G5 |
      G4:.5 G4:.5 G4`,
  },
  {
    id: 'itsy', title: 'A Dona Aranha (Itsy Bitsy Spider)', author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'infantil', bpm: 132, beatsPerBar: 3, pulse: 1.5,
    melody: `r:2.5 G4:.5 | C5 C5:.5 C5 D5:.5 | E5:1.5 E5 E5:.5 | D5 C5:.5 D5 E5:.5 | C5:1.5 r C5:.5 | E5:1.5 E5 F5:.5 | G5:1.5 G5:1.5 |
      F5 E5:.5 F5 G5:.5 | E5:1.5 r:1.5 | C5:1.5 C5 D5:.5 | E5:1.5 E5:1.5 | D5 C5:.5 D5 E5:.5 | C5:1.5 G4 G4:.5 | C5 C5:.5 C5 D5:.5 |
      E5:1.5 E5 E5:.5 | D5 C5:.5 D5 E5:.5 | C5:1.5 r:1.5`,
  },
  {
    id: 'weasel', title: 'Pop Goes the Weasel', author: 'Tradicional', origin: 'Dança inglesa do século 19',
    style: 'infantil', bpm: 150, beatsPerBar: 3, pulse: 1.5,
    melody: `r:2.5 G4:.5 | C5 C5:.5 D5 D5:.5 | E5:.5 G5:.5 E5:.5 C5 G4:.5 | C5 C5:.5 D5:.5 E5:.5 F5:.5 | E5:1.5 C5 G4:.5 | C5 C5:.5 D5 D5:.5 |
      E5:.5 G5:.5 E5:.5 C5:1.5 | A5 r:.5 D5 F5:.5 | E5:1.5 C5:1.5`,
  },
  {
    id: 'clementine', title: 'Oh My Darling, Clementine', author: 'Tradicional', origin: 'Canção norte-americana de 1884',
    style: 'folk', bpm: 104, beatsPerBar: 3,
    melody: `r:2 C5:.75 C5:.25 | C5 G4 E5:.75 E5:.25 | E5 C5 C5:.5 E5:.5 | G5:1.5 G5:.5 F5:.5 E5:.5 | D5:2 D5:.5 E5:.5 | F5 F5 E5:.5 D5:.5 |
      E5 C5 C5:.5 E5:.5 | D5 G4 B4:.5 D5:.5 | C5:2 C5:.75 C5:.25 | _:.25 r:2.75`,
  },
  {
    id: 'yankee', title: 'Yankee Doodle', author: 'Tradicional', origin: 'Canção do século 18',
    style: 'folk', bpm: 108, beatsPerBar: 2,
    melody: `C6:.5 C6:.5 D6:.5 E6:.5 | C6:.5 E6:.5 D6:.5 G5:.5 | C6:.5 C6:.5 D6:.5 E6:.5 | C6 B5 | C6:.5 C6:.5 D6:.5 E6:.5 |
      F6:.5 E6:.5 D6:.5 C6:.5 | B5:.5 G5:.5 A5:.5 B5:.5 | C6 C6 | A5:.75 B5:.25 A5:.5 G5:.5 | A5:.5 B5:.5 C6 | G5:.75 A5:.25 G5:.5 F5:.5 |
      E5 G5 | A5:.75 B5:.25 A5:.5 G5:.5 | A5:.5 B5:.5 C6:.5 A5:.5 | G5:.5 C6:.5 B5:.5 D6:.5 | C6 C6`,
  },
  {
    id: 'hymn', title: 'Battle Hymn of the Republic', author: 'Tradicional', origin: 'Melodia norte-americana de 1856',
    style: 'folk', bpm: 150, beatsPerBar: 3, pulse: 1.5,
    melody: `r:1.5 G5 G5:.5 | G5:1.5 G5 F5:.5 | E5 G5:.5 C6 D6:.5 | E6 E6:.5 E6 D6:.5 | C6:1.5 C6 B5:.5 | A5:1.5 A5 B5:.5 | C6 B5:.5 C6 A5:.5 |
      G5 A5:.5 G5 E5:.5 | G5:1.5 G5 G5:.5 | G5:1.5 G5 F5:.5 | E5 G5:.5 C6 D6:.5 | E6 E6:.5 E6 D6:.5 | C6:1.5 C6:1.5 | D6:1.5 D6:1.5 |
      C6:1.5 B5:1.5 | C6:3 | _:3 | G5:2.5 F5:.5 | E5 G5:.5 C6 D6:.5 | E6:3 | C6:3 | A5:2.5 B5:.5 | C6 B5:.5 C6 A5:.5 | G5:3 | E5:3 |
      G5:2.5 F5:.5 | E5 G5:.5 C6 D6:.5 | E6:3 | C6:1.5 C6:1.5 | D6:1.5 D6:1.5 | C6:1.5 B5:1.5 | C6:3 | _ r:2`,
  },
  {
    id: 'james', title: 'St. James Infirmary', author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'blues', bpm: 88, beatsPerBar: 4,
    melody: `r:3 E6:.75 E6:.25 | E6 E6:.5 E6:.5 D6:.5 D6 E6:.5 | C6 A5:2 E6 | E6:1.5 E6:.5 A6 F6 | E6:3 E6:.5 E6:.5 |
      E6:.5 E6:.5 E6:.5 E6:.5 D6 E6 | C6 A5:2 A5:.5 B5:.5 | C6 C6:.5 A5:.5 E6:.5 D6:.5 C6 | A5:3 r`,
  },
  {
    id: 'rising', title: 'House of the Rising Sun', author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'blues', bpm: 96, beatsPerBar: 4,
    melody: `r:3.5 E5:.5 | A5:1.5 B5:.5 C6:1.5 E6:.5 | D6:.5 A5:1.5 C6:1.5 A6:.5 | A6:1.5 A6:.5 G6:1.5 E6:.5 | E6:3 A6:.5 A6:.5 |
      A6:1.5 A6:.5 G6:1.5 E6:.5 | D6:.5 A5:.5 A5 C6:1.5 A5:.5 | A5:1.5 A5:.5 G#5:1.5 E5:.5 | A5:4`,
  },
  {
    id: 'skye', title: 'Skye Boat Song', author: 'Tradicional', origin: 'Melodia tradicional escocesa',
    style: 'celta', bpm: 108, beatsPerBar: 3, pulse: 1.5,
    melody: `C5:.75 D5:.25 C5:.5 F5:.75 F5:.25 F5:.5 | G5:.75 A5:.25 G5:.5 C6:1.5 | A5:.75 G5:.25 A5:.5 D5 D5:.5 | C5:3 |
      C5:.75 D5:.25 C5:.5 F5:.75 F5:.25 F5:.5 | G5:.75 A5:.25 G5:.5 C6:1.5 | A5:.75 G5:.25 A5:.5 D5 D5:.5 | C5:3 |
      A5:.75 F5:.25 A5:.5 A5:1.5 | G5:.75 D5:.25 G5:.5 G5:1.5 | F5:.75 D5:.25 F5:.5 F5 F5:.5 | D5:3 | A5:.75 F5:.25 A5:.5 A5:1.5 |
      G5:.75 D5:.25 G5:.5 G5:1.5 | F5:.75 D5:.25 F5:.5 F5 F5:.5 | D5:3`,
  },
  {
    id: 'rover', title: 'The Wild Rover', author: 'Tradicional', origin: 'Melodia tradicional irlandesa',
    style: 'celta', bpm: 132, beatsPerBar: 3,
    melody: `r:2 G5 | C6:1.5 D6:.5 C6 | A5 G5 E6 | E6:.5 D6:1.5 E6 | F6:3 | _:3 | E6:.5 F6:.5 G6 E6 | G6 F6 D6 | B5 G5 E6 | _:.5 D6:.5 C6:2 |
      _:3 | G5 C6:1.5 D6:.5 | C6 A5 G5 | E6 E6:.5 D6:1.5 | E6 F6:2 | _:3 | _ E6:.5 F6:.5 G6 | E6 G6 F6 | D6 B5 G5 | E6:1.5 D6:.5 C6 |
      _:3 | B5 C6 D6 | _:2 D6 | _:2 B5 | G5:3 | _:3 | E6 E6 E6:.5 D6:.5 | _ E6 F6 | _:3 | E6 F6 G6 | _:3 | E6 C6 B5 | A5:3 | _ A5 G5 |
      E6:3 | _ D6 C6 | _:2 r`,
  },
  {
    id: 'carolan', title: 'Sí Bheag, Sí Mhór', author: "Turlough O'Carolan (1670–1738)", origin: 'Primeira peça do harpista irlandês',
    style: 'celta', bpm: 104, beatsPerBar: 3,
    melody: `r:2 C6:.5 D6:.5 | E6 E6:.5 D6:.5 C6 | C6 C6:.5 D6:.5 C6 | A5:2 G5 | E5:2 G5 | A5:.5 G5:.5 A5:.5 B5:.5 C6 | D6:2 C6:.5 D6:.5 |
      E6:2 D6 | C6:2 E6 | A5:2 D6 | G5:2 C6 | E5:2 D5 | C5:2 E6 | A5:2 D6 | G5:2 C6:.5 B5:.5 | C6:3`,
  },
  {
    id: 'washer', title: 'The Irish Washerwoman', author: 'Tradicional', origin: 'Jiga tradicional',
    style: 'celta', bpm: 150, beatsPerBar: 3, pulse: 1.5,
    melody: `r:2 D6:.5 C6:.5 | B5:.5 G5:.5 G5:.5 D5:.5 G5:.5 G5:.5 | B5:.5 G5:.5 B5:.5 D6:.5 C6:.5 B5:.5 | C6:.5 A5:.5 A5:.5 E5:.5 A5:.5 A5:.5 |
      C6:.5 B5:.5 C6:.5 E6:.5 D6:.5 C6:.5 | B5:.5 G5:.5 G5:.5 D5:.5 G5:.5 G5:.5 | B5:.5 G5:.5 B5:.5 D6:.5 C6:.5 B5:.5 |
      C6:.5 B5:.5 C6:.5 A5:.5 D6:.5 C6:.5 | B5:.5 G5:.5 G5:.5 G5:.5 r:.5 B5:.5`,
  },
  {
    id: 'swallow', title: 'Swallowtail Jig', author: 'Tradicional', origin: 'Jiga tradicional',
    style: 'celta', bpm: 150, beatsPerBar: 3, pulse: 1.5,
    melody: `r:2.5 D5:.25 E5:.25 | F5:.5 D5:.5 D5:.5 A5:.5 D5:.5 D5:.5 | F5:.5 D5:.5 F5:.5 A5:.5 G5:.5 F5:.5 |
      E5:.5 C5:.5 C5:.5 G5:.5 C5:.5 C5:.5 | C6:.5 B5:.5 C6:.5 G5:.5 F5:.5 E5:.5 | F5:.5 D5:.5 D5:.5 A5:.5 D5:.5 D5:.5 |
      F5:.5 D5:.5 F5:.5 A5 B5:.5 | C6:.5 B5:.5 C6:.5 G5:.5 F5:.5 E5:.5 | F5:.5 D5:.5 D5:.5 D5 A5:.5 | A5:.5 B5:.5 C6:.5 D6 E6:.5 |
      D6 E6:.5 D6:.5 C6:.5 A5:.5 | A5:.5 B5:.5 C6:.5 D6 E6:.5 | D6:.5 C6:.5 A5:.5 C6 A5:.5 | A5:.5 B5:.5 C6:.5 D6 E6:.5 |
      D6 E6:.5 D6:.5 C6:.5 A5:.5 | C6:.5 B5:.5 C6:.5 G5:.5 F5:.5 E5:.5 | F5:.5 D5:.5 D5:.5 D5 r:.5`,
  },
  {
    id: 'maggie', title: 'Drowsy Maggie', author: 'Tradicional', origin: 'Reel tradicional irlandês',
    style: 'celta', bpm: 120, beatsPerBar: 4,
    melody: `D5 A5:.5 D5:.5 C6:.5 D5:.5 A5:.5 D5:.5 | D5 A5:.5 D5:.5 G5:.5 E5:.5 C5:.5 E5:.5 | D5 A5:.5 D5:.5 C6:.5 D5:.5 A5:.5 D5:.5 |
      A5:.5 G5:.5 A5:.5 B5:.5 C6:.5 G5:.5 E5:.5 C5:.5 | D5 D5 D5:2 | D5 A5:.5 D5:.5 C6:.5 D5:.5 A5:.5 D5:.5 |
      D5 A5:.5 D5:.5 G5:.5 E5:.5 C5:.5 E5:.5 | D5 A5:.5 D5:.5 C6:.5 D5:.5 A5:.5 D5:.5 | A5:.5 G5:.5 A5:.5 B5:.5 C6:.5 G5:.5 E5:.5 C5:.5 |
      D5 D5 D5:2 | C6 E6:.5 C6:.5 B5 D6:.5 B5:.5 | C6:.5 D6:.5 E6:.5 F6:.5 G6:.5 E6:.5 F6:.5 D6:.5 |
      C6 E6:.5 C6:.5 B5:.5 C6:.5 D6:.5 B5:.5 | A5:.5 G5:.5 A5:.5 B5:.5 C6:.5 G5:.5 E5:.5 C5:.5 | D5 D5 D5:2`,
  },
  {
    id: 'minueto', title: 'Minueto em Sol', author: 'Christian Petzold (1677–1733)', origin: 'Do caderno de Anna Magdalena Bach',
    style: 'classica', bpm: 108, beatsPerBar: 3,
    melody: `G5 C5:.5 D5:.5 E5:.5 F5:.5 | G5 C5:.5 r:.5 C5:.5 r:.5 | A5 F5:.5 G5:.5 A5:.5 B5:.5 | C6 C5:.5 r:.5 C5:.5 r:.5 |
      F5 G5:.5 F5:.5 E5:.5 D5:.5 | E5 F5:.5 E5:.5 D5:.5 C5:.5 | B4 C5:.5 D5:.5 E5:.5 C5:.5 | E5 D5:2 | G5 C5:.5 D5:.5 E5:.5 F5:.5 |
      G5 C5:.5 r:.5 C5:.5 r:.5 | A5 F5:.5 G5:.5 A5:.5 B5:.5 | C6 C5:.5 r:.5 C5:.5 r:.5 | F5 G5:.5 F5:.5 E5:.5 D5:.5 |
      E5 F5:.5 E5:.5 D5:.5 C5:.5 | D5 E5:.5 D5:.5 C5:.5 B4:.5 | C5:3`,
  },
  {
    id: 'ninar', title: 'Canção de Ninar', author: 'Johannes Brahms (1833–1897)', origin: 'Publicada em 1868',
    style: 'classica', bpm: 80, beatsPerBar: 3,
    melody: `r:2 E5:.5 E5:.5 | G5:1.5 E5:.5 E5 | G5 r E5:.5 G5:.5 | C6 B5:1.5 A5:.5 | A5 G5 D5:.5 E5:.5 | F5 D5 D5:.5 E5:.5 | F5 r D5:.5 F5:.5 |
      B5:.5 A5:.5 G5 B5 | C6 r C5:.5 C5:.5 | C6:2 A5:.5 F5:.5 | G5:2 E5:.5 C5:.5 | F5 G5 A5 | E5 G5 C5:.5 C5:.5 | C6:2 A5:.5 F5:.5 |
      G5:2 E5:.5 C5:.5 | F5 G5:.25 F5:.25 r:.5 D5 | C5:2 r`,
  },
  {
    id: 'kalinka', title: 'Kalinka', author: 'Ivan Larionov (1830–1889)', origin: 'Canção russa de 1860',
    style: 'classica', bpm: 108, beatsPerBar: 2,
    melody: `r E6 | D6 B5:.5 C6:.5 | D6 B5:.5 C6:.5 | D6 C6:.5 B5:.5 | A5 E6:.5 E6:.5 | D6:.75 C6:.25 B5:.5 C6:.5 | D6 B5:.5 C6:.5 |
      D6 C6:.5 B5:.5 | A5 E6 | D6 B5:.5 C6:.5 | D6 B5:.5 C6:.5 | D6 C6:.5 B5:.5 | A5 E6:.5 E6:.5 | D6:.75 C6:.25 B5:.5 C6:.5 |
      D6 B5:.5 C6:.5 | D6 C6:.5 B5:.5 | A5 r`,
  },
  {
    id: 'pinheiro', title: 'O Tannenbaum', author: 'Tradicional', origin: 'Melodia alemã do século 16',
    style: 'natal', bpm: 96, beatsPerBar: 3,
    melody: `r:2 G4 | C5:.75 C5:.25 C5 D5 | E5:.75 E5:.25 E5:1.5 E5:.5 | D5:.5 E5:.5 F5 B4 | D5 C5 G4 | C5:.75 C5:.25 C5 D5 |
      E5:.75 E5:.25 E5:1.5 E5:.5 | D5:.5 E5:.5 F5 B4 | D5 C5 r:.5 G5:.5 | G5:.5 E5:.5 A5:1.5 G5:.5 | G5:.5 F5:.5 F5:1.5 F5:.5 |
      F5:.5 D5:.5 G5:1.5 F5:.5 | F5:.5 E5:.5 E5 G4 | C5:.75 C5:.25 C5 D5 | E5:.75 E5:.25 E5:1.5 E5:.5 | D5:.5 E5:.5 F5 B4 | D5 C5 r`,
  },
  {
    id: 'merry', title: 'We Wish You a Merry Christmas', author: 'Tradicional', origin: 'Canção tradicional inglesa',
    style: 'natal', bpm: 132, beatsPerBar: 3,
    melody: `r:2 G5 | C6 C6:.5 D6:.5 C6:.5 B5:.5 | A5 A5 A5 | D6 D6:.5 E6:.5 D6:.5 C6:.5 | B5 G5 G5 | E6 E6:.5 F6:.5 E6:.5 D6:.5 |
      C6 A5 G5:.5 G5:.5 | A5 D6 B5 | C6:2 r`,
  },
  {
    id: 'bells', title: 'Carol of the Bells', author: 'Mykola Leontovych (1877–1921)', origin: 'Baseada em canto ucraniano',
    style: 'natal', bpm: 150, beatsPerBar: 3,
    melody: `C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 |
      C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 | C6 B5:.5 C6:.5 A5 |
      A5 A5:.5 A5:.5 G5:.5 F5:.5 | E5 E5:.5 E5:.5 D5:.5 C5:.5 | D5 D5:.5 D5:.5 E5:.5 D5:.5 | A5 A5:.5 A5:.5 A5`,
  },
  {
    id: 'rua', title: 'Nesta Rua', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 76, beatsPerBar: 2,
    melody: `r E5:.5 E5:.5 | A5:.5 A5:.5 E5:.5 C5:.5 | A4:.5 E5:.5 G5:.5 F5:.5 | E5 B4 | r E5:.5 E5:.5 | B5:.5 B5:.5 G#5:.5 E5:.5 |
      F5:.5 E5:.5 C6:.5 B5:.5 | A5:2 | r E5:.5 E5:.5 | A5:.5 A5:.5 C6:.5 B5:.5 | A5:.5 G5:.5 F5:.5 E5:.5 | G5 F5 | r E5:.5 D5:.5 |
      E5 B5:.5 G#5:.5 | E5:.5 D5:.5 C5:.5 B4:.5 | A4:2`,
  },
  {
    id: 'careless', title: 'Careless Love', author: 'Tradicional', origin: 'Canção tradicional norte-americana',
    style: 'blues', bpm: 92, beatsPerBar: 4,
    melody: `E5:1.5 C5:.5 B4:.5 G4:.5 F4:.5 D5:.5 | C5:3 r | E5:1.5 F5:.5 G5:.5 G5:.5 A5:.5 G5:.5 | D5:3 C5:.5 D5:.5 | E5:1.5 F5:.5 G5 G5 |
      A5:.5 A5:.5 F5:.5 F5:.5 C5 D5:.5 C5:.5 | E5:1.5 C5:.5 B4:.5 G4:.5 F4:.5 D5:.5 | C5:3 r`,
  },
  {
    id: 'danny', title: 'Londonderry Air (Danny Boy)', author: 'Tradicional', origin: 'Melodia irlandesa publicada em 1855',
    style: 'celta', bpm: 72, beatsPerBar: 4,
    melody: `r:2.5 B4:.5 C5:.5 D5:.5 | E5:1.5 D5:.5 E5:.5 A5:.5 G5:.5 E5:.5 | D5:.5 C5:.5 A4 r:.5 C5:.5 E5:.5 F5:.5 |
      G5:1.5 A5:.5 G5:.5 E5:.5 C5:.5 E5:.5 | D5:2 r:.5 B4:.5 C5:.5 D5:.5 | E5:1.5 D5:.5 E5:.5 A5:.5 G5:.5 E5:.5 |
      D5:.5 C5:.5 A4 r:.5 B4:.5 C5:.5 D5:.5 | E5:1.5 F5:.5 E5:.5 D5:.5 C5:.5 D5:.5 | C5:2 r:.5 G5:.5 A5:.5 B5:.5 |
      C6:1.5 B5:.5 B5:.5 A5:.5 G5:.5 A5:.5 | G5:.5 E5:.5 C5 r:.5 G5:.5 A5:.5 B5:.5 | C6:1.5 B5:.5 B5:.5 A5:.5 G5:.5 E5:.5 |
      D5:2 r:.5 G5:.5 G5:.5 G5:.5 | E6:1.5 D6:.5 D6:.5 C6:.5 A5:.5 C6:.5 | G5:.5 E5:.5 C5 r:.5 B4:.5 C5:.5 D5:.5 |
      E5:.5 A5:.5 G5:.5 E5:.5 D5:.5 C5:.5 A4:.5 B4:.5 | C5:2 r:2`,
  },
  {
    id: 'foggy', title: 'The Foggy Dew', author: 'Tradicional', origin: 'Melodia tradicional irlandesa',
    style: 'celta', bpm: 92, beatsPerBar: 4,
    melody: `r:3 A4:.5 B4:.5 | C5 C5:.5 D5:.5 E5 C6:.5 B5:.5 | A5 G5:.5 E5:.5 D5 C5:.5 D5:.5 | E5:.5 D5:.5 E5:.5 C5:.5 A4:.5 C5:.5 B4:.5 D5:.5 |
      C5 C5 C5 A5:.5 B5:.5 | C6 C6:.5 B5:.5 A5 B5:.5 C6:.5 | D6:.5 C6:.5 B5:.5 A5:.5 G5 E5:.5 G#5:.5 |
      A5 A5:.5 B5:.5 C6:.5 B5:.5 A5:.5 G#5:.5 | A5:3 A4:.5 B4:.5 | C5 C5:.5 D5:.5 E5 C6:.5 B5:.5 | A5 G5:.5 E5:.5 D5 C5:.5 D5:.5 |
      E5:.5 D5:.5 E5:.5 C5:.5 A4:.5 C5:.5 B4:.5 D5:.5 | C5 C5 C5 r`,
  },
  {
    id: 'cisnes', title: 'O Lago dos Cisnes', author: 'Piotr Tchaikovsky (1840–1893)', origin: 'Tema do balé de 1877',
    style: 'classica', bpm: 84, beatsPerBar: 4,
    melody: `E6:2 A5:.5 B5:.5 C6:.5 D6:.5 | E6:1.5 C6:.5 E6:1.5 C6:.5 | E6:1.5 A5:.5 C6:.5 A5:.5 F5:.5 C6:.5 | A5:2.5 D6:.5 C6:.5 B5:.5 |
      E6:2 A5:.5 B5:.5 C6:.5 D6:.5 | E6:1.5 C6:.5 E6:1.5 C6:.5 | E6:1.5 A5:.5 C6:.5 A5:.5 F5:.5 C6:.5 | A5:3 A4`,
  },
  {
    id: 'donna', title: 'La Donna è Mobile', author: 'Giuseppe Verdi (1813–1901)', origin: 'Da ópera Rigoletto, de 1851',
    style: 'classica', bpm: 138, beatsPerBar: 3,
    melody: `E5 E5 E5 | G5:.5 F5:.5 D5:2 | D5 D5 D5 | F5:.5 E5:.5 C5:2 | E5 D5 C5 | C5:.5 B4:.5 B4:2 | D5 C5 A4 | A4:.5 G4:.5 G4:2 | E5 E5 E5 |
      G5:.5 F5:.5 D5:2 | D5 D5 D5 | F5:.5 E5:.5 C5:2 | E5 D5 C5 | C5:.5 B4:.5 B4:2 | D5 C5 A4 | A4:.5 G4:.5 G4:2`,
  },
  {
    id: 'lua', title: 'Lua Branca', author: 'Chiquinha Gonzaga (1847–1935)', origin: 'Modinha de 1912, voz principal',
    style: 'brasileira', bpm: 76, beatsPerBar: 2,
    melody: `r:.5 E5:.5 E5:.5 E5:.5 | E5:.5 B4:.5 C5:.5 D5:.5 | E5:.5 B4:.5 C5:.5 D5:.5 | F5 E5 | r:.5 E5:.5 E5:.5 E5:.5 |
      A5:.5 E5:.5 F5:.5 G5:.5 | A5:.5 E5:.5 F5:.5 G5:.5 | F5:.25 A5:1.75 | r A5:.5 A5:.5 | B5:.5 A5:.5 G#5:.5 A5:.5 | B5 A5 |
      C5:.25 E5:.75 E5 | _:.5 E5:.5 B5:.5 A5:.5 | G#5:.25 A5:.25 E5:.5 E5:.5 F5:.5 | E5:.5 D5:.5 C5:.5 B4:.5 | A4:2`,
  },
  {
    id: 'marreca', title: 'Sinhá Marreca', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 82, beatsPerBar: 2,
    melody: `r:1.5 E6:.5 | A5:.25 A5:.5 A5:.25 C6:.5 E6:.5 | D6:.5 B5 F6:.5 | E6:.25 E6:.5 D6:.25 C6:.5 B5:.5 | A5 r:.5 E6:.5 |
      A5:.25 A5:.5 A5:.25 C6:.5 E6:.5 | D6:.5 B5 F6:.5 | E6:.25 E6:.5 D6:.25 C6:.5 B5:.5 | A5 r:.5 E6:.25 E6:.25 |
      A6:.25 A6:.5 A6:.25 B6:.5 A6:.5 | D6:.5 F6 F6:.5 | E6:.25 E6:.5 D6:.25 C6:.5 B5:.5 | E6 r:.5 E6:.25 E6:.25 |
      A6:.25 A6:.5 A6:.25 B6:.5 A6:.5 | D6:.5 F6 F6:.5 | E6:.25 E6:.5 D6:.25 C6:.5 B5:.5 | A5 r`,
  },
  {
    id: 'teresinha', title: 'Teresinha de Jesus', author: 'Tradicional', origin: 'Cantiga tradicional brasileira',
    style: 'brasileira', bpm: 96, beatsPerBar: 3,
    melody: `r:2 G5:.5 B5:.5 | E5 E5 G5:.5 B5:.5 | E5:2 B5:.5 B5:.5 | C6 B5 A5:.5 G#5:.5 | A5:2 A5:.5 B5:.5 | D6 C6:.5 C6:.5 B5:.5 A5:.5 |
      C6 B5 B5:.5 C6:.5 | B5 A5 G5:.5 F#5:.5 | E5:2 r`,
  },
  {
    id: 'greensleeves', title: 'Greensleeves', author: 'Tradicional', origin: 'Melodia inglesa do século 16',
    style: 'celta', bpm: 120, beatsPerBar: 3,
    melody: `r:2 A5 | C6:2 D6 | E6:1.5 F6:.5 E6 | D6:2 B5 | G5:1.5 A5:.5 B5 | C6:2 A5 | A5:1.5 G#5:.5 A5 | B5:2 G#5 | E5:2 A5 | C6:2 D6 |
      E6:1.5 F6:.5 E6 | D6:2 B5 | G5:1.5 A5:.5 B5 | C6:1.5 B5:.5 A5 | G#5:1.5 F#5:.5 G#5 | A5:3 | A5:3 | G6:3 | G6:1.5 F6:.5 E6 |
      D6:2 B5 | G5:1.5 A5:.5 B5 | C6:2 A5 | A5:1.5 G#5:.5 A5 | B5:2 G#5 | E5:2 r | G6:3 | G6:1.5 F6:.5 E6 | D6:2 B5 | G5:1.5 A5:.5 B5 |
      C6 B5 A5 | G#5:1.5 F#5:.5 G#5 | A5:3 | A5:3`,
  },
  {
    id: 'independencia', title: 'Hino da Independência', author: 'Dom Pedro I (1798–1834)', origin: 'Letra de Evaristo da Veiga',
    style: 'brasileira', bpm: 100, beatsPerBar: 4,
    melody: `r:3 G5:.75 E5:.25 | C5 C5 C5 C5 | D5:.5 E5:.167 D5:.083 C5:.25 D5:.5 E5:.5 C5 G5:.75 C6:.25 | B5:1.5 B5:.5 C6:1.5 C6:.5 |
      B5 G5 r:.75 G5:.25 A5:.75 G5:.25 | F5 D5 r:.75 G5:.25 A5:.75 G5:.25 | E5 C5 r:.75 G5:.25 A5:.75 G5:.25 |
      F5 D5 r:.75 G5:.25 A5:.75 G5:.25 | E5 C5 r G5:.75 A5:.25 | B5:2 A5 B5:.75 C6:.25 |
      D6:.5 D6:.5 C6:.75 B5:.25 A5:.5 G5:.5 F#5:.5 E5:.5 | D5:.5 G5:.5 F#5:.5 E5:.5 D5:.5 C5:.5 B4:.5 A4:.5 | G4:.5 r:3.5`,
  },
]
