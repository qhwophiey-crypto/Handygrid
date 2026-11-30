import { describe, expect, it } from 'vitest'
import { cropWindow, photoFileError } from './photoCrop'

// Seam: the crop math is the contract between the cropper UI and the uploaded
// JPEG — a square window, clamped inside the source, at any zoom/centre.

describe('photoFileError', () => {
  it('accepts JPG, PNG and WebP at or under 2 MB', () => {
    expect(photoFileError({ type: 'image/jpeg', size: 1024 })).toBeNull()
    expect(photoFileError({ type: 'image/png', size: 2 * 1024 * 1024 })).toBeNull()
    expect(photoFileError({ type: 'image/webp', size: 1 })).toBeNull()
  })

  it('names the rule it breaks', () => {
    expect(photoFileError({ type: 'image/gif', size: 10 })).toMatch(/JPG, PNG or WebP/)
    expect(photoFileError({ type: 'image/png', size: 2 * 1024 * 1024 + 1 })).toMatch(/2 MB/)
    expect(photoFileError(undefined)).toMatch(/Choose a photo/)
  })
})

describe('cropWindow', () => {
  const source = { width: 1200, height: 900 }

  it('at zoom 1 the largest centred square fits the short side', () => {
    expect(cropWindow(source, 1, { x: 0.5, y: 0.5 })).toEqual({
      x: 150,
      y: 0,
      size: 900,
    })
  })

  it('zoom crops in, keeping the square centred', () => {
    const window = cropWindow(source, 2, { x: 0.5, y: 0.5 })
    expect(window.size).toBe(450)
    expect(window.x).toBe((1200 - 450) / 2)
    expect(window.y).toBe((900 - 450) / 2)
  })

  it('the centre pans across the free space and clamps at the edges', () => {
    const farCorner = cropWindow(source, 2, { x: 1, y: 1 })
    expect(farCorner.x).toBe(1200 - 450)
    expect(farCorner.y).toBe(900 - 450)
    const nearCorner = cropWindow(source, 2, { x: 0, y: 0 })
    expect(nearCorner.x).toBe(0)
    expect(nearCorner.y).toBe(0)
    // Out-of-range centres clamp, never drift outside the image.
    const clamped = cropWindow(source, 2, { x: 1.5, y: -1 })
    expect(clamped.x).toBe(1200 - 450)
    expect(clamped.y).toBe(0)
  })

  it('a portrait source uses its own short side', () => {
    const window = cropWindow({ width: 400, height: 1000 }, 1, { x: 0.5, y: 0.5 })
    expect(window.size).toBe(400)
    expect(window).toEqual({ x: 0, y: 300, size: 400 })
  })
})
