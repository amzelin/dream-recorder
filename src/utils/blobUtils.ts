export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsDataURL(blob)
    reader.onloadend = () => resolve(reader.result as string)
    reader.onerror = reject
  })
}

export function base64ToBlob(base64: string, mimeType?: string): Blob | null {
  try {
    const matches = base64.match(/^data:([^;]+);base64,(.+)$/)
    if (!matches) return null
    const mime = mimeType || matches[1]
    const bstr = atob(matches[2])
    let n = bstr.length
    const u8arr = new Uint8Array(n)
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n)
    }
    return new Blob([u8arr], { type: mime })
  } catch {
    return null
  }
}

export function buildAudioSrc(audioUrl?: string, audioBase64?: string, audioMimeType?: string): string | null {
  if (audioUrl) return audioUrl
  if (audioBase64) {
    if (audioBase64.startsWith('data:')) return audioBase64
    if (audioMimeType) return `data:${audioMimeType};base64,${audioBase64}`
    return `data:audio/webm;base64,${audioBase64}`
  }
  return null
}