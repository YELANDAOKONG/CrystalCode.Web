import { PRIDE_SPIRAL } from '@/theme/themes/prideMark'

type Brush = CanvasRenderingContext2D
const tau = 2 * Math.PI

function oval(c: Brush, color: string, x: number, y: number, rx: number, ry: number) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, tau)
  c.fill()
}

function shape(c: Brush, color: string, path: string) {
  c.fillStyle = color
  c.fill(new Path2D(path))
}

function gradient(c: Brush, top: number, bottom: number, ...colors: string[]) {
  const paint = c.createLinearGradient(0, top, 0, bottom)
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color))
  return paint
}

function village(c: Brush, w: number, night: boolean, random: () => number) {
  c.save()
  c.translate(w * .27, 458)
  c.scale(Math.min(1.35, w / 940), Math.min(1, w / 660))
  shape(c, night ? '#504d8b' : '#919cdb', 'M-400 0 Q-150 -44 -24 -207 L-9 -204 6 -210 24 -204 Q154 -43 402 0Z')
  shape(c, night ? '#39386b' : '#7a8ac9', 'M-23 -200 L14 -167 -11 -141 65 -62 18 -95 100 0H-390Q-150 -44 -23 -200')
  shape(c, night ? '#bababf' : '#fffaff', 'M-108 -119 Q-58 -163 -24 -207 L-9 -204 6 -210 24 -204 Q60 -159 128 -104 L48 -154 72 -117 23 -163 31 -131 0 -177 -25 -140 -17 -165 -75 -111 -50 -155Z')
  c.restore()

  const bank = Math.min(w * .43, 580)
  c.save()
  c.translate(0, 455)
  c.scale(bank / 540, Math.min(1, w / 720))
  shape(c, night ? '#242e57' : '#59899d', 'M0 -176Q90 -180 184 -111T334 -64Q384 -84 484 -21L540 2H0Z')
  shape(c, night ? '#162840' : '#276d6d', 'M0 -154Q133 -120 237 -61T493 -13L544 10H0Z')
  for (let i = 0; i < 350; i++) {
    const x = random() * 480
    const y = -(1 - x / 500) * (60 + random() * 95)
    oval(c, night ? '#183046' : i % 3 ? '#317971' : '#519972', x, y, random() * 14 + 4, 10)
  }
  for (let row = 0; row < 3; row++) {
    for (let x = -20; x < 498 - (2 - row) * 124; x += 46 + random() * 25) {
      const base = 5 - (2 - row) * (45 - x / 12)
      c.save()
      c.translate(x, base)
      c.scale(.7 + random() * .55, .6 + random() * .7)
      c.fillStyle = night ? '#473953' : random() > .5 ? '#ffdfce' : '#faf2dd'
      c.fillRect(0, -36, 59, 42)
      c.fillStyle = night ? '#261f39' : '#b18d90'
      c.fillRect(0, -36, 16, 42)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = night ? random() > .25 ? '#ffce85' : '#766075' : '#596882'
        c.fillRect(21 + 8 * i, -26, 6, 15)
      }
      shape(c, night ? '#181d39' : '#34496a', 'M-8 -32L8 -53H51L67 -32Z')
      shape(c, night ? '#494569' : '#687e98', 'M-6 -36L8 -53H51L62 -36Z')
      c.restore()
      if (random() < .48) {
        const h = random() * 26 + 17
        for (let i = 0; i < 4; i++) {
          oval(c, night ? '#102b3d' : '#235e52', x, base - h + i * 6, 5 + i * 3, 12)
        }
      }
    }
  }
  c.fillStyle = night ? '#232137' : '#56647a'
  c.fillRect(0, 4, 546, 12)
  for (let x = 12; x < 546; x += 43) {
    c.fillStyle = night ? '#ffd695' : '#fff5d7'
    c.fillRect(x, 4, 18, 3)
  }
  c.restore()
}

