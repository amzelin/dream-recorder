import axios from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Lab root is server/ (go up 2 levels from dist/services/), repo root is parent of lab
const labRoot = path.resolve(__dirname, '..', '..')
const repoRoot = path.resolve(labRoot, '..')

const TEXT_API_KEY = process.env.TEXT_API_KEY || process.env.OPENAI_API_KEY || ''
const TEXT_BASE_URL = process.env.TEXT_BASE_URL?.trim() || process.env.OPENAI_BASE_URL?.trim() || ''
const DREAM_BRIEF_MODEL = process.env.DREAM_BRIEF_MODEL || process.env.TEXT_MODEL || 'gpt-5.5'
const DREAM_BRIEF_MAX_TOKENS = Number(process.env.DREAM_BRIEF_MAX_TOKENS || 4000)
const DREAM_BRIEF_TIMEOUT_MS = Number(process.env.DREAM_BRIEF_TIMEOUT_MS || 180000)

export interface DreamBrief {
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
  capabilityHints: CapabilityHint[]
  rejectedCapabilities: RejectedCapability[]
  doNotInvent: string[]
  sourceFidelityRisk: string
  confidence: number
  durationMs: number
}

export interface CapabilityHint {
  capability: string
  sourceAnchor: string
  reason: string
}

export interface RejectedCapability {
  capability: string
  reason: string
}

export interface NormalizeDreamOptions {
  slug?: string
  rawDream: string
  model?: string
  maxTokens?: number
  timeoutMs?: number
  targetDensity?: 'auto' | 'short' | 'medium' | 'rich'
  mode?: 'faithful' | 'expanded'
}

