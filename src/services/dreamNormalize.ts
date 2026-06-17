import { DreamRecord } from '../types/dream'

const API_BASE = ''

export interface NormalizeResult {
  schemaVersion: string
  slug: string
  mode: string
  generatedAt: string
  model: string
  provider: string
  transport: string
  targetDensity: string
  rawDream: string
  rawCharCount: number
  normalizedDream: string
  normalizedCharCount: number
  sourceComplexity: string
  densityLevel: string
  sceneCountHint: string
  preservedCore: string[]
  addedDetails: string[]
  addedMajorBeats: string[]
  compressedOrOmittedDetails: string[]
  visualAnchors: string[]
  interactionSeeds: string[]
  capabilityHints: { capability: string; sourceAnchor: string; reason: string }[]
  rejectedCapabilities: { capability: string; reason: string }[]
  doNotInvent: string[]
  sourceFidelityRisk: string
  confidence: number
  durationMs: number
  mock?: boolean
  apiError?: boolean
}

function extractRawDream(record: DreamRecord): string | null {
  // Priority: structure.dreamText > rawInput.voiceText > rawInput.sketchAnalysisText > structure.summary
  if (record.structure?.dreamText) {
    return record.structure.dreamText
  }
  if (record.rawInput?.voiceText) {
    return record.rawInput.voiceText
  }
  if (record.rawInput?.sketchAnalysisText) {
    return record.rawInput.sketchAnalysisText
  }
  if (record.structure?.summary) {
    return record.structure.summary
  }
  return null
}

export async function normalizeDreamRecord(record: DreamRecord): Promise<NormalizeResult> {
  const rawDream = extractRawDream(record)

  if (!rawDream) {
    throw new Error('没有可用于规范化的梦境文本')
  }

  const response = await fetch(`${API_BASE}/api/normalize-dream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      rawDream,
      slug: record.id,
      mode: 'faithful',
      targetDensity: 'auto'
    })
  })

  if (!response.ok) {
    throw new Error(`梦境规范化失败：${response.status}`)
  }

  const result = await response.json()

  // Transform rejectedCapabilities to match DreamRecordNormalized format
  if (result.rejectedCapabilities) {
    result.rejectedCapabilities = result.rejectedCapabilities.map((r: { reason: string }) => ({
      capability: '',
      reason: r.reason
    }))
  }

  return result
}

export function isRecordNormalized(record: DreamRecord): boolean {
  return Boolean(record.normalized?.normalizedDream)
}

export function needsNormalization(record: DreamRecord): boolean {
  return !isRecordNormalized(record)
}

// 生成梦境标题
export async function generateDreamTitle(record: DreamRecord): Promise<string> {
  const structure = record.structure

  try {
    const response = await fetch(`${API_BASE}/api/generate-dream-title`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structure })
    })

    if (response.ok) {
      const data = await response.json()
      if (data.title) {
        return data.title
      }
    }
  } catch (e) {
    console.error('Generate title failed:', e)
  }

  // Fallback 本地生成
  return fallbackDreamTitleLocal(structure)
}

function fallbackDreamTitleLocal(structure?: DreamRecord['structure']): string {
  if (!structure) return '未命名梦境'

  // 尝试 scene
  if (structure.scene && structure.scene.length <= 10 && structure.scene !== '未明确提及') {
    return structure.scene
  }

  // 尝试 symbols 组合
  if (structure.symbols && structure.symbols.length > 0) {
    const symbols = structure.symbols.slice(0, 3)
    const combined = symbols.join('与')
    if (combined.length <= 10) {
      return combined
    }
    const two = symbols.slice(0, 2).join('与')
    if (two.length <= 10) {
      return two
    }
  }

  // 尝试 objects 组合
  if (structure.objects && structure.objects.length > 0) {
    const objects = structure.objects.slice(0, 2)
    const combined = objects.join('与')
    if (combined.length <= 10) {
      return combined
    }
  }

  // 尝试 locations + object
  if (structure.locations && structure.locations.length > 0 && structure.objects && structure.objects.length > 0) {
    const loc = structure.locations[0]
    const obj = structure.objects[0]
    const combined = loc + obj
    if (combined.length <= 10) {
      return combined
    }
  }

  // 尝试 characters + object
  if (structure.characters && structure.characters.length > 0 && structure.objects && structure.objects.length > 0) {
    const char = structure.characters[0]
    const obj = structure.objects[0]
    const combined = char + obj
    if (combined.length <= 10) {
      return combined
    }
  }

  return '未命名梦境'
}

// 确保记录有 displayTitle
export async function ensureDreamTitle(record: DreamRecord): Promise<DreamRecord> {
  if (record.displayTitle && record.displayTitle.length <= 10) {
    return record
  }

  const title = await generateDreamTitle(record)
  return { ...record, displayTitle: title, title }
}