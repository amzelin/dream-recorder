import express, { Request, Response } from 'express'
import cors from 'cors'
import axios from 'axios'
import dotenv from 'dotenv'
import multer from 'multer'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json({ limit: '10mb' }))

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
})

app.get('/', (_req, res) => {
  res.json({ status: 'ok', message: 'Dream Recorder API is running' })
})

const MINIMAX_API_KEY = process.env.MINIMAX_API_KEY || ''
const MINIMAX_BASE_URL = process.env.MINIMAX_BASE_URL || 'https://api.minimax.io/v1'
const MINIMAX_MODEL = process.env.MINIMAX_MODEL || 'MiniMax-M2.7'
const QWEN_API_KEY = process.env.QWEN_API_KEY || ''

const SYSTEM_PROMPT = `你是一个"梦境记录 App"的梦境结构化整理器。

你的任务是：将用户输入的梦境内容整理为清晰、稳定、可追溯的结构化梦境数据。

用户输入可能来自：
1. 语音转文字内容；
2. 涂鸦图像理解结果；
3. 用户补充的关键词；
4. 用户手动输入的梦境片段；
5. 用户补充说明。

请注意：
* 你的任务只是在"梦境记录与梦境理解"层面对内容进行整理；
* 不要进行游戏类型判断；
* 不要设计游戏玩法；
* 不要设计任务、道具、NPC、关卡、地图或交互机制；
* 不要输出任何 gameGenre、gameElements、missions、mechanics、items、npcs、visualStyle 等字段；
* 后续如果需要生成游戏，会由另一个模块基于你的结构化结果继续处理；
* 你需要尽量保留梦境原本的跳跃感、模糊感和非逻辑性；
* 可以进行轻度整理，但不要过度编造；
* 如果某些信息不明确，请使用"未明确提及"或空数组 []；
* 输出必须是合法 JSON；
* 不要输出 Markdown；
* 不要输出解释文字；
* 不要在 JSON 外添加任何内容。

请严格按照以下 JSON 格式输出：

{
"dreamText": "将用户输入整理后的完整梦境描述，语言自然、清晰，保留梦境的跳跃感和氛围感",
"summary": "对梦境的简短概括，不超过60字",
"scene": "梦境的主要场景，例如：夜晚森林、废弃学校、海边城市、无限走廊等",
"locations": [
"梦境中出现的具体空间或地点"
],
"characters": [
"梦境中出现的角色，例如：我、黑猫、陌生人、朋友等"
],
"objects": [
"梦境中出现的重要物体，例如：门、钥匙、月亮、楼梯、镜子、船等"
],
"events": [
"梦境中发生的关键事件，按照大致顺序排列"
],
"mood": [
"梦境的情绪氛围，例如：紧张、孤独、神秘、温暖、混乱、压抑、梦幻等"
],
"sensoryDetails": {
"visual": [
"可见的颜色、光线、形状、空间画面等"
],
"sound": [
"梦境中出现或暗示的声音"
],
"touch": [
"触觉、温度、重量、身体感受等"
],
"motion": [
"飞行、坠落、奔跑、漂浮、追逐等运动感"
]
},
"spatialRelations": [
"梦境中空间之间的关系，例如：走廊尽头通向海边、门后是陌生房间等"
],
"symbols": [
"梦境中反复出现或具有象征意味的元素，例如：门、猫、水、楼梯、镜子等"
],
"uncertainties": [
"模型无法确定或用户表达模糊的地方"
],
"sourceSignals": {
"inputType": "voice/sketch/text/mixed",
"keywordsUsed": [
"实际用于辅助理解的关键词"
],
"userNoteUsed": "用户补充说明中被用于理解梦境的内容"
},
"confidence": {
"scene": "高/中/低",
"characters": "高/中/低",
"events": "高/中/低",
"overall": "高/中/低"
}
}

额外要求：
1. 所有数组字段即使没有内容，也必须返回空数组 []；
2. 所有字符串字段即使信息不明确，也必须返回"未明确提及"；
3. 不要输出任何游戏设计字段；
4. 不要输出 gameGenre；
5. 不要输出 gameElements；
6. 不要输出 visualStyle；
7. 不要输出 missions；
8. 不要输出 mechanics；
9. 不要输出 player、npcs、items；
10. 不要把梦境强行解释成游戏关卡；
11. 不要加入恐怖、暴力、血腥等过度内容，除非用户原始梦境中明确出现；
12. 如果关键词与 rawText 冲突，请优先相信 rawText。`

