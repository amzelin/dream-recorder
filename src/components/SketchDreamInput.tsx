import { useState, useRef, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Loader2,
  Sparkles,
  FileText,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  Archive
} from 'lucide-react'
import { saveDreamRecord, isRecordAlreadySaved } from '../services/dreamArchive'
import { createDreamRecordFromResult } from '../utils/dreamRecord'
import { generateDreamTitle } from '../services/dreamNormalize'

import DoodleCanvas, { DoodleCanvasRef } from './DoodleCanvas'
import DoodleTopBar from './DoodleTopBar'
import BrushToolbar from './BrushToolbar'
import { parseKeywords } from '../utils/doodle'

import {
  BrushType,
  BrushSettings,
  DEFAULT_BRUSH_SETTINGS
} from '../types/doodle'

const API_BASE = ''

const DREAM_HINTS = [
  '画出你梦里最清楚的一个画面',
  '不用画得准确，符号和线条都可以',
  '颜色和形状比细节更重要',
  '想象中最强烈的那个场景',
  '梦里让你印象最深的东西'
]

interface VisionAnalysisResult {
  visualDescription: string
  possibleScene: string
  detectedObjects: string[]
  possibleCharacters: string[]
  mood: string[]
  visualElements: string[]
  uncertainties: string[]
}

interface DreamStructure {
  id: string
  inputType: 'voice' | 'sketch' | 'text' | 'mixed'
  rawText: string
  keywords: string[]
  userNote: string
  createdAt: string
  dreamText: string
  summary: string
  scene: string
  locations: string[]
  characters: string[]
  objects: string[]
  events: string[]
  mood: string[]
  sensoryDetails: {
    visual: string[]
    sound: string[]
    touch: string[]
    motion: string[]
  }
  spatialRelations: string[]
  symbols: string[]
  uncertainties: string[]
  sourceSignals: {
    inputType: string
    keywordsUsed: string[]
    userNoteUsed: string
  }
  confidence: {
    scene: string
    characters: string
    events: string
    overall: string
  }
  mock?: boolean
  apiError?: boolean
}

type DreamData = DreamStructure

interface DreamBrief {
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
  rejectedCapabilities: { reason: string }[]
  doNotInvent: string[]
  sourceFidelityRisk: string
  confidence: number
  durationMs: number
}

