import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Mic, Square, Loader2, Play, Pause, AlertCircle, Upload, Sparkles, FileText, ArrowRight, CheckCircle2, Archive } from 'lucide-react'
import { saveDreamRecord, isRecordAlreadySaved } from '../services/dreamArchive'
import { createDreamRecordFromResult } from '../utils/dreamRecord'
import { blobToBase64 } from '../utils/blobUtils'
import { generateDreamTitle } from '../services/dreamNormalize'

const API_BASE = ''

interface DreamData {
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
  rejectedCapabilities: { capability: string; reason: string }[]
  doNotInvent: string[]
  sourceFidelityRisk: string
  confidence: number
  durationMs: number
}

async function convertToWav(audioBlob: Blob): Promise<Blob> {
  const arrayBuffer = await audioBlob.arrayBuffer()
  const targetSampleRate = 16000

  const audioContext = new AudioContext({ sampleRate: targetSampleRate })
  const decodedBuffer = await audioContext.decodeAudioData(arrayBuffer)

  const offlineContext = new OfflineAudioContext(
    1,
    Math.ceil(decodedBuffer.duration * targetSampleRate),
    targetSampleRate
  )
  const source = offlineContext.createBufferSource()
  source.buffer = decodedBuffer
  source.connect(offlineContext.destination)
  source.start()

  const renderedBuffer = await offlineContext.startRendering()
  const wavBuffer = audioBufferToWav(renderedBuffer, targetSampleRate)
  audioContext.close()

  return new Blob([wavBuffer], { type: 'audio/wav' })
}

function audioBufferToWav(buffer: AudioBuffer, sampleRate: number): ArrayBuffer {
  const numChannels = 1
  const bitDepth = 16

  const bytesPerSample = bitDepth / 8
  const blockAlign = numChannels * bytesPerSample
  const dataSize = buffer.length * blockAlign
  const bufferSize = 44 + dataSize

  const arrayBuffer = new ArrayBuffer(bufferSize)
  const view = new DataView(arrayBuffer)

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, bufferSize - 8, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitDepth, true)
  writeString(36, 'data')
  view.setUint32(40, dataSize, true)

  const channelData = buffer.getChannelData(0)
  let offset = 44
  for (let i = 0; i < channelData.length; i++) {
    const sample = Math.max(-1, Math.min(1, channelData[i]))
    view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
    offset += 2
  }

  return arrayBuffer
}

