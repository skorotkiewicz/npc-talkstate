// Original pixel art. Coordinates also serve as the demo's world coordinates.
const W = 576,
  H = 316
const palettes = {
  mara: ['#303335', '#6b3e31', '#a76245', '#d59369', '#e7aa7b', '#a25a36', '#ce8450', '#573a32', '#6e7162'],
  ivo: ['#243137', '#3b4543', '#6a5045', '#a9765c', '#d09875', '#416365', '#639187', '#354c55', '#445153'],
  nell: ['#302a39', '#4b344a', '#925e56', '#c18672', '#dda189', '#655374', '#91758f', '#4a425d', '#5b4658'],
}

function paintPerson(c, id, x, y, s, portrait = false) {
  const [ink, hair, shadow, skin, light, coat, trim, darkCoat, trousers] = palettes[id]
  const r = (x0, y0, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x + x0 * s, y + y0 * s, w * s, h * s)
  }
  if (portrait) {
    r(3, 18, 18, 12, ink)
    r(0, 22, 24, 8, ink)
    r(1, 23, 22, 7, coat)
    r(4, 20, 16, 6, coat)
    r(5, 20, 5, 8, trim)
    r(13, 20, 6, 4, darkCoat)
    r(9, 20, 2, 10, darkCoat)
    r(12, 21, 2, 6, trim)
    r(11, 26, 2, 2, '#e1aa63')
    r(8, 15, 8, 6, shadow)
    r(9, 18, 5, 3, skin)
    r(5, 5, 15, 12, ink)
    r(6, 3, 11, 16, ink)
    r(7, 4, 10, 14, hair)
    r(6, 8, 3, 7, hair)
    r(8, 9, 10, 7, skin)
    r(9, 16, 7, 2, skin)
    r(16, 12, 3, 4, light)
    r(8, 12, 2, 5, shadow)
    r(10, 11, 2, 2, ink)
    r(15, 11, 2, 2, ink)
    r(13, 14, 2, 2, shadow)
    r(11, 16, 4, 1, shadow)
    r(8, 13, 1, 2, light)
    if (id === 'mara') {
      r(5, 5, 13, 4, '#653830')
      r(6, 3, 11, 4, '#ad613c')
      r(8, 1, 8, 4, '#cb814c')
      r(9, 1, 5, 1, '#e49c5d')
      r(4, 7, 16, 2, '#d58c50')
      r(5, 9, 15, 1, '#744539')
      r(16, 8, 2, 3, hair)
      r(5, 12, 3, 7, hair)
      r(4, 15, 2, 5, shadow)
      r(6, 13, 1, 4, '#b37550')
      r(17, 17, 1, 2, '#e1aa63')
    } else if (id === 'ivo') {
      r(5, 6, 14, 4, darkCoat)
      r(6, 3, 12, 5, coat)
      r(7, 2, 9, 2, trim)
      r(4, 8, 16, 2, trim)
      r(9, 15, 9, 3, hair)
      r(10, 18, 6, 3, hair)
      r(12, 16, 3, 1, skin)
    } else {
      r(6, 3, 12, 5, hair)
      r(8, 2, 8, 3, trim)
      r(5, 7, 5, 4, coat)
      r(16, 6, 4, 10, hair)
      r(17, 15, 4, 6, coat)
      r(19, 19, 1, 2, '#e1aa63')
    }
  } else {
    r(3, 0, 9, 2, ink)
    r(1, 2, 13, 5, ink)
    r(2, 7, 11, 7, ink)
    r(0, 13, 15, 10, ink)
    r(2, 22, 11, 6, ink)
    r(2, 26, 4, 3, ink)
    r(9, 26, 5, 3, ink)
    r(3, 2, 9, 5, coat)
    r(4, 1, 7, 2, trim)
    r(2, 6, 11, 2, trim)
    r(4, 8, 8, 6, skin)
    r(4, 9, 2, 4, shadow)
    r(10, 9, 1, 2, ink)
    r(7, 9, 1, 2, ink)
    r(7, 12, 4, 1, light)
    r(3, 14, 9, 9, coat)
    r(1, 16, 3, 5, darkCoat)
    r(11, 16, 3, 5, coat)
    r(1, 21, 3, 2, skin)
    r(11, 21, 3, 2, shadow)
    r(5, 14, 2, 7, trim)
    r(8, 16, 1, 6, darkCoat)
    r(8, 20, 2, 1, '#d7aa69')
    r(3, 23, 4, 4, trousers)
    r(8, 23, 4, 4, trousers)
    r(3, 26, 3, 2, darkCoat)
    r(10, 26, 3, 2, darkCoat)
  }
}

