function between(low: number, high: number) {
  return low + Math.random() * (high - low)
}

// Keep travel state across canvas resizes and tab switches. Negative progress
// is the offscreen wait before the next crossing.
export function createBayTraffic() {
  let last = 0
  let train = between(.38, .62)
  let trainSpeed = between(49, 64)
  let flightSpeed = between(81, 117)
  let flight = 0
  const firstFlight = between(2, 6)
  let direction = Math.random() < .5 ? 1 : -1
  let altitude = between(160, 285)
  const birds = Array.from({ length: 7 }, () => ({
    phase: between(0, Math.PI * 2),
    rhythm: between(5, 8),
    drift: between(.55, 1.25),
  }))

  function advance(time: number, width: number, trainLength: number) {
    const elapsed = time - last
    last = time
    const track = width + trainLength
    const route = width + 240
    train += elapsed * trainSpeed / track
    if (train >= 1) {
      trainSpeed = between(49, 64)
      train = -between(3, 8) * trainSpeed / track
    }
    if (time > firstFlight) flight += Math.min(elapsed, time - firstFlight) * flightSpeed / route
    if (flight >= 1) {
      flightSpeed = between(81, 117)
      flight = -between(4, 11) * flightSpeed / route
      direction = Math.random() < .5 ? 1 : -1
      altitude = between(160, 285)
    }
    return { head: train * track, lead: flight * route, altitude, direction, birds }
  }
  return advance
}
