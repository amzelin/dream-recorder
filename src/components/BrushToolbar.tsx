import { useState } from 'react'
import { Pencil, Highlighter, Eraser, Sparkles } from 'lucide-react'
import { BrushType } from '../types/doodle'
import ColorPalette from './ColorPalette'

interface BrushToolbarProps {
  currentTool: BrushType
  onToolChange: (tool: BrushType) => void
  brushSize: number
  onBrushSizeChange: (size: number) => void
  brushOpacity: number
  onBrushOpacityChange: (opacity: number) => void
  brushColor: string
  onColorChange: (color: string) => void
  showColorPicker: boolean
  onToggleColorPicker: () => void
}

const BRUSH_ICONS: Record<BrushType, React.ReactNode> = {
  pencil: <Pencil className="w-4 h-4" />,
  marker: <Highlighter className="w-4 h-4" />,
  soft: <Sparkles className="w-4 h-4" />,
  eraser: <Eraser className="w-4 h-4" />
}

const BRUSH_LABELS: Record<BrushType, string> = {
  pencil: '铅笔',
  marker: '马克笔',
  soft: '柔和笔',
  eraser: '橡皮擦'
}

export default function BrushToolbar({
  currentTool,
  onToolChange,
  brushSize,
  onBrushSizeChange,
  brushOpacity,
  onBrushOpacityChange,
  brushColor,
  onColorChange,
  showColorPicker,
  onToggleColorPicker
}: BrushToolbarProps) {
  const [showSettings, setShowSettings] = useState(false)

  const brushTypes: BrushType[] = ['pencil', 'marker', 'soft', 'eraser']

  const handleBrushSizeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onBrushSizeChange(Number(e.target.value))
  }

  const previewSize = Math.max(4, Math.min(brushSize, 40))

  return (
    <div className="bg-white/90 backdrop-blur-sm border-t border-gray-100 rounded-b-2xl px-4 py-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          {brushTypes.map((type) => {
            const isSelected = currentTool === type

            return (
              <button
                key={type}
                onClick={() => onToolChange(type)}
                className={`
                  flex flex-col items-center gap-1 px-3 py-2 rounded-xl transition-all
                  ${isSelected
                    ? 'bg-indigo-500 text-white shadow-md'
                    : 'text-gray-500 hover:bg-gray-100'
                  }
                `}
                title={BRUSH_LABELS[type]}
              >
                {BRUSH_ICONS[type]}
                <span className="text-xs hidden sm:inline">{BRUSH_LABELS[type]}</span>
              </button>
            )
          })}
        </div>

        <button
          onClick={onToggleColorPicker}
          className={`
            relative w-10 h-10 rounded-full border-2 transition-all hover:scale-105
            ${showColorPicker ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-gray-200'}
          `}
          style={{ backgroundColor: brushColor }}
        >
          {!isNaN(parseInt(brushColor)) && brushColor === '#ffffff' && (
            <span className="absolute inset-0 rounded-full border border-gray-300" />
          )}
        </button>

        <button
          onClick={() => setShowSettings(!showSettings)}
          className={`
            px-3 py-2 rounded-xl text-sm font-medium transition-all
            ${showSettings ? 'bg-gray-100 text-gray-700' : 'text-gray-500 hover:bg-gray-50'}
          `}
        >
          大小: {brushSize}
        </button>
      </div>

      {showColorPicker && (
        <div className="mt-3 pt-3 border-t border-gray-100">
          <ColorPalette color={brushColor} onColorChange={onColorChange} />
        </div>
      )}

      {showSettings && (
        <div className="mt-3 pt-3 border-t border-gray-100 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">笔刷大小</span>
              <span className="text-gray-400 font-mono">{brushSize}px</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1"
                max="40"
                value={brushSize}
                onChange={handleBrushSizeChange}
                className="flex-1 h-2 bg-gray-200 rounded-full appearance-none cursor-pointer accent-indigo-500"
              />
              <div
                className="rounded-full bg-current"
                style={{
                  width: previewSize,
                  height: previewSize,
                  backgroundColor: currentTool === 'eraser' ? '#e5e5e5' : brushColor,
                  opacity: brushOpacity
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-600">透明度</span>
              <span className="text-gray-400 font-mono">{Math.round(brushOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={brushOpacity * 100}
              onChange={(e) => onBrushOpacityChange(Number(e.target.value) / 100)}
              className="w-full h-2 bg-gray-200 rounded-full appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
        </div>
      )}
    </div>
  )
}