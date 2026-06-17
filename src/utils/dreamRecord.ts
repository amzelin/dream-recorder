import { 
  DreamRecord, 
  InputType, 
  RecordStatus,
  DreamRecordRawInput,
  DreamRecordStructure,
  DreamRecordNormalized
} from '../types/dream'

interface StructureResult {
  dreamText?: string
  summary?: string
  scene?: string
  locations?: string[]
  characters?: string[]
  objects?: string[]
  events?: string[]
  mood?: string[]
  sensoryDetails?: {
    visual?: string[]
    sound?: string[]
    touch?: string[]
    motion?: string[]
  }
  spatialRelations?: string[]
  symbols?: string[]
  uncertainties?: string[]
  confidence?: {
    scene?: string
    characters?: string
    events?: string
    overall?: string
  }
}

interface NormalizedResult {
  schemaVersion?: string
  normalizedDream?: string
  sourceComplexity?: string
  densityLevel?: string
  sceneCountHint?: string
  preservedCore?: string[]
  addedDetails?: string[]
  visualAnchors?: string[]
  interactionSeeds?: string[]
  capabilityHints?: { capability: string; sourceAnchor: string; reason: string }[]
  rejectedCapabilities?: { capability: string; reason: string }[]
  doNotInvent?: string[]
  sourceFidelityRisk?: string
  confidence?: number
}

export function createDreamRecordFromResult(params: {
  inputType: InputType
  rawInput: DreamRecordRawInput
  structureResult?: StructureResult
  normalizedResult?: NormalizedResult
}): DreamRecord {
  const { inputType, rawInput, structureResult, normalizedResult } = params
  
  const now = new Date().toISOString()
  
  // Generate title
  let title = '未命名梦境'
  if (structureResult?.summary) {
    title = structureResult.summary.length > 15 
      ? structureResult.summary.substring(0, 15) + '...'
      : structureResult.summary
  } else if (structureResult?.scene && structureResult.scene !== '未明确提及') {
    title = structureResult.scene.length > 15
      ? structureResult.scene.substring(0, 15) + '...'
      : structureResult.scene
  }
  
  // Generate status
  let status: RecordStatus = 'draft'
  if (normalizedResult?.normalizedDream) {
    status = 'normalized'
  } else if (structureResult?.dreamText) {
    status = 'structured'
  }
  
  // Generate tags from structure
  let tags: string[] = []
  let moodTags: string[] = []
  let sceneTags: string[] = []
  let symbolTags: string[] = []
  
  if (structureResult) {
    const allTagSources = [
      ...(structureResult.objects || []),
      ...(structureResult.characters || []),
      ...(structureResult.symbols || [])
    ].slice(0, 8)
    tags = [...new Set(allTagSources.filter(Boolean))]
    
    moodTags = [...new Set((structureResult.mood || []).filter(Boolean))]
    
    const sceneOrLocations = (structureResult.locations || []).concat(structureResult.scene ? [structureResult.scene] : [])
    sceneTags = [...new Set(sceneOrLocations.filter(v => v !== '未明确提及'))]
    
    symbolTags = [...new Set((structureResult.symbols || []).filter(Boolean))]
  }
  
  // Build structure object
  let structure: DreamRecordStructure | undefined
  if (structureResult) {
    structure = {
      dreamText: structureResult.dreamText || '未明确提及',
      summary: structureResult.summary || '',
      scene: structureResult.scene || '未明确提及',
      locations: structureResult.locations || [],
      characters: structureResult.characters || [],
      objects: structureResult.objects || [],
      events: structureResult.events || [],
      mood: structureResult.mood || [],
      sensoryDetails: {
        visual: structureResult.sensoryDetails?.visual || [],
        sound: structureResult.sensoryDetails?.sound || [],
        touch: structureResult.sensoryDetails?.touch || [],
        motion: structureResult.sensoryDetails?.motion || []
      },
      spatialRelations: structureResult.spatialRelations || [],
      symbols: structureResult.symbols || [],
      uncertainties: structureResult.uncertainties || [],
      confidence: {
        scene: (structureResult.confidence?.scene as '高' | '中' | '低') || '中',
        characters: (structureResult.confidence?.characters as '高' | '中' | '低') || '中',
        events: (structureResult.confidence?.events as '高' | '中' | '低') || '中',
        overall: (structureResult.confidence?.overall as '高' | '中' | '低') || '中'
      }
    }
  }
  
  // Build normalized object
  let normalized: DreamRecordNormalized | undefined
  if (normalizedResult) {
    normalized = {
      schemaVersion: normalizedResult.schemaVersion || 'dream-brief-v1',
      normalizedDream: normalizedResult.normalizedDream || '',
      sourceComplexity: normalizedResult.sourceComplexity || 'medium',
      densityLevel: normalizedResult.densityLevel || 'medium-balanced',
      sceneCountHint: normalizedResult.sceneCountHint || 'flexible',
      preservedCore: normalizedResult.preservedCore || [],
      addedDetails: normalizedResult.addedDetails || [],
      visualAnchors: normalizedResult.visualAnchors || [],
      interactionSeeds: normalizedResult.interactionSeeds || [],
      capabilityHints: normalizedResult.capabilityHints || [],
      rejectedCapabilities: normalizedResult.rejectedCapabilities || [],
      doNotInvent: normalizedResult.doNotInvent || [],
      sourceFidelityRisk: normalizedResult.sourceFidelityRisk || 'low',
      confidence: normalizedResult.confidence ?? 0.5
    }
  }
  
  return {
    id: crypto.randomUUID(),
    title,
    createdAt: now,
    updatedAt: now,
    inputType,
    status,
    rawInput,
    structure,
    normalized,
    archive: {
      tags,
      moodTags,
      sceneTags,
      symbolTags,
      isFavorite: false,
      privacy: 'private'
    }
  }
}
