import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const labRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(labRoot, "..", "..");

const args = parseArgs(process.argv.slice(2));

if (args.help) {
  printUsage();
  process.exit(0);
}

const slug = args.slug || "dream-brief-smoke";
const rawDream = String(args.dream || "").trim();
const model = args.model || process.env.DREAM_BRIEF_MODEL || process.env.TEXT_MODEL || "gpt-5.5";
const maxTokens = Number(args["max-tokens"] || process.env.DREAM_BRIEF_MAX_TOKENS || 4000);
const timeoutMs = Number(args["timeout-ms"] || process.env.DREAM_BRIEF_TIMEOUT_MS || 180000);
const targetDensity = normalizeTargetDensity(args["target-density"] || process.env.DREAM_BRIEF_TARGET_DENSITY || "auto");
const mode = normalizeMode(args.mode || process.env.DREAM_BRIEF_MODE || "faithful");
const outputDir = path.join(labRoot, "briefs", slug);
const rawDir = path.join(repoRoot, ".tmp", "r4-dream-brief-normalization", slug);

await main();

async function main() {
  if (!rawDream) {
    throw new Error("Missing required --dream text. Brief normalization must start from the user's raw dream.");
  }

  const config = readTextApiConfig(args["api-mode"]);
  fs.mkdirSync(outputDir, { recursive: true });
  fs.mkdirSync(rawDir, { recursive: true });

  const prompt = buildPrompt({ mode, rawDream, slug, targetDensity });
  fs.writeFileSync(path.join(outputDir, "prompt.txt"), prompt, "utf8");
  fs.writeFileSync(path.join(outputDir, "raw-dream.txt"), rawDream, "utf8");

  const startedAt = Date.now();
  const response = await callText({ config, maxTokens, model, prompt, timeoutMs });
  fs.writeFileSync(path.join(rawDir, "response.raw.txt"), response.rawText, "utf8");
  writeResponseMeta({
    config,
    maxTokens,
    model,
    outputText: response.text || "",
    prompt,
    response,
    startedAt,
    timeoutMs,
  });
  if (!response.ok) {
    throw new Error(`Dream brief normalization failed: HTTP ${response.status}; raw=${path.relative(repoRoot, path.join(rawDir, "response.raw.txt"))}`);
  }

  const responseText = config.apiMode === "responses" ? response.text : extractChatCompletionText(response.rawText);
  fs.writeFileSync(path.join(outputDir, "response.txt"), responseText, "utf8");

  const parsed = parseGeneratedJson(responseText);
  const brief = normalizeBrief(parsed, { config, mode, model, rawDream, slug, startedAt, targetDensity });
  validateBrief(brief);

  fs.writeFileSync(path.join(outputDir, "brief.json"), JSON.stringify(brief, null, 2), "utf8");
  fs.writeFileSync(path.join(outputDir, "normalized-dream.txt"), brief.normalizedDream.trim() + "\n", "utf8");
  writeReadme({ brief, config, model, slug, startedAt });

  console.log(`Dream brief normalized in ${Date.now() - startedAt}ms via ${config.apiMode}`);
  console.log(`output: ${path.relative(repoRoot, outputDir)}`);
  console.log(`raw chars: ${countChars(rawDream)}; normalized chars: ${countChars(brief.normalizedDream)}`);
}

