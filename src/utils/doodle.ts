/**
 * Parse keywords string into array of individual keywords.
 * Supports Chinese comma, English comma, bullet, space, and newline as separators.
 */
export function parseKeywords(input: string): string[] {
  if (!input || typeof input !== 'string') {
    return []
  }

  const trimmed = input.trim()
  if (!trimmed) {
    return []
  }

  const separators = /[，,、\s\n]+/
  const parts = trimmed.split(separators)

  const result = parts
    .map(part => part.trim())
    .filter(part => part.length > 0)

  return [...new Set(result)]
}

/**
 * Check if the canvas has content by comparing to a blank canvas.
 * Returns true if canvas has drawn content.
 */
export function hasCanvasContent(canvas: HTMLCanvasElement | null): boolean {
  if (!canvas) return false

  const ctx = canvas.getContext('2d')
  if (!ctx) return false

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const a = data[i + 3]

    if (a > 0 && (r < 250 || g < 250 || b < 250)) {
      return true
    }
  }

  return false
}