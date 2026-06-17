import axios from 'axios'

const BAIDU_API_KEY = process.env.BAIDU_API_KEY || ''
const BAIDU_SECRET_KEY = process.env.BAIDU_SECRET_KEY || ''
const BAIDU_CUID = process.env.BAIDU_CUID || 'dream_game_demo_user'

interface BaiduTokenCache {
  accessToken: string
  expiresAt: number
}

let tokenCache: BaiduTokenCache | null = null

export async function getBaiduAccessToken(): Promise<string | null> {
  if (tokenCache && tokenCache.expiresAt > Date.now()) {
    return tokenCache.accessToken
  }

  if (!BAIDU_API_KEY || !BAIDU_SECRET_KEY) {
    console.log('Baidu API credentials not configured')
    return null
  }

  try {
    const response = await axios.post(
      'https://aip.baidubce.com/oauth/2.0/token',
      null,
      {
        params: {
          grant_type: 'client_credentials',
          client_id: BAIDU_API_KEY,
          client_secret: BAIDU_SECRET_KEY
        },
        timeout: 10000
      }
    )

    const { access_token, expires_in } = response.data

    if (access_token) {
      tokenCache = {
        accessToken: access_token,
        expiresAt: Date.now() + (expires_in - 60) * 1000
      }
      console.log('Baidu access token obtained successfully')
      return access_token
    }

    return null
  } catch (error) {
    console.error('Failed to get Baidu access token:', error)
    return null
  }
}

export async function transcribeWithBaidu(
  audioBuffer: Buffer,
  format: string,
  rate: number
): Promise<string | null> {
  const accessToken = await getBaiduAccessToken()

  if (!accessToken) {
    return null
  }

  try {
    let dataToSend: Buffer
    let contentType: string

    if (format === 'wav') {
      // Strip WAV header (44 bytes) and send raw PCM data
      dataToSend = audioBuffer.slice(44)
    } else {
      dataToSend = audioBuffer
    }
    contentType = `audio/pcm; rate=16000`

    const params: Record<string, string | number> = {
      dev_pid: 1537,
      format: 'pcm',
      rate: 16000,
      token: accessToken,
      cuid: BAIDU_CUID
    }

    if (format !== 'wav') {
      params.len = dataToSend.length
    }

    const response = await axios.post(
      'https://vop.baidu.com/server_api',
      dataToSend,
      {
        params,
        headers: {
          'Content-Type': contentType
        },
        timeout: 30000
      }
    )

    console.log('Baidu API response:', JSON.stringify(response.data))

    if (response.data.err_no === 0 || response.data.errno === 0) {
      const result = response.data.result
      if (result && Array.isArray(result)) {
        return result[0]
      }
    }

    console.error('Baidu API error:', response.data)
    return null
  } catch (error) {
    console.error('Baidu transcription error:', error)
    return null
  }
}

export function isBaiduConfigured(): boolean {
  return Boolean(BAIDU_API_KEY && BAIDU_SECRET_KEY)
}