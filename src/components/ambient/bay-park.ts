// Paint the far bank into the skyline, and cache the two near banks
// separately so their foliage can overlap the moving water and train.
export function paintBayPark(c: CanvasRenderingContext2D, w: number, night: boolean, random: () => number) {
  const bark = night ? '#141834' : '#504761'
  const leaf = night
    ? ['#102340', '#143a50', '#226263', '#439482', '#8acbb3']
    : ['#145163', '#137568', '#31a875', '#79cc78', '#d3ef90']
  const blossom = night
    ? ['#412654', '#733962', '#ac5185', '#ed83b2', '#ffd5e5']
    : ['#9c537b', '#db7298', '#ff9dbc', '#ffd2df', '#fff4fa']

  function crown(g: CanvasRenderingContext2D, x: number, y: number, radius: number, flowers = false) {
    const colors = flowers ? blossom : leaf
    // Overlapping sprays, lit along the upper edge.
    for (let i = 0; i < 19; i++) {
      const angle = i * 2.4
      const d = radius * Math.sqrt(random()) * .76
      const cx = x + Math.cos(angle) * d
      const cy = y + Math.sin(angle) * d * .82
      const r = radius * (.24 + random() * .26)
      const tone = cy < y ? 1 : 0
      for (let j = 0; j < 3; j++) {
        g.fillStyle = colors[tone + j]!
        g.beginPath()
        for (let k = 0; k < 9; k++) {
          const a = k * .7
          const px = cx + Math.cos(a) * r * .62
          const py = cy + Math.sin(a) * r * .49 - j * r * .24
          g.moveTo(px, py)
          g.arc(px, py, r * (.27 + random() * .34), 0, Math.PI * 2)
        }
        g.fill()
      }
      g.fillStyle = colors[tone + 3]!
      for (let j = 0; j < 12; j++) {
        g.beginPath()
        g.ellipse(cx + (random() - .5) * r * 2, cy - random() * r * 1.5, r * .14, r * .065, random() * 3, 0, Math.PI * 2)
        g.fill()
      }
    }
  }

  function tree(g: CanvasRenderingContext2D, x: number, y: number, h: number, flowers = false) {
    g.strokeStyle = bark
    g.lineCap = 'round'
    for (const side of [-1, 1]) {
      g.lineWidth = h * .055
      g.beginPath()
      g.moveTo(x, y)
      g.quadraticCurveTo(x - side * h * .03, y - h * .46, x + side * h * .25, y - h * .68)
      g.stroke()
      crown(g, x + side * h * .2, y - h * (.65 + random() * .15), h * .32, flowers)
    }
    crown(g, x, y - h * .94, h * .34, flowers)
  }

  function lamp(g: CanvasRenderingContext2D, x: number, y: number, h: number) {
    g.fillStyle = bark
    g.fillRect(x - h * .022, y - h, h * .044, h)
    g.fillRect(x - h * .053, y - h * .14, h * .106, h * .14)
    g.save()
    g.fillStyle = '#fff5c4'
    if (night) {
      g.shadowBlur = h * .28
      g.shadowColor = '#ffb962'
    }
    g.beginPath()
    g.arc(x, y - h, h * .102, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }

  c.save()
  c.fillStyle = leaf[0]!
  c.fillRect(0, 673, w, 37)
  for (let x = 0; x < w; x += 42) {
    tree(c, x, 690, 50 + random() * 36 + Math.abs(x / w - .5) * 92, random() < .22)
  }
  c.fillStyle = night ? '#604472' : '#edbbaf'
  c.fillRect(0, 694, w, 10)
  c.fillStyle = night ? '#cc8cb1' : '#fff1dd'
  c.fillRect(0, 694, w, 2)
  for (let x = 61; x < w; x += 84) lamp(c, x, 694, 32)
  c.restore()

  const span = Math.min(370, w * .31)
  const scale = c.canvas.height / 900
  const banks = [-1, 1].map(side => {
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(span * scale)
    canvas.height = c.canvas.height
    const g = canvas.getContext('2d')!
    g.scale(scale, scale)
    if (side === 1) {
      g.translate(span, 0)
      g.scale(-1, 1)
    }
    // The quay narrows toward the middle of the bay.
    g.fillStyle = night ? '#302547' : '#957695'
    g.beginPath()
    g.moveTo(0, 760)
    g.lineTo(span, 898)
    g.lineTo(0, 908)
    g.fill()
    g.strokeStyle = night ? '#ac7898' : '#ffe4ce'
    g.lineWidth = 7
    g.stroke()
    g.strokeStyle = bark
    g.lineWidth = 4
    for (let i = 0; i < 10; i++) {
      const x = i * span / 10
      const y = 760 + i * 13.8
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x, y - 48)
      g.lineTo(x + span / 10, y - 34.2)
      g.stroke()
    }
    const h = Math.min(360, span * 1.54)
    tree(g, span * .075, 802, h * (side === 1 ? .85 : 1))
    lamp(g, span * .54, 854, Math.min(175, span * .68))
    for (let i = 0; i < 9; i++) {
      crown(g, span * i / 10, 809 + i * 15, span * (.13 + random() * .12), i % 4 === 2)
    }
    // A canopy enters from outside the frame, clear of the central sky.
    const reach = span * (side === 1 ? .69 : .43)
    g.strokeStyle = bark
    g.lineWidth = 12
    g.beginPath()
    g.moveTo(-10, 134)
    g.quadraticCurveTo(reach * .27, 57, reach, 14)
    g.stroke()
    for (let i = 0; i < 6; i++) crown(g, i * reach / 6, 80 - i * 19, 33 + random() * 36)
    return canvas
  })
  return (ctx: CanvasRenderingContext2D) => {
    banks.forEach((bank, i) => ctx.drawImage(bank, i ? w - span : 0, 0, span, 900))
  }
}