function buildPrompt(options: NormalizeDreamOptions): string {
  const { slug = `dream-${Date.now()}`, rawDream, mode = 'faithful', targetDensity = 'auto' } = options
  return `Normalize the user's raw dream into a dense, R4-ready Chinese dream paragraph for a later game-generation step.

This is a text-only preprocessing task. Do not write game code, game JSON, renderer instructions, puzzles, UI, or implementation notes.

Your role:
- Act like a careful dream editor who understands that the next system will build a side-scrolling interactive dream scene from your paragraph.
- The paragraph should feel like a richer dream report written by a person, not like a level design document.
- Your goal is stable information density: enough visible space, objects, change, and consequence for generation, without making the dream generic.

Return only one JSON object with this exact shape:
{
  "schemaVersion": "dream-brief-v1",
  "slug": "${slug}",
  "mode": "faithful|expanded",
  "sourceComplexity": "fragmentary|short|medium|rich",
  "densityLevel": "short-expanded|medium-balanced|rich-compressed",
  "sceneCountHint": "one-space|two-space|three-space|multi-space|flexible",
  "normalizedDream": "A natural Chinese dream paragraph for downstream generation.",
  "preservedCore": ["literal dream facts kept from the raw input"],
  "addedDetails": ["small spatial/sensory details added to stabilize visual readability"],
  "addedMajorBeats": ["major playable dream beats added in expanded mode"],
  "compressedOrOmittedDetails": ["details compressed or omitted, if any"],
  "visualAnchors": ["important visible objects/spaces/materials"],
  "interactionSeeds": ["possible source objects for interaction, still phrased as dream content"],
  "capabilityHints": [
    { "capability": "bodyTransformation|objectTransformation|environmentLevelChange|boundedViewReveal|objectBecomesPath|materialMotion|lightReveal|none", "sourceAnchor": "raw dream evidence", "reason": "why this capability fits this dream" }
  ],
  "rejectedCapabilities": [
    { "capability": "bodyTransformation|objectTransformation|environmentLevelChange|boundedViewReveal|objectBecomesPath|materialMotion|lightReveal", "reason": "why not to add this capability" }
  ],
  "doNotInvent": ["things the later generator should not assume"],
  "sourceFidelityRisk": "low|medium|high",
  "confidence": 0.0
}

Mode:
- mode argument: ${mode}
- faithful mode: clarify and densify the user's dream, but do not add major new plot beats or unrelated spaces.
- expanded mode: expand the dream into a richer playable dream brief with controlled density. Add source-grown space, consequence, transition, or 1-2 connected dream beats only when they make the central dream image clearer and more playable. Do not stop immediately after the central impossible image unless nothing else can grow from it without betraying the dream. Do not expand by piling up symbols, poetic fragments, or multiple strong images with no playable focus.
- normalizedDream must remain one natural Chinese dream paragraph, not a beat sheet, checklist, design document, or implementation plan.
- Do not force extra beats, transformations, paths, or scene changes if the raw dream does not support them. It is acceptable for addedMajorBeats to be short when stronger expansion would betray the dream.

Internal authoring process:
1. Identify the dream core: the literal event, the strange contradiction, the emotional temperature, and the objects or places that must not be replaced.
2. Decide the scope from the source. A small dream can stay one strong space in faithful mode; expanded mode may grow one or two consequences from the same source object. A richer dream should be organized around a small number of strong playable images rather than inflated.
3. Build a visible spatial chain before writing: starting place -> focal source object -> visible change process -> changed route/boundary/body/environment -> next noticeable consequence. This is private reasoning; do not output a plan.
4. Write the paragraph so the later generator can infer where the dreamer stands, what is near/far, what object changes, how the change moves through space, and what the dreamer naturally approaches next.
5. Remove generic game scaffolding. If an added event could happen in any dream, it is probably too generic.

NormalizedDream quality bar:
- It should contain a readable opening place, 2-5 concrete visual anchors, one central impossible change, and at least one visible consequence.
- It should describe external things changing in space, not only feelings, memories, or atmosphere.
- It should keep one main visual focus per space. If a space contains several important objects, make their relation clear: which object causes change, which object receives the change, and what the dreamer can approach next.
- If there is a transition, tie it to a dream object or boundary already present, such as a window, door, mirror, photograph, screen, water surface, ticket, shelf, bed, counter, path, or body state. Do not use a generic portal or right-edge exit.
- If an object becomes useful for movement or access, the paragraph must make that dependence natural: the object changes first, then the dreamer can reach, enter, cross, or notice something that was not available before.
- If no movement/access relation fits the dream, do not invent one. A strong single-space transformation is better than a fake multi-scene route.
- Scene richness should come from specific dream material and spatial consequences, not from adding random locations.

Capability awareness:
- The later R4 runtime can express body/form transformation, object transformation, water/light/material motion, environment level changes, bounded-view reveals through windows/mirrors/screens/doors, and original objects becoming paths or surfaces.
- These are affordances, not requirements. Do not add a transformation, rising water, mirror reveal, path surface, or form change merely because the engine can render it.
- Use a capability only when the raw dream explicitly contains it or strongly implies it. Every capabilityHints item must cite a sourceAnchor from the raw dream or from an added beat that directly grows from the raw dream.
- If a tempting capability would be generic or unsupported by the dream, put it in rejectedCapabilities with a reason.

Density target:
- targetDensity argument: ${targetDensity}
- In faithful mode, if the raw dream is fragmentary or one short event, make normalizedDream about 180-260 Chinese characters unless the source truly cannot support that.
- In faithful mode, if the raw dream has a few objects or two connected spaces, make normalizedDream about 260-360 Chinese characters.
- In faithful mode, if the raw dream already has many spaces/events, compress to about 360-480 Chinese characters.
- In expanded mode, if the raw dream is fragmentary or one short event, make normalizedDream about 280-360 Chinese characters.
- In expanded mode, if the raw dream has a few objects or two connected spaces, make normalizedDream about 320-420 Chinese characters.
- In expanded mode, if the raw dream already has many spaces/events, compress and organize to about 380-520 Chinese characters.
- Use the upper end only when the dream has clear scene changes or a strong object-bound transition. The goal is stable information density, not fixed length. Do not force three spaces when the dream is naturally one space.

Fidelity rules:
- Preserve the user's literal dream core, strange logic, scale, mood, and important named objects.
- You may add concrete spatial, sensory, material, or timing details only when they grow from the raw dream. List every meaningful addition in addedDetails.
- In expanded mode, list new playable events or space transitions in addedMajorBeats. Keep sourceFidelityRisk honest.
- Do not add generic stairs, ropes, dangling balls, rain curtains, buttons, right-edge exits, portals, quests, tutorials, enemies, or normal game objectives unless the raw dream strongly implies them.
- Do not make the dream easier by removing its contradiction. If the dream says something impossible, keep the impossibility but make the image readable.
- Keep normalizedDream as a first-person or close third-person dream paragraph in Chinese. It should sound like a richer dream report, not a design document.
- interactionSeeds should name visible source objects from the dream, not invisible triggers or controls.
- doNotInvent should protect against likely wrong assumptions, such as adding unrelated places, forced platforms, or extra characters.

Expanded-mode growth discipline:
- For a short raw dream, expansion should usually add spatial consequence, not just prettier description. Ask: after the main impossible image appears, what visible thing changes next because of it?
- In expanded mode, a one-event dream usually needs one additional source-grown consequence or approach target after the central change: a changed boundary, a revealed nearby object, a reachable/unreachable place, a new body movement relation, or a visible material trace. Keep it natural and small.
- Added beats should connect through cause and material continuity. For example, if the source is a photo, later changes should grow from paper, light, frame, film, or the photographed space rather than from an unrelated staircase.
- Use three spaces only when the dream can naturally support three distinct readable places. Otherwise write a dense one- or two-space dream.
- Avoid overloaded expansion. A longer paragraph is worse if it gives the renderer many unrelated strong images and no clear priority. Prefer fewer, more legible objects with visible processes over abstract explanation or symbolic accumulation.

Raw user dream:
${rawDream}`
}