function torii(c: Brush, night: boolean) {
  const red = night ? '#bb3e4f' : '#de4236'
  const rim = night ? '#ff955f' : '#ff8856'
  const ink = night ? '#181730' : '#352e41'
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    shape(c, red, 'M91 -289H117L134 0H103Z')
    shape(c, rim, 'M91 -289H96L109 0H103Z')
    shape(c, ink, 'M100 -46H135L139 0H99Z')
    c.fillStyle = red
    c.fillRect(74, -34, 14, 34)
    c.fillRect(68, -39, 68, 9)
    c.restore()
  }
  shape(c, red, 'M-184 -309 Q0 -273 184 -309L166 -279Q0 -255 -166 -279Z')
  shape(c, ink, 'M-194 -323 Q0 -280 194 -323L184 -304Q0 -270 -184 -304Z')
  shape(c, rim, 'M-194 -323 Q0 -280 194 -323L192 -319Q0 -275 -192 -319Z')
  c.fillStyle = red
  c.fillRect(-159, -223, 318, 18)
  c.fillStyle = rim
  c.fillRect(-159, -223, 318, 4)
  c.fillStyle = ink
  c.fillRect(-16, -272, 32, 49)
  c.strokeStyle = '#f3b35e'
  c.lineWidth = 2
  c.strokeRect(-12, -268, 24, 40)
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(-96, -196)
  c.quadraticCurveTo(0, -141, 96, -196)
  c.stroke()
  for (let i = -2; i <= 2; i++) {
    c.save()
    c.translate(i * 35, -168 - i * i * 3.7)
    shape(c, '#fff6da', 'M-4 0H4L1 10H9L4 22H12L6 34H-2L3 24H-5L0 13H-8Z')
    c.restore()
  }
}

const spiral = new Path2D(PRIDE_SPIRAL)

function windChime(c: Brush, w: number, time: number, night: boolean) {
  c.save()
  c.translate(Math.min(w * .114, 165), -4)
  const size = Math.min(.95, w / 870)
  c.scale(size, size)
  const breeze = .085 * Math.sin(time * 1.94) + .059 * Math.sin(time * 3.21)
  c.rotate(breeze)
  c.fillStyle = night ? '#cbc7ea' : '#585783'
  c.fillRect(-1, 0, 2, 123)
  c.translate(0, 126)
  c.rotate(.14 * Math.sin(time * 2.45 + 1) + breeze)
  c.fillRect(-1, 0, 2, 67)
  c.save()
  c.translate(0, 62)
  c.rotate(.24 * Math.sin(time * 2.8 + .5))
  c.fillStyle = '#fffaf6'
  c.fillRect(-16, 0, 32, 105)
  for (const [i, color] of ['#60c8ef', '#ffa5c2', '#fffaff', '#ffa5c2', '#60c8ef'].entries()) {
    c.fillStyle = color
    c.fillRect(-16, 65 + i * 8, 32, 8)
  }
  for (let i = 0; i < 3; i++) oval(c, '#ed759c', 0, 15 + 14 * i, 3, 3)
  c.restore()
  const glass = new Path2D('M-43 27C-68 -73 68 -73 43 27Q0 39 -43 27Z')
  c.fillStyle = gradient(c, -48, 31, '#fff8f6', '#f5faffca', '#85d6ffe0')
  c.fill(glass)
  c.lineWidth = 3
  c.strokeStyle = '#fffaff'
  c.stroke(glass)
  oval(c, '#fffaff', -31, -12, 4, 12)
  c.scale(1.5, 1.5)
  c.translate(-16, -18)
  c.fillStyle = '#e33178'
  c.fill(spiral)
  c.restore()
}