export function portrait(id) {
  const c = document.createElement('canvas')
  c.width = c.height = 72
  const ctx = c.getContext('2d')
  paintPerson(ctx, id, 12, 9, 2, true)
  return c.toDataURL()
}

export function drawHarbor(canvas, people) {
  canvas.width = W
  canvas.height = H
  const c = canvas.getContext('2d')
  let seed = 62122
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const n = m => Math.floor(rnd() * m)
  const pick = a => a[n(a.length)]
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function path(points) {
    c.beginPath()
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    c.closePath()
  }
  const poly = (points, color) => {
    path(points)
    c.fillStyle = color
    c.fill()
  }
  const glow = (x, y, size, color) => {
    const g = c.createRadialGradient(x, y, 0, x, y, size)
    g.addColorStop(0, color)
    g.addColorStop(1, '#e6a14c00')
    rect(x - size, y - size, size * 2, size * 2, g)
  }
  const water = c.createLinearGradient(380, 0, 490, H)
  water.addColorStop(0, '#1c373d')
  water.addColorStop(0.52, '#1a343b')
  water.addColorStop(1, '#10252f')
  rect(0, 0, W, H, water)
  for (let i = 0; i < 740; i++) {
    const x = n(W),
      y = n(H),
      w = 2 + n(22)
    rect(x, y, w, n(6) === 0 ? 2 : 1, pick(['#3a62622d', '#66918828', '#567b7e29', '#061c282c', '#a0a9991b']))
    if (i % 19 === 0) {
      rect(x + 3, y - 1, 4, 1, '#718e822e')
      rect(x - 4, y + 2, 7, 1, '#82a99b33')
    }
  }
  const shore = [
    [-10, -10],
    [332, -10],
    [332, 18],
    [347, 18],
    [347, 40],
    [367, 40],
    [367, 71],
    [355, 71],
    [355, 97],
    [378, 97],
    [378, 131],
    [371, 131],
    [371, 150],
    [350, 150],
    [350, 178],
    [365, 178],
    [365, 214],
    [347, 214],
    [347, 233],
    [320, 233],
    [320, 254],
    [338, 254],
    [338, 285],
    [317, 285],
    [317, 326],
    [-10, 326],
  ]
  for (const [dx, dy, color] of [
    [11, 10, '#4c787353'],
    [8, 7, '#162a34'],
    [6, 5, '#4a5050'],
    [3, 3, '#222b2e'],
    [0, 0, '#464845'],
  ]) {
    poly(
      shore.map(([x, y]) => [x + dx, y + dy]),
      color
    )
  }
  c.save()
  path(shore)
  c.clip()
  const ground = c.createLinearGradient(70, 0, 300, 330)
  ground.addColorStop(0, '#3c4540')
  ground.addColorStop(0.55, '#57534a')
  ground.addColorStop(1, '#414544')
  rect(0, 0, W, H, ground)
  for (let i = 0; i < 1750; i++) {
    const x = n(382),
      y = n(H)
    rect(
      x,
      y,
      2 + n(10),
      1 + n(3),
      pick(['#b2a07913', '#c2ad8414', '#c0b0870c', '#1d25262a', '#81907e15', '#25292a18'])
    )
  }
  function road(points) {
    c.save()
    path(points)
    c.clip()
    rect(0, 0, W, H, '#665c4e')
    for (let y = 1; y < H; y += 7)
      for (let x = -7; x < 390; x += 14) {
        const a = x + (y % 2 ? 7 : 0) + n(3),
          b = y + n(2)
        rect(a, b, 9 + n(4), 4 + n(2), pick(['#736552', '#756756', '#6d6153', '#7c6d59', '#665e52', '#81715a']))
        if (n(2)) rect(a + 2, b, 4 + n(5), 1, '#a28b684a')
      }
    c.restore()
  }
  road([
    [-8, 171],
    [78, 170],
    [119, 152],
    [161, 140],
    [231, 141],
    [259, 119],
    [378, 119],
    [378, 163],
    [281, 164],
    [248, 189],
    [168, 190],
    [127, 217],
    [55, 229],
    [-8, 227],
  ])
  road([
    [172, 143],
    [242, 142],
    [236, 209],
    [263, 238],
    [275, 316],
    [211, 316],
    [208, 252],
    [181, 224],
  ])
  road([
    [126, -1],
    [177, -1],
    [190, 53],
    [166, 107],
    [182, 166],
    [135, 185],
    [115, 116],
    [134, 58],
  ])
  for (let i = 0; i < 200; i++) {
    const x = n(350),
      y = n(H)
    if (n(3)) {
      rect(x, y, 2, 2, '#a18d6a53')
      rect(x + 2, y, 2 + n(4), 2, '#282e2d64')
    } else {
      rect(x, y + 2, 7, 2, '#26383179')
      rect(x + 2, y, 2, 3, '#72806a70')
    }
  }
  c.restore()

  function dock(x, y, w, h, vertical = false) {
    rect(x + 5, y + 7, w, h, '#101f2a')
    rect(x, y, w, h, '#37302d')
    rect(x, y, w, h - 4, '#55483b')
    if (vertical) {
      for (let j = 2; j < h - 4; j += 6) {
        rect(x + 2, y + j, w - 4, 4, pick(['#685541', '#746048', '#615143', '#7b6450']))
        rect(x + 7 + n(w - 12), y + j + 1, 5, 1, '#a1845f69')
      }
    } else {
      for (let j = 1; j < w - 2; j += 6) {
        rect(x + j, y + 2, 4, h - 7, pick(['#685541', '#746048', '#615143', '#7b6450']))
        rect(x + j + 1, y + 4 + n(h - 10), 1, 5 + n(3), '#a1845f69')
      }
    }
    rect(x, y, w, 2, '#938069')
    rect(x, y + h - 5, w, 2, '#302c2c')
    for (let j = 5; j < w; j += 30) {
      post(x + j, y - 4)
      post(x + j, y + h - 6)
    }
  }
  function post(x, y) {
    rect(x - 1, y + 3, 7, 11, '#17282d99')
    rect(x, y, 5, 11, '#3c332c')
    rect(x, y, 4, 4, '#8e7757')
    rect(x + 1, y + 1, 3, 1, '#c39b6c')
    rect(x, y + 5, 5, 1, '#a18966')
  }
  dock(349, 129, 160, 29)
  dock(484, 117, 25, 66, true)
  dock(286, 242, 164, 29)
  dock(425, 231, 25, 57, true)
  function boat(x, y, w, front) {
    poly(
      [
        [x + 2, y + 5],
        [x + 15, y + 2],
        [x + w - 7, y + 3],
        [x + w + 5, y + 11],
        [x + w - 7, y + 22],
        [x + 15, y + 23],
        [x, y + 15],
      ],
      '#0c1e28'
    )
    poly(
      [
        [x, y + 3],
        [x + 12, y],
        [x + w - 9, y],
        [x + w, y + 8],
        [x + w - 10, y + 18],
        [x + 12, y + 18],
        [x, y + 13],
      ],
      front
    )
    poly(
      [
        [x + 4, y + 4],
        [x + 13, y + 2],
        [x + w - 10, y + 2],
        [x + w - 5, y + 8],
        [x + w - 11, y + 13],
        [x + 10, y + 13],
        [x + 4, y + 11],
      ],
      '#282e33'
    )
    rect(x + 11, y + 6, w - 25, 5, '#54483e')
    rect(x + 18, y + 3, 3, 10, '#927455')
    rect(x + w - 24, y + 3, 3, 10, '#927455')
    rect(x + 5, y + 12, 12, 2, '#ad805b')
    rect(x + 16, y + 16, w - 29, 1, '#171f26')
    rect(x + 32, y - 17, 2, 26, '#c4a07b')
    rect(x + 33, y - 16, 2, 23, '#62594b')
    poly(
      [
        [x + 35, y - 16],
        [x + 48, y + 3],
        [x + 35, y + 1],
      ],
      '#9e8d70'
    )
    rect(x + 30, y - 18, 5, 2, '#805d54')
  }
  boat(403, 165, 65, '#785951')
  boat(456, 260, 55, '#566866')
  boat(408, 63, 59, '#5d6663')
  for (const [x, y] of [
    [470, 156],
    [404, 162],
    [451, 258],
    [464, 88],
  ]) {
    rect(x, y, 2, 5, '#95826a')
    rect(x + 1, y + 4, 4, 2, '#6a665b')
  }

  function stones(x, y) {
    for (let i = 0; i < 8; i++) {
      const dx = n(19),
        dy = n(13)
      rect(x + dx, y + dy, 4 + n(4), 3, pick(['#393d3f', '#676360', '#77716a', '#4d5250']))
      rect(x + dx, y + dy, 3, 1, '#8a8477')
    }
  }
  function bush(x, y, w = 20) {
    poly(
      [
        [x - 3, y + 10],
        [x + 6, y + 3],
        [x + w - 3, y],
        [x + w + 8, y + 7],
        [x + w + 5, y + 17],
        [x + 3, y + 17],
      ],
      '#2a3432'
    )
    for (let i = 0; i < w * 2; i++) {
      const xx = n(w),
        yy = n(13)
      rect(
        x + xx,
        y + yy + (xx < 4 ? 3 : 0),
        2 + n(4),
        1 + n(3),
        pick(['#394a40', '#465345', '#535b47', '#64654b', '#3e4c40', '#747158'])
      )
    }
  }
  const roofs = {
    moss: ['#353d3c', '#4f5c50', '#627263', '#768070', '#35443d', '#a38d6b'],
    rust: ['#493b3b', '#815849', '#9b6b57', '#a67b60', '#603f38', '#c2966e'],
    slate: ['#303741', '#494f5a', '#5c6270', '#6f727c', '#363a47', '#9c8b7b'],
  }
  function house(x, y, w, h, kind, { door = 0, chimney = 0, window = 1 } = {}) {
    const [rim, base, shingle, edge, dark, wall] = roofs[kind]
    const roofH = Math.round(h * 0.66),
      baseY = y + roofH
    poly(
      [
        [x - 5, y + h - 7],
        [x + w + 4, y + h - 6],
        [x + w + 17, y + h + 7],
        [x + w + 4, y + h + 16],
        [x - 8, y + h + 12],
      ],
      '#292e2d9c'
    )
    rect(x + 3, baseY, w - 6, h - roofH + 2, '#473a35')
    rect(x + 5, baseY, w - 10, h - roofH - 2, wall)
    for (let j = 0; j < h - roofH - 2; j += 4) {
      rect(x + 5, baseY + j, w - 10, 1, '#42373265')
      rect(x + 8 + n(w - 15), baseY + j + 1, 6, 1, '#dfba8c37')
    }
    rect(x + 6, baseY, 4, h - roofH, '#5e493e')
    rect(x + w - 10, baseY, 4, h - roofH, '#624b42')
    rect(x + 4, y + h - 1, w - 8, 3, '#393337')
    const d = x + (door || Math.round(w * 0.59))
    rect(d - 2, baseY + 5, 16, h - roofH - 4, '#584235')
    rect(d, baseY + 7, 11, h - roofH - 7, '#413933')
    rect(d + 2, baseY + 9, 1, h - roofH - 10, '#745944')
    rect(d + 8, baseY + 16, 2, 2, '#cda26a')
    rect(d - 4, y + h + 1, 20, 3, '#777065')
    rect(d - 6, y + h + 4, 24, 2, '#5d5954')
    for (let j = 0; j < window; j++) {
      const a = x + 14 + j * 19,
        b = baseY + 8
      rect(a - 3, b - 3, 15, 15, '#543f36')
      rect(a, b, 9, 9, '#e0ad63')
      rect(a, b, 9, 3, '#f3c982')
      rect(a + 4, b, 1, 10, '#6c4a36')
      rect(a, b + 4, 9, 1, '#8d5f3b')
      rect(a - 3, b + 9, 15, 2, '#7c5c43')
      glow(a + 5, b + 6, 20, '#eab36843')
    }
    const shape = [
      [x - 5, baseY + 2],
      [x - 5, y + roofH - 8],
      [x + Math.round(w * 0.3), y],
      [x + Math.round(w * 0.68), y],
      [x + w + 4, y + roofH - 8],
      [x + w + 4, baseY + 2],
    ]
    poly(shape, rim)
    c.save()
    path(shape)
    c.clip()
    rect(x, y + 2, w, roofH - 2, base)
    for (let j = 4; j < roofH; j += 5)
      for (let i = -6; i < w + 5; i += 9) {
        const a = x + i + (j % 2 ? 4 : 0),
          b = y + j
        rect(a, b, 8, 4, pick([base, shingle, dark]))
        if (n(4)) rect(a, b, 6, 1, edge)
        if (n(2)) rect(a + 1, b + 3, 6, 1, '#14192148')
      }
    poly(
      [
        [x - 4, baseY - 5],
        [x + Math.round(w * 0.3), y + 2],
        [x + Math.round(w * 0.41), y + 2],
        [x + Math.round(w * 0.24), baseY - 4],
      ],
      '#c5b19415'
    )
    rect(x - 3, baseY - 4, w + 6, 3, dark)
    rect(x - 3, baseY - 5, w + 6, 1, edge)
    c.restore()
    rect(x + Math.round(w * 0.3), y, w * 0.38, 2, edge)
    if (chimney) {
      const a = x + chimney,
        b = y + 10
      poly(
        [
          [a, b + 5],
          [a + 11, b + 6],
          [a + 16, b + 18],
          [a + 7, b + 18],
        ],
        '#2b292a77'
      )
      rect(a, b - 9, 9, 18, '#706058')
      rect(a + 1, b - 5, 5, 2, '#a48978')
      rect(a + 2, b + 1, 6, 1, '#463635')
      rect(a - 2, b - 10, 13, 4, '#9b7c68')
      rect(a, b - 11, 9, 2, '#483b3a')
    }
  }
  function tree(x, y, s = 1) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    poly(
      [
        [-18, 9],
        [7, 4],
        [22, 14],
        [18, 23],
        [-14, 22],
        [-25, 17],
      ],
      '#242c2d7a'
    )
    rect(-3, 6, 7, 16, '#4d4438')
    rect(-2, 10, 2, 12, '#70604b')
    const patches = [
      [-10, -24, 18, 13],
      [-17, -18, 27, 17],
      [-23, -10, 43, 13],
      [-20, 0, 39, 9],
      [-14, 6, 28, 8],
    ]
    for (const [a, b, w, h] of patches) rect(a, b, w, h, '#303e37')
    for (const [a, b, w, h] of patches)
      for (let i = 0; i < 35; i++)
        rect(
          a + 1 + n(w - 4),
          b + n(h - 2),
          2 + n(5),
          1 + n(3),
          pick(['#3d5144', '#485947', '#52634d', '#657359', '#758166', '#34463b', '#5b674d'])
        )
    c.restore()
  }
  function crate(x, y, s = 13) {
    rect(x + 3, y + 5, s, s, '#2d2c2d91')
    rect(x, y, s, s, '#453930')
    rect(x + 1, y + 1, s - 2, s - 3, '#8b6a4b')
    rect(x + 2, y + 2, s - 4, 2, '#ae8b61')
    rect(x + 2, y + 6, s - 4, 1, '#624936')
    rect(x + 2, y + s - 4, s - 4, 2, '#694f3d')
    for (let i = 2; i < s - 2; i++) rect(x + i, y + s - i - 1, 2, 1, '#bc9668')
  }
  function barrel(x, y) {
    rect(x + 3, y + 4, 10, 12, '#28282988')
    rect(x + 1, y, 8, 13, '#60483a')
    rect(x, y + 3, 10, 8, '#765941')
    rect(x + 2, y + 1, 6, 3, '#a07c53')
    rect(x + 2, y + 5, 2, 6, '#946d4b')
    rect(x, y + 4, 10, 1, '#3b3732')
    rect(x, y + 10, 10, 1, '#413932')
  }
  function lamp(x, y) {
    glow(x, y, 33, '#fbb45d48')
    glow(x, y, 13, '#ffb95677')
    rect(x - 1, y + 3, 3, 17, '#3a3330')
    rect(x, y + 3, 1, 17, '#a58856')
    rect(x - 4, y - 5, 9, 10, '#583e31')
    rect(x - 3, y - 4, 7, 7, '#eaa95b')
    rect(x - 2, y - 3, 4, 5, '#ffde8d')
    rect(x - 4, y - 6, 9, 1, '#bd8c53')
    rect(x - 5, y + 3, 11, 2, '#775539')
  }
  for (const [x, y] of [
    [9, 101],
    [59, 153],
    [232, 27],
    [293, 99],
    [331, 52],
    [315, 190],
    [9, 245],
    [137, 228],
    [297, 275],
    [316, 299],
  ])
    stones(x, y)
  for (const [x, y, w] of [
    [4, 21, 45],
    [8, 109, 38],
    [27, 148, 30],
    [114, 116, 35],
    [176, 26, 38],
    [303, 9, 35],
    [319, 75, 27],
    [277, 107, 28],
    [307, 204, 36],
    [32, 239, 39],
    [155, 220, 30],
    [164, 292, 40],
    [280, 291, 39],
    [12, 292, 35],
  ])
    bush(x, y, w)
  tree(14, 32, 1.1)
  tree(112, 29, 0.77)
  tree(307, 21, 0.94)
  tree(327, 42, 0.86)
  tree(13, 144, 0.89)
  tree(36, 145, 0.7)
  house(32, 38, 86, 67, 'moss', { chimney: 51, window: 2 })
  house(190, 36, 113, 74, 'rust', { chimney: 68, window: 2 })
  house(54, 91, 67, 61, 'slate', { chimney: 34, window: 1 })
  house(253, 175, 71, 61, 'moss', { chimney: 43, window: 1 })
  house(52, 227, 102, 77, 'rust', { chimney: 54, window: 2 })
  crate(125, 94)
  crate(134, 100, 10)
  barrel(149, 100)
  crate(289, 108)
  crate(303, 113, 10)
  barrel(316, 108)
  barrel(326, 110)
  crate(335, 149, 14)
  crate(326, 157, 11)
  barrel(351, 161)
  barrel(364, 163)
  crate(434, 135, 12)
  barrel(449, 138)
  crate(179, 203)
  barrel(190, 208)
  crate(27, 267, 11)
  barrel(37, 267)
  crate(456, 238, 11)
  barrel(443, 245)
  lamp(167, 108)
  lamp(295, 129)
  lamp(375, 128)
  lamp(196, 188)
  lamp(183, 257)
  lamp(323, 249)
  lamp(419, 237)
  tree(8, 251, 0.9)
  tree(31, 258, 0.77)
  tree(18, 304, 1.08)
  tree(197, 300, 0.87)
  tree(301, 283, 0.65)
  for (const [x, y] of [
    [303, 68],
    [357, 91],
    [388, 158],
    [401, 83],
    [447, 167],
    [467, 164],
    [497, 102],
    [459, 241],
    [510, 281],
    [397, 279],
  ]) {
    for (let i = 0; i < 7; i++)
      rect(x + n(29) - 14, y + n(11) - 5, 1 + n(9), 1, pick(['#83978a39', '#a1b3a44a', '#456e6a45', '#b6986843']))
  }
  const shade = c.createRadialGradient(267, 152, 90, 267, 152, 344)
  shade.addColorStop(0, '#17141e00')
  shade.addColorStop(1, '#0c141bb0')
  rect(0, 0, W, H, shade)
  for (const {
    id,
    position: { x, y },
  } of people) {
    rect(x - 9, y + 10, 20, 4, '#18232685')
    rect(x - 6, y + 13, 14, 2, '#18232685')
    paintPerson(c, id, x - 7, y - 14, 1)
  }
}
