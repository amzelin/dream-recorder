import { DreamRecord } from '../types/dream'

const STORAGE_KEY = 'dream_archive_records'

function getStoredRecords(): DreamRecord[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    if (!data) return []
    return JSON.parse(data) as DreamRecord[]
  } catch (error) {
    console.error('Failed to parse dream records from localStorage:', error)
    return []
  }
}

function saveRecords(records: DreamRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
  } catch (error) {
    console.error('Failed to save dream records to localStorage:', error)
    throw new Error('存储空间不足，无法保存包含大量音频或图片的梦境记录。建议清理旧记录或迁移到云存储。')
  }
}

export function saveDreamRecord(record: DreamRecord): void {
  const records = getStoredRecords()
  const existingIndex = records.findIndex(r => r.id === record.id)
  
  if (existingIndex >= 0) {
    records[existingIndex] = { ...record, updatedAt: new Date().toISOString() }
  } else {
    records.unshift(record)
  }
  
  saveRecords(records)
}

export function getDreamRecords(): DreamRecord[] {
  return getStoredRecords()
}

export function getDreamRecordById(id: string): DreamRecord | null {
  const records = getStoredRecords()
  return records.find(r => r.id === id) || null
}

export function updateDreamRecord(id: string, patch: Partial<DreamRecord>): void {
  const records = getStoredRecords()
  const index = records.findIndex(r => r.id === id)
  
  if (index >= 0) {
    records[index] = {
      ...records[index],
      ...patch,
      updatedAt: new Date().toISOString()
    }
    saveRecords(records)
  }
}

export function deleteDreamRecord(id: string): void {
  const records = getStoredRecords()
  const filtered = records.filter(r => r.id !== id)
  saveRecords(filtered)
}

export function toggleFavorite(id: string): void {
  const records = getStoredRecords()
  const index = records.findIndex(r => r.id === id)
  
  if (index >= 0) {
    records[index].archive.isFavorite = !records[index].archive.isFavorite
    records[index].updatedAt = new Date().toISOString()
    saveRecords(records)
  }
}

export function searchDreamRecords(query: string): DreamRecord[] {
  const records = getStoredRecords()
  const lowerQuery = query.toLowerCase()
  
  return records.filter(record => {
    const searchableText = [
      record.title,
      record.rawInput.voiceText,
      record.rawInput.userNote,
      record.structure?.dreamText,
      record.structure?.summary,
      record.structure?.scene,
      record.structure?.symbols.join(' '),
      record.structure?.characters.join(' '),
      record.structure?.objects.join(' '),
      record.normalized?.normalizedDream
    ].filter(Boolean).join(' ').toLowerCase()
    
    return searchableText.includes(lowerQuery)
  })
}

export function filterDreamRecordsByMood(mood: string): DreamRecord[] {
  const records = getStoredRecords()
  return records.filter(record => 
    record.structure?.mood.some(m => m.includes(mood)) ||
    record.archive.moodTags.some(t => t.includes(mood))
  )
}

export function filterDreamRecordsByTag(tag: string): DreamRecord[] {
  const records = getStoredRecords()
  return records.filter(record =>
    record.archive.tags.some(t => t.includes(tag)) ||
    record.archive.symbolTags.some(t => t.includes(tag))
  )
}

export function isRecordAlreadySaved(rawInput: {
  voiceText?: string
  sketchImageUrl?: string
}): string | null {
  const records = getStoredRecords()
  
  for (const record of records) {
    if (rawInput.voiceText && record.rawInput.voiceText === rawInput.voiceText) {
      return record.id
    }
    if (rawInput.sketchImageUrl && record.rawInput.sketchImageUrl === rawInput.sketchImageUrl) {
      return record.id
    }
  }
  
  return null
}