function getOutputDirs(slug: string) {
  const outputDir = path.join(labRoot, 'briefs', slug)
  const rawDir = path.join(repoRoot, '.tmp', 'r4-dream-brief-normalization', slug)
  return { outputDir, rawDir }
}

function readTextApiConfig(): { apiKey: string; apiMode: 'chat' | 'responses'; baseUrl: string; provider: string } {
  const normalizedBaseUrl = TEXT_BASE_URL.replace(/\/+$/u, '')
  const apiMode = /(^|\/)codex(?:-pro)?\/v1$/i.test(normalizedBaseUrl) ? 'responses' : 'chat'
  return { apiKey: TEXT_API_KEY, apiMode, baseUrl: TEXT_BASE_URL, provider: 'text' }
}

async function callTextApi(config: { apiKey: string; apiMode: 'chat' | 'responses'; baseUrl: string }, options: {
  model: string
  maxTokens: number
  timeoutMs: number
  prompt: string
}): Promise<{ rawText: string; text: string; ok: boolean; status: number; diagnostics: Record<string, unknown> }> {
  if (config.apiMode === 'responses') {
    return callResponsesCompletion(config, options)
  }
  return callChatCompletion(config, options)
}

async function callChatCompletion(config: { apiKey: string; baseUrl: string }, options: {
  model: string
  maxTokens: number
  timeoutMs: number
  prompt: string
}): Promise<{ rawText: string; text: string; ok: boolean; status: number; diagnostics: Record<string, unknown> }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs)

  try {
    const response = await axios.post(
      `${config.baseUrl}/chat/completions`,
      {
        model: options.model,
        messages: [
          { role: 'system', content: 'Return only the requested JSON object. No commentary or markdown.' },
          { role: 'user', content: options.prompt }
        ],
        temperature: 0.12,
        max_tokens: options.maxTokens
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey}`
        },
        timeout: options.timeoutMs,
        signal: controller.signal
      }
    )

    const rawText = JSON.stringify(response.data)
    const content = response.data?.choices?.[0]?.message?.content

    return {
      rawText,
      text: String(content ?? ''),
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      diagnostics: {}
    }
  } catch (error: unknown) {
    const err = error as { response?: { status?: number; data?: unknown }; message?: string; code?: string }
    return {
      rawText: JSON.stringify(err.response?.data ?? {}),
      text: '',
      ok: false,
      status: err.response?.status ?? 0,
      diagnostics: { error: err.message, code: err.code }
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function callResponsesCompletion(config: { apiKey: string; baseUrl: string }, options: {
  model: string
  maxTokens: number
  timeoutMs: number
  prompt: string
}): Promise<{ rawText: string; text: string; ok: boolean; status: number; diagnostics: Record<string, unknown> }> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs)

  try {
    const response = await axios.post(
      `${config.baseUrl}/responses`,
      {
        input: [{ role: 'user', content: [{ type: 'input_text', text: options.prompt }] }],
        instructions: 'Return only the requested JSON object. Do not include commentary, markdown, code fences, or tool calls.',
        max_output_tokens: options.maxTokens,
        model: options.model,
        stream: true
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.apiKey}`
        },
        timeout: options.timeoutMs,
        signal: controller.signal,
        responseType: 'stream'
      }
    )

    const rawText = await streamToString(response.data)
    let text = ''
    try {
      const parsed = JSON.parse(rawText)
      text = parsed.output_text ?? parsed.choices?.[0]?.message?.content ?? ''
    } catch {
      text = rawText
    }

    return {
      rawText,
      text,
      ok: true,
      status: 200,
      diagnostics: {}
    }
  } catch (error: unknown) {
    const err = error as { response?: { status?: number; data?: unknown }; message?: string }
    return {
      rawText: '',
      text: '',
      ok: false,
      status: err.response?.status ?? 0,
      diagnostics: { error: err.message }
    }
  } finally {
    clearTimeout(timeout)
  }
}