export default function VoiceDreamInput() {
  const navigate = useNavigate()
  const [isRecording, setIsRecording] = useState(false)
  const [duration, setDuration] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [wavBlob, setWavBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [permissionError, setPermissionError] = useState<string | null>(null)

  const [transcribedText, setTranscribedText] = useState('')
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [transcribeError, setTranscribeError] = useState<string | null>(null)

  const [dreamData, setDreamData] = useState<DreamData | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState<string | null>(null)

  const [dreamBrief, setDreamBrief] = useState<DreamBrief | null>(null)
  const [isNormalizing, setIsNormalizing] = useState(false)
  const [normalizeError, setNormalizeError] = useState<string | null>(null)
  const [normalizeMode, setNormalizeMode] = useState<'faithful' | 'expanded'>('faithful')
  const [isSaved, setIsSaved] = useState(false)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const handleStartRecording = async () => {
    setPermissionError(null)
    setAudioBlob(null)
    setWavBlob(null)
    setAudioUrl(null)
    setTranscribedText('')
    setTranscribeError(null)
    setDreamData(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data)
        }
      }

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        setAudioBlob(blob)

        const url = URL.createObjectURL(blob)
        setAudioUrl(url)

        try {
          const wav = await convertToWav(blob)
          setWavBlob(wav)
        } catch (e) {
          console.error('Audio conversion failed:', e)
          setWavBlob(blob)
        }

        stream.getTracks().forEach((track) => track.stop())
      }

      mediaRecorder.start()
      setIsRecording(true)
      setDuration(0)

      timerRef.current = window.setInterval(() => {
        setDuration((prev) => prev + 1)
      }, 1000)
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          setPermissionError('麦克风权限被拒绝，请在浏览器设置中允许使用麦克风')
        } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
          setPermissionError('未找到麦克风设备，请确保设备已正确连接')
        } else {
          setPermissionError(`录音失败: ${error.message}`)
        }
      } else {
        setPermissionError('录音失败: 未知错误')
      }
    }
  }

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setIsRecording(false)
  }

  const togglePlayback = useCallback(() => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play()
    }
  }, [isPlaying])

  const handleTranscribe = async () => {
    const blobToSend = wavBlob || audioBlob
    if (!blobToSend) return

    setIsTranscribing(true)
    setTranscribeError(null)

    try {
      const formData = new FormData()
      const isWav = wavBlob !== null
      const fileName = isWav ? 'recording.wav' : 'recording.webm'
      formData.append('audio', blobToSend, fileName)
      formData.append('format', isWav ? 'wav' : 'webm')

      const response = await fetch(`${API_BASE}/api/speech-to-text`, {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        throw new Error('Transcription failed')
      }

      const data = await response.json()
      setTranscribedText(data.text)
    } catch (error) {
      setTranscribeError('语音识别失败，请重试')
      console.error('Transcribe error:', error)
    } finally {
      setIsTranscribing(false)
    }
  }

  const handleGenerateDream = async () => {
    if (!transcribedText.trim()) {
      setGenerateError('请先识别语音或手动输入梦境内容')
      return
    }

    setIsGenerating(true)
    setGenerateError(null)

    try {
      const response = await fetch(`${API_BASE}/api/structure-dream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputType: 'voice',
          rawText: transcribedText,
          keywords: []
        })
      })

      if (!response.ok) {
        throw new Error('Dream generation failed')
      }

      const data = await response.json()
      setDreamData(data)
    } catch (error) {
      setGenerateError('梦境生成失败，请重试')
      console.error('Generate error:', error)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleNormalizeDream = async () => {
    if (!transcribedText.trim()) {
      setNormalizeError('缺少原始梦境文本')
      return
    }

    setIsNormalizing(true)
    setNormalizeError(null)

    console.log('Starting dream normalization with transcribedText length:', transcribedText.length)

    try {
      const response = await fetch(`${API_BASE}/api/normalize-dream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawDream: transcribedText,
          slug: `voice-${Date.now()}`,
          mode: normalizeMode,
          targetDensity: 'auto'
        })
      })

      console.log('Normalize response status:', response.status)
      const responseText = await response.text()
      console.log('Normalize response text:', responseText.substring(0, 200))

      if (!response.ok) {
        throw new Error(`Dream normalization failed: ${response.status}`)
      }

      const data = JSON.parse(responseText)
      setDreamBrief(data)
    } catch (error) {
      console.error('Normalize error details:', error)
      setNormalizeError(`梦境规范化失败：${error instanceof Error ? error.message : '未知错误'}`)
    } finally {
      setIsNormalizing(false)
    }
  }

  const handleSaveToArchive = async () => {
    if (!dreamData) return

    const alreadySaved = isRecordAlreadySaved({ voiceText: transcribedText })
    if (alreadySaved) {
      alert('此梦境已保存在档案库中')
      return
    }

    // Convert audio blob to base64 for storage
    let audioBase64: string | undefined
    let audioMimeType: string | undefined
    if (audioBlob) {
      try {
        audioBase64 = await blobToBase64(audioBlob)
        audioMimeType = audioBlob.type || 'audio/webm'
        console.log('[VoiceDreamInput] Audio blob saved:', {
          audioBlobExists: true,
          audioBlobType: audioBlob.type,
          audioBlobSize: audioBlob.size,
          audioBase64Generated: !!audioBase64,
          audioBase64StartsWithData: audioBase64?.startsWith('data:audio/'),
          audioBase64Length: audioBase64?.length,
        })
      } catch (e) {
        console.warn('Failed to convert audio blob to base64:', e)
      }
    } else {
      console.log('[VoiceDreamInput] No audioBlob to save')
    }

    const record = createDreamRecordFromResult({
      inputType: 'voice',
      rawInput: {
        voiceText: transcribedText,
        audioUrl: audioUrl || undefined,
        audioBase64,
        audioMimeType,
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
        rejectedCapabilities: dreamBrief.rejectedCapabilities,
        doNotInvent: dreamBrief.doNotInvent,
        sourceFidelityRisk: dreamBrief.sourceFidelityRisk,
        confidence: dreamBrief.confidence
      } : undefined
    })

    // 生成 displayTitle
    const displayTitle = await generateDreamTitle(record)
    record.displayTitle = displayTitle
    record.title = displayTitle

    try {
      saveDreamRecord(record)
      setIsSaved(true)
      setTimeout(() => setIsSaved(false), 2000)
    } catch (e) {
      console.error('Failed to save dream record:', e)
      alert('保存失败，可能是原始音频或图绘文件较大，超过了存储限制。建议仅保存识别文本，或迁移到云存储。')
    }
  }

  return (
    <div className="min-h-screen p-6">
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-2 text-white/70 hover:text-white mb-6 transition-colors"
      >
        <ArrowLeft className="w-5 h-5" />
        <span>返回</span>
      </button>

      <div className="max-w-xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-8 text-center">语音记录梦境</h1>

        {permissionError && (
          <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-200 text-sm">{permissionError}</p>
          </div>
        )}

        <div className="flex flex-col items-center gap-8 mb-8">
          <button
            onClick={isRecording ? handleStopRecording : handleStartRecording}
            className={`w-24 h-24 rounded-full flex items-center justify-center transition-all ${
              isRecording
                ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                : 'bg-purple-500 hover:bg-purple-600'
            }`}
          >
            {isRecording ? (
              <Square className="w-8 h-8 text-white fill-white" />
            ) : (
              <Mic className="w-10 h-10 text-white" />
            )}
          </button>

          <div className="text-center">
            <div className="text-3xl font-mono text-white mb-2">
              {formatDuration(duration)}
            </div>
            <span className="text-white/60">
              {isRecording ? '录音中...' : '点击开始录音'}
            </span>
          </div>
        </div>

        {audioUrl && !isRecording && (
          <div className="bg-white/10 rounded-xl p-4 mb-6">
            <div className="flex items-center gap-4">
              <button
                onClick={togglePlayback}
                className="w-12 h-12 rounded-full bg-purple-500 hover:bg-purple-600 flex items-center justify-center transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-5 h-5 text-white fill-white" />
                ) : (
                  <Play className="w-5 h-5 text-white fill-white" />
                )}
              </button>
              <div className="flex-1">
                <audio
                  ref={audioRef}
                  src={audioUrl}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                />
                <p className="text-white/60 text-sm">点击播放录音</p>
              </div>
            </div>

            <button
              onClick={handleTranscribe}
              disabled={isTranscribing || !wavBlob}
              className="w-full mt-4 px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isTranscribing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  识别中...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  识别语音
                </>
              )}
            </button>
          </div>
        )}

        {transcribeError && (
          <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-200 text-sm">{transcribeError}</p>
          </div>
        )}

        {(transcribedText || isTranscribing) && (
          <div className="bg-white/10 rounded-xl p-4 mb-6">
            <h3 className="text-purple-400 font-medium text-sm mb-2">语音转写结果</h3>
            {isTranscribing ? (
              <div className="flex items-center gap-2 text-white/60">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>转写中...</span>
              </div>
            ) : (
              <textarea
                value={transcribedText}
                onChange={(e) => setTranscribedText(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-purple-500 resize-none"
                rows={4}
                placeholder="编辑识别结果..."
              />
            )}
          </div>
        )}

        {transcribedText && !dreamData && (
          <button
            onClick={handleGenerateDream}
            disabled={isGenerating}
            className="w-full px-6 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 rounded-lg text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                生成中...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                生成梦境数据
              </>
            )}
          </button>
        )}

        {dreamData && !dreamBrief && (
          <div className="mt-6 p-4 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 rounded-xl">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="w-5 h-5 text-indigo-400" />
              <span className="text-indigo-300 font-medium">梦境规范化</span>
            </div>
            <p className="text-white/60 text-sm mb-4">
              将梦境转换为适合游戏生成的规范化段落，便于后续游戏生成流程使用。
            </p>
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => setNormalizeMode('faithful')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  normalizeMode === 'faithful'
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                忠实模式
              </button>
              <button
                onClick={() => setNormalizeMode('expanded')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  normalizeMode === 'expanded'
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                扩展模式
              </button>
            </div>
            <button
              onClick={handleNormalizeDream}
              disabled={isNormalizing}
              className="w-full px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-lg text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isNormalizing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  规范化中...
                </>
              ) : (
                <>
                  <ArrowRight className="w-4 h-4" />
                  规范化梦境
                </>
              )}
            </button>
            {normalizeError && (
              <p className="text-red-400 text-sm mt-2">{normalizeError}</p>
            )}
          </div>
        )}

        {generateError && (
          <div className="bg-red-500/20 border border-red-500/50 rounded-xl p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-200 text-sm">{generateError}</p>
          </div>
        )}

        {dreamData && <DreamDataCard data={dreamData} />}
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
  )
}

function DreamDataCard({ data }: { data: DreamData }) {
  return (
    <div className="bg-white/10 rounded-xl p-6">
      <h2 className="text-xl font-bold text-white mb-2">{data.summary || data.dreamText.substring(0, 50)}</h2>
      {data.summary && data.summary !== data.dreamText.substring(0, 50) && (
        <p className="text-purple-300/70 text-sm mb-4">{data.summary}</p>
      )}

      <div className="space-y-4">
        <div>
          <span className="text-purple-400 font-medium">场景：</span>
          <span className="text-white/80">{data.scene}</span>
        </div>

        {data.locations && data.locations.length > 0 && (
          <div>
            <span className="text-purple-400 font-medium">地点：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.locations.map((loc, i) => (
                <span key={i} className="px-2 py-1 bg-blue-500/30 rounded text-white/80 text-sm">
                  {loc}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <span className="text-purple-400 font-medium">情绪氛围：</span>
          <div className="flex flex-wrap gap-2 mt-1">
            {data.mood.map((m, i) => (
              <span key={i} className="px-2 py-1 bg-pink-500/30 rounded text-white/80 text-sm">
                {m}
              </span>
            ))}
          </div>
        </div>

        {data.characters && data.characters.length > 0 && (
          <div>
            <span className="text-purple-400 font-medium">出现角色：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.characters.map((char, i) => (
                <span key={i} className="px-2 py-1 bg-purple-500/30 rounded text-white/80 text-sm">
                  {char}
                </span>
              ))}
            </div>
          </div>
        )}

        {data.objects && data.objects.length > 0 && (
          <div>
            <span className="text-purple-400 font-medium">物体：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.objects.map((obj, i) => (
                <span key={i} className="px-2 py-1 bg-cyan-500/30 rounded text-white/80 text-sm">
                  {obj}
                </span>
              ))}
            </div>
          </div>
        )}

        {data.events && data.events.length > 0 && (
          <div>
            <span className="text-purple-400 font-medium">事件：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.events.map((event, i) => (
                <span key={i} className="px-2 py-1 bg-amber-500/30 rounded text-white/80 text-sm">
                  {event}
                </span>
              ))}
            </div>
          </div>
        )}

        {data.sensoryDetails && (
          <div>
            <span className="text-purple-400 font-medium">感官细节：</span>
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
            <span className="text-purple-400 font-medium">空间关系：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.spatialRelations.map((rel, i) => (
                <span key={i} className="px-2 py-1 bg-teal-500/30 rounded text-white/80 text-sm">{rel}</span>
              ))}
            </div>
          </div>
        )}

        {data.symbols && data.symbols.length > 0 && (
          <div>
            <span className="text-purple-400 font-medium">象征物：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.symbols.map((sym, i) => (
                <span key={i} className="px-2 py-1 bg-amber-500/30 rounded text-white/80 text-sm">{sym}</span>
              ))}
            </div>
          </div>
        )}

        {data.uncertainties && data.uncertainties.length > 0 && (
          <div>
            <span className="text-purple-400 font-medium">不确定内容：</span>
            <div className="flex flex-wrap gap-2 mt-1">
              {data.uncertainties.map((unc, i) => (
                <span key={i} className="px-2 py-1 bg-gray-500/30 rounded text-white/60 text-sm">{unc}</span>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-white/10 pt-4">
          <span className="text-purple-400 font-medium">完整梦境描述：</span>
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

      <div className="mb-4 p-4 bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-lg">
        <span className="text-green-400 font-medium text-sm">规范化梦境段落</span>
        <p className="text-white/90 mt-2 leading-relaxed">{brief.normalizedDream}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
        <div className="bg-white/5 rounded-lg p-3">
          <span className="text-indigo-400">模式：</span>
          <span className="text-white/80 ml-1">{brief.mode === 'faithful' ? '忠实模式' : '扩展模式'}</span>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <span className="text-indigo-400">密度级别：</span>
          <span className="text-white/80 ml-1">{brief.densityLevel}</span>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <span className="text-indigo-400">场景数量：</span>
          <span className="text-white/80 ml-1">{brief.sceneCountHint}</span>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <span className="text-indigo-400">可信度：</span>
          <span className="text-white/80 ml-1">{(brief.confidence * 100).toFixed(0)}%</span>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <span className="text-indigo-400">原始字符：</span>
          <span className="text-white/80 ml-1">{brief.rawCharCount}</span>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <span className="text-indigo-400">规范化字符：</span>
          <span className="text-white/80 ml-1">{brief.normalizedCharCount}</span>
        </div>
      </div>

      <div className="mb-4">
        <span className="text-indigo-400 font-medium text-sm">保留核心</span>
        <div className="flex flex-wrap gap-2 mt-2">
          {brief.preservedCore.map((item, i) => (
            <span key={i} className="px-2 py-1 bg-amber-500/30 rounded text-white/80 text-sm">
              {item}
            </span>
          ))}
        </div>
      </div>

      <div className="mb-4">
        <span className="text-indigo-400 font-medium text-sm">视觉锚点</span>
        <div className="flex flex-wrap gap-2 mt-2">
          {brief.visualAnchors.map((anchor, i) => (
            <span key={i} className="px-2 py-1 bg-cyan-500/30 rounded text-white/80 text-sm">
              {anchor}
            </span>
          ))}
        </div>
      </div>

      {brief.addedDetails.length > 0 && (
        <div className="mb-4">
          <span className="text-indigo-400 font-medium text-sm">添加的细节</span>
          <div className="flex flex-wrap gap-2 mt-2">
            {brief.addedDetails.map((detail, i) => (
              <span key={i} className="px-2 py-1 bg-purple-500/30 rounded text-white/80 text-sm">
                {detail}
              </span>
            ))}
          </div>
        </div>
      )}

      {brief.capabilityHints.length > 0 && (
        <div className="mb-4">
          <span className="text-green-400 font-medium text-sm">能力提示</span>
          <div className="space-y-2 mt-2">
            {brief.capabilityHints.map((hint, i) => (
              <div key={i} className="bg-green-500/10 border border-green-500/20 rounded-lg p-3">
                <span className="text-green-400 font-medium">{hint.capability}</span>
                <p className="text-white/60 text-xs mt-1">来源：{hint.sourceAnchor}</p>
                <p className="text-white/70 text-sm mt-1">{hint.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {brief.rejectedCapabilities.length > 0 && (
        <div className="mb-4">
          <span className="text-red-400 font-medium text-sm">拒绝的能力</span>
          <div className="space-y-2 mt-2">
            {brief.rejectedCapabilities.map((rej, i) => (
              <div key={i} className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                <span className="text-red-400 font-medium">{rej.capability}</span>
                <p className="text-white/70 text-sm mt-1">{rej.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {brief.doNotInvent.length > 0 && (
        <div className="mb-4">
          <span className="text-yellow-400 font-medium text-sm">不要添加</span>
          <div className="flex flex-wrap gap-2 mt-2">
            {brief.doNotInvent.map((item, i) => (
              <span key={i} className="px-2 py-1 bg-yellow-500/30 rounded text-white/80 text-sm">
                {item}
              </span>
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