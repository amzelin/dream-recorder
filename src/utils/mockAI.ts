import { DreamData } from '../types/dream'

export const mockTranscribe = (): Promise<string> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve('我梦见自己在一片星空中飞翔，周围有很多闪烁的星星和彩虹色的云朵。有一个金色的龙在云层间穿梭，它的鳞片闪闪发光。我感觉非常平静和自由。')
    }, 1500)
  })
}

export const mockGenerateDreamFromVoice = (rawText: string): Promise<DreamData> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        id: crypto.randomUUID(),
        inputType: 'voice',
        rawText,
        keywords: '星空, 龙, 云朵',
        dreamText: '星空之梦 - 一段美丽的星空之旅，你在梦境中化身为星空的旅者，与一条金色的巨龙在彩虹般的云层中遨游。',
        scene: '彩虹云层与星河流淌的空间',
        characters: ['金色巨龙', '星空中的自己'],
        objects: ['星星', '彩虹色的云朵', '金色的龙鳞'],
        events: ['飞翔', '与龙遨游', '穿越星海'],
        mood: '平静、神秘、梦幻',
        gameGenre: '冒险探索',
        gameElements: ['飞行系统', '龙骑士养成', '星图收集'],
        createdAt: new Date()
      })
    }, 2000)
  })
}

export const mockGenerateDreamFromSketch = (keywords: string, _imageBase64?: string): Promise<DreamData> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        id: crypto.randomUUID(),
        inputType: 'sketch',
        rawText: '',
        imageBase64: _imageBase64,
        keywords,
        dreamText: `神秘的涂鸦世界 - 根据你提供的涂鸦关键词"${keywords}"，AI 识别出了一个富有想象力的梦境场景。`,
        scene: '混沌与色彩斑斓的空间',
        characters: ['抽象形状', '想象的生物'],
        objects: ['抽象符号', '色彩斑斓的背景元素'],
        events: ['形状变换', '色彩流动'],
        mood: '好奇、兴奋、沉思',
        gameGenre: '解谜创造',
        gameElements: ['图形组合', '色彩解谜', '创意构建'],
        createdAt: new Date()
      })
    }, 2000)
  })
}