// Shoreline contours share a slope, but each advancing breaker has its
// own phase. The last wash retreats to reveal a strip of wet sand.
function surf(c: Brush, w: number, time: number, night: boolean) {
  const foam = night ? '#bce2ff' : '#fffefa'
  const tide = 19 * Math.sin(time * 1.12) + 7 * Math.cos(time * 1.67)
  for (let layer = 0; layer < 6; layer++) {
    const phase = (time / 7 + layer / 5) % 1
    const wash = layer === 5
    const crest = new Path2D()
    for (let x = -10; x < w + 18; x += 9) {
      const slope = 95 * x / w + 19 * Math.cos(x / 142)
      const y = wash ? 726 + tide + slope : 593 + phase ** 2 * (126 + slope)
      const noise = Math.sin(x / 38 + time * .8 + layer) * 5 + Math.sin(x / 8 - time * 1.9) * 2
        + Math.cos(x / 4 + time + layer) * 2
      crest.lineTo(x, y + noise * (wash ? 1.6 : phase))
    }
    if (wash) {
      c.globalAlpha = 1
      const beach = new Path2D(crest)
      beach.lineTo(w + 20, 905)
      beach.lineTo(-20, 905)
      c.fillStyle = gradient(c, 710, 900, ...(night ? ['#53416e', '#30294b'] : ['#edacae', '#fff0cf']))
      c.fill(beach)
    }
    c.globalAlpha = wash ? .88 : .7 * Math.sin(Math.PI * phase)
    c.lineWidth = wash ? 14 : 2 + 7 * phase
    c.strokeStyle = foam
    c.stroke(crest)
    c.save()
    c.translate(0, wash ? -15 : -7)
    c.lineWidth = 2
    c.setLineDash([15, 4, 2, 7, 48, 3])
    c.lineDashOffset = time * 9
    c.stroke(crest)
    c.restore()
  }
  c.globalAlpha = 1
}

function sail(c: Brush, w: number, t: number, night: boolean) {
  c.save()
  const x = (w * .46 + 60 + t * 14) % (w + 120) - 60
  c.translate(x, 510 + 2 * Math.sin(t * 2.2))
  c.rotate(.06 * Math.sin(t * 1.63))
  const size = Math.min(1, w / 840)
  c.scale(size, size)
  shape(c, night ? '#aaaad4' : '#fffef2', 'M-3 -77V-13H-36Q-10 -46 -3 -77')
  shape(c, night ? '#e399b5' : '#ff96af', 'M1 -65L32 -14H1Z')
  shape(c, '#30334e', 'M-43 -10L44 -12L31 0H-27Z')
  oval(c, '#ffda86', -3, -78, 2, 2)
  c.restore()
}

export function createCoast(c: Brush, night: boolean) {
  const { width, height } = c.canvas
  const scale = height / 900
  const w = width / scale
  const horizon = 455
  const sun = w * .61
  const gate = w * .79
  const size = Math.min(1.08, w / 1050)
  let seed = 713
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  c.scale(scale, scale)

  const view = document.createElement('canvas')
  view.width = width
  view.height = height
  const sky = view.getContext('2d')!
  sky.scale(scale, scale)
  sky.fillStyle = gradient(sky, 0, horizon, ...(night
    ? ['#111536', '#33397c', '#905b9a', '#ffacac']
    : ['#4db9ef', '#a9e4ff', '#ffdbef', '#ffebd1']))
  sky.fillRect(0, 0, w, horizon)
  if (night) {
    for (let i = 0; i < w / 4; i++) {
      oval(sky, '#fffdec', random() * w, random() * 352, random() * 1.6, 1.2)
    }
  }
  const radius = Math.min(66, w * .079)
  const glow = sky.createRadialGradient(sun, 178, radius, sun, 178, 248)
  glow.addColorStop(0, '#fff5e5a6')
  glow.addColorStop(1, '#fff1e100')
  sky.fillStyle = glow
  sky.fillRect(0, 0, w, horizon)
  oval(sky, '#fff8ed', sun, 178, radius, radius)
  sky.fillStyle = gradient(sky, horizon, 825, ...(night
    ? ['#875882', '#2c4881', '#164277', '#41909f']
    : ['#619fcb', '#269bcb', '#31c5cc', '#ace6d7']))
  sky.fillRect(0, horizon, w, 900 - horizon)
  village(sky, w, night, random)
  const glints = Array.from({ length: Math.round(w * 1.3) }, () => ({
    x: random() * w, y: random() ** 1.5 * 326, phase: random() * tau, length: 3 + random() * 22,
  }))

  // Paint the gate once. The darker inverted copy is sampled in horizontal
  // strips so its posts break up as the water moves.
  const shrine = document.createElement('canvas')
  shrine.width = Math.ceil(400 * size * scale)
  shrine.height = Math.ceil(330 * size * scale)
  const g = shrine.getContext('2d')!
  g.translate(shrine.width / 2, shrine.height)
  g.scale(size * scale, size * scale)
  torii(g, night)
  const flowers = hydrangeas(w, scale, night, random)
  const clouds = Array.from({ length: Math.ceil(w / 250) + 2 }, () => ({
    x: random() * (w + 400), y: random() * 207 + 25, speed: 2 + random() * 6,
    size: .5 + random() * .6,
  }))

  return (time: number) => {
    c.drawImage(view, 0, 0, w, 900)
    for (const cloud of clouds) {
      const x = (cloud.x + time * cloud.speed) % (w + 400) - 200
      oval(c, night ? '#ffbed820' : '#fffafa80', x, cloud.y, 172 * cloud.size, 5)
      oval(c, night ? '#ffbed820' : '#fffafa80', x - 47, cloud.y - 9, 78 * cloud.size, 4)
    }
    sail(c, w, time, night)

    c.save()
    c.translate(gate, 593)
    c.scale(size, size)
    c.scale(1, -.67)
    for (let i = 0; i < 330; i += 6) {
      const dx = (4 + i / 19) * Math.sin(i * .43 + 2.4 * time)
      c.globalAlpha = .47 - i / 1050
      c.drawImage(shrine, 0, (324 - i) * shrine.height / 330, shrine.width, 6 * shrine.height / 330,
        dx - 200, -i - 6, 400, 6.2)
    }
    c.restore()
    for (const { x, y, phase, length } of glints) {
      const shine = Math.abs(x - sun) < 16 + y * .39
      c.globalAlpha = (.5 + .48 * Math.sin(time * 1.8 + phase)) * (shine ? .92 : .23)
      c.fillStyle = shine ? '#fff1d3' : '#ceffff'
      c.fillRect(x + Math.sin(phase + time) * 6, horizon + y, length, 1 + y / 160)
    }
    c.globalAlpha = 1
    c.drawImage(shrine, gate - size * 200, 593 - 330 * size, 400 * size, 330 * size)
    windChime(c, w, time, night)
    surf(c, w, time, night)
    c.drawImage(flowers, 0, 655, w, 245)
  }
}

