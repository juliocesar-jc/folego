import type { Icon as Glyph } from '@phosphor-icons/react'
import { ArrowLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowsClockwise'
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut'
import { BellIcon } from '@phosphor-icons/react/dist/csr/Bell'
import { BookOpenTextIcon } from '@phosphor-icons/react/dist/csr/BookOpenText'
import { CameraIcon } from '@phosphor-icons/react/dist/csr/Camera'
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'
import { CaretUpIcon } from '@phosphor-icons/react/dist/csr/CaretUp'
import { ChartLineUpIcon } from '@phosphor-icons/react/dist/csr/ChartLineUp'
import { ChatCircleIcon } from '@phosphor-icons/react/dist/csr/ChatCircle'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { EarIcon } from '@phosphor-icons/react/dist/csr/Ear'
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye'
import { FastForwardIcon } from '@phosphor-icons/react/dist/csr/FastForward'
import { FileArrowUpIcon } from '@phosphor-icons/react/dist/csr/FileArrowUp'
import { GuitarIcon } from '@phosphor-icons/react/dist/csr/Guitar'
import { HandsClappingIcon } from '@phosphor-icons/react/dist/csr/HandsClapping'
import { HandTapIcon } from '@phosphor-icons/react/dist/csr/HandTap'
import { GlobeIcon } from '@phosphor-icons/react/dist/csr/Globe'
import { HeartIcon } from '@phosphor-icons/react/dist/csr/Heart'
import { HouseIcon } from '@phosphor-icons/react/dist/csr/House'
import { LockSimpleIcon } from '@phosphor-icons/react/dist/csr/LockSimple'
import { LightningIcon } from '@phosphor-icons/react/dist/csr/Lightning'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { MicrophoneIcon } from '@phosphor-icons/react/dist/csr/Microphone'
import { MoonStarsIcon } from '@phosphor-icons/react/dist/csr/MoonStars'
import { MusicNotesIcon } from '@phosphor-icons/react/dist/csr/MusicNotes'
import { PathIcon } from '@phosphor-icons/react/dist/csr/Path'
import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause'
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/csr/PencilSimple'
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { PrinterIcon } from '@phosphor-icons/react/dist/csr/Printer'
import { RepeatIcon } from '@phosphor-icons/react/dist/csr/Repeat'
import { RewindIcon } from '@phosphor-icons/react/dist/csr/Rewind'
import { ShuffleIcon } from '@phosphor-icons/react/dist/csr/Shuffle'
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal'
import { SparkleIcon } from '@phosphor-icons/react/dist/csr/Sparkle'
import { SpeakerHighIcon } from '@phosphor-icons/react/dist/csr/SpeakerHigh'
import { SkipForwardIcon } from '@phosphor-icons/react/dist/csr/SkipForward'
import { StairsIcon } from '@phosphor-icons/react/dist/csr/Stairs'
import { StarIcon } from '@phosphor-icons/react/dist/csr/Star'
import { TargetIcon } from '@phosphor-icons/react/dist/csr/Target'
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash'
import { UsersThreeIcon } from '@phosphor-icons/react/dist/csr/UsersThree'
import { PaperPlaneTiltIcon } from '@phosphor-icons/react/dist/csr/PaperPlaneTilt'
import { WindIcon } from '@phosphor-icons/react/dist/csr/Wind'
import { ExportIcon } from '@phosphor-icons/react/dist/csr/Export'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import type { Block } from '../coach/plan.ts'

const GLYPHS = {
  today: HouseIcon, path: PathIcon, songs: MusicNotesIcon, progress: ChartLineUpIcon, settings: SlidersHorizontalIcon,
  back: ArrowLeftIcon, close: XIcon, swap: ArrowsClockwiseIcon, check: CheckIcon, sound: SpeakerHighIcon, star: StarIcon, plus: PlusIcon, print: PrinterIcon,
  up: CaretUpIcon, down: CaretDownIcon, next: CaretRightIcon, chat: ChatCircleIcon, trash: TrashIcon, play: PlayIcon, search: MagnifyingGlassIcon,
  out: ArrowSquareOutIcon, wind: WindIcon, target: TargetIcon, lesson: BookOpenTextIcon, eye: EyeIcon, tap: HandTapIcon, ear: EarIcon,
  jam: GuitarIcon, quick: LightningIcon, moon: MoonStarsIcon, edit: PencilSimpleIcon, file: FileArrowUpIcon, paste: ClipboardTextIcon,
  mic: MicrophoneIcon, bell: BellIcon, spark: SparkleIcon, camera: CameraIcon, clap: HandsClappingIcon, friends: UsersThreeIcon, world: GlobeIcon,
  pause: PauseIcon, heart: HeartIcon, shuffle: ShuffleIcon, lock: LockSimpleIcon, rewind: RewindIcon, forward: FastForwardIcon, skip: SkipForwardIcon, repeat: RepeatIcon,
  download: DownloadSimpleIcon, stairs: StairsIcon, send: PaperPlaneTiltIcon, share: ExportIcon,
} satisfies Record<string, Glyph>

export type IconName = keyof typeof GLYPHS

export function Icon({ name, fill = false }: { name: IconName; fill?: boolean }) {
  const G = GLYPHS[name]
  return <G className="icon" weight={fill ? 'fill' : 'bold'} aria-hidden="true" />
}

const BLOCK_ICON: Record<Block['kind'], IconName> = {
  breath: 'wind', lesson: 'lesson', drill: 'target', song: 'songs', read: 'eye', tap: 'tap', ear: 'ear', jam: 'jam',
}
export const blockIcon = (kind: Block['kind']): IconName => BLOCK_ICON[kind]

export function Stars({ count }: { count: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} de 3 estrelas`}>
      {[1, 2, 3].map((n) => <span key={n} className={n <= count ? 'on' : ''}><Icon name="star" fill /></span>)}
    </span>
  )
}
