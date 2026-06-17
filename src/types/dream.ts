export interface DreamData {
  id: string
  inputType: 'voice' | 'sketch'
  rawText: string
  imageBase64?: string
  keywords: string
  dreamText: string
  scene: string
  characters: string[]
  objects: string[]
  events: string[]
  mood: string
  gameGenre: string
  gameElements: string[]
  createdAt: Date
}

export type InputType = 'voice' | 'sketch' | 'mixed'
export type RecordStatus = 'draft' | 'structured' | 'normalized' | 'game_generated'
export type Privacy = 'private' | 'shared'

export interface DreamRecordRawInput {
  voiceText?: string
  audioUrl?: string
  audioBase64?: string
  audioMimeType?: string
  sketchImageUrl?: string
  sketchImageBase64?: string
  sketchAnalysisText?: string
  keywords: string[]
  userNote?: string
}

export interface DreamRecordSensoryDetails {
  visual: string[]
  sound: string[]
  touch: string[]
  motion: string[]
}

export interface DreamRecordConfidence {
  scene: '高' | '中' | '低'
  characters: '高' | '中' | '低'
  events: '高' | '中' | '低'
  overall: '高' | '中' | '低'
}

export interface DreamRecordStructure {
  dreamText: string
  summary: string
  scene: string
  locations: string[]
  characters: string[]
  objects: string[]
  events: string[]
  mood: string[]
  sensoryDetails: DreamRecordSensoryDetails
  spatialRelations: string[]
  symbols: string[]
  uncertainties: string[]
  confidence: DreamRecordConfidence
}

export interface DreamRecordCapabilityHint {
  capability: string
  sourceAnchor: string
  reason: string
}

export interface DreamRecordRejectedCapability {
  capability: string
  reason: string
}

export interface DreamRecordNormalized {
  schemaVersion: string
  normalizedDream: string
  sourceComplexity: string
  densityLevel: string
  sceneCountHint: string
  preservedCore: string[]
  addedDetails: string[]
  visualAnchors: string[]
  interactionSeeds: string[]
  capabilityHints: DreamRecordCapabilityHint[]
  rejectedCapabilities: DreamRecordRejectedCapability[]
  doNotInvent: string[]
  sourceFidelityRisk: string
  confidence: number
}

export interface DreamRecordArchive {
  tags: string[]
  moodTags: string[]
  sceneTags: string[]
  symbolTags: string[]
  isFavorite: boolean
  privacy: Privacy
  collection?: string
}

export interface DreamRecord {
  id: string
  title: string
  displayTitle?: string
  createdAt: string
  updatedAt: string
  inputType: InputType
  status: RecordStatus
  rawInput: DreamRecordRawInput
  structure?: DreamRecordStructure
  normalized?: DreamRecordNormalized
  archive: DreamRecordArchive
}