// A narrow foreground strip keeps the hydrangeas crisp without rebuilding
// hundreds of petals on every frame.
function hydrangeas(w: number, scale: number, night: boolean, random: () => number) {
  const strip = document.createElement('canvas')
  strip.width = Math.ceil(w * scale)
  strip.height = Math.ceil(245 * scale)
  const g = strip.getContext('2d')!
  g.scale(scale, scale)
  const span = Math.min(380, w * .34)
  for (const side of [-1, 1]) {
    g.save()
    g.translate(side < 0 ? 0 : w, 245)
    const s = span / 380
    g.scale(-side * s, s)
    for (let i = 0; i < 82; i++) {
      const x = random() * 365
      const h = (1 - x / 400) * (100 + random() * 156)
      g.save()
      g.translate(x, 22)
      g.rotate(random() - .4)
      g.scale(.3 + random(), h / 170)
      shape(g, night ? '#142842' : '#1e6764', 'M0 0Q-55 -78 0 -170Q55 -78 0 0')
      shape(g, night ? '#26495c' : '#439883', 'M0 0Q-55 -78 0 -170Z')
      g.restore()
    }
    for (let i = 0; i < 9; i++) {
      const x = (i % 5) * 64 + random() * 34
      const y = (i < 5 ? -152 : -70) + x * .41
      const r = 39 + random() * 26
      const hue = [207, 226, 323, 247, 202][i % 5]
      oval(g, `hsl(${hue} 55% ${night ? 27 : 57}%)`, x, y, r, r * .93)
      for (let j = 0; j < 52; j++) {
        const a = j * 2.4
        const d = Math.sqrt(j / 52) * r
        const dx = Math.cos(a) * d
        const dy = Math.sin(a) * d * .92
        const light = (night ? 43 : 74) - dy / 4 + random() * 14
        g.save()
        g.translate(x + dx, y + dy)
        g.rotate(a)
        for (let k = 0; k < 4; k++) {
          g.rotate(Math.PI / 2)
          oval(g, `hsl(${hue} 71% ${light - k * 2}%)`, r * .096, 0, r * .115, r * .077)
        }
        oval(g, '#fff2cf', 0, 0, 1.8, 1.8)
        g.restore()
      }
    }
    g.restore()
  }
  return strip
}