const SKETCH_ANALYZE_PROMPT = `你是一个梦境图像分析师。你的任务是根据用户提供的涂鸦图像和相关信息，描述这个涂鸦可能代表的梦境场景。

请注意：
- 用户可能提供了关键词，也可能没有提供。
- 关键词只是辅助理解涂鸦的线索，不是必填信息。
- 如果关键词为空，请根据图像内容和用户补充说明进行分析。
- 如果用户补充说明也为空，请仅根据图像内容做谨慎描述，不要过度编造。
- 如果关键词与图像理解冲突，请优先保守表达，避免强行加入不确定内容。
- 保持描述简洁，提取关键元素。
- 不要输出任何游戏设计相关的内容。

请以 JSON 格式输出：

{
"description": "对涂鸦梦境的口头描述，基于图像内容、用户关键词和补充说明",
"scene": "推断的主要场景",
"objects": ["推断出的主要物体"],
"characters": ["推断出的角色"],
"mood": ["推断的情绪氛围"],
"visualElements": ["可见的图像元素"],
"uncertainties": ["不确定或需要用户确认的内容"]
}

额外要求：
1. 所有数组字段即使没有内容，也必须返回空数组 []；
2. 所有字符串字段即使信息不明确，也必须返回"未明确提及"；
3. 不要输出 Markdown；
4. 不要输出 JSON 外的任何内容。`

interface SpeechToTextResponse {
  text: string
}

interface AnalyzeSketchRequest {
  imageBase64?: string
  keywords?: string[]
  userNote?: string
}

interface AnalyzeSketchResponse {
  description: string
  scene: string
  objects: string[]
  characters: string[]
  mood: string[]
  visualElements: string[]
  uncertainties: string[]
}

interface StructureDreamRequest {
  inputType: 'voice' | 'sketch'
  rawText: string
  keywords?: string[]
  userNote?: string
  imageBase64?: string
}

interface NormalizeDreamRequest {
  rawDream: string
  slug?: string
  mode?: 'faithful' | 'expanded'
  targetDensity?: 'auto' | 'short' | 'medium' | 'rich'
}

function mockTranscribe(): string {
  return '我梦见自己在一片星空中飞翔，周围有很多闪烁的星星和彩虹色的云朵。有一个金色的龙在云层间穿梭，它的鳞片闪闪发光。我感觉非常平静和自由。'
}

function mockAnalyzeSketch(keywords: string[] | undefined, userNote?: string): AnalyzeSketchResponse {
  const keywordStr = Array.isArray(keywords) && keywords.length > 0
    ? keywords.join('、')
    : '奇异的形状'
  return {
    description: `用户描述了一个神秘的空间，里面充满了${keywordStr}。${userNote || '整体氛围充满想象力。'}`,
    scene: '色彩斑斓的梦境空间',
    objects: ['抽象形状', '发光体', '漂浮的平台'],
    characters: ['想象的生物', '光影构成的存在'],
    mood: ['神秘', '好奇', '梦幻'],
    visualElements: ['抽象线条', '模糊轮廓', '光影变化'],
    uncertainties: ['具体形状难以辨认', '空间关系不明确']
  }
}