function buildPrompt({ mode, rawDream, slug, targetDensity }) {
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
${rawDream}`;
}

function normalizeBrief(parsed, { config, mode, model, rawDream, slug, startedAt, targetDensity }) {
  const brief = parsed && typeof parsed === "object" ? parsed : {};
  const normalizedDream = String(brief.normalizedDream || "").trim();
  return {
    schemaVersion: "dream-brief-v1",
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
    sourceComplexity: enumValue(brief.sourceComplexity, ["fragmentary", "short", "medium", "rich"], "medium"),
    densityLevel: enumValue(brief.densityLevel, ["short-expanded", "medium-balanced", "rich-compressed"], "medium-balanced"),
    sceneCountHint: enumValue(brief.sceneCountHint, ["one-space", "two-space", "three-space", "multi-space", "flexible"], "flexible"),
    preservedCore: stringArray(brief.preservedCore),
    addedDetails: stringArray(brief.addedDetails),
    addedMajorBeats: stringArray(brief.addedMajorBeats),
    compressedOrOmittedDetails: stringArray(brief.compressedOrOmittedDetails),
    visualAnchors: stringArray(brief.visualAnchors),
    interactionSeeds: stringArray(brief.interactionSeeds),
    capabilityHints: capabilityHintArray(brief.capabilityHints),
    rejectedCapabilities: rejectedCapabilityArray(brief.rejectedCapabilities),
    doNotInvent: stringArray(brief.doNotInvent),
    sourceFidelityRisk: enumValue(brief.sourceFidelityRisk, ["low", "medium", "high"], mode === "expanded" ? "medium" : "low"),
    confidence: clampNumber(brief.confidence, 0, 1, 0.5),
    durationMs: Date.now() - startedAt,
  };
}

function validateBrief(brief) {
  const errors = [];
  if (!brief.normalizedDream || countChars(brief.normalizedDream) < 80) {
    errors.push("normalizedDream must contain at least 80 characters");
  }
  if (countChars(brief.normalizedDream) > 800) {
    errors.push("normalizedDream must stay under 800 characters");
  }
  if (brief.preservedCore.length === 0) {
    errors.push("preservedCore must record at least one kept dream fact");
  }
  if (brief.visualAnchors.length === 0) {
    errors.push("visualAnchors must include at least one visible dream anchor");
  }
  if (errors.length > 0) {
    fs.writeFileSync(path.join(outputDir, "brief-validation.json"), JSON.stringify({ errors }, null, 2), "utf8");
    throw new Error(`Dream brief validation failed: ${errors.join("; ")}`);
  }
  fs.writeFileSync(path.join(outputDir, "brief-validation.json"), JSON.stringify({ errors: [] }, null, 2), "utf8");
}

function readTextApiConfig(apiModeArg) {
  const baseUrl = process.env.TEXT_BASE_URL?.trim() || process.env.OPENAI_BASE_URL?.trim();
  const apiKey = process.env.TEXT_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
  if (!baseUrl || !apiKey) {
    throw new Error("Missing TEXT_BASE_URL/TEXT_API_KEY or OPENAI_BASE_URL/OPENAI_API_KEY in environment.");
  }
  const normalizedBaseUrl = baseUrl.replace(/\/+$/u, "");
  const requested = String(apiModeArg || process.env.DREAM_BRIEF_API_MODE || process.env.TEXT_API_MODE || "auto")
    .trim()
    .toLowerCase();
  if (!["auto", "responses", "chat"].includes(requested)) {
    throw new Error("--api-mode must be auto, responses, or chat");
  }
  const apiMode = requested === "auto" ? (/(^|\/)codex(?:-pro)?\/v1$/i.test(normalizedBaseUrl) ? "responses" : "chat") : requested;
  return { apiKey, apiMode, baseUrl: normalizedBaseUrl, provider: "text" };
}

async function callText({ config, maxTokens, model, prompt, timeoutMs }) {
  return config.apiMode === "responses"
    ? fetchResponsesCompletion({
        body: {
          input: [{ role: "user", content: [{ type: "input_text", text: prompt }] }],
          instructions: "Return only the requested JSON object. Do not include commentary, markdown, code fences, or tool calls.",
          max_output_tokens: maxTokens,
          model,
          stream: true,
        },
        config,
        timeoutMs,
      })
    : fetchChatCompletion({
        body: {
          model,
          messages: [
            { role: "system", content: "Return only the requested JSON object. No commentary or markdown." },
            { role: "user", content: prompt },
          ],
          temperature: 0.12,
          max_tokens: maxTokens,
        },
        config,
        timeoutMs,
      });
}

async function fetchChatCompletion({ body, config, timeoutMs }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      body: JSON.stringify(body),
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json; charset=utf-8",
      },
      method: "POST",
      signal: controller.signal,
    });
    const rawText = await response.text();
    return {
      diagnostics: buildChatDiagnostics(rawText),
      ok: response.ok,
      rawText,
      status: response.status,
      text: "",
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchResponsesCompletion({ body, config, timeoutMs }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${config.baseUrl}/responses`, {
      body: JSON.stringify(body),
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json; charset=utf-8",
      },
      method: "POST",
      signal: controller.signal,
    });
    if (!response.ok || !response.body) {
      const rawText = await response.text();
      return {
        diagnostics: { hasBody: Boolean(response.body) },
        ok: false,
        rawText,
        status: response.status,
        text: "",
      };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const state = {
      buffer: "",
      completedEventReceived: false,
      completedText: "",
      errors: [],
      eventTypes: {},
      incompleteDetails: null,
      lastEventTypes: [],
      parseErrorCount: 0,
      rawText: "",
      responseId: null,
      responseStatus: null,
      text: "",
      usage: null,
    };
    let interruptedError = null;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        const chunk = decoder.decode(value, { stream: true });
        state.rawText += chunk;
        state.buffer += chunk;
        consumeResponsesSseBuffer(state, false);
      }
    } catch (error) {
      interruptedError = error;
    }
    state.buffer += decoder.decode();
    consumeResponsesSseBuffer(state, true);

    const text = state.text || state.completedText;
    return {
      diagnostics: buildResponsesDiagnostics(state, interruptedError),
      interrupted: Boolean(interruptedError),
      ok: state.errors.length === 0 && Boolean(text.trim()),
      rawText: state.rawText,
      status: response.status,
      text,
    };
  } finally {
    clearTimeout(timeout);
  }
}

