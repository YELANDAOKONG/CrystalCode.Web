type Paint = string | CanvasGradient
const turn = Math.PI * 2

export function createYuqing(canvas: CanvasRenderingContext2D, night: boolean) {
  const { width, height } = canvas.canvas
  const scale = height / 800
  const w = width / scale
  const wide = w >= 800
  const sill = Math.min(1, w / 690)
  const foregroundOffset = (1 - sill) * 81
  const ink = night ? '#131e25' : '#474440'
  const wall = night ? '#38484c' : '#a8987e'
  const trim = night ? '#233036' : '#696760'
  const light = night ? '#ffcf87' : '#fff1b6'
  let c = canvas
  let seed = 20
  function random() {
    seed = seed * 16807 % 2147483647
    return seed / 2147483647
  }

  function layer(paint: () => void) {
    const bitmap = document.createElement('canvas')
    bitmap.width = width
    bitmap.height = height
    c = bitmap.getContext('2d')!
    c.scale(scale, scale)
    paint()
    c = canvas
    return bitmap
  }

  function wash(y: number, end: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, end)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }

  function box(color: Paint, x: number, y: number, a: number, b: number) {
    c.fillStyle = color
    c.fillRect(x, y, a, b)
  }

  function oval(color: Paint, x: number, y: number, a: number, b: number) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, a, b, 0, 0, turn)
    c.fill()
  }

  function glow(color: string, x: number, y: number, r: number) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    box(g, x - r, y - r, 2 * r, 2 * r)
  }

  function shape(color: Paint, path: string) {
    c.fillStyle = color
    c.fill(new Path2D(path))
  }

  function line(color: Paint, size: number, path: string) {
    c.strokeStyle = color
    c.lineWidth = size
    c.stroke(new Path2D(path))
  }

  const sky = layer(() => {
    box(night
      ? wash(0, 540, '#091822', '#183747', '#496066', '#b08a5e')
      : wash(0, 520, '#849fa3', '#c1c8b8', '#ffe1a4', '#f5ab63', '#d88650'), 0, 0, w, 800)
    if (night) {
      for (let i = 0; i < w / 4; i++) oval('#fff6ef92', random() * w, random() * 310, random() + .2, .8)
    }
    glow(night ? '#b0d5ff' : '#fff3bd', w * .72, 152, night ? 62 : 136)
    oval('#ffffed', w * .72, 152, 28, 28)
  })

  const windows: { x: number; y: number; phase: number }[] = []
  function apartment(x: number, y: number, size: number) {
    c.save()
    c.translate(x, y)
    box(wash(0, 330, wall, trim), 0, 0, size, 590 - y)
    box('#17174046', 0, 0, 14, 590 - y)
    box(ink, -4, -5, size + 8, 8)
    box(night ? '#857293' : '#ffcebb', -4, -6, size + 8, 2)
    box(trim, 20, -19, 51, 14)
    line(trim, 2, 'M41 -17v-41m-15 9h37m-27 -6v12m15 -12v12')
    for (let row = 13; row < 544 - y; row += 54) {
      for (let col = 23; col < size - 29; col += 44) {
        box(ink, col, row, 27, 29)
        if (random() > .42) {
          box(random() > .5 ? light : '#ff9e75', col + 2, row + 2, 23, 25)
        } else if (random() > .6 && y + row < 400) {
          windows.push({ x: x + col, y: y + row, phase: random() * turn })
        }
        box(trim, col + 12, row, 2, 29)
        box(trim, col, row + 8, 27, 2)
        box('#fff3ed47', col - 2, row + 29, 31, 2)
        if (random() > .72) {
          box(wall, col + 9, row + 34, 20, 12)
          oval(trim, col + 23, row + 40, 5, 5)
        }
      }
      if (random() > .52) {
        box(ink, 0, row + 31, size, 4)
        box(ink, 0, row + 16, size, 2)
        for (let j = 2; j < size; j += 7) box(ink, j, row + 16, 1, 15)
      }
    }
    c.restore()
  }

  const street = layer(() => {
    for (let x = 0; x < w; x += 32) {
      const y = 408 + random() * 80
      box(night ? '#48585d' : '#b7a388', x, y, 35, 150)
      for (let k = 0; k < 9; k++) box('#fff3de96', x + random() * 31, y + random() * 74, 4, 6)
    }
    for (let x = -60; x < w;) {
      const size = 120 + random() * 100
      const distance = Math.min(x + size / 2, w - x - size / 2)
      apartment(x, 200 + Math.min(240, distance * 650 / w) + random() * 55, size)
      x += size
    }

    // Sagging utility lines and a sodium street lamp.
    for (const side of [1, -1]) {
      c.save()
      if (side < 0) { c.translate(w, 0); c.scale(-1, 1) }
      c.translate(w * .16, 0)
      box(ink, -4, 173, 9, 411)
      for (const y of [184, 208]) {
        box(ink, -32, y, 64, 5)
        for (const dx of [-23, 20]) {
          box(ink, dx, y - 7, 5, 8)
          line(ink, 1.4, `M${dx} ${y - 6} Q-140 ${y - 4} -500 ${dx * 7 - 60}`)
        }
      }
      line(ink, 4, 'M0 403Q18 364 53 378')
      shape(ink, 'M31 384Q50 363 71 384Z')
      glow('#ffb85c', 51, 385, 46)
      oval(light, 51, 385, 13, 4)
      c.restore()
    }

    box(wash(580, 740, trim, night ? '#434c4b' : '#ad9476', ink), 0, 580, w, 220)
    for (let x = -20; x < w; x += 102) {
      c.save()
      c.translate(x, 581)
      if (random() < .26) {
        box(trim, 0, -70, 102, 70)
        box(ink, 46, -94, 9, 95)
        line(ink, 5, 'M50 -42L19 -78M50 -63L78 -91')
        for (let i = 0; i < 46; i++) {
          const a = random() * turn
          const radius = random() * 53
          oval(night ? '#162d29' : '#384e35', 50 + radius * Math.cos(a), -103 + .72 * radius * Math.sin(a), 17, 16)
        }
        for (let i = 0; i < 64; i++) {
          oval(night ? '#2a4740' : '#647344', random() * 94, -137 + random() * 39, 5, 3)
        }
        c.restore()
        continue
      }
      c.translate(0, -random() * 6)
      box(ink, 0, -47, 103, 53)
      box(wash(-45, 0, light, '#dc726a'), 7, -46, 88, 41)
      box(ink, 4, -18, 94, 13)
      for (let j = 0; j < 10; j++) box(trim, random() * 80 + 9, -19, 7, -random() * 12)
      const cloth = random() < .5 ? '#9c4f32' : '#506453'
      shape(cloth, 'M0 -48L11 -71H90L102 -48Z')
      for (let j = 0; j < 10; j++) oval(j % 2 ? cloth : '#ffcfb0', j * 10 + 6, -48, 5.2, 6)
      glow('#ff9f49', 19, -35, 26)
      oval('#ff7248', 19, -35, 7, 9)
      oval(light, 19, -35, 4, 8)
      c.globalAlpha = .28
      c.scale(1, .25)
      glow('#ffc46b', 28, 45, 53)
      c.restore()
    }
    box(trim, 0, 609, w, 6)
    box('#ffe7bd66', 0, 609, w, 1)
    for (let x = 0; x < w; x += 94) box(ink, x, 610, 2, 5)
    for (let x = 45; x < w; x += 210 + random() * 240) {
      oval('#ffe2a21a', x, 640, 71, 6)
      box('#ffdb8b55', x - 24, 642, 63, 1)
    }
    bicycle(w * .68)
  })

  function cookie(t: number) {
    const fur = wash(-143, 0, '#37332f', '#121518', '#272627')
    line('#1e1c1b', 17, `M40 -15C94 -4 115 8 147 -20Q173 -41 187 ${-38 + 19 * Math.sin(t * 1.7)}`)
    shape(fur, 'M-43 -3Q-52 -42 -35 -112L22 -107C27 -88 85 -58 64 -8Q55 7 -43 -3')
    for (const x of [-35, -5]) oval('#1e1c1b', x, -3, 16, 7)
    c.save()
    c.translate(-12, -129 - Math.sin(t * 1.3))
    const look = Math.pow(Math.max(0, Math.sin(.59 * t)), 4)
    c.rotate(-.16 * look)
    shape(fur, 'M-49 -9L-51 -58Q-37 -54 -20 -39Q0 -44 18 -39L49 -58L46 -9C65 54 -61 54 -49 -9')
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      shape('#a47461', 'M43 -23L45 -51L25 -37Z')
      shape('#71475a', 'M42 -25L42 -44L30 -36Z')
      const blink = Math.min(1, Math.abs(Math.sin(t * .86 + 1)) * 12)
      const eye = -6 - 8 * look
      oval('#78ccff', 22, eye, 9, 10 * blink)
      oval('#171833', 22 + side * 2, eye, 5, 9 * blink)
      oval('#fff', 19, eye - 4 * blink, 2, 2 * blink)
      line('#f6d5df88', 1, 'M31 8L69 2M30 13L67 18')
      line('#ffccac88', 1.6, 'M48 -12L50 -58L18 -39')
      c.restore()
    }
    shape('#d997a9', 'M-5 6H5L0 10Z')
    c.restore()
  }

  const desk = layer(() => {
    box(wash(676, 800, ...(night ? ['#866242', '#523928', '#2c231e'] : ['#e9bc86', '#bb8151', '#805338'])), 0, 676, w, 124)
    box(light, 0, 676, w, 3)
    for (let i = 0; i < w / 3; i++) box('#55244b19', random() * w, 678 + random() * 122, random() * 130, 1)
    c.translate(wide ? 28 : 20, wide ? 737 : 717 + foregroundOffset)
    c.scale(wide ? .64 : sill, wide ? .64 : sill)
    c.rotate(-.12)
    // The rain outside and Xichen's sunny drawing share the same rooftops.
    box('#fff6e3', 96, -58, 189, 120)
    box(wash(-50, 52, '#879d9d', '#fbb460', '#ffda93'), 104, -50, 173, 104)
    oval('#fffbcd', 231, 5, 17, 17)
    shape('#78553e', 'M104 54V20H170V8H192V34H211V28H252V14H277V54Z')
    line('#605480', 1.5, 'M105 -36Q165 -1 276 -18M184 -40V38M176 -35H192')
    for (let i = 0; i < 170; i++) box('#fffbf335', 105 + random() * 150, random() * 101 - 50, 21, .8)
    c.rotate(.23)
    box(ink, -3, -44, 168, 109)
    box('#fff1dc', 1, -47, 160, 106)
    box('#e0bfae', 80, -47, 2, 106)
    for (let i = 0; i < 10; i++) {
      for (const x of [9, 90]) {
        box('#b8bcce', x, i * 9 - 32, 63, 1)
        box('#8a77909c', x, i * 9 - 35, random() * 54, 1.5)
      }
    }
    c.translate(193, 26)
    for (const color of ['#b54c26', '#dea231', '#386545']) {
      c.rotate(-.15)
      box(color, 0, 0, 109, 7)
      shape('#e8b981', 'M0 0L-13 3L0 7Z')
      c.translate(4, 10)
    }
    if (night) {
      c.setTransform(scale, 0, 0, scale, 0, 0)
      c.globalCompositeOperation = 'source-atop'
      box('#171b1e55', 0, 0, w, 800)
    }
  })

  function bicycle(x: number) {
    c.save()
    c.translate(x, 590)
    c.scale(.82, .82)
    glow('#d69a52', 0, -15, 52)
    oval('#181b2090', 0, 18, 50, 3)
    for (const dx of [-28, 28]) {
      c.strokeStyle = ink
      c.lineWidth = 3
      c.beginPath()
      c.arc(dx, 0, 18, 0, turn)
      c.stroke()
    }
    line('#171916', 3, 'M-28 0L-9 -22L1 0H-28M1 0L19 -25L-9 -22L-14 -32M-22 -32H-7M28 0L14 -38H24')
    oval(light, 44, -16, 4, 3)
    c.restore()
  }

  return (t: number) => {
    c.save()
    c.drawImage(sky, 0, 0)
    c.scale(scale, scale)
    for (let i = 0; i < 10; i++) {
      const x = ((i * .618 * (w + 600) + t * (2 + i % 3)) % (w + 600)) - 300
      const y = 50 + (i * 137) % 340
      c.save()
      c.translate(x, y)
      c.scale(.6 + i % 3 * .24, .6)
      shape(night ? '#9aaead33' : '#fff3d4aa', 'M-260 0Q-180 -6 -87 -13Q-64 -40 -22 -29Q42 -102 96 -32Q133 -42 154 -13L283 0Q31 21 -260 0')
      c.restore()
    }
    c.drawImage(street, 0, 0, w, 800)
    for (const pane of windows) {
      c.globalAlpha = Math.min(1, Math.max(0, 6 * Math.sin(.19 * t + pane.phase)))
      box(light, pane.x + 2, pane.y + 10, 10, 17)
      box(light, pane.x + 14, pane.y + 10, 11, 17)
    }
    c.globalAlpha = 1
    // Laundry on the upper balcony.
    c.save()
    c.translate(0, 323)
    c.scale(Math.min(1, w / 740), 1)
    line(ink, 2, 'M0 0Q99 16 190 0V35')
    box(trim, 0, 60, 194, 6)
    box(trim, 187, 0, 6, 60)
    for (let i = 0; i < 3; i++) {
      c.save()
      c.translate(36 + i * 50, 7)
      c.rotate(Math.sin(t * 1.4 + i * .4) * .09)
      shape(['#897049', '#d5bc89', '#636956'][i]!, 'M-12 0Q0 11 12 0L27 8L22 22L16 20L18 47Q0 52 -17 47L-16 20L-22 22L-27 8Z')
      c.restore()
    }
    c.restore()

    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? w - 45 : 45
      const phase = (t + i * 1.71) % 4
      if (phase < .8) oval('#fffaffbd', x, 1000 * phase ** 2, 1.6, 6)
      else if (phase < 2) {
        c.globalAlpha = (2 - phase) * .65
        c.strokeStyle = '#fff8dc'
        c.lineWidth = 1.6
        c.beginPath()
        c.ellipse(x, 640, (phase - .8) * 37, (phase - .8) * 6, 0, 0, turn)
        c.stroke()
        c.globalAlpha = 1
      }
    }
    const sway = Math.sin(t * .91) * 12
    for (const side of [-1, 1]) {
      c.save()
      if (side === -1) { c.translate(w, 0); c.scale(-1, 1) }
      c.scale(Math.min(1, w / 880), 1)
      box(ink, 0, 0, 22, 676)
      shape(night ? '#484b42db' : '#ecd8afdf', `M0 0H111Q${84 + sway} 240 28 454Q${68 + sway} 582 82 675H0Z`)
      line(night ? '#373d38' : '#c7aa7d', 9, `M70 0Q${46 + sway} 252 16 454L46 675`)
      box('#836347', 0, 450, 33, 13)
      c.restore()
    }
    c.drawImage(desk, 0, 0, w, 800)
    c.translate(wide ? 170 : w - 211 * sill, wide ? 689 : 688 + foregroundOffset * 2)
    c.scale(sill, sill)
    oval('#281c4266', 31, 2, 99, 12)
    c.lineCap = 'round'
    cookie(t)
    c.restore()
  }
}
