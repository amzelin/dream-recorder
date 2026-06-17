import { DreamRecord } from '../types/dream'
import { Heart, MapPin, User, Package, Sparkles } from 'lucide-react'

interface DreamArchiveStatsProps {
  records: DreamRecord[]
}

export default function DreamArchiveStats({ records }: DreamArchiveStatsProps) {
  const totalRecords = records.length
  const favoriteCount = records.filter(r => r.archive.isFavorite).length

  // Count occurrences
  const moodCount: Record<string, number> = {}
  const sceneCount: Record<string, number> = {}
  const objectCount: Record<string, number> = {}
  const characterCount: Record<string, number> = {}
  const symbolCount: Record<string, number> = {}

  records.forEach(record => {
    record.structure?.mood.forEach(m => {
      moodCount[m] = (moodCount[m] || 0) + 1
    })
    if (record.structure?.scene && record.structure.scene !== '未明确提及') {
      sceneCount[record.structure.scene] = (sceneCount[record.structure.scene] || 0) + 1
    }
    record.structure?.objects.forEach(o => {
      objectCount[o] = (objectCount[o] || 0) + 1
    })
    record.structure?.characters.forEach(c => {
      characterCount[c] = (characterCount[c] || 0) + 1
    })
    record.structure?.symbols.forEach(s => {
      symbolCount[s] = (symbolCount[s] || 0) + 1
    })
  })

  const getTopItems = (countObj: Record<string, number>, limit: number = 5) => {
    return Object.entries(countObj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([item, count]) => ({ item, count }))
  }

  const topMoods = getTopItems(moodCount)
  const topScenes = getTopItems(sceneCount)
  const topObjects = getTopItems(objectCount)
  const topCharacters = getTopItems(characterCount)
  const topSymbols = getTopItems(symbolCount)

  return (
    <div className="px-4 pb-4">
      <div className="bg-white/5 rounded-2xl p-4 border border-white/10">
        <h3 className="text-indigo-400 font-medium text-sm mb-4 flex items-center gap-2">
          <Sparkles className="w-4 h-4" />
          梦境图谱
        </h3>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-white/5 rounded-xl p-3">
            <div className="text-2xl font-bold text-white">{totalRecords}</div>
            <div className="text-white/40 text-xs">梦境总数</div>
          </div>
          <div className="bg-white/5 rounded-xl p-3">
            <div className="text-2xl font-bold text-red-400 flex items-center gap-1">
              <Heart className="w-4 h-4 fill-current" />
              {favoriteCount}
            </div>
            <div className="text-white/40 text-xs">收藏数</div>
          </div>
        </div>

        {topMoods.length > 0 && (
          <div className="mb-3">
            <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> 常见情绪
            </div>
            <div className="flex flex-wrap gap-1">
              {topMoods.map(({ item, count }) => (
                <span key={item} className="px-2 py-0.5 bg-pink-500/20 rounded text-pink-300/80 text-xs">
                  {item} ({count})
                </span>
              ))}
            </div>
          </div>
        )}

        {topScenes.length > 0 && (
          <div className="mb-3">
            <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> 常见场景
            </div>
            <div className="flex flex-wrap gap-1">
              {topScenes.map(({ item, count }) => (
                <span key={item} className="px-2 py-0.5 bg-blue-500/20 rounded text-blue-300/80 text-xs">
                  {item} ({count})
                </span>
              ))}
            </div>
          </div>
        )}

        {topObjects.length > 0 && (
          <div className="mb-3">
            <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
              <Package className="w-3 h-3" /> 常见物体
            </div>
            <div className="flex flex-wrap gap-1">
              {topObjects.map(({ item, count }) => (
                <span key={item} className="px-2 py-0.5 bg-cyan-500/20 rounded text-cyan-300/80 text-xs">
                  {item} ({count})
                </span>
              ))}
            </div>
          </div>
        )}

        {topCharacters.length > 0 && (
          <div className="mb-3">
            <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
              <User className="w-3 h-3" /> 常见角色
            </div>
            <div className="flex flex-wrap gap-1">
              {topCharacters.map(({ item, count }) => (
                <span key={item} className="px-2 py-0.5 bg-purple-500/20 rounded text-purple-300/80 text-xs">
                  {item} ({count})
                </span>
              ))}
            </div>
          </div>
        )}

        {topSymbols.length > 0 && (
          <div>
            <div className="text-white/40 text-xs mb-2 flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> 常见象征
            </div>
            <div className="flex flex-wrap gap-1">
              {topSymbols.map(({ item, count }) => (
                <span key={item} className="px-2 py-0.5 bg-amber-500/20 rounded text-amber-300/80 text-xs">
                  {item} ({count})
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}