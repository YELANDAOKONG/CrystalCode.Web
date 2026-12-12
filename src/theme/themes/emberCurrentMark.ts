// Four-unit cells align to whole pixels in a 16px tab icon.
export const EMBER_CELL = 4

const ROWS: readonly (readonly number[])[] = [[4], [3, 4], [1, 2, 3, 4], [1, 2, 3, 4, 5], [0, 1, 2, 4, 5], [0, 1, 4, 5], [1, 2, 3, 4]]
const OPACITY = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1]

export const EMBER_PIXELS = ROWS.flatMap((columns, row) =>
  columns.map((column) => ({ x: 4 + column * EMBER_CELL, y: 2 + row * EMBER_CELL, opacity: OPACITY[row] })),
)
