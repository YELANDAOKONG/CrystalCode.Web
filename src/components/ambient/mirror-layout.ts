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
// Incoming and outgoing generations may overlap at the edges.
export const MAX_CELLS = 2 * (5 * 3 + 6 + 4 * 3 + 6)

export function cloudLayout({ seed, variation, rain }: MirrorOptions, aspect: number) {
  const random = generator(seed)
  const vary = (middle: number, spread: number) => middle + (2 * random() - 1) * variation * spread
  const span = Math.min(3.8, Math.max(1.32, aspect))
  const offset = [vary(0, 24), vary(0, 24), vary(0, 24)] as const
  const islandShift = vary(0, .14)
  const cells: { x: number, y: number, z: number, radius: number, squash: number }[] = []

  const groups: { x: number, tall: boolean, cells: typeof cells }[] = []

  // Choose a dominant bank and distribute smaller banks across the remaining
  // horizon. Each gets its own base, updraft, lean and overlapping turrets.
  const banks = Math.round(vary(3.3, 1.8))
  let stormX = 0
  const main = Math.floor(vary(.5, .46) * banks)
  for (let i = 0; i < banks; i++) {
    const start = cells.length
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
    if (tall && rain) {
      // Build the updraft over the existing bank without consuming random
      // numbers. The top fans out downwind as it reaches stable air.
      stormX = x
      const top = x + lean * .55
      const direction = x > 0 ? -1 : 1
      const cap = .31 + .17 * rain + offset[0] * .003
      const ceiling = .764 + offset[1] * .002
      const curl = .055 + offset[2] * .002
      cells.push(
        { x, y: .235, z: .02, radius: .4 + .18 * rain, squash: 3.4 },
        { x: (x + top) / 2, y: .455, z: .04, radius: .22 + rain * .085, squash: .81 },
        { x: top, y: .675, z: -.06, radius: .23 + rain * .078, squash: 1.15 },
        { x: top + direction * cap * .35, y: ceiling, z: -.17, radius: cap, squash: cap / .108 },
        { x: top + direction * cap * 1.14, y: ceiling + curl, z: -.18, radius: cap * .6, squash: 4.4 },
        { x: top - direction * .08, y: ceiling + .021, z: .018, radius: .143, squash: 1.03 },
      )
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
    groups.push({ x, tall, cells: cells.slice(start) })
  }
  return { groups, cells, offset, span, islandShift, stormX }
}

type Group = ReturnType<typeof cloudLayout>['groups'][number]

// Small puffs, wind-stretched ribbons and loose shelves share the same
// density field as the towers. Their gaps stay open even at mid cloud cover.
function wisps(group: Group, random: () => number): Group {
  const kind = Math.floor(random() * 3)
  const count = 1 + Math.floor(random() * (kind === 1 ? 2 : 3))
  const base = .23 + random() * .49
  const cells = Array.from({ length: count }, (_, i) => {
    const radius = [.075, .21, .13][kind]! * (.72 + .57 * random())
    return {
      x: (i - (count - 1) / 2) * (.28 + random() * .17),
      y: base + (random() - .5) * (kind === 1 ? .055 : .22),
      z: random() * .22 - .11,
      radius,
      squash: [1.35, 7, 3.2][kind]! * (.8 + random() * .45),
    }
  })
  return { x: 0, tall: group.tall, cells }
}

export function createCloudStream(options: MirrorOptions, aspect: number) {
  const layout = cloudLayout(options, aspect)
  const { span, groups } = layout
  const velocity = (span + .66) / 96
  // Leave room for the widest anvil, turbulence and the shadow sampling
  // rays beyond both edges. Never resize a cloud to make it wrap.
  const spacing = span + 2.1
  const tracks = groups.map(group => ({ group, shapes: new Map<number, Group>() }))
  const cells: typeof layout.cells = []

  function shapeFor(index: number, generation: number, group: Group) {
    const seed = (options.variation ? options.seed : 0) + generation * 104729
    const random = generator(seed + index * 8191 + 317)
    const clearSpell = !options.rain && generator(seed + 6571)() < .24
    if (!(group.tall && options.rain) && (clearSpell || random() < (group.tall ? .08 : .28))) {
      return wisps(group, random)
    }
    if (generation === 0) return group
    const next = cloudLayout({ ...options, seed: seed + index * 8191 }, aspect)
    return next.groups.find(g => g.tall === group.tall)!
  }

  function sample(time: number) {
    cells.length = 0
    let stormX = 0
    let stormStrength = 0
    for (const [index, { group, shapes }] of tracks.entries()) {
      const clock = time * .11 + index * 2.4
      const drift = .08 * (Math.sin(clock) - Math.sin(index * 2.4))
      const position = group.x + velocity * time + drift
      const first = Math.floor(position / spacing)
      for (const key of shapes.keys()) {
        if (key !== first && key !== first + 1) shapes.delete(key)
      }
      for (const generation of [first, first + 1]) {
        const x = position - generation * spacing
        let shape = shapes.get(generation)
        if (!shape) {
          shape = shapeFor(index, generation, group)
          shapes.set(generation, shape)
        }
        if (group.tall && Math.abs(x) <= spacing / 2) {
          stormX = x
          stormStrength = Math.min(1, (spacing / 2 - Math.abs(x)) * 4)
        }
        for (const [j, cell] of shape.cells.entries()) {
          const pulse = Math.sin(clock * 1.39 + j * 1.67 + generation)
          const lift = Math.max(0, cell.y - .24)
          const radius = cell.radius * (1 + .13 * pulse)
          const center = x + (cell.x - shape.x) + lift * .13 * Math.sin(clock)
          if (Math.abs(center) > span / 2 + radius + .82) continue
          const squash = cell.squash * (1 - .085 * pulse)
          const height = cell.y + (.025 + .095 * lift) * pulse
          cells.push({
            x: center, y: Math.min(height, .935 - radius / squash),
            z: cell.z + .045 * Math.sin(clock + j), radius, squash,
          })
        }
      }
    }
    return { cells, stormX, stormStrength }
  }
  return { layout, sample, velocity }
}
