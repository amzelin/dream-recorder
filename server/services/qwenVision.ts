import axios from 'axios'

const QWEN_API_KEY = process.env.QWEN_API_KEY || ''
const QWEN_VL_MODEL = process.env.QWEN_VL_MODEL || 'qwen-vl-plus'

interface DoodleAnalysisResult {
  visualDescription: string
  possibleScene: string
  detectedObjects: string[]
  possibleCharacters: string[]
  mood: string[]
  visualElements: string[]
  uncertainties: string[]
}

interface QwenVisionRequest {
  imageBase64: string
  keywords: string[]
  userNote?: string
}

const DOODLE_ANALYSIS_PROMPT = `你是一个梦境涂鸦分析师。看到用户的涂鸦草图时，你需要：
1. 描述画面中可能呈现的内容（由于涂鸦可能抽象，请谨慎描述）
2. 识别可能存在的物体和角色
3. 推断可能的场景
4. 判断情绪氛围
5. 标记你不确定的部分

请以 JSON 格式输出：
{
  "visualDescription": "对涂鸦画面的描述",
  "possibleScene": "可能的梦境场景",
  "detectedObjects": ["可能的物体列表"],
  "possibleCharacters": ["可能的角色列表"],
  "mood": ["推断的情绪氛围"],
  "visualElements": ["可见的图像元素"],
  "uncertainties": ["不确定或需要用户确认的内容"]
}

要求：
- 所有数组字段即使没有内容，也必须返回空数组 []
- 所有字符串字段即使信息不明确，也必须返回"未明确提及"
- 不要输出 Markdown
- 不要输出 JSON 外的任何内容
- 不要输出任何游戏设计相关的内容`

export async function analyzeDoodleWithQwen(
  imageBase64: string,
  keywords: string[],
  userNote?: string
): Promise<DoodleAnalysisResult | null> {
  if (!QWEN_API_KEY) {
    console.log('Qwen API key not configured')
    return null
  }

  try {
    const keywordStr = keywords.length > 0 ? keywords.join('、') : '未提供'
    const userNoteStr = userNote || '未提供'

    const promptText = `${DOODLE_ANALYSIS_PROMPT}\n\n用户提供的关键词：${keywordStr}\n用户的补充说明：${userNoteStr}`

    const requestBody = {
      model: QWEN_VL_MODEL,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: `data:image/png;base64,${imageBase64}`
              }
            },
            {
              type: 'text',
              text: promptText
            }
          ]
        }
      ]
    }

    console.log('Qwen request body size:', JSON.stringify(requestBody).length)

    const response = await axios.post(
      'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
      requestBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${QWEN_API_KEY}`
        },
        timeout: 60000
      }
    )

    console.log('Qwen VL response:', JSON.stringify(response.data).substring(0, 500))

    const output = response.data?.choices?.[0]?.message?.content
    if (output) {
      return parseJsonResponse(output)
    }

    return null
  } catch (error) {
    console.error('Qwen VL analysis error:', error)
    return null
  }
}

function parseJsonResponse(content: string): DoodleAnalysisResult {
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

  try {
    return JSON.parse(jsonStr)
  } catch (e) {
    console.error('Failed to parse Qwen response as JSON:', jsonStr.substring(0, 100))
    return {
      visualDescription: '解析失败',
      possibleScene: '未明确提及',
      detectedObjects: [],
      possibleCharacters: [],
      mood: [],
      visualElements: [],
      uncertainties: ['JSON解析失败']
    }
  }
}

export function isQwenConfigured(): boolean {
  return Boolean(QWEN_API_KEY)
}

export function mockDoodleAnalysis(keywords: string[], userNote?: string): DoodleAnalysisResult {
  return {
    visualDescription: `一幅抽象风格的涂鸦，描绘了一个神秘的空间。${
      keywords.length > 0 ? `画面中可能包含 ${keywords.join('、')} 等元素。` : ''
    }`,
    possibleScene: '朦胧的梦境空间',
    detectedObjects: keywords.length > 0 ? keywords : ['抽象形状', '模糊轮廓'],
    possibleCharacters: ['难以辨认的身影'],
    mood: ['神秘', '好奇', '有些迷茫'],
    visualElements: ['抽象线条', '模糊轮廓', '光影变化'],
    uncertainties: ['具体形状难以确定', '颜色含义不明确']
  }
}