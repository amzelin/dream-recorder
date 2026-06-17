import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Search,
  Heart,
  Trash2,
  Mic,
  Pencil,
  Sparkles,
  BookOpen,
  Loader2,
  SparklesIcon
} from 'lucide-react'
import {
  getDreamRecords,
  searchDreamRecords,
  filterDreamRecordsByMood,
  toggleFavorite,
  deleteDreamRecord,
  updateDreamRecord
} from '../services/dreamArchive'
import { normalizeDreamRecord, isRecordNormalized, ensureDreamTitle } from '../services/dreamNormalize'
import { DreamRecord } from '../types/dream'
import DreamArchiveStats from './DreamArchiveStats'

const MOOD_OPTIONS = ['平静', '自由', '梦幻', '神秘', '紧张', '孤独', '温暖', '混乱', '压抑']

export default function DreamArchivePage() {
  const navigate = useNavigate()
  const [records, setRecords] = useState<DreamRecord[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedMood, setSelectedMood] = useState<string | null>(null)
  const [showStats, setShowStats] = useState(false)
  const [normalizingId, setNormalizingId] = useState<string | null>(null)

  const loadRecords = useCallback(async () => {
    let loadedRecords: DreamRecord[]
    if (searchQuery) {
      loadedRecords = searchDreamRecords(searchQuery)
    } else if (selectedMood) {
      loadedRecords = filterDreamRecordsByMood(selectedMood)
    } else {
      loadedRecords = getDreamRecords()
    }

    // 兼容旧数据：确保所有记录都有 displayTitle
    const recordsWithTitle = await Promise.all(
      loadedRecords.map(async (record) => {
        if (!record.displayTitle || record.displayTitle.length > 10) {
          const updated = await ensureDreamTitle(record)
          if (updated.displayTitle !== record.displayTitle) {
            updateDreamRecord(record.id, { displayTitle: updated.displayTitle, title: updated.displayTitle })
            return updated
          }
        }
        return record
      })
    )

    setRecords(recordsWithTitle)
  }, [searchQuery, selectedMood])

  useEffect(() => {
    loadRecords()
  }, [loadRecords])

  const handleToggleFavorite = (id: string) => {
    toggleFavorite(id)
    loadRecords()
  }

  const handleDelete = (id: string) => {
    if (confirm('确定要删除这条梦境记录吗？')) {
      deleteDreamRecord(id)
      loadRecords()
    }
  }

  const handleNormalize = async (record: DreamRecord, e: React.MouseEvent) => {
    e.stopPropagation()

    if (normalizingId) return

    try {
      setNormalizingId(record.id)
      const normalized = await normalizeDreamRecord(record)

      updateDreamRecord(record.id, {
        normalized,
        status: 'normalized',
        updatedAt: new Date().toISOString()
      })

      loadRecords()
    } catch (error) {
      console.error('Normalize error:', error)
      alert(`规范化失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setNormalizingId(null)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getInputTypeIcon = (type: string) => {
    switch (type) {
      case 'voice': return <Mic className="w-4 h-4" />
      case 'sketch': return <Pencil className="w-4 h-4" />
      default: return <Sparkles className="w-4 h-4" />
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <span className="px-2 py-0.5 bg-gray-500/30 rounded text-xs text-gray-300">草稿</span>
      case 'structured':
        return <span className="px-2 py-0.5 bg-blue-500/30 rounded text-xs text-blue-300">已结构化</span>
      case 'normalized':
        return <span className="px-2 py-0.5 bg-green-500/30 rounded text-xs text-green-300">已规范化</span>
      case 'game_generated':
        return <span className="px-2 py-0.5 bg-purple-500/30 rounded text-xs text-purple-300">已生成游戏</span>
      default:
        return null
    }
  }

  const getMoodGradient = (mood: string[] | undefined): string => {
    if (!mood || mood.length === 0) return 'from-indigo-900/50 to-purple-900/50'
    const firstMood = mood[0]
    switch (firstMood) {
      case '平静': return 'from-blue-900/50 to-cyan-900/50'
      case '自由': return 'from-purple-900/50 to-pink-900/50'
      case '梦幻': return 'from-indigo-900/50 to-purple-900/50'
      case '神秘': return 'from-gray-900/50 to-slate-900/50'
      case '紧张': return 'from-red-900/50 to-orange-900/50'
      case '温暖': return 'from-yellow-900/50 to-amber-900/50'
      default: return 'from-indigo-900/50 to-purple-900/50'
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-slate-900">
      {/* Header */}
      <div className="sticky top-0 bg-indigo-950/90 backdrop-blur-sm border-b border-white/10 z-10">
        <div className="px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate('/')}
            className="p-2 rounded-xl hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-white/80" />
          </button>
          <div className="flex-1">
            <h1 className="text-lg font-bold text-white">梦境档案库</h1>
            <p className="text-xs text-indigo-300/60">保存每一次梦境记录，慢慢形成属于你的梦境图谱</p>
          </div>
          <button
            onClick={() => setShowStats(!showStats)}
            className={`p-2 rounded-xl transition-colors ${showStats ? 'bg-indigo-500 text-white' : 'hover:bg-white/10 text-white/60'}`}
          >
            <BookOpen className="w-5 h-5" />
          </button>
        </div>

        {/* Search and Filter */}
        <div className="px-4 pb-3 space-y-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索梦境..."
              className="w-full bg-white/10 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-white/40 text-sm focus:outline-none focus:border-indigo-500/50"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => { setSelectedMood(null); setSearchQuery('') }}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                !selectedMood ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60 hover:bg-white/20'
              }`}
            >
              全部
            </button>
            {MOOD_OPTIONS.map(mood => (
              <button
                key={mood}
                onClick={() => { setSelectedMood(mood); setSearchQuery('') }}
                className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors ${
                  selectedMood === mood ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/60 hover:bg-white/20'
                }`}
              >
                {mood}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stats Panel */}
      {showStats && <DreamArchiveStats records={records} />}

      {/* Records List */}
      <div className="px-4 py-4 space-y-3">
        {records.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white/5 flex items-center justify-center">
              <BookOpen className="w-8 h-8 text-white/30" />
            </div>
            <p className="text-white/60 text-sm">还没有保存的梦境</p>
            <p className="text-white/40 text-xs mt-1">完成一次记录后，可以把它加入梦境档案库</p>
          </div>
        ) : (
          records.map(record => (
            <div
              key={record.id}
              onClick={() => navigate(`/archive/${record.id}`)}
              className={`bg-gradient-to-br ${getMoodGradient(record.structure?.mood)} rounded-2xl p-4 border border-white/10 cursor-pointer hover:border-white/20 transition-all`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  {getInputTypeIcon(record.inputType)}
                  <span className="text-white/60 text-xs">{formatDate(record.createdAt)}</span>
                  {getStatusBadge(record.status)}
                </div>
                <button
                  onClick={(e) => { e.stopPropagation(); handleToggleFavorite(record.id) }}
                  className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                >
                  <Heart className={`w-4 h-4 ${record.archive.isFavorite ? 'fill-red-500 text-red-500' : 'text-white/40'}`} />
                </button>
              </div>

              <h3 className="text-white font-bold text-base mb-2 line-clamp-1">{record.displayTitle || record.title}</h3>

              <p className="text-white/60 text-sm line-clamp-2 mb-3">
                {record.structure?.dreamText || record.rawInput.voiceText || '无描述'}
              </p>

              {record.structure?.scene && record.structure.scene !== '未明确提及' && (
                <div className="text-xs text-indigo-300/60 mb-2">
                  场景：{record.structure.scene}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {record.structure?.mood.slice(0, 3).map((m, i) => (
                  <span key={i} className="px-2 py-0.5 bg-white/10 rounded text-white/60 text-xs">
                    {m}
                  </span>
                ))}
                {record.archive.tags.slice(0, 3).map((tag, i) => (
                  <span key={i} className="px-2 py-0.5 bg-indigo-500/20 rounded text-indigo-300/80 text-xs">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-3 pt-3 border-t border-white/5 flex justify-end gap-2">
                {!isRecordNormalized(record) && (
                  <button
                    onClick={(e) => handleNormalize(record, e)}
                    disabled={normalizingId === record.id}
                    className="p-1.5 rounded-lg hover:bg-indigo-500/20 transition-colors text-indigo-400/80 hover:text-indigo-400 disabled:opacity-50"
                    title="规范化梦境"
                  >
                    {normalizingId === record.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <SparklesIcon className="w-4 h-4" />
                    )}
                  </button>
                )}
                <button
                  onClick={(e) => { e.stopPropagation(); handleDelete(record.id) }}
                  className="p-1.5 rounded-lg hover:bg-red-500/20 transition-colors text-red-400/60 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}