async function streamToString(stream: NodeJS.ReadableStream): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    stream.on('data', (chunk: Buffer) => chunks.push(chunk))
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    stream.on('error', reject)
  })
}

function parseGeneratedJson(text: string): Record<string, unknown> {
  const trimmed = String(text || '').trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const source = fenced ? fenced[1].trim() : trimmed
  return JSON.parse(extractFirstJsonObject(source))
}

function extractFirstJsonObject(text: string): string {
  const start = text.indexOf('{')
  if (start < 0) {
    return text
  }
  let depth = 0
  let inString = false
  let escaped = false
  for (let index = start; index < text.length; index += 1) {
    const char = text[index]
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (char === '"') {
        inString = false
      }
      continue
    }
    if (char === '"') {
      inString = true
      continue
    }
    if (char === '{') {
      depth += 1
    } else if (char === '}') {
      depth -= 1
      if (depth === 0) {
        return text.slice(start, index + 1)
      }
    }
  }
  return text.slice(start)
}

function countChars(value: string): number {
  return Array.from(String(value || '').trim()).length
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.map((item) => String(item || '').trim()).filter(Boolean).slice(0, 12)
}

function capabilityHintArray(value: unknown): CapabilityHint[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .map((item) => ({
      capability: String(item?.capability || '').trim(),
      sourceAnchor: String(item?.sourceAnchor || '').trim(),
      reason: String(item?.reason || '').trim()
    }))
    .filter((item) => item.capability && item.capability !== 'none')
    .slice(0, 10)
}

function rejectedCapabilityArray(value: unknown): RejectedCapability[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .map((item) => ({
      capability: String(item?.capability || '').trim(),
      reason: String(item?.reason || '').trim()
    }))
    .filter((item) => item.capability && item.reason)
    .slice(0, 10)
}

function enumValue(value: unknown, allowed: string[], fallback: string): string {
  const text = String(value || '').trim()
  return allowed.includes(text) ? text : fallback
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    return fallback
  }
  return Math.min(max, Math.max(min, number))
}