export default function SketchDreamInput() {
  const navigate = useNavigate()
  const canvasRef = useRef<DoodleCanvasRef>(null)

  const [currentTool, setCurrentTool] = useState<BrushType>('pencil')
  const [brushColor, setBrushColor] = useState('#1a1a2e')
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH_SETTINGS.pencil.size)
  const [brushOpacity, setBrushOpacity] = useState(DEFAULT_BRUSH_SETTINGS.pencil.opacity)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  const [keywords, setKeywords] = useState('')
  const [userNote, setUserNote] = useState('')
  const [visionResult, setVisionResult] = useState<VisionAnalysisResult | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analyzeError, setAnalyzeError] = useState<string | null>(null)
  const [dreamData, setDreamData] = useState<DreamData | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [dreamBrief, setDreamBrief] = useState<DreamBrief | null>(null)
  const [isNormalizing, setIsNormalizing] = useState(false)
  const [normalizeError, setNormalizeError] = useState<string | null>(null)
  const [normalizeMode, setNormalizeMode] = useState<'faithful' | 'expanded'>('faithful')
  const [isSaved, setIsSaved] = useState(false)
  const [showClearConfirm, setShowClearConfirm] = useState(false)
  const [showBlankMessage, setShowBlankMessage] = useState(false)
  const [savedPreview, setSavedPreview] = useState<string | null>(null)
  const [randomHint] = useState(() => DREAM_HINTS[Math.floor(Math.random() * DREAM_HINTS.length)])

  const [canvasSize, setCanvasSize] = useState(320)

  useEffect(() => {
    const updateSize = () => {
      const width = Math.min(window.innerWidth - 48, 480)
      setCanvasSize(Math.max(280, width))
    }
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [])

  const handleUndo = useCallback(() => {
    canvasRef.current?.undo()
    setCanUndo(canvasRef.current?.canUndo() ?? false)
    setCanRedo(canvasRef.current?.canRedo() ?? false)
  }, [])

  const handleRedo = useCallback(() => {
    canvasRef.current?.redo()
    setCanUndo(canvasRef.current?.canUndo() ?? false)
    setCanRedo(canvasRef.current?.canRedo() ?? false)
  }, [])

  const handleClearClick = useCallback(() => {
    if (canvasRef.current?.isCanvasBlank()) {
      setShowBlankMessage(true)
      return
    }
    setShowClearConfirm(true)
  }, [])

  const handleConfirmClear = useCallback(() => {
    canvasRef.current?.clearCanvas()
    setShowClearConfirm(false)
    // Reset vision-related state
    setVisionResult(null)
    setDreamData(null)
    setDreamBrief(null)
    setAnalyzeError(null)
    setGenerateError(null)
    setNormalizeError(null)
    setSavedPreview(null)
    setCanUndo(canvasRef.current?.canUndo() ?? false)
    setCanRedo(canvasRef.current?.canRedo() ?? false)
  }, [])

  const handleCancelClear = useCallback(() => {
    setShowClearConfirm(false)
  }, [])

  const handleDismissBlankMessage = useCallback(() => {
    setShowBlankMessage(false)
  }, [])

  const handleSave = useCallback(() => {
    const imageData = canvasRef.current?.getImageData()
    if (!imageData) return

    const link = document.createElement('a')
    link.download = `dream-sketch-${Date.now()}.png`
    link.href = `data:image/png;base64,${imageData}`
    link.click()

    setSavedPreview(`data:image/png;base64,${imageData}`)
  }, [])

  const getImageData = useCallback(() => {
    return canvasRef.current?.getImageData() ?? ''
  }, [])

  const handleToolChange = useCallback((tool: BrushType) => {
    setCurrentTool(tool)
    const settings = DEFAULT_BRUSH_SETTINGS[tool]
    setBrushSize(settings.size)
    setBrushOpacity(settings.opacity)
  }, [])

  const brush: BrushSettings = {
    type: currentTool,
    size: brushSize,
    color: brushColor,
    opacity: brushOpacity
  }

  const handleAnalyze = async () => {
    const imageBase64 = getImageData()
    if (!imageBase64) {
      setAnalyzeError('请先绘制一些内容')
      return
    }

    const keywordArray = parseKeywords(keywords)
    const note = userNote.trim()

    setIsAnalyzing(true)
    setAnalyzeError(null)

    try {
      const response = await fetch(`${API_BASE}/api/vision/analyze-doodle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: `data:image/png;base64,${imageBase64}`,
          keywords: keywordArray,
          userNote: note
        })
      })

      if (!response.ok) throw new Error('Vision analysis failed')

      const data = await response.json()
      setVisionResult(data)
    } catch {
      setAnalyzeError('图像理解失败，请重试')
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleGenerateDream = async () => {
    if (!visionResult) {
      setGenerateError('请先进行图像理解')
      return
    }

    setIsGenerating(true)
    setGenerateError(null)

    try {
      const keywordArray = parseKeywords(keywords)

      const response = await fetch(`${API_BASE}/api/dream/from-doodle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visionResult,
          keywords: keywordArray,
          userNote: userNote.trim()
        })
      })

      if (!response.ok) throw new Error('Dream generation failed')

      const data = await response.json()
      setDreamData(data)
    } catch {
      setGenerateError('梦境生成失败，请重试')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleNormalizeDream = async () => {
    if (!visionResult) {
      setNormalizeError('缺少梦境数据')
      return
    }

    const rawText = [
      visionResult.visualDescription,
      visionResult.possibleScene !== '未明确提及' ? `场景：${visionResult.possibleScene}` : '',
      visionResult.detectedObjects.length > 0 ? `物体：${visionResult.detectedObjects.join('、')}` : '',
      visionResult.possibleCharacters.length > 0 ? `角色：${visionResult.possibleCharacters.join('、')}` : '',
      visionResult.mood.length > 0 ? `情绪：${visionResult.mood.join('、')}` : ''
    ].filter(Boolean).join('。')

    setIsNormalizing(true)
    setNormalizeError(null)

    try {
      const response = await fetch(`${API_BASE}/api/normalize-dream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawDream: rawText,
          slug: `sketch-${Date.now()}`,
          mode: normalizeMode,
          targetDensity: 'auto'
        })
      })

      if (!response.ok) throw new Error(`Dream normalization failed: ${response.status}`)

      const data = await response.json()
      setDreamBrief(data)
    } catch (error) {
      console.error('Normalize error:', error)
      setNormalizeError(`梦境规范化失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setIsNormalizing(false)
    }
  }

  const handleSaveToArchive = async () => {
    if (!dreamData) return

    const imageBase64 = canvasRef.current?.getImageData()

    const rawText = [
      visionResult?.visualDescription,
      visionResult?.possibleScene !== '未明确提及' ? `场景：${visionResult?.possibleScene}` : '',
      visionResult?.detectedObjects && visionResult.detectedObjects.length > 0 ? `物体：${visionResult.detectedObjects.join('、')}` : '',
      visionResult?.possibleCharacters && visionResult.possibleCharacters.length > 0 ? `角色：${visionResult.possibleCharacters.join('、')}` : '',
      visionResult?.mood && visionResult.mood.length > 0 ? `情绪：${visionResult.mood.join('、')}` : ''
    ].filter(Boolean).join('。')

    const alreadySaved = isRecordAlreadySaved({ voiceText: rawText })
    if (alreadySaved) {
      alert('此梦境已保存在档案库中')
      return
    }

    const record = createDreamRecordFromResult({
      inputType: 'sketch',
      rawInput: {
        sketchAnalysisText: visionResult?.visualDescription,
        sketchImageBase64: imageBase64 || undefined,
        keywords: dreamData.keywords || [],
        userNote: dreamData.userNote
      },
      structureResult: {
        dreamText: dreamData.dreamText,
        summary: dreamData.summary,
        scene: dreamData.scene,
        locations: dreamData.locations,
        characters: dreamData.characters,
        objects: dreamData.objects,
        events: dreamData.events,
        mood: dreamData.mood,
        sensoryDetails: dreamData.sensoryDetails,
        spatialRelations: dreamData.spatialRelations,
        symbols: dreamData.symbols,
        uncertainties: dreamData.uncertainties,
        confidence: dreamData.confidence
      },
      normalizedResult: dreamBrief ? {
        schemaVersion: dreamBrief.schemaVersion,
        normalizedDream: dreamBrief.normalizedDream,
        sourceComplexity: dreamBrief.sourceComplexity,
        densityLevel: dreamBrief.densityLevel,
        sceneCountHint: dreamBrief.sceneCountHint,
        preservedCore: dreamBrief.preservedCore,
        addedDetails: dreamBrief.addedDetails,
        visualAnchors: dreamBrief.visualAnchors,
        interactionSeeds: dreamBrief.interactionSeeds,
        capabilityHints: dreamBrief.capabilityHints,
        rejectedCapabilities: dreamBrief.rejectedCapabilities.map(r => ({ capability: '', reason: r.reason })),
        doNotInvent: dreamBrief.doNotInvent,
        sourceFidelityRisk: dreamBrief.sourceFidelityRisk,
        confidence: dreamBrief.confidence
      } : undefined
    })

    // 生成 displayTitle
    const displayTitle = await generateDreamTitle(record)
    record.displayTitle = displayTitle
    record.title = displayTitle

    saveDreamRecord(record)
    setIsSaved(true)
    setTimeout(() => setIsSaved(false), 2000)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-900 to-slate-900 flex flex-col">
      <DoodleTopBar
        onBack={() => navigate('/')}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClearClick}
        onSave={handleSave}
        canUndo={canUndo}
        canRedo={canRedo}
      />

      <div className="flex-1 flex flex-col items-center justify-start px-6 py-4 overflow-auto">
        <div className="w-full max-w-md">
          <div className="text-center mb-4">
            <p className="text-indigo-200/80 text-sm italic">"{randomHint}"</p>
          </div>

          <div className="bg-white/10 rounded-2xl overflow-hidden shadow-xl">
            <DoodleCanvas
              ref={canvasRef}
              width={canvasSize}
              height={canvasSize}
              brush={brush}
            />

            <BrushToolbar
              currentTool={currentTool}
              onToolChange={handleToolChange}
              brushSize={brushSize}
              onBrushSizeChange={setBrushSize}
              brushOpacity={brushOpacity}
              onBrushOpacityChange={setBrushOpacity}
              brushColor={brushColor}
              onColorChange={setBrushColor}
              showColorPicker={showColorPicker}
              onToggleColorPicker={() => setShowColorPicker(!showColorPicker)}
            />
          </div>

          {savedPreview && (
            <div className="mt-4 flex justify-center">
              <img
                src={savedPreview}
                alt="保存的涂鸦预览"
                className="w-20 h-20 object-cover rounded-xl shadow-lg border border-white/20"
              />
            </div>
          )}

          {showClearConfirm && (
            <div className="mt-4 bg-amber-500/20 border border-amber-500/30 rounded-xl p-4 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-amber-200 text-sm">确定要清空当前梦境涂鸦吗？此操作可通过撤销恢复。</p>
              </div>
              <button
                onClick={handleCancelClear}
                className="px-3 py-1 text-sm text-amber-200 hover:text-white"
              >
                取消
              </button>
              <button
                onClick={handleConfirmClear}
                className="px-3 py-1 text-sm bg-amber-500 text-white rounded-lg hover:bg-amber-600"
              >
               确认清空
              </button>
            </div>
          )}

          {showBlankMessage && (
            <div className="mt-4 bg-indigo-500/20 border border-indigo-500/30 rounded-xl p-4 flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-indigo-400 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-indigo-200 text-sm">画布已经是空的。</p>
              </div>
              <button
                onClick={handleDismissBlankMessage}
                className="px-3 py-1 text-sm text-indigo-200 hover:text-white"
              >
                知道了
              </button>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <input
              type="text"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="可选：输入梦境关键词，例如：森林、月亮、黑猫"
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-indigo-500 transition-colors"
            />
            <p className="text-indigo-300/60 text-xs -mt-1 px-1">
              关键词可以帮助 AI 更准确理解涂鸦，但不是必填项
            </p>

            <input
              type="text"
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              placeholder="补充说明（可选）..."
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>

          <div className="mt-6 flex gap-3">
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl text-white font-medium hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
            >
              {isAnalyzing ? (
               <><Loader2 className="w-4 h-4 animate-spin" />分析中...</>
              ) : (
                '分析涂鸦'
              )}
            </button>

            <button
              onClick={handleGenerateDream}
              disabled={isGenerating || !visionResult}
              className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-xl text-white font-medium hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
            >
              {isGenerating ? (
                <><Loader2 className="w-4 h-4 animate-spin" />生成中...</>
              ) : (
               <><Sparkles className="w-4 h-4" />生成梦境</>
              )}
            </button>
          </div>

          {analyzeError && (
            <div className="mt-4 bg-red-500/20 border border-red-500/30 rounded-xl p-4">
              <p className="text-red-200 text-sm">{analyzeError}</p>
            </div>
          )}

          {!keywords.trim() && !userNote.trim() && !visionResult && (
            <div className="mt-4 bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 flex items-start gap-3">
              <Lightbulb className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
              <p className="text-indigo-300/80 text-sm">
                未填写辅助信息，系统将主要根据涂鸦内容进行理解，结果可能较概括
              </p>
            </div>
          )}

          {generateError && (
            <div className="mt-4 bg-red-500/20 border border-red-500/30 rounded-xl p-4">
              <p className="text-red-200 text-sm">{generateError}</p>
            </div>
          )}

          {visionResult && (
            <div className="mt-6 bg-white/10 rounded-xl p-4">
              <h3 className="text-indigo-400 font-medium text-sm mb-2">图像理解结果</h3>
              <div className="space-y-2 text-white/80 text-sm">
                <p><span className="text-indigo-300">画面描述：</span>{visionResult.visualDescription}</p>
                <p><span className="text-indigo-300">可能场景：</span>{visionResult.possibleScene}</p>
                {visionResult.detectedObjects.length > 0 && (
                  <p><span className="text-indigo-300">识别物体：</span>{visionResult.detectedObjects.join(', ')}</p>
                )}
                {visionResult.possibleCharacters.length > 0 && (
                  <p><span className="text-indigo-300">可能角色：</span>{visionResult.possibleCharacters.join(', ')}</p>
                )}
                {visionResult.mood.length > 0 && (
                  <p><span className="text-indigo-300">情绪氛围：</span>{visionResult.mood.join(', ')}</p>
                )}
              </div>
            </div>
          )}

          {dreamData && <DreamDataCard data={dreamData} />}

          {dreamData && !dreamBrief && (
            <div className="mt-6 p-4 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 rounded-xl">
              <div className="flex items-center gap-2 mb-3">
                <FileText className="w-5 h-5 text-indigo-400" />
                <span className="text-indigo-300 font-medium">梦境规范化</span>
              </div>
              <p className="text-white/60 text-sm mb-4">
                将梦境转换为适合游戏生成的规范化段落。
              </p>
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setNormalizeMode('faithful')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    normalizeMode === 'faithful' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  忠实模式
                </button>
                <button
                  onClick={() => setNormalizeMode('expanded')}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    normalizeMode === 'expanded' ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  扩展模式
                </button>
              </div>
              <button
                onClick={handleNormalizeDream}
                disabled={isNormalizing}
                className="w-full px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl text-white font-medium hover:opacity-90 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isNormalizing ? (
                  <><Loader2 className="w-4 h-4 animate-spin" />规范化中...</>
                ) : (
                  <><ArrowRight className="w-4 h-4" />规范化梦境</>
                )}
              </button>
              {normalizeError && (
                <p className="text-red-400 text-sm mt-2">{normalizeError}</p>
              )}
            </div>
          )}

          {dreamBrief && <DreamBriefCard brief={dreamBrief} />}

          {dreamData && (
            <div className="mt-6">
              <button
                onClick={handleSaveToArchive}
                disabled={isSaved}
                className={`w-full py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-all ${
                  isSaved
                    ? 'bg-green-500/20 text-green-400 border border-green-500/50'
                    : 'bg-indigo-500 hover:bg-indigo-600 text-white'
                }`}
              >
                {isSaved ? (
                  <>
                    <CheckCircle2 className="w-5 h-5" />
                    已保存到档案库
                  </>
                ) : (
                  <>
                    <Archive className="w-5 h-5" />
                    保存到梦境档案库
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function DreamDataCard({ data }: { data: DreamData }) {
  return (
    <div className="bg-white/10 rounded-xl p-6 mt-6">
      <h2 className="text-xl font-bold text-white mb-2">{data.summary || data.dreamText.substring(0, 50)}</h2>
      {data.summary && data.summary !== data.dreamText.substring(0, 50) && (
        <p className="text-indigo-300/70 text-sm mb-4">{data.summary}</p>
      )}
      <div className="space-y-4">
        <div>
          <span className="text-indigo-400 font-medium">场景：</span>
          <span className="text-white/80">{data.scene}</span>
        </div>

        {data.locations && data.locations.length > 0 && (
          <div>
            <span className="text-indigo-400 font-medium">地点：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.locations.map((loc, i) => (
                <span key={i} className="px-2 py-1 bg-blue-500/30 rounded text-white/80 text-sm">{loc}</span>
              ))}
            </div>
          </div>
        )}

        <div>
          <span className="text-indigo-400 font-medium">情绪氛围：</span>
          <div className="flex flex-wrap gap-2 mt-1">
            {data.mood.map((m, i) => (
              <span key={i} className="px-2 py-1 bg-pink-500/30 rounded text-white/80 text-sm">{m}</span>
            ))}
          </div>
        </div>

        {data.characters && data.characters.length > 0 && (
          <div>
            <span className="text-indigo-400 font-medium">出现角色：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.characters.map((char, i) => (
                <span key={i} className="px-2 py-1 bg-purple-500/30 rounded text-white/80 text-sm">{char}</span>
              ))}
            </div>
          </div>
        )}

        {data.objects && data.objects.length > 0 && (
          <div>
            <span className="text-indigo-400 font-medium">物体：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.objects.map((obj, i) => (
                <span key={i} className="px-2 py-1 bg-cyan-500/30 rounded text-white/80 text-sm">{obj}</span>
              ))}
            </div>
          </div>
        )}

        {data.events && data.events.length > 0 && (
          <div>
            <span className="text-indigo-400 font-medium">事件：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.events.map((evt, i) => (
                <span key={i} className="px-2 py-1 bg-orange-500/30 rounded text-white/80 text-sm">{evt}</span>
              ))}
            </div>
          </div>
        )}

        {data.sensoryDetails && (
          <div>
            <span className="text-indigo-400 font-medium">感官细节：</span>
            <div className="mt-2 space-y-2">
              {data.sensoryDetails.visual && data.sensoryDetails.visual.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="text-purple-300/60 text-xs">视觉：</span>
                  <div className="flex flex-wrap gap-1">
                    {data.sensoryDetails.visual.map((v, i) => (
                      <span key={i} className="px-2 py-0.5 bg-purple-500/20 rounded text-white/60 text-xs">{v}</span>
                    ))}
                  </div>
                </div>
              )}
              {data.sensoryDetails.sound && data.sensoryDetails.sound.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="text-purple-300/60 text-xs">听觉：</span>
                  <div className="flex flex-wrap gap-1">
                    {data.sensoryDetails.sound.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 bg-purple-500/20 rounded text-white/60 text-xs">{s}</span>
                    ))}
                  </div>
                </div>
              )}
              {data.sensoryDetails.touch && data.sensoryDetails.touch.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="text-purple-300/60 text-xs">触觉：</span>
                  <div className="flex flex-wrap gap-1">
                    {data.sensoryDetails.touch.map((t, i) => (
                      <span key={i} className="px-2 py-0.5 bg-purple-500/20 rounded text-white/60 text-xs">{t}</span>
                    ))}
                  </div>
                </div>
              )}
              {data.sensoryDetails.motion && data.sensoryDetails.motion.length > 0 && (
                <div className="flex items-start gap-2">
                  <span className="text-purple-300/60 text-xs">运动：</span>
                  <div className="flex flex-wrap gap-1">
                    {data.sensoryDetails.motion.map((m, i) => (
                      <span key={i} className="px-2 py-0.5 bg-purple-500/20 rounded text-white/60 text-xs">{m}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {data.spatialRelations && data.spatialRelations.length > 0 && (
          <div>
            <span className="text-indigo-400 font-medium">空间关系：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.spatialRelations.map((rel, i) => (
                <span key={i} className="px-2 py-1 bg-teal-500/30 rounded text-white/80 text-sm">{rel}</span>
              ))}
            </div>
          </div>
        )}

        {data.symbols && data.symbols.length > 0 && (
          <div>
            <span className="text-indigo-400 font-medium">象征物：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.symbols.map((sym, i) => (
                <span key={i} className="px-2 py-1 bg-amber-500/30 rounded text-white/80 text-sm">{sym}</span>
              ))}
            </div>
          </div>
        )}

        {data.uncertainties && data.uncertainties.length > 0 && (
          <div>
            <span className="text-indigo-400 font-medium">不确定内容：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.uncertainties.map((unc, i) => (
                <span key={i} className="px-2 py-1 bg-gray-500/30 rounded text-white/60 text-sm">{unc}</span>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-white/10 pt-4">
          <span className="text-indigo-400 font-medium">完整梦境描述：</span>
          <p className="text-white/80 mt-2 leading-relaxed">{data.dreamText}</p>
        </div>

        {data.confidence && (
          <div className="text-xs text-white/40">
            置信度：场景-{data.confidence.scene}，角色-{data.confidence.characters}，事件-{data.confidence.events}，整体-{data.confidence.overall}
          </div>
        )}
      </div>
    </div>
  )
}

function DreamBriefCard({ brief }: { brief: DreamBrief }) {
  return (
    <div className="bg-white/10 rounded-xl p-6 mt-6">
      <div className="flex items-center gap-2 mb-4">
        <CheckCircle2 className="w-6 h-6 text-green-400" />
        <h2 className="text-xl font-bold text-white">规范化梦境结果</h2>
      </div>

      <div className="mb-4 p-4 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-xl">
        <span className="text-green-400 font-medium text-sm">规范化梦境段落</span>
        <p className="text-white/90 mt-2 leading-relaxed">{brief.normalizedDream}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        <div className="bg-white/5 rounded-xl p-3">
          <span className="text-indigo-400">模式：</span>
          <span className="text-white/80 ml-1">{brief.mode === 'faithful' ? '忠实模式' : '扩展模式'}</span>
        </div>
        <div className="bg-white/5 rounded-xl p-3">
          <span className="text-indigo-400">密度级别：</span>
          <span className="text-white/80 ml-1">{brief.densityLevel}</span>
        </div>
        <div className="bg-white/5 rounded-xl p-3">
          <span className="text-indigo-400">场景数量：</span>
          <span className="text-white/80 ml-1">{brief.sceneCountHint}</span>
        </div>
        <div className="bg-white/5 rounded-xl p-3">
          <span className="text-indigo-400">可信度：</span>
          <span className="text-white/80 ml-1">{(brief.confidence * 100).toFixed(0)}%</span>
        </div>
      </div>

      <div className="mb-4">
        <span className="text-indigo-400 font-medium text-sm">保留核心</span>
        <div className="flex flex-wrap gap-2 mt-2">
          {brief.preservedCore.map((item, i) => (
            <span key={i} className="px-2 py-1 bg-amber-500/30 rounded text-white/80 text-sm">{item}</span>
          ))}
        </div>
      </div>

      <div className="mb-4">
        <span className="text-indigo-400 font-medium text-sm">视觉锚点</span>
        <div className="flex flex-wrap gap-2 mt-2">
          {brief.visualAnchors.map((anchor, i) => (
            <span key={i} className="px-2 py-1 bg-cyan-500/30 rounded text-white/80 text-sm">{anchor}</span>
          ))}
        </div>
      </div>

      {brief.addedDetails.length > 0 && (
        <div className="mb-4">
          <span className="text-indigo-400 font-medium text-sm">添加的细节</span>
          <div className="flex flex-wrap gap-2 mt-2">
            {brief.addedDetails.map((detail, i) => (
              <span key={i} className="px-2 py-1 bg-purple-500/30 rounded text-white/80 text-sm">{detail}</span>
            ))}
          </div>
        </div>
      )}

      {brief.capabilityHints.length > 0 && (
        <div className="mb-4">
          <span className="text-green-400 font-medium text-sm">能力提示</span>
          <div className="space-y-2 mt-2">
            {brief.capabilityHints.map((hint, i) => (
              <div key={i} className="bg-green-500/10 border border-green-500/20 rounded-xl p-3">
                <span className="text-green-400 font-medium">{hint.capability}</span>
                <p className="text-white/60 text-xs mt-1">来源：{hint.sourceAnchor}</p>
                <p className="text-white/70 text-sm mt-1">{hint.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-white/10 pt-4 mt-4">
        <div className="flex justify-between text-xs text-white/40">
          <span>源保真风险：{brief.sourceFidelityRisk}</span>
          <span>处理耗时：{brief.durationMs}ms</span>
        </div>
      </div>
    </div>
  )
}