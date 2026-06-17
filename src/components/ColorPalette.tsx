import { useState } from 'react'
import { DREAM_COLORS, DREAM_MOODS } from '../types/doodle'

interface ColorPaletteProps {
  color: string
  onColorChange: (color: string) => void
}

export default function ColorPalette({ color, onColorChange }: ColorPaletteProps) {
  const [customColor, setCustomColor] = useState(color)

  const handleCustomColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCustomColor(e.target.value)
    onColorChange(e.target.value)
  }

  const handleApplyCustomColor = () => {
    onColorChange(customColor)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2">
        {DREAM_COLORS.map((c) => (
          <button
            key={c.color}
            onClick={() => onColorChange(c.color)}
            className={`
              w-10 h-10 rounded-full transition-all hover:scale-110
              ${color === c.color ? 'ring-2 ring-offset-2 ring-indigo-500' : ''}
            `}
            style={{ backgroundColor: c.color }}
            title={c.name}
          />
        ))}
      </div>

      <div className="pt-3 border-t border-gray-100">
        <p className="text-xs text-gray-400 mb-2">梦境氛围</p>
        <div className="flex flex-wrap gap-2">
          {DREAM_MOODS.map((mood) => (
            <button
              key={mood.name}
              onClick={() => onColorChange(mood.color)}
              className={`
                px-3 py-1.5 rounded-full text-xs font-medium transition-all
                ${color === mood.color
                  ? 'bg-indigo-100 text-indigo-700 border border-indigo-300'
                  : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100'
                }
              `}
            >
              {mood.name}
            </button>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-gray-100">
        <p className="text-xs text-gray-400 mb-2">自定义颜色</p>
        <div className="flex gap-2">
          <input
            type="color"
            value={customColor}
            onChange={handleCustomColorChange}
            className="w-10 h-10 rounded-lg cursor-pointer border-0"
          />
          <input
            type="text"
            value={customColor}
            onChange={(e) => setCustomColor(e.target.value)}
            onBlur={handleApplyCustomColor}
            onKeyDown={(e) => e.key === 'Enter' && handleApplyCustomColor()}
            className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-500 font-mono"
            placeholder="#000000"
          />
        </div>
      </div>
    </div>
  )
}