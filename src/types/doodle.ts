export type BrushType = 'pencil' | 'marker' | 'soft' | 'eraser'

export interface BrushSettings {
  type: BrushType
  size: number
  color: string
  opacity: number
}

export interface Point {
  x: number
  y: number
}

export interface DrawingState {
  isDrawing: boolean
  lastPoint: Point | null
  currentPath: Point[]
}

export interface HistoryEntry {
  imageData: ImageData
  timestamp: number
}

export interface DoodleCanvasProps {
  width: number
  height: number
  brush: BrushSettings
  isDrawing: boolean
  setIsDrawing: (v: boolean) => void
  onCanvasReady?: (getImageData: () => string) => void
}

export interface TopBarProps {
  onBack: () => void
  onUndo: () => void
  onRedo: () => void
  onClear: () => void
  onSave: () => void
  canUndo: boolean
  canRedo: boolean
  canClear: boolean
}

export interface BrushToolbarProps {
  currentTool: BrushType
  onToolChange: (tool: BrushType) => void
  brushSize: number
  onBrushSizeChange: (size: number) => void
  brushOpacity: number
  onBrushOpacityChange: (opacity: number) => void
  brushColor: string
}

export interface ColorPaletteProps {
  color: string
  onColorChange: (color: string) => void
  moodColors?: { name: string; color: string }[]
}

export interface DreamMood {
  name: string
  color: string
  description: string
}

export const DEFAULT_BRUSH_SETTINGS: Record<BrushType, Omit<BrushSettings, 'type' | 'color'>> = {
  pencil: { size: 3, opacity: 1.0 },
  marker: { size: 12, opacity: 0.8 },
  soft: { size: 20, opacity: 0.4 },
  eraser: { size: 20, opacity: 1.0 }
}

export const DREAM_COLORS = [
  { name: '黑色', color: '#1a1a2e' },
  { name: '深蓝', color: '#16213e' },
  { name: '紫色', color: '#4a1c6b' },
  { name: '灰色', color: '#6b7280' },
  { name: '白色', color: '#f8f8f8' },
  { name: '暗红', color: '#7f1d1d' },
  { name: '墨绿', color: '#064e3b' },
  { name: '月黄', color: '#fef3c7' }
]

export const DREAM_MOODS: DreamMood[] = [
  { name: '夜晚', color: '#1a1a2e', description: '沉静的夜色' },
  { name: '森林', color: '#064e3b', description: '幽深的树林' },
  { name: '海边', color: '#0c4a6e', description: '广阔的大海' },
  { name: '迷雾', color: '#6b7280', description: '朦胧的雾气' },
  { name: '星空', color: '#312e81', description: '璀璨的星辰' },
  { name: '晨曦', color: '#fef3c7', description: '温柔的曙光' }
]

export const CANVAS_BACKGROUND = '#fefefe'