export async function normalizeDream(options: NormalizeDreamOptions): Promise<DreamBrief | null> {
  if (!TEXT_API_KEY || !TEXT_BASE_URL) {
    console.log('Text API not configured (TEXT_API_KEY/TEXT_BASE_URL or OPENAI_API_KEY/OPENAI_BASE_URL)')
    return null
  }

  const {
    slug = `dream-${Date.now()}`,
    rawDream,
    model = DREAM_BRIEF_MODEL,
    maxTokens = DREAM_BRIEF_MAX_TOKENS,
    timeoutMs = DREAM_BRIEF_TIMEOUT_MS,
    targetDensity = 'auto',
    mode = 'faithful'
  } = options

  const config = readTextApiConfig()
  const { outputDir, rawDir } = getOutputDirs(slug)
  const startedAt = Date.now()
  const prompt = buildPrompt(options)

  fs.mkdirSync(outputDir, { recursive: true })
  fs.mkdirSync(rawDir, { recursive: true })

  fs.writeFileSync(path.join(outputDir, 'prompt.txt'), prompt, 'utf8')
  fs.writeFileSync(path.join(outputDir, 'raw-dream.txt'), rawDream, 'utf8')

  const response = await callTextApi(config, { model, maxTokens, timeoutMs, prompt })
  fs.writeFileSync(path.join(rawDir, 'response.raw.txt'), response.rawText, 'utf8')

  if (!response.ok) {
    throw new Error(`Dream brief normalization failed: HTTP ${response.status}; raw=${path.relative(repoRoot, path.join(rawDir, 'response.raw.txt'))}`)
  }

  const responseText = config.apiMode === 'responses' ? response.text : extractChatCompletionText(response.rawText)
  fs.writeFileSync(path.join(outputDir, 'response.txt'), responseText, 'utf8')

  const parsed = parseGeneratedJson(responseText)
  const brief = normalizeBrief(parsed, { config, mode, model, rawDream, slug, startedAt, targetDensity })

  validateBrief(brief)

  fs.writeFileSync(path.join(outputDir, 'brief.json'), JSON.stringify(brief, null, 2), 'utf8')
  fs.writeFileSync(path.join(outputDir, 'normalized-dream.txt'), brief.normalizedDream.trim() + '\n', 'utf8')

  console.log(`Dream brief normalized in ${Date.now() - startedAt}ms via ${config.apiMode}`)
  console.log(`output: ${path.relative(repoRoot, outputDir)}`)
  console.log(`raw chars: ${countChars(rawDream)}; normalized chars: ${countChars(brief.normalizedDream)}`)

  return brief
}

function extractChatCompletionText(rawText: string): string {
  try {
    const parsed = JSON.parse(rawText)
    const content = parsed.choices?.[0]?.message?.content
    return Array.isArray(content)
      ? content.map((block) => (typeof block === 'string' ? block : block?.text ?? '')).join('\n')
      : String(content ?? '')
  } catch {
    return ''
  }
}

