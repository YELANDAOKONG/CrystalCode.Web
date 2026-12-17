// Compose in a 900-unit high viewport. Place landmarks relative to the
// shore edges so portrait screens keep both the tower and the open channel.
export function createCity(ctx: CanvasRenderingContext2D, night: boolean) {
  const { width, height } = ctx.canvas
  const scale = height / 900
  const w = width / scale
  const shore = 710
  const sky = document.createElement('canvas')
  sky.width = width
  sky.height = height
  const c = sky.getContext('2d')!
  c.scale(scale, scale)
  ctx.scale(scale, scale)
  let seed = 109
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const blue = night ? '#75edff' : '#55bdea'
  const pink = night ? '#ff92cf' : '#ffacc6'
  const ink = night ? '#241e55' : '#647fc2'
  const white = '#fffaff'
  const gradient = c.createLinearGradient(0, 0, 0, shore)
  gradient.addColorStop(0, night ? '#10133d' : '#66c7f4')
  gradient.addColorStop(.48, night ? '#504794' : '#c2ecff')
  gradient.addColorStop(.82, night ? '#e079ae' : '#ffcadb')
  gradient.addColorStop(1, night ? '#ffc3cf' : '#fff8ec')
  c.fillStyle = gradient
  c.fillRect(0, 0, w, shore)
  if (night) {
    c.fillStyle = white
    for (let i = 0; i < w / 4; i++) {
      const r = random() ** 4 * 2 + .6
      c.fillRect(random() * w, random() * 450, r, r)
    }
  }
  const sun = w * .74
  const altitude = w < 680 ? 97 : 164
  const radius = Math.min(68, w * .09)
  const halo = c.createRadialGradient(sun, altitude, radius, sun, altitude, radius * 4)
  halo.addColorStop(0, '#fff3f8aa')
  halo.addColorStop(1, '#fff3f800')
  c.fillStyle = halo
  c.fillRect(0, 0, w, shore)
  c.fillStyle = white
  c.beginPath()
  c.arc(sun, altitude, radius, 0, Math.PI * 2)
  c.fill()

  // Distant blocks fade into the haze. Nearer facades catch opposite
  // colors on the two banks, with a narrow strip of reflected sky.
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -15; x < w;) {
      const b = (24 + random() * 50) * Math.min(1, w / 680)
      const edge = Math.min(1, Math.abs((x + b / 2) / w - .5) * 2)
      const y = shore - (65 + random() * 94 + edge ** 2 * (160 + random() * 205)) * (1 - layer * .19)
      const accent = random() < .5 ? pink : blue
      c.globalAlpha = [.32, .68, 1][layer]!
      const glass = c.createLinearGradient(x, y, x + b, y)
      glass.addColorStop(0, night ? '#433675' : '#a7bff0')
      glass.addColorStop(.73, night ? ink : '#829fdb')
      glass.addColorStop(.74, night ? '#53458a' : '#daeaff')
      glass.addColorStop(1, night ? '#343265' : accent)
      c.fillStyle = glass
      c.fillRect(x, y, b, shore - y)
      c.fillRect(x + b * .2, y - 9, b * .43, 10)
      c.fillStyle = accent
      c.fillRect(x, y, b, 3)
      if (layer) {
        const stripe = random() > .55
        for (let row = y + 8; row < shore; row += 10) {
          for (let col = x + 3; col < x + b * .66; col += stripe ? b : 8) {
            c.fillStyle = random() < .22 ? accent : random() < .22 ? '#fff6eaac' : '#30256844'
            c.fillRect(col, row, stripe ? b * .6 : 4, 4)
          }
        }
      }
      x += b + random() * 8
    }
  }
  c.globalAlpha = 1

  // Tapered observation tower with two illuminated decks.
  c.save()
  c.translate(w * .135, shore)
  c.scale(Math.min(1, w / 680), 1)
  c.strokeStyle = ink
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(0, -570)
  c.lineTo(0, -390)
  c.stroke()
  for (const side of [-1, 1]) {
    c.beginPath()
    c.moveTo(side * 8, -465)
    c.quadraticCurveTo(side * 12, -185, side * 94, 0)
    c.lineWidth = 15
    c.strokeStyle = ink
    c.stroke()
    c.lineWidth = 7
    c.strokeStyle = side === 1 ? pink : blue
    c.stroke()
  }
  for (const [y, r] of [[-440, 49], [-321, 37]] as const) {
    for (const [i, color] of [ink, blue, pink, white, pink, blue, ink].entries()) {
      c.fillStyle = color
      c.fillRect(-r + i * 2, y + i * 5, 2 * r - i * 4, 5)
    }
  }
  c.restore()

  const clouds = Array.from({ length: Math.ceil(w / 230) + 2 }, () => ({
    x: random() * (w + 420), y: 40 + random() * 256, speed: 2 + random() * 4,
  }))
  const ripples = Array.from({ length: Math.ceil(w / 4) }, () => ({
    x: random() * w, y: random() * 190, phase: random() * 6.28,
  }))

  // Snapshot the strip once. Reading back from the destination for each
  // band can force a full canvas copy on accelerated renderers.
  const reflection = document.createElement('canvas')
  reflection.width = width
  reflection.height = Math.ceil(190 * scale)
  const water = reflection.getContext('2d')!

  return (time: number) => {
    ctx.drawImage(sky, 0, 0, w, 900)
    ctx.fillStyle = night ? '#ffc2ee19' : '#ffffff7a'
    for (const cloud of clouds) {
      const x = (cloud.x + time * cloud.speed) % (w + 420) - 210
      ctx.beginPath()
      for (const [dx, dy, rx, ry] of [[0, 0, 172, 6], [-38, -7, 65, 14], [13, -14, 43, 21], [66, -6, 36, 10]] as const) {
        ctx.moveTo(x + dx + rx, cloud.y + dy)
        ctx.ellipse(x + dx, cloud.y + dy, rx, ry, 0, 0, 2 * Math.PI)
      }
      ctx.fill()
    }
    ctx.fillStyle = pink
    ctx.globalAlpha = .7 + .3 * Math.sin(time * 2)
    ctx.fillRect(w * .135 - 4, 135, 8, 8)
    ctx.globalAlpha = 1

    // Viaduct and articulated train.
    ctx.fillStyle = ink
    ctx.fillRect(0, 642, w, 14)
    for (let x = 24; x < w; x += 126) {
      ctx.fillRect(x, 654, 14, 56)
      ctx.fillRect(x - 9, 656, 32, 9)
    }
    ctx.fillStyle = pink
    ctx.fillRect(0, 644, w, 3)
    const length = Math.min(90, w / 7)
    const head = (Math.min(w * .34 + length * 4, w * .87) + time * 53) % (w + length * 4)
    for (let i = 0; i < 4; i++) {
      const x = head - (i + 1) * length
      ctx.save()
      ctx.beginPath()
      ctx.roundRect(x, 612, length - 2, 29, [5, i ? 5 : 24, 4, 4])
      ctx.clip()
      ctx.fillStyle = white
      ctx.fillRect(x, 612, length, 29)
      ctx.fillStyle = night ? '#ffdfaf' : '#465887'
      for (let j = 0; j < 5; j++) ctx.fillRect(x + 4 + j * length / 5, 617, length / 7, 10)
      for (const [k, color] of [blue, pink, white, pink, blue].entries()) {
        ctx.fillStyle = color
        ctx.fillRect(x, 629 + k * 2, length, 2)
      }
      ctx.restore()
    }

    // Mirror the actual train and skyline in narrow, displaced bands.
    ctx.save()
    water.drawImage(ctx.canvas, 0, (shore - 190) * scale, width, 190 * scale, 0, 0, width, 190 * scale)
    ctx.translate(0, shore)
    ctx.scale(1, -1)
    for (let y = 0; y < 190; y += 5) {
      const dx = (2 + y / 15) * Math.sin(y * .78 + time * 2)
      ctx.drawImage(reflection, 0, (190 - y - 5) * scale, width, 5 * scale, dx - 16, -y - 5, w + 32, 5.1)
    }
    ctx.restore()
    ctx.fillStyle = night ? '#20184799' : '#92dafa88'
    ctx.fillRect(0, shore, w, 190)
    for (const { x, y, phase } of ripples) {
      ctx.fillStyle = x > w / 2 ? pink : blue
      ctx.globalAlpha = .32 + .29 * Math.sin(time * 1.6 + phase)
      ctx.fillRect(x + 7 * Math.sin(time + phase), shore + y, 8 + y / 8, 2)
    }
    ctx.globalAlpha = 1
  }
}
