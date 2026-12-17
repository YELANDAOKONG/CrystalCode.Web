import { LOOP, LOOP_ANGLES, STARS } from './themes/product-marks'
import { FRONTIER_ANGLES, FRONTIER_RAYS } from './themes/frontier-mark'
import { SKY_MARK } from './themes/sky-mirror'
import type { ThemeSetting } from './theme'
import { LAVENDER_FLOWERS, LAVENDER_LEAVES, LAVENDER_STEM } from './themes/lavenderMark'
import { BOUNDLESS_MOON, BOUNDLESS_RING } from './themes/boundlessDarkMark'
import { EMBER_CELL, EMBER_PIXELS } from './themes/emberCurrentMark'
import { DEEP_EXPLORATION_STAR } from './themes/deepExplorationMark'
import { DEEP_SEA_WHALE } from './themes/deepSeaMark'
import { INK_BRUSH_RING } from './themes/inkMark'
import { PRIDE_BRUSH_HIGHLIGHT, PRIDE_SPIRAL } from './themes/prideMark'

// The tab icon follows the theme where the theme has its own mark. The data URL
// is built here, so nothing is fetched.
const SAKURA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" fill="#1e111b"/>
<g fill="none" stroke="#f7a0bd" stroke-width="1.4" stroke-linejoin="round">
${[0, 72, 144, 216, 288].map((angle) => `<path transform="rotate(${angle} 16 16)" d="M16 16C12 12.2 10.8 7.4 13.6 4.8L16 6.6 18.4 4.8C21.2 7.4 20 12.2 16 16Z"/>`).join('\n')}
</g>
<circle cx="16" cy="16" r="1.7" fill="#f7a0bd"/>
</svg>`

// The tab icon uses the same narutomaki as the in-page mark.
const PRIDE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<g stroke-linecap="round" stroke-linejoin="round">
  <path d="${PRIDE_SPIRAL}" fill="#b7467c" stroke="#fff3fb" stroke-width="1.7" paint-order="stroke fill"/>
  <path d="${PRIDE_BRUSH_HIGHLIGHT}" fill="none" stroke="#fff3fb" stroke-width=".8" opacity=".65"/>
</g>
</svg>`

const INK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="5" fill="#f3f0e5"/>
<path d="${INK_BRUSH_RING}" fill="#202d28"/>
<path d="m23.5 13 4.8.2-.2 4.8-4.9-.2Z" fill="#953e30"/>
</svg>`

const SKY_MIRROR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="7" fill="#142951"/>
<path d="${SKY_MARK}" fill="none" stroke="#b5e5ff" stroke-width="2.4" stroke-linecap="round"/>
</svg>`

const LAVENDER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#f8f4fa"/>
<path d="${LAVENDER_STEM}" fill="none" stroke="#4c6657" stroke-width="1.8" stroke-linecap="round"/>
<path d="${LAVENDER_LEAVES}" fill="#4c6657"/>
<path d="${LAVENDER_FLOWERS}" fill="#69428d"/>
</svg>`

const FRONTIER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="#e08b6d">
<rect width="32" height="32" rx="6" fill="#1f1e1d"/>
${FRONTIER_ANGLES.map((angle) => `<path transform="rotate(${angle} 16 16)" d="${FRONTIER_RAYS}"/>`).join('\n')}
</svg>`

const OPEN_INTELLIGENCE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#212121"/>
<g fill="none" stroke="#70dfbb" stroke-width="3" stroke-linecap="round">
${LOOP_ANGLES.map((angle) => `<path transform="rotate(${angle} 16 16)" d="${LOOP}"/>`).join('\n')}
</g></svg>`

const TWIN_STARS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#141725"/>
<defs><linearGradient id="stars" x2="1" y2="1"><stop stop-color="#65caff"/><stop offset="1" stop-color="#cc91ff"/></linearGradient></defs>
<path d="${STARS}" fill="url(#stars)" transform="translate(2 2) scale(.875)"/>
</svg>`

const DEEP_SEA = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#17181c"/>
<path d="${DEEP_SEA_WHALE}" fill="none" stroke="#8c9fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`

const DEEP_EXPLORATION = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#0b1819"/>
<path d="${DEEP_EXPLORATION_STAR}" fill="none" stroke="#3fc0cd" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter"/>
</svg>`

const BOUNDLESS = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#000"/>
<path d="${BOUNDLESS_RING}" fill="none" stroke="#e6e6e6" stroke-width="3"/>
<path d="${BOUNDLESS_MOON}" fill="#e6e6e6"/>
</svg>`

const EMBER = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<rect width="32" height="32" rx="6" fill="#151413"/>
<g fill="#ff8a3d">
${EMBER_PIXELS.map((pixel) => `<rect x="${pixel.x}" y="${pixel.y}" width="${EMBER_CELL}" height="${EMBER_CELL}" opacity="${pixel.opacity}"/>`).join('\n')}
</g>
</svg>`

let original: string | null = null

// `ownMark` is the chosen product theme's mark switch.
export function applyFavicon(theme: ThemeSetting, ownMark: boolean): void {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) return
  original ??= link.getAttribute('href')
  if (theme === 'sakura') link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(SAKURA)}`)
  else if (theme === 'pride') link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(PRIDE)}`)
  else if (theme === 'ink') link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(INK)}`)
  else if (theme === 'sky-mirror') link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(SKY_MIRROR)}`)
  else if (theme === 'lavender') link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(LAVENDER)}`)
  else if (theme === 'frontier-intelligence' && ownMark) link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(FRONTIER)}`)
  else if (theme === 'open-intelligence' && ownMark) link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(OPEN_INTELLIGENCE)}`)
  else if (theme === 'twin-stars' && ownMark) link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(TWIN_STARS)}`)
  else if (theme === 'deep-sea-thought' && ownMark) link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(DEEP_SEA)}`)
  else if (theme === 'deep-exploration' && ownMark) link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(DEEP_EXPLORATION)}`)
  else if (theme === 'boundless-dark' && ownMark) link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(BOUNDLESS)}`)
  else if (theme === 'ember-current' && ownMark) link.setAttribute('href', `data:image/svg+xml,${encodeURIComponent(EMBER)}`)
  else if (original) link.setAttribute('href', original)
}
