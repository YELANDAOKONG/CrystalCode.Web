import { shallowRef } from 'vue'

// The settings preview shares the active frame, including its seed and time.
// Never create a second WebGL context just to display the thumbnail.
export const mirrorPreview = shallowRef<HTMLCanvasElement>()