function normalizeBrief(
  parsed: Record<string, unknown>,
  {
    config,
    mode,
    model,
    rawDream,
    slug,
    startedAt,
    targetDensity
  }: {
    config: { apiKey: string; apiMode: string; baseUrl: string; provider: string }
    mode: string
    model: string
    rawDream: string
    slug: string
    startedAt: number
    targetDensity: string
  }
): DreamBrief {
  const brief = parsed && typeof parsed === 'object' ? parsed : {}
  const normalizedDream = String(brief.normalizedDream || '').trim()

  return {
    schemaVersion: 'dream-brief-v1',
    slug,
    mode,
    generatedAt: new Date().toISOString(),
    model,
    provider: config.provider,
    transport: config.apiMode,
    targetDensity,
    rawDream,
    rawCharCount: countChars(rawDream),
    normalizedDream,
    normalizedCharCount: countChars(normalizedDream),
    sourceComplexity: enumValue(brief.sourceComplexity, ['fragmentary', 'short', 'medium', 'rich'], 'medium'),
    densityLevel: enumValue(brief.densityLevel, ['short-expanded', 'medium-balanced', 'rich-compressed'], 'medium-balanced'),
    sceneCountHint: enumValue(brief.sceneCountHint, ['one-space', 'two-space', 'three-space', 'multi-space', 'flexible'], 'flexible'),
    preservedCore: stringArray(brief.preservedCore),
    addedDetails: stringArray(brief.addedDetails),
    addedMajorBeats: stringArray(brief.addedMajorBeats),
    compressedOrOmittedDetails: stringArray(brief.compressedOrOmittedDetails),
    visualAnchors: stringArray(brief.visualAnchors),
    interactionSeeds: stringArray(brief.interactionSeeds),
    capabilityHints: capabilityHintArray(brief.capabilityHints),
    rejectedCapabilities: rejectedCapabilityArray(brief.rejectedCapabilities),
    doNotInvent: stringArray(brief.doNotInvent),
    sourceFidelityRisk: enumValue(brief.sourceFidelityRisk, ['low', 'medium', 'high'], mode === 'expanded' ? 'medium' : 'low'),
    confidence: clampNumber(brief.confidence, 0, 1, 0.5),
    durationMs: Date.now() - startedAt
  }
}

function validateBrief(brief: DreamBrief): void {
  const errors: string[] = []
  if (!brief.normalizedDream || countChars(brief.normalizedDream) < 80) {
    errors.push('normalizedDream must contain at least 80 characters')
  }
  if (countChars(brief.normalizedDream) > 800) {
    errors.push('normalizedDream must stay under 800 characters')
  }
  if (brief.preservedCore.length === 0) {
    errors.push('preservedCore must record at least one kept dream fact')
  }
  if (brief.visualAnchors.length === 0) {
    errors.push('visualAnchors must include at least one visible dream anchor')
  }
  if (errors.length > 0) {
    throw new Error(`Dream brief validation failed: ${errors.join('; ')}`)
  }
}

export function isDreamBriefConfigured(): boolean {
  return Boolean(TEXT_API_KEY) && Boolean(TEXT_BASE_URL)
}

export function mockNormalizeDream(rawDream: string, mode: 'faithful' | 'expanded' = 'faithful'): DreamBrief {
  const rawCharCount = countChars(rawDream)

  let normalizedDream: string
  if (rawCharCount < 100) {
    normalizedDream = rawDream
  } else if (rawCharCount < 300) {
    normalizedDream = `${rawDream}。在这个梦境空间中，细节变得更加清晰和具体，视觉元素丰富而有序。`
  } else {
    normalizedDream = `${rawDream.substring(0, 200)}...梦境变得更加清晰和具体，视觉元素丰富而有序。`
  }

  return {
    schemaVersion: 'dream-brief-v1',
    slug: `mock-${Date.now()}`,
    mode,
    generatedAt: new Date().toISOString(),
    model: 'mock',
    provider: 'mock',
    transport: 'mock',
    targetDensity: 'auto',
    rawDream,
    rawCharCount,
    normalizedDream,
    normalizedCharCount: countChars(normalizedDream),
    sourceComplexity: rawCharCount < 100 ? 'fragmentary' : rawCharCount < 300 ? 'short' : 'medium',
    densityLevel: 'medium-balanced',
    sceneCountHint: 'one-space',
    preservedCore: [rawDream.substring(0, Math.min(50, rawCharCount))],
    addedDetails: ['梦境空间的具体细节'],
    addedMajorBeats: [],
    compressedOrOmittedDetails: [],
    visualAnchors: ['梦境主体'],
    interactionSeeds: [],
    capabilityHints: [],
    rejectedCapabilities: [],
    doNotInvent: [],
    sourceFidelityRisk: 'low',
    confidence: 0.4,
    durationMs: 100
  }
}