// A flame leaning into the wind, built from square pixels with gaps between
// them that cool toward the tip. Original pixel art in the blocky spirit of the
// product, not a copy of its mark.
export const EMBER_CELL = 4.2

const PITCH = 4.8
const ROWS: readonly (readonly number[])[] = [[3], [2, 3], [1, 2, 3, 4], [0, 1, 2, 3, 4], [0, 1, 3, 4], [1, 2, 3]]
const OPACITY = [0.4, 0.55, 0.7, 0.85, 1, 1]

export const EMBER_PIXELS = ROWS.flatMap((columns, row) =>
  columns.map((column) => ({ x: 4.3 + column * PITCH, y: 1.9 + row * PITCH, opacity: OPACITY[row] })),
)