function consumeResponsesSseBuffer(state, flush) {
  while (true) {
    const newlineIndex = state.buffer.search(/\r?\n/u);
    if (newlineIndex < 0) {
      if (flush && state.buffer.trim()) {
        processResponsesSseLine(state.buffer, state);
        state.buffer = "";
      }
      return;
    }
    const line = state.buffer.slice(0, newlineIndex);
    state.buffer = state.buffer.slice(state.buffer[newlineIndex] === "\r" && state.buffer[newlineIndex + 1] === "\n" ? newlineIndex + 2 : newlineIndex + 1);
    processResponsesSseLine(line, state);
  }
}

function processResponsesSseLine(line, state) {
  if (!line.startsWith("data:")) {
    return;
  }
  const data = line.slice(5).trim();
  if (!data || data === "[DONE]") {
    return;
  }
  let event;
  try {
    event = JSON.parse(data);
  } catch {
    state.parseErrorCount += 1;
    return;
  }
  if (event.type) {
    state.eventTypes[event.type] = (state.eventTypes[event.type] || 0) + 1;
    state.lastEventTypes.push(event.type);
    if (state.lastEventTypes.length > 20) {
      state.lastEventTypes.shift();
    }
  }
  if (event.response) {
    state.responseId = event.response.id ?? state.responseId;
    state.responseStatus = event.response.status ?? state.responseStatus;
    state.incompleteDetails = event.response.incomplete_details ?? state.incompleteDetails;
    state.usage = event.response.usage ?? state.usage;
  }
  if (event.type === "response.output_text.delta" && typeof event.delta === "string") {
    state.text += event.delta;
  }
  if (event.type === "response.completed") {
    state.completedEventReceived = true;
    if (typeof event.response?.output_text === "string") {
      state.completedText = event.response.output_text;
    }
  }
  if (event.type === "response.failed" || event.type === "response.error") {
    state.errors.push(event.response?.error?.message ?? event.error?.message ?? JSON.stringify(event));
  }
}

function buildResponsesDiagnostics(state, interruptedError) {
  return {
    completedEventReceived: state.completedEventReceived,
    completedTextBytes: byteLength(state.completedText),
    deltaTextBytes: byteLength(state.text),
    errors: state.errors,
    eventTypes: state.eventTypes,
    incompleteDetails: state.incompleteDetails,
    interruptedError: interruptedError ? formatError(interruptedError) : null,
    lastEventTypes: state.lastEventTypes,
    parseErrorCount: state.parseErrorCount,
    responseId: state.responseId,
    responseStatus: state.responseStatus,
    usage: state.usage,
  };
}

function extractChatCompletionText(rawText) {
  const parsed = JSON.parse(rawText);
  const content = parsed.choices?.[0]?.message?.content;
  return Array.isArray(content)
    ? content.map((block) => (typeof block === "string" ? block : block?.text ?? "")).join("\n")
    : String(content ?? "");
}

function parseGeneratedJson(text) {
  const trimmed = String(text || "").trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(extractFirstJsonObject(source));
}

function extractFirstJsonObject(source) {
  const text = String(source || "").trim();
  const start = text.indexOf("{");
  if (start < 0) {
    return text;
  }
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === "\"") {
        inString = false;
      }
      continue;
    }
    if (char === "\"") {
      inString = true;
      continue;
    }
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(start, index + 1);
      }
    }
  }
  return text.slice(start);
}

function writeResponseMeta({ config, maxTokens, model, outputText, prompt, response, startedAt, timeoutMs }) {
  const meta = {
    provider: config.provider,
    apiMode: config.apiMode,
    endpoint: config.apiMode === "responses" ? `${config.baseUrl}/responses` : `${config.baseUrl}/chat/completions`,
    model,
    ok: response.ok,
    httpStatus: response.status,
    stream: config.apiMode === "responses",
    interrupted: Boolean(response.interrupted),
    startedAt: new Date(startedAt).toISOString(),
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    timeoutMs,
    maxOutputTokens: maxTokens,
    promptBytes: byteLength(prompt),
    rawTextBytes: byteLength(response.rawText),
    outputTextBytes: byteLength(outputText),
    diagnostics: response.diagnostics,
  };
  fs.writeFileSync(path.join(outputDir, "response.meta.json"), JSON.stringify(meta, null, 2), "utf8");
}

