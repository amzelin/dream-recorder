import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Heart, Trash2, Copy, Mic, Pencil, Sparkles, FileText, Image, X, Loader2 } from 'lucide-react'
import { getDreamRecordById, toggleFavorite, deleteDreamRecord, updateDreamRecord } from '../services/dreamArchive'
import { normalizeDreamRecord, isRecordNormalized, ensureDreamTitle } from '../services/dreamNormalize'
import { DreamRecord } from '../types/dream'
import { buildAudioSrc } from '../utils/blobUtils'

export default function DreamDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [record, setRecord] = useState<DreamRecord | null>(null)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [isNormalizing, setIsNormalizing] = useState(false)

  useEffect(() => {
    if (id) {
      const data = getDreamRecordById(id)
      if (data) {
        // 确保有 displayTitle
        ensureDreamTitle(data).then(updated => {
          if (updated.displayTitle !== data.displayTitle) {
            updateDreamRecord(data.id, { displayTitle: updated.displayTitle, title: updated.displayTitle })
          }
          setRecord(updated)
        })
      } else {
        setRecord(data)
      }
    }
  }, [id])

  if (!record) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-slate-900 flex items-center justify-center">
        <p className="text-white/60">加载中...</p>
      </div>
    )
  }

  const handleToggleFavorite = () => {
    if (id) {
      toggleFavorite(id)
      const updated = getDreamRecordById(id)
      setRecord(updated)
    }
  }

  const handleDelete = () => {
    if (id && confirm('确定要删除这条梦境记录吗？')) {
      deleteDreamRecord(id)
      navigate('/archive')
    }
  }

  const handleCopyNormalized = () => {
    if (record?.normalized?.normalizedDream) {
      navigator.clipboard.writeText(record.normalized.normalizedDream)
      alert('已复制到剪贴板')
    }
  }

  const handleNormalize = async () => {
    if (!record || isNormalizing) return

    try {
      setIsNormalizing(true)
      const normalized = await normalizeDreamRecord(record)

      const updatedRecord = {
        ...record,
        normalized,
        status: 'normalized' as const,
        updatedAt: new Date().toISOString()
      }
      updateDreamRecord(record.id, updatedRecord)
      setRecord(updatedRecord)
      alert('梦境已规范化')
    } catch (error) {
      console.error('Normalize error:', error)
      alert(`规范化失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setIsNormalizing(false)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getInputTypeLabel = (type: string) => {
    switch (type) {
      case 'voice': return '语音记录'
      case 'sketch': return '图绘记录'
      case 'mixed': return '语音 + 图绘记录'
      case 'text': return '文字记录'
      default: return '未知方式'
    }
  }

  const getInputTypeIcon = (type: string) => {
    switch (type) {
      case 'voice': return <Mic className="w-5 h-5 text-white/60" />
      case 'sketch': return <Pencil className="w-5 h-5 text-white/60" />
      default: return <Sparkles className="w-5 h-5 text-white/60" />
    }
  }

  const getSketchImageSrc = (): string | null => {
    if (record.rawInput.sketchImageUrl) return record.rawInput.sketchImageUrl
    if (record.rawInput.sketchImageBase64) {
      if (record.rawInput.sketchImageBase64.startsWith('data:')) return record.rawInput.sketchImageBase64
      return `data:image/png;base64,${record.rawInput.sketchImageBase64}`
    }
    return null
  }

  const sketchImageSrc = getSketchImageSrc()

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-slate-900">
      {/* Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-4xl max-h-full">
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 right-0 p-2 text-white/80 hover:text-white"
            >
              <X className="w-6 h-6" />
            </button>
            <img
              src={previewImage}
              alt="原始涂鸦预览"
              className="max-w-full max-h-[80vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="sticky top-0 bg-indigo-950/90 backdrop-blur-sm border-b border-white/10 z-10">
        <div className="px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate('/archive')}
            className="p-2 rounded-xl hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-white/80" />
          </button>
          <h1 className="text-lg font-bold text-white flex-1">{record.displayTitle || record.title}</h1>
          {!isRecordNormalized(record) && (
            <button
              onClick={handleNormalize}
              disabled={isNormalizing}
              className="p-2 rounded-xl hover:bg-indigo-500/20 transition-colors text-indigo-400/80 disabled:opacity-50"
              title="规范化梦境"
            >
              {isNormalizing ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </button>
          )}
          <button
            onClick={handleToggleFavorite}
            className="p-2 rounded-xl hover:bg-white/10 transition-colors"
          >
            <Heart className={`w-5 h-5 ${record.archive.isFavorite ? 'fill-red-500 text-red-500' : 'text-white/60'}`} />
          </button>
          <button
            onClick={handleDelete}
            className="p-2 rounded-xl hover:bg-red-500/20 transition-colors text-red-400/60"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="px-4 py-6 space-y-6">
        {/* 第一块：记录信息 */}
        <section className="bg-white/5 rounded-2xl p-5 border border-white/10">
          <h2 className="text-indigo-400 font-medium text-sm mb-4 flex items-center gap-2">
            <FileText className="w-4 h-4" />
            记录信息
          </h2>
          <div className="space-y-2">
            <div className="flex items-start gap-3">
              <span className="text-white/40 text-sm w-20 flex-shrink-0">梦境标题</span>
              <span className="text-white/90 text-sm">{record.displayTitle || record.title}</span>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-white/40 text-sm w-20 flex-shrink-0">记录方式</span>
              <span className="text-white/90 text-sm flex items-center gap-2">
                {getInputTypeIcon(record.inputType)}
                {getInputTypeLabel(record.inputType)}
              </span>
            </div>
            <div className="flex items-start gap-3">
              <span className="text-white/40 text-sm w-20 flex-shrink-0">记录时间</span>
              <span className="text-white/90 text-sm">{formatDate(record.createdAt)}</span>
            </div>
          </div>
        </section>

        {/* 第二块：原始记录内容 */}
        <section className="bg-white/5 rounded-2xl p-5 border border-white/10">
          <h2 className="text-indigo-400 font-medium text-sm mb-4 flex items-center gap-2">
            <Image className="w-4 h-4" />
            原始记录内容
          </h2>

          {/* 语音记录 */}
          {(record.inputType === 'voice' || record.inputType === 'mixed') && (
            <div className="mb-6 last:mb-0">
              {/* 原始语音 */}
              {(() => {
                const audioSrc = buildAudioSrc(record.rawInput.audioUrl, record.rawInput.audioBase64, record.rawInput.audioMimeType)
                console.log('[DreamDetailPage] Audio playback check:', {
                  recordId: record.id,
                  inputType: record.inputType,
                  rawInputExists: !!record.rawInput,
                  audioUrl: record.rawInput?.audioUrl ? 'exists' : 'missing',
                  audioBase64: record.rawInput?.audioBase64 ? `exists (${record.rawInput.audioBase64.length} chars)` : 'missing',
                  audioMimeType: record.rawInput?.audioMimeType,
                  audioSrcGenerated: !!audioSrc,
                  audioSrcPreview: audioSrc?.substring(0, 30),
                })
                return (
                  <div className="mb-4">
                    <span className="text-white/40 text-xs mb-2 block">原始语音</span>
                    {audioSrc ? (
                      <audio controls src={audioSrc} className="w-full max-w-md" preload="metadata" />
                    ) : (
                      <p className="text-white/40 text-xs italic">暂无原始音频，仅保留语音识别文本</p>
                    )}
                  </div>
                )
              })()}

              {/* 语音识别原始结果 */}
              <div className="mb-4">
                <span className="text-white/40 text-xs mb-2 block">语音识别原始结果</span>
               <p className="text-white/80 leading-relaxed">
                  {record.rawInput.voiceText || '暂无语音识别文字结果'}
                </p>
              </div>

              {/* 关键词 */}
              {record.rawInput.keywords && record.rawInput.keywords.length > 0 && (
                <div className="mb-4">
                  <span className="text-white/40 text-xs mb-2 block">关键词</span>
                  <div className="flex flex-wrap gap-2">
                    {record.rawInput.keywords.map((kw, i) => (
                      <span key={i} className="px-2 py-1 bg-indigo-500/20 rounded text-indigo-300/80 text-xs">{kw}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* 用户补充说明 */}
              {record.rawInput.userNote && (
                <div className="mb-4">
                  <span className="text-white/40 text-xs mb-2 block">用户补充说明</span>
                  <p className="text-white/70 text-sm">{record.rawInput.userNote}</p>
                </div>
              )}
            </div>
          )}

          {/* 图绘记录 */}
          {(record.inputType === 'sketch' || record.inputType === 'mixed') && (
            <div className="last:mb-0">
              {/* 原始图绘 */}
              <div className="mb-4">
                <span className="text-white/40 text-xs mb-2 block">原始图绘</span>
                {sketchImageSrc ? (
                  <div
                    className="border border-white/10 rounded-xl overflow-hidden inline-block max-w-full cursor-pointer hover:border-white/20 transition-colors"
                    onClick={() => setPreviewImage(sketchImageSrc)}
                  >
                    <img
                      src={sketchImageSrc}
                      alt="原始涂鸦"
                      className="max-w-full w-auto max-h-64 object-contain"
                    />
                  </div>
                ) : (
                  <p className="text-white/40 text-xs italic">暂无原始图绘，仅保留图绘识别文本</p>
                )}
              </div>

              {/* 图绘识别原始结果 */}
              <div className="mb-4">
                <span className="text-white/40 text-xs mb-2 block">图绘识别原始结果</span>
                <p className="text-white/80 leading-relaxed">
                  {record.rawInput.sketchAnalysisText || '暂无图绘识别文字结果'}
                </p>
              </div>

              {/* 关键词（如果是纯图绘，没有显示过） */}
              {record.inputType === 'sketch' && record.rawInput.keywords && record.rawInput.keywords.length > 0 && (
                <div className="mb-4">
                  <span className="text-white/40 text-xs mb-2 block">关键词</span>
                  <div className="flex flex-wrap gap-2">
                    {record.rawInput.keywords.map((kw, i) => (
                      <span key={i} className="px-2 py-1 bg-indigo-500/20 rounded text-indigo-300/80 text-xs">{kw}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* 用户补充说明（如果是纯图绘，没有显示过） */}
              {record.inputType === 'sketch' && record.rawInput.userNote && (
                <div>
                  <span className="text-white/40 text-xs mb-2 block">用户补充说明</span>
                  <p className="text-white/70 text-sm">{record.rawInput.userNote}</p>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 第三块：梦境结构化分析 */}
        {record.structure && (
          <section className="bg-white/5 rounded-2xl p-5 border border-white/10 space-y-4">
            <h2 className="text-indigo-400 font-medium text-sm">梦境结构化分析</h2>

            <div>
              <span className="text-white/40 text-xs">完整描述</span>
              <p className="text-white/80 leading-relaxed mt-1">{record.structure.dreamText}</p>
            </div>

            {record.structure.scene && record.structure.scene !== '未明确提及' && (
              <div>
                <span className="text-white/40 text-xs">场景</span>
                <p className="text-white/80 mt-1">{record.structure.scene}</p>
              </div>
            )}

            {record.structure.locations && record.structure.locations.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">地点</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.locations.map((loc, i) => (
                    <span key={i} className="px-2 py-1 bg-blue-500/20 rounded text-blue-300/80 text-sm">{loc}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.characters && record.structure.characters.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">角色</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.characters.map((char, i) => (
                    <span key={i} className="px-2 py-1 bg-purple-500/20 rounded text-purple-300/80 text-sm">{char}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.objects && record.structure.objects.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">物体</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.objects.map((obj, i) => (
                    <span key={i} className="px-2 py-1 bg-cyan-500/20 rounded text-cyan-300/80 text-sm">{obj}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.events && record.structure.events.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">事件</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.events.map((evt, i) => (
                    <span key={i} className="px-2 py-1 bg-orange-500/20 rounded text-orange-300/80 text-sm">{evt}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.mood && record.structure.mood.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">情绪</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.mood.map((m, i) => (
                    <span key={i} className="px-2 py-1 bg-pink-500/20 rounded text-pink-300/80 text-sm">{m}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.sensoryDetails && (
              <div>
                <span className="text-white/40 text-xs">感官细节</span>
                <div className="mt-2 space-y-2">
                  {record.structure.sensoryDetails.visual && record.structure.sensoryDetails.visual.length > 0 && (
                    <div className="flex items-start gap-2">
                      <span className="text-purple-300/60 text-xs w-12">视觉</span>
                      <div className="flex flex-wrap gap-1">
                        {record.structure.sensoryDetails.visual.map((v, i) => (
                          <span key={i} className="px-2 py-0.5 bg-purple-500/10 rounded text-purple-300/60 text-xs">{v}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {record.structure.sensoryDetails.sound && record.structure.sensoryDetails.sound.length > 0 && (
                    <div className="flex items-start gap-2">
                      <span className="text-purple-300/60 text-xs w-12">听觉</span>
                      <div className="flex flex-wrap gap-1">
                        {record.structure.sensoryDetails.sound.map((s, i) => (
                          <span key={i} className="px-2 py-0.5 bg-purple-500/10 rounded text-purple-300/60 text-xs">{s}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {record.structure.sensoryDetails.touch && record.structure.sensoryDetails.touch.length > 0 && (
                    <div className="flex items-start gap-2">
                      <span className="text-purple-300/60 text-xs w-12">触觉</span>
                      <div className="flex flex-wrap gap-1">
                        {record.structure.sensoryDetails.touch.map((t, i) => (
                          <span key={i} className="px-2 py-0.5 bg-purple-500/10 rounded text-purple-300/60 text-xs">{t}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {record.structure.sensoryDetails.motion && record.structure.sensoryDetails.motion.length > 0 && (
                    <div className="flex items-start gap-2">
                      <span className="text-purple-300/60 text-xs w-12">运动</span>
                      <div className="flex flex-wrap gap-1">
                        {record.structure.sensoryDetails.motion.map((m, i) => (
                          <span key={i} className="px-2 py-0.5 bg-purple-500/10 rounded text-purple-300/60 text-xs">{m}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {record.structure.spatialRelations && record.structure.spatialRelations.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">空间关系</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.spatialRelations.map((rel, i) => (
                    <span key={i} className="px-2 py-1 bg-teal-500/20 rounded text-teal-300/80 text-sm">{rel}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.symbols && record.structure.symbols.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">象征物</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.symbols.map((sym, i) => (
                    <span key={i} className="px-2 py-1 bg-amber-500/20 rounded text-amber-300/80 text-sm">{sym}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.uncertainties && record.structure.uncertainties.length > 0 && (
              <div>
                <span className="text-white/40 text-xs">不确定内容</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.structure.uncertainties.map((unc, i) => (
                    <span key={i} className="px-2 py-1 bg-gray-500/20 rounded text-gray-400/80 text-sm">{unc}</span>
                  ))}
                </div>
              </div>
            )}

            {record.structure.confidence && (
              <div className="text-xs text-white/40">
                置信度：场景-{record.structure.confidence.scene}，角色-{record.structure.confidence.characters}，事件-{record.structure.confidence.events}，整体-{record.structure.confidence.overall}
              </div>
            )}
          </section>
        )}

        {/* 第四块：梦境规范化结果 */}
        {record.normalized && (
          <section className="bg-white/5 rounded-2xl p-5 border border-white/10">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-indigo-400 font-medium text-sm">梦境规范化结果</h2>
              <button
                onClick={handleCopyNormalized}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-white/60"
                title="复制规范化内容"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
            <p className="text-white/90 leading-relaxed">{record.normalized.normalizedDream}</p>

            {record.normalized.visualAnchors && record.normalized.visualAnchors.length > 0 && (
              <div className="mt-4">
                <span className="text-white/40 text-xs">视觉锚点</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.normalized.visualAnchors.map((anchor, i) => (
                    <span key={i} className="px-2 py-1 bg-green-500/20 rounded text-green-300/80 text-sm">{anchor}</span>
                  ))}
                </div>
              </div>
            )}

            {record.normalized.interactionSeeds && record.normalized.interactionSeeds.length > 0 && (
              <div className="mt-4">
                <span className="text-white/40 text-xs">交互种子</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.normalized.interactionSeeds.map((seed, i) => (
                    <span key={i} className="px-2 py-1 bg-emerald-500/20 rounded text-emerald-300/80 text-sm">{seed}</span>
                  ))}
                </div>
              </div>
            )}

            {record.normalized.capabilityHints && record.normalized.capabilityHints.length > 0 && (
              <div className="mt-4">
                <span className="text-white/40 text-xs">能力提示</span>
                <div className="space-y-2 mt-2">
                  {record.normalized.capabilityHints.map((hint, i) => (
                    <div key={i} className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
                      <span className="text-green-400 font-medium text-sm">{hint.capability}</span>
                      <p className="text-white/60 text-xs mt-1">来源：{hint.sourceAnchor}</p>
                      <p className="text-white/70 text-sm mt-1">{hint.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {record.normalized.doNotInvent && record.normalized.doNotInvent.length > 0 && (
              <div className="mt-4">
                <span className="text-white/40 text-xs">不要假设</span>
                <div className="flex flex-wrap gap-2 mt-1">
                  {record.normalized.doNotInvent.map((item, i) => (
                    <span key={i} className="px-2 py-1 bg-red-500/10 border border-red-500/20 rounded text-red-300/80 text-sm">{item}</span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Privacy Notice */}
        <div className="text-center text-white/30 text-xs py-4">
          梦境可能包含个人隐私，请谨慎分享
        </div>
      </div>
    </div>
  )
}