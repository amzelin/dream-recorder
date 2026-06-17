# DreamRecorder 项目记忆

## 项目概述
梦境游戏 App - 将用户梦境（语音/涂鸦）转化为结构化数据，用于生成2D小游戏。

**项目路径**: `D:\MyAiProject\DreamRecorder\`

---

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React + Vite + TypeScript + TailwindCSS + lucide-react |
| 后端 | Express.js + TypeScript |
| 端口 | 前端 5173, 后端 3001 |

---

## 核心功能

1. **语音记录梦境** → 百度语音识别 → MiniMax结构化
2. **涂鸦记录梦境** → Qwen-VL图像理解 → MiniMax结构化

---

## 已接入API

| 服务 | 环境变量 | 用途 |
|------|----------|------|
| 百度语音 | `BAIDU_API_KEY`, `BAIDU_SECRET_KEY` | 语音转文字 |
| MiniMax | `MINIMAX_API_KEY`, `MINIMAX_BASE_URL`, `MINIMAX_MODEL` | 梦境结构化 |
| Qwen VL | `QWEN_API_KEY`, `QWEN_VL_MODEL=qwen-vl-plus` | 涂鸦图像理解 |

---

## 后端接口

| 接口 | 说明 |
|------|------|
| `POST /api/speech-to-text` | 语音识别（百度） |
| `POST /api/analyze-sketch` | 涂鸦分析（旧接口） |
| `POST /api/structure-dream` | 结构化梦境（MiniMax） |
| `POST /api/vision/analyze-doodle` | Qwen-VL图像理解 |
| `POST /api/dream/from-doodle` | 从视觉结果生成DreamData |

---

## 前端组件

| 组件 | 说明 |
|------|------|
| `src/components/DreamInputHome.tsx` | 主页入口 |
| `src/components/VoiceDreamInput.tsx` | 语音录音页 |
| `src/components/SketchDreamInput.tsx` | 涂鸦绘画页 |

---

## 问题排查经验

### 1. 百度语音 - WAV 3311错误
**问题**: WAV文件返回 `err_no: 3311 param rate invalid`

**原因**: 百度API对WAV格式不接受`len`参数

**解决**: [server/services/baiduSpeech.ts](server/services/baiduSpeech.ts)
```typescript
if (format !== 'wav') {
  params.len = dataToSend.length  // WAV格式不传len
}
```

### 2. Qwen VL - 404错误
**问题**: API返回 `404 Not Found`

**原因**: `QWEN_VL_MODEL`用了完整URL而非模型名

**解决**: `.env`中设置 `QWEN_VL_MODEL=qwen-vl-plus`

### 3. Qwen VL - 400错误
**问题**: API返回 `400 Bad Request`

**原因**: 消息格式错误（text在image前）；图片太小（需>10x10）

**解决**: [server/services/qwenVision.ts](server/services/qwenVision.ts)
```typescript
content: [
  { type: 'image_url', image_url: { url: `data:image/png;base64,...` }},
  { type: 'text', text: promptText }
]
```

### 4. 端口冲突 - EADDRINUSE
**解决**:
```bash
netstat -ano | grep 3001
taskkill //PID <PID> //F
```

### 5. MiniMax - 404错误
**原因**: `MINIMAX_BASE_URL`错误

**解决**: `https://api.minimaxi.com/v1`（注意是minimaxi非minimaxi.com）

---

## 记忆文件管理

- **路径**: `D:\MyAiProject\DreamRecorder\.claude\memory\MEMORY.md`
- **来源**: 原位于 `C:\Users\Lenovo\.claude\projects\`，后迁移至项目工作路径
- **结构**: 整合为单一文件，包含项目概述、API配置、问题经验

---

## 定时任务

- **ID**: `84057ca2`
- **间隔**: 每10分钟 (`*/10 * * * *`)
- **用途**: 自动整理对话新内容到 `MEMORY.md`
- **持久化**: 是
- **限制**: 7天后自动过期，需重新设置

---

## 服务启动信息

| 服务 | 地址 |
|------|------|
| 前端 | http://localhost:5173 |
| 后端API | http://localhost:3001 |

**启动命令**:
```bash
# 后端
cd D:\MyAiProject\DreamRecorder\server && npm run build && node dist/index.js

# 前端
cd D:\MyAiProject\DreamRecorder && npm run dev
```

---

## 局域网共享测试

**需求**：让其他设备访问本机前端进行测试

**方法**：
```bash
# 前端允许外部访问
npm run dev -- --host

# 查看本机IP
ipconfig  # 找到 IPv4 地址，如 192.168.1.100

# 其他设备访问
http://192.168.1.100:5173
```

**注意**：
- 防火墙需开放5173和3001端口
- 其他设备需在同一局域网内
- 仅限开发测试环境使用

---

## 提示词配置位置

| 提示词 | 文件路径 | 行号 | 用途 |
|--------|----------|------|------|
| `SYSTEM_PROMPT` | `server/index.ts` | 29 | MiniMax梦境结构化 |
| `SKETCH_ANALYZE_PROMPT` | `server/index.ts` | 113 | 旧版涂鸦分析 |
| `DOODLE_ANALYSIS_PROMPT` | `server/services/qwenVision.ts` | 21 | Qwen-VL图像理解 |