/**
 * Photo crop math + file rules (flow 7: "client-side crop ≤2 MB, server
 * authoritative"). Pure: the cropper UI calls these, the unit tests pin
 * them, and the mock server re-checks the rules on arrival.
 *
 * The output is a square JPEG — a profile photo is always square in the
 * avatar slots, so we crop, never letterbox.
 */

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const PHOTO_OUTPUT_SIZE = 256

/**
 * Client-side file acceptance (the server re-checks: authoritative).
 * @param {{ type?: string, size?: number }} file
 * @returns {string | null} A user-facing message, or null when accepted.
 */
export function photoFileError(file) {
  if (!file) return 'Choose a photo to upload.'
  if (!PHOTO_TYPES.includes(file.type ?? ''))
    return 'Photos must be JPG, PNG or WebP.'
  if (file.size > PHOTO_MAX_BYTES)
    return 'Photos must be 2 MB or smaller.'
  return null
}

/**
 * The crop window for a source image at a given zoom + centre, in source
 * pixels: the largest centred square the (scaled) viewport can hold.
 *
 * @param {object} source
 * @param {number} source.width
 * @param {number} source.height
 * @param {number} zoom 1 = the largest square fits; > 1 crops in.
 * @param {{ x: number, y: number }} centre 0..1, clamped so the window
 *   stays inside the image.
 * @returns {{ x: number, y: number, size: number }} Square in source pixels.
 */
export function cropWindow(source, zoom, centre) {
  const size = Math.max(
    1,
    Math.min(source.width, source.height) / Math.max(1, zoom),
  )
  const x = centre.x * (source.width - size)
  const y = centre.y * (source.height - size)
  return {
    x: Math.min(Math.max(0, x), source.width - size),
    y: Math.min(Math.max(0, y), source.height - size),
    size,
  }
}

/**
 * Draw the crop: a square source window onto a square canvas. Returns the
 * canvas so the caller owns the blob conversion (quality + type).
 * @param {HTMLImageElement | HTMLCanvasElement | ImageBitmap} image
 * @param {{ x: number, y: number, size: number }} window
 * @param {number} [outputSize]
 * @returns {HTMLCanvasElement}
 */
export function drawCrop(image, window, outputSize = PHOTO_OUTPUT_SIZE) {
  const canvas = document.createElement('canvas')
  canvas.width = outputSize
  canvas.height = outputSize
  const context = canvas.getContext('2d')
  context.drawImage(
    image,
    window.x,
    window.y,
    window.size,
    window.size,
    0,
    0,
    outputSize,
    outputSize,
  )
  return canvas
}

/**
 * Canvas → JPEG blob at a quality that respects the 2 MB ceiling. Quality
 * 0.9 first; if the mock ceiling is somehow breached (huge photos), step
 * down until it fits or 0.5 — the server still has the final word.
 * @param {HTMLCanvasElement} canvas
 * @returns {Promise<Blob>}
 */
export function cropToBlob(canvas) {
  async function at(quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('crop failed'))),
        'image/jpeg',
        quality,
      )
    })
  }
  return (async () => {
    const steps = [0.9, 0.8, 0.7, 0.6, 0.5]
    for (const quality of steps) {
      const blob = await at(quality)
      if (blob.size <= PHOTO_MAX_BYTES) return blob
    }
    return at(0.5)
  })()
}