function mockStructureDream(inputType: 'voice' | 'sketch', rawText: string, keywords: string[]): Record<string, unknown> {
  const baseData = {
    id: crypto.randomUUID(),
    inputType,
    rawText,
    keywords: keywords || [],
    userNote: '',
    createdAt: new Date().toISOString()
  }

  if (inputType === 'voice') {
    return {
      ...baseData,
      dreamText: '你在梦境中化身为星空的旅者，与一条金色的巨龙在彩虹般的云层中遨游。星星闪烁，云朵流动，你感到前所未有的平静和自由。',
      summary: '在星空和彩虹云层中与金色巨龙相遇飞翔',
      scene: '彩虹云层与星河流淌的空间',
      locations: ['星空', '彩虹云层', '星海'],
      characters: ['金色的龙', '星空中的自己'],
      objects: ['星星', '彩虹色的云朵', '金色的龙鳞'],
      events: ['在星空中飞翔', '看到金色的龙穿梭云层', '感到平静和自由'],
      mood: ['平静', '自由', '梦幻'],
      sensoryDetails: {
        visual: ['闪烁的星星', '彩虹色云朵', '金色龙鳞发光'],
        sound: [],
        touch: ['飞翔时的轻盈感', '云朵的柔软触感'],
        motion: ['飞行', '穿梭', '漂浮']
      },
      spatialRelations: ['云层漂浮在星空之间', '金色的龙在云层间移动'],
      symbols: ['星空', '龙', '云朵', '飞翔'],
      uncertainties: [],
      sourceSignals: {
        inputType,
        keywordsUsed: keywords || [],
        userNoteUsed: ''
      },
      confidence: { scene: '高', characters: '高', events: '中', overall: '高' }
    }
  }

  return {
    ...baseData,
    dreamText: '你描绘了一个充满想象的空间，里面有抽象的形状和奇异的色彩。形状变换，色彩流动，整体氛围充满童趣和探索感。',
    summary: '充满抽象形状和奇异色彩的涂鸦空间',
    scene: '混沌与色彩斑斓的空间',
    locations: ['色彩空间', '抽象领域'],
    characters: ['抽象形状', '想象的生物'],
    objects: ['抽象符号', '色彩斑斓的背景元素'],
    events: ['形状变换', '色彩流动'],
    mood: ['好奇', '兴奋', '沉思'],
    sensoryDetails: {
      visual: ['抽象线条', '鲜艳色彩', '变形物体'],
      sound: [],
      touch: [],
      motion: ['变换', '流动', '漂浮']
    },
    spatialRelations: ['不同色彩区域相互连接'],
    symbols: ['形状', '色彩', '变换'],
    uncertainties: ['具体形状的意义不明确'],
    sourceSignals: {
      inputType,
      keywordsUsed: keywords || [],
      userNoteUsed: ''
    },
    confidence: { scene: '中', characters: '中', events: '低', overall: '中' }
  }
}

