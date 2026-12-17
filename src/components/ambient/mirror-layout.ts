import type { MirrorOptions } from '@/theme/themes/sky-mirror'

// SplitMix64 is used only when composing a scene. Keep all twelve decimal
// digits in the state instead of truncating the scene number to a GPU float.
function generator(seed: number) {
  let state = BigInt(seed)
  const word = (x: bigint) => BigInt.asUintN(64, x)
  return () => {
    state = word(state + 0x9e3779b97f4a7c15n)
    let z = word((state ^ (state >> 30n)) * 0xbf58476d1ce4e5b9n)
    z = word((z ^ (z >> 27n)) * 0x94d049bb133111ebn)
    return Number((z ^ (z >> 31n)) >> 11n) / 2 ** 53
  }
}

// Up to five banks with three base cells each, six main turrets and
// up to three smaller turrets on each remaining bank.
export const MAX_CELLS = 5 * 3 + 6 + 4 * 3

export function cloudLayout({ seed, variation }: MirrorOptions, aspect: number) {
  const random = generator(seed)
  const vary = (middle: number, spread: number) => middle + (2 * random() - 1) * variation * spread
  const span = Math.min(3.8, Math.max(1.32, aspect))
  const offset = [vary(0, 24), vary(0, 24), vary(0, 24)] as const
  const islandShift = vary(0, .14)
  const cells: { x: number, y: number, z: number, radius: number, squash: number }[] = []

  // Choose a dominant bank and distribute smaller banks across the remaining
  // horizon. Each gets its own base, updraft, lean and overlapping turrets.
  const banks = Math.round(vary(3.3, 1.8))
  const main = Math.floor(vary(.5, .46) * banks)
  for (let i = 0; i < banks; i++) {
    const tall = i === main
    const x = ((i + vary(.5, .29)) / banks - .5) * span
    const base = vary(.28, .105)
    const z = vary(-.045, .105)
    const width = Math.min(.62, span / banks * vary(.46, .26)) * (tall ? 1.12 : 1)
    const radius = Math.max(tall ? .28 : .13, width)
    const rise = Math.min(.78 - base, tall ? vary(.35, .245) : vary(.11, .14))
    const lean = vary(0, .58) * radius
    const height = vary(.147, .055)
    for (const side of [-1, 0, 1]) {
      const r = radius * (side === 0 ? .72 : vary(.59, .205))
      const lift = side === 0 ? .03 : vary(.012, .084)
      cells.push({
        x: x + side * radius * vary(.68, .19),
        y: base + lift,
        z: z + vary(0, .09),
        radius: r,
        squash: Math.max(.83, r / (height + lift * .55)),
      })
    }
    const count = tall ? Math.round(vary(5, 1.4)) : Math.round(vary(1.5, 1.25))
    for (let j = 0; j < count; j++) {
      const level = (j + 1) / count
      const r = Math.min(tall ? .31 : .18, radius * .59 + .084) * vary(1.08 - level * .41, .23)
      cells.push({
        x: x + lean * level + radius * vary(0, .83) * (1 - level) ** .65,
        y: base + level * rise,
        z: z + vary(.046, .125),
        radius: r,
        squash: Math.max(r / (.94 - base - level * rise), vary(1.12, .45)),
      })
    }
  }
  return { cells, offset, span, islandShift }
}