function writeReadme({ brief, config, model, slug, startedAt }) {
  fs.writeFileSync(
    path.join(outputDir, "README.md"),
    [
      `# ${slug}`,
      "",
      `Generated: ${brief.generatedAt}`,
      `Model: ${model}`,
      `Provider: ${config.provider}`,
      `Transport: ${config.apiMode}`,
      `Mode: ${brief.mode}`,
      `DurationMs: ${Date.now() - startedAt}`,
      `RawChars: ${brief.rawCharCount}`,
      `NormalizedChars: ${brief.normalizedCharCount}`,
      `SourceComplexity: ${brief.sourceComplexity}`,
      `DensityLevel: ${brief.densityLevel}`,
      `SceneCountHint: ${brief.sceneCountHint}`,
      `SourceFidelityRisk: ${brief.sourceFidelityRisk}`,
      "",
      "## Boundary",
      "",
      "This is only a text-normalization artifact. It does not generate, validate, or register an R4 game bundle.",
      "",
      "## Raw Dream",
      "",
      brief.rawDream,
      "",
      "## Normalized Dream",
      "",
      brief.normalizedDream,
      "",
    ].join("\n"),
    "utf8",
  );
}

function stringArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((item) => String(item || "").trim()).filter(Boolean).slice(0, 12);
}

function capabilityHintArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => ({
      capability: String(item?.capability || "").trim(),
      sourceAnchor: String(item?.sourceAnchor || "").trim(),
      reason: String(item?.reason || "").trim(),
    }))
    .filter((item) => item.capability && item.capability !== "none")
    .slice(0, 10);
}

function rejectedCapabilityArray(value) {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((item) => ({
      capability: String(item?.capability || "").trim(),
      reason: String(item?.reason || "").trim(),
    }))
    .filter((item) => item.capability && item.reason)
    .slice(0, 10);
}

function enumValue(value, allowed, fallback) {
  const text = String(value || "").trim();
  return allowed.includes(text) ? text : fallback;
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

function normalizeTargetDensity(value) {
  const text = String(value || "auto").trim().toLowerCase();
  if (["auto", "short", "medium", "rich"].includes(text)) {
    return text;
  }
  throw new Error("--target-density must be auto, short, medium, or rich");
}

function normalizeMode(value) {
  const text = String(value || "faithful").trim().toLowerCase();
  if (["faithful", "expanded"].includes(text)) {
    return text;
  }
  throw new Error("--mode must be faithful or expanded");
}

function buildChatDiagnostics(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    return {
      choices: Array.isArray(parsed.choices)
        ? parsed.choices.map((choice) => ({ finishReason: choice.finish_reason ?? null, index: choice.index ?? null }))
        : [],
      id: parsed.id ?? null,
      model: parsed.model ?? null,
      usage: parsed.usage ?? null,
    };
  } catch (error) {
    return { parseError: formatError(error) };
  }
}

function countChars(value) {
  return Array.from(String(value || "").trim()).length;
}

function byteLength(value) {
  return Buffer.byteLength(String(value || ""), "utf8");
}

function formatError(error) {
  return {
    name: error?.name || "Error",
    message: error?.message || String(error),
  };
}

function parseArgs(rawArgs) {
  const parsed = {};
  for (let index = 0; index < rawArgs.length; index += 1) {
    const item = rawArgs[index];
    if (!item.startsWith("--")) {
      continue;
    }
    const key = item.slice(2);
    if (key === "help") {
      parsed.help = true;
      continue;
    }
    parsed[key] = rawArgs[index + 1];
    index += 1;
  }
  return parsed;
}

function printUsage() {
  console.log("Usage:");
  console.log("  node experiments/pixel-dream-runtime-r4/scripts/normalize-dream-brief.mjs --slug brief-test --dream \"...\"");
  console.log("");
  console.log("Options:");
  console.log("  --dream TEXT");
  console.log("  --slug SLUG");
  console.log("  --api-mode auto|responses|chat");
  console.log("  --model MODEL");
  console.log("  --max-tokens N");
  console.log("  --timeout-ms N");
  console.log("  --target-density auto|short|medium|rich");
  console.log("  --mode faithful|expanded");
}