async function callMiniMax(prompt: string, systemPrompt: string): Promise<string> {
  if (!MINIMAX_API_KEY) {
    throw new Error('MINIMAX_API_KEY not configured')
  }

  const response = await axios.post(
    `${MINIMAX_BASE_URL}/chat/completions`,
    {
      model: MINIMAX_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7
    },
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${MINIMAX_API_KEY}`
      },
      timeout: 30000
    }
  )

  return response.data.choices?.[0]?.message?.content || ''
}

function parseJSONResponse(content: string): Record<string, unknown> {
  let jsonStr = content.trim()

  const jsonMatch = jsonStr.match(/```json\n([\s\S]*?)\n```/)
  if (jsonMatch) {
    jsonStr = jsonMatch[1]
  }

  const firstBrace = jsonStr.indexOf('{')
  const lastBrace = jsonStr.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace !== -1) {
    jsonStr = jsonStr.slice(firstBrace, lastBrace + 1)
  }

  return JSON.parse(jsonStr)
}

app.post('/api/speech-to-text', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No audio file provided' })
      return
    }

    const fileName = req.file.originalname || ''
    const customFormat = req.body.format as string | undefined
    const isWav = customFormat === 'wav' || fileName.toLowerCase().endsWith('.wav')
    const format = isWav ? 'wav' : 'pcm'

    console.log(`Processing audio file: ${fileName}, format: ${format}`)

    const { isBaiduConfigured, transcribeWithBaidu } = await import('./services/baiduSpeech.js')

    if (isBaiduConfigured()) {
      const text = await transcribeWithBaidu(req.file.buffer, format, 16000)
      if (text) {
        console.log('Baidu transcription successful:', text.substring(0, 50))
        res.json({ text })
        return
      }
    }

    const mockText = mockTranscribe()
    console.log('Using mock transcription')
    res.json({ text: mockText, mock: true })
  } catch (error) {
    console.error('Speech to text error:', error)
    res.status(500).json({ error: 'Speech recognition failed' })
  }
})

app.post('/api/analyze-sketch', async (req: Request<{}, {}, AnalyzeSketchRequest>, res: Response) => {
  try {
    const { keywords = [], userNote = '' } = req.body

    if (MINIMAX_API_KEY) {
      try {
        const keywordStr = Array.isArray(keywords) ? keywords.filter(Boolean).join('、') : '未提供'
        const userInput = [
          `涂鸦关键词：${keywordStr}`,
          `用户补充说明：${userNote || '未提供'}`
        ].join('\n')
        const content = await callMiniMax(userInput, SKETCH_ANALYZE_PROMPT)
        const result = parseJSONResponse(content)
        res.json(result)
        return
      } catch (e) {
        console.error('MiniMax sketch analysis failed:', e)
      }
    }

    const mockResult = mockAnalyzeSketch(keywords, userNote)
    res.json({ ...mockResult, mock: true })
  } catch (error) {
    console.error('Analyze sketch error:', error)
    res.status(500).json({ error: 'Sketch analysis failed' })
  }
})

app.post('/api/structure-dream', async (req: Request<{}, {}, StructureDreamRequest>, res: Response) => {
  try {
    const { inputType, rawText, keywords = [], userNote = '', imageBase64 } = req.body

    if (!rawText && !imageBase64) {
      res.status(400).json({ error: 'rawText or imageBase64 is required' })
      return
    }

    if (!MINIMAX_API_KEY) {
      const mockData = mockStructureDream(inputType, rawText, keywords)
      res.json({ ...mockData, mock: true })
      return
    }

    try {
      const userInput = buildUserInput(inputType, rawText, keywords, userNote, imageBase64)
      const content = await callMiniMax(userInput, SYSTEM_PROMPT)
      const result = parseJSONResponse(content)

      const dreamData = {
        ...result,
        id: crypto.randomUUID(),
        inputType,
        rawText,
        keywords,
        userNote: userNote || '',
        createdAt: new Date().toISOString()
      }

      res.json(dreamData)
    } catch (apiError) {
      console.error('MiniMax API call failed, using mock:', apiError)
      const mockData = mockStructureDream(inputType, rawText, keywords)
      res.json({ ...mockData, mock: true, apiError: true })
    }
  } catch (error) {
    console.error('Structure dream error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

function buildUserInput(
  inputType: 'voice' | 'sketch',
  rawText: string,
  keywords: string[],
  userNote?: string,
  _imageBase64?: string
): string {
  const parts: string[] = []

  const keywordStr = Array.isArray(keywords) && keywords.length > 0
    ? keywords.filter(Boolean).join('、')
    : '未提供'

  if (inputType === 'voice') {
    parts.push(`语音转写的梦境描述：${rawText}`)
  } else {
    parts.push(`涂鸦描述：${keywordStr}。`)
    if (rawText) {
      parts.push(`用户补充的文本：${rawText}`)
    }
  }

  if (userNote) {
    parts.push(`用户补充说明：${userNote}`)
  }

  if (Array.isArray(keywords) && keywords.length > 0) {
    parts.push(`关键词标签：${keywordStr}`)
  }

  return parts.join('\n')
}

app.post('/api/normalize-dream', async (req: Request<{}, {}, NormalizeDreamRequest>, res: Response) => {
  try {
    const { rawDream, slug, mode = 'faithful', targetDensity = 'auto' } = req.body
    console.log('Received normalize-dream request:', { rawDreamLength: rawDream?.length, slug, mode, targetDensity })

    if (!rawDream) {
      res.status(400).json({ error: 'rawDream is required' })
      return
    }

    const { normalizeDream, isDreamBriefConfigured, mockNormalizeDream } = await import('./services/dreamBrief.js')

    if (!isDreamBriefConfigured()) {
      console.log('Dream brief API not configured, using mock')
      const mockResult = mockNormalizeDream(rawDream, mode)
      res.json({ ...mockResult, mock: true })
      return
    }

    try {
      const result = await normalizeDream({
        rawDream,
        slug: slug || `dream-${Date.now()}`,
        mode,
        targetDensity
      })

      if (result) {
        console.log('Dream normalization successful')
        res.json(result)
        return
      }
    } catch (e) {
      console.error('Dream normalization failed:', e)
    }

    const mockResult = mockNormalizeDream(rawDream, mode)
    res.json({ ...mockResult, mock: true, apiError: true })
  } catch (error) {
    console.error('Normalize dream error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// 生成梦境标题
function validateDreamTitle(title: string): string {
  if (!title) return ''
  // 去除空格和标点
  let cleaned = title.replace(/[\s\p{P}]/gu, '')
  // 去除冗余词
  const冗余词 = ['我梦见', '梦见', '用户梦见', '一个关于', '关于', '的', '是', '在']
  for (const word of 冗余词) {
    if (cleaned.includes(word)) {
      cleaned = cleaned.replace(new RegExp(word, 'g'), '')
    }
  }
  return cleaned.trim()
}

function countChineseChars(str: string): number {
  return (str.match(/[一-鿿]/g) || []).length
}

function compressTitle(title: string, maxLen: number = 10): string {
  if (countChineseChars(title) <= maxLen) return title
  // 简单压缩：取前 maxLen 个中文字符
  let result = ''
  for (const char of title) {
    if (/[一-鿿]/.test(char)) {
      result += char
      if (countChineseChars(result) >= maxLen) break
    }
  }
  return result || title.substring(0, maxLen)
}

function fallbackDreamTitle(structure: any): string {
  if (!structure) return '未命名梦境'

  // 尝试 scene
  if (structure.scene && countChineseChars(structure.scene) <= 10) {
    return structure.scene
  }

  // 尝试 symbols 组合
  if (structure.symbols && structure.symbols.length > 0) {
    const symbols = structure.symbols.slice(0, 3)
    const combined = symbols.join('与')
    if (countChineseChars(combined) <= 10) {
      return combined
    }
    // 取前两个
    const two = symbols.slice(0, 2).join('与')
    if (countChineseChars(two) <= 10) {
      return two
    }
  }

  // 尝试 objects 组合
  if (structure.objects && structure.objects.length > 0) {
    const objects = structure.objects.slice(0, 2)
    const combined = objects.join('与')
    if (countChineseChars(combined) <= 10) {
      return combined
    }
  }

  // 尝试 locations + object
  if (structure.locations && structure.locations.length > 0 && structure.objects && structure.objects.length > 0) {
    const loc = structure.locations[0]
    const obj = structure.objects[0]
    const combined = loc + obj
    if (countChineseChars(combined) <= 10) {
      return combined
    }
  }

  // 尝试 characters + object
  if (structure.characters && structure.characters.length > 0 && structure.objects && structure.objects.length > 0) {
    const char = structure.characters[0]
    const obj = structure.objects[0]
    const combined = char + obj
    if (countChineseChars(combined) <= 10) {
      return combined
    }
  }

  return '未命名梦境'
}

interface GenerateTitleRequest {
  structure: {
    summary?: string
    scene?: string
    locations?: string[]
    characters?: string[]
    objects?: string[]
    events?: string[]
    mood?: string[]
    symbols?: string[]
    dreamText?: string
  }
}

app.post('/api/generate-dream-title', async (req: Request<{}, {}, GenerateTitleRequest>, res: Response) => {
  try {
    const { structure } = req.body

    if (!structure) {
      res.status(400).json({ error: 'structure is required' })
      return
    }

    console.log('Received generate-dream-title request')

    // 如果有 MiniMax API Key，调用 AI 生成
    if (MINIMAX_API_KEY) {
      try {
        const structureJson = JSON.stringify(structure, null, 2)
        const prompt = `你是一个梦境档案馆的标题生成器。

你的任务是根据梦境结构化内容，为该梦境生成一个适合卡片展示的中文短标题。

要求：
1. 标题必须严格在 10 个汉字以内；
2. 标题要像梦境标题，不要像摘要；
3. 标题应突出梦境中最有画面感的核心意象；
4. 优先使用场景、物体、角色、象征物组合成标题；
5. 不要使用完整句子；
6. 不要使用标点符号；
7. 不要出现"我梦见""用户梦见""一个关于"等表达；
8. 不要加入原梦境没有出现的关键元素；
9. 不要输出解释；
10. 不要输出 Markdown；
11. 只输出 JSON。

输出格式：
{"title": "不超过10字的标题"}

梦境结构化内容：
${structureJson}`

        const response = await axios.post(
          `${MINIMAX_BASE_URL}/text/chatcompletion_v2`,
          {
            model: MINIMAX_MODEL,
            messages: [
              { role: 'user', content: prompt }
            ]
          },
          {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${MINIMAX_API_KEY}`
            }
          }
        )

        const content = response.data.choices?.[0]?.message?.content
        if (content) {
          const parsed = JSON.parse(content)
          if (parsed.title) {
            const validated = validateDreamTitle(parsed.title)
            const final = compressTitle(validated, 10)
            if (final && final !== '未命名梦境') {
              res.json({ title: final })
              return
            }
          }
        }
      } catch (e) {
        console.error('MiniMax title generation failed:', e)
      }
    }

    // Fallback 本地生成
    const title = fallbackDreamTitle(structure)
    res.json({ title })
  } catch (error) {
    console.error('Generate dream title error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

app.post('/api/vision/analyze-doodle', async (req: Request, res: Response) => {
  try {
    const { imageBase64, keywords, userNote } = req.body

    if (!imageBase64) {
      res.status(400).json({ error: 'imageBase64 is required' })
      return
    }

    const keywordArray = Array.isArray(keywords) ? keywords : keywords ? [keywords] : []
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '')

    if (QWEN_API_KEY) {
      try {
        const { analyzeDoodleWithQwen } = await import('./services/qwenVision.js')
        const visionResult = await analyzeDoodleWithQwen(base64Data, keywordArray, userNote)

        if (visionResult) {
          console.log('Qwen vision analysis successful')
          res.json(visionResult)
          return
        }
      } catch (e) {
        console.error('Qwen vision analysis failed:', e)
      }
    }

    const { mockDoodleAnalysis } = await import('./services/qwenVision.js')
    const mockResult = mockDoodleAnalysis(keywordArray, userNote)
    res.json({ ...mockResult, mock: true })
  } catch (error) {
    console.error('Vision analyze error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

app.post('/api/dream/from-doodle', async (req: Request, res: Response) => {
  try {
    const { visionResult, keywords, userNote } = req.body

    if (!visionResult) {
      res.status(400).json({ error: 'visionResult is required' })
      return
    }

    const keywordString = Array.isArray(keywords) ? keywords.join('、') : (keywords || '')

    const rawText = [
      visionResult.visualDescription,
      visionResult.possibleScene !== '未明确提及' ? `场景：${visionResult.possibleScene}` : '',
      visionResult.detectedObjects.length > 0 ? `物体：${visionResult.detectedObjects.join('、')}` : '',
      visionResult.possibleCharacters.length > 0 ? `角色：${visionResult.possibleCharacters.join('、')}` : '',
      visionResult.mood.length > 0 ? `情绪：${visionResult.mood.join('、')}` : ''
    ].filter(Boolean).join('。')

    const combinedNote = [
      userNote,
      visionResult.uncertainties && visionResult.uncertainties.length > 0 ? `不确定的部分：${visionResult.uncertainties.join('、')}` : ''
    ].filter(Boolean).join('。')

    if (!MINIMAX_API_KEY) {
      const mockData = mockStructureDream('sketch', rawText, keywordString)
      res.json({ ...mockData, mock: true })
      return
    }

    try {
      const userInput = buildUserInput('sketch', rawText, keywordString, combinedNote)
      const content = await callMiniMax(userInput, SYSTEM_PROMPT)
      const result = parseJSONResponse(content)

      const dreamData = {
        ...result,
        id: crypto.randomUUID(),
        inputType: 'sketch',
        rawText,
        keywords: keywordString,
        userNote: combinedNote,
        createdAt: new Date().toISOString()
      }

      res.json(dreamData)
    } catch (apiError) {
      console.error('MiniMax API call failed:', apiError)
      const mockData = mockStructureDream('sketch', rawText, keywordString)
      res.json({ ...mockData, mock: true, apiError: true })
    }
  } catch (error) {
    console.error('Dream from doodle error:', error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
  console.log(`MiniMax API: ${MINIMAX_BASE_URL}`)
  console.log(`Baidu Speech: ${process.env.BAIDU_API_KEY ? 'configured' : 'not configured (using mock)'}`)
  console.log(`Qwen VL: ${process.env.QWEN_API_KEY ? 'configured' : 'not configured (using mock)'}`)
})