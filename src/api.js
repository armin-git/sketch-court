// Pollinations vision API client for SketchCourt.

import { JUDGES } from "./prompts.js";

const API_URL = "https://gen.pollinations.ai/v1/chat/completions";

export const MODELS = {
  "openai/gpt-6-luna": {
    label: "gpt-6-luna",
    promptPrice: 0.000000075,
    outPrice: 0.000000375,
  },
  "openai/gpt-5.4-nano": {
    label: "gpt-5.4-nano",
    promptPrice: 0.00000015,
    outPrice: 0.0000009375,
  },
  "z-ai/glm-5.3-flash": {
    label: "glm-5.3-flash",
    promptPrice: 0.0000001125,
    outPrice: 0.000000375,
  },
};

function parseRequiredScore(value, fieldName) {
  const isNumeric =
    typeof value === "number" ||
    (typeof value === "string" && value.trim() !== "");
  const num = isNumeric ? Number(value) : NaN;
  if (!Number.isFinite(num)) {
    throw new Error(
      `The jury returned an incomplete verdict (missing ${fieldName}). Please try again.`,
    );
  }
  return Math.max(0, Math.min(100, Math.round(num)));
}

function parseRequiredText(value, fieldName, maxLen) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(
      `The jury returned an incomplete verdict (missing ${fieldName}). Please try again.`,
    );
  }
  return value.trim().slice(0, maxLen);
}

function extractJsonObject(text) {
  const raw = String(text || "").trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("Could not parse the jury's verdict JSON.");
  }
}

function buildBlindGuessPrompt() {
  return [
    "You are a blind viewer looking at a quick doodle with NO prompt given.",
    "Describe honestly what you actually see (shapes, objects, creatures, or just squiggles).",
    "Return ONLY a JSON object with this exact shape:",
    '{ "guess": "short funny literal description of what you see (max 14 words)" }',
  ].join("\n");
}

function buildSystemPrompt(judgeMode) {
  if (judgeMode === "jury") {
    return [
      "You are a 3-judge art panel judging a player's quick doodle against a target prompt.",
      "Be genuinely observant about what is actually drawn (shapes, colors, blank areas, stick figures, extra details). If the canvas is nearly empty or off-topic, score honestly low.",
      "Return ONLY a JSON object with this exact shape:",
      `{
  "recognizability": 0-100,
  "creativity": 0-100,
  "confidence": 0-100,
  "tip": "one specific actionable drawing improvement (max 14 words)",
  "judges": [
    { "id": "critique", "score": 0-100, "comment": "1 punchy sentence as a ${JUDGES.critique.voice}" },
    { "id": "hype", "score": 0-100, "comment": "1 punchy sentence as a ${JUDGES.hype.voice}" },
    { "id": "literal", "score": 0-100, "comment": "1 punchy sentence as a ${JUDGES.literal.voice}" }
  ]
}`,
    ].join("\n");
  }

  const persona = JUDGES[judgeMode] || JUDGES.critique;
  return [
    `You are ${persona.name}, a ${persona.voice}, judging a player's quick doodle against a target prompt.`,
    "Look closely at what is actually drawn. If the canvas is blank or unrelated, score honestly low.",
    "Return ONLY a JSON object with this exact shape:",
    `{
  "recognizability": 0-100,
  "creativity": 0-100,
  "confidence": 0-100,
  "tip": "one specific actionable drawing improvement (max 14 words)",
  "judges": [
    { "id": "${persona.id}", "score": 0-100, "comment": "1-2 punchy sentences in character explaining why" }
  ]
}`,
  ].join("\n");
}

export class SketchJudgeClient {
  constructor() {
    this.apiKey = null;
    this.model = "openai/gpt-6-luna";
    this.calls = 0;
    this.estimatedCost = 0;
  }

  setApiKey(key) {
    this.apiKey = key || null;
  }

  setModel(id) {
    if (MODELS[id]) this.model = id;
  }

  async _callVisionJson({ systemPrompt, userText, imageDataUrl, maxTokens }) {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        max_completion_tokens: maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: userText,
              },
              {
                type: "image_url",
                image_url: { url: imageDataUrl },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      let message = `Vision API error (${response.status})`;
      try {
        const body = await response.json();
        const detail = body?.error?.message || body?.message;
        if (typeof detail === "string" && detail.trim()) message = detail.trim();
      } catch {
        // Keep status message.
      }
      throw new Error(message);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    const rawText = Array.isArray(content)
      ? content.map((part) => part?.text || "").join("")
      : content;
    const parsed = extractJsonObject(rawText);

    const promptTokens = Number(payload?.usage?.prompt_tokens || 0);
    const outTokens = Number(payload?.usage?.completion_tokens || 0);
    const pricing = MODELS[this.model] || MODELS["openai/gpt-6-luna"];
    this.calls += 1;
    this.estimatedCost += promptTokens * pricing.promptPrice + outTokens * pricing.outPrice;

    return parsed;
  }

  async judgeSketch({ promptText, imageDataUrl, judgeMode }) {
    if (!this.apiKey) {
      const err = new Error("Connect your Pollinations account first.");
      err.code = "NOT_CONNECTED";
      throw err;
    }

    const [blindParsed, parsed] = await Promise.all([
      this._callVisionJson({
        systemPrompt: buildBlindGuessPrompt(),
        userText: "Guess what this doodle depicts without any hint.",
        imageDataUrl,
        maxTokens: 1000,
      }),
      this._callVisionJson({
        systemPrompt: buildSystemPrompt(judgeMode),
        userText: `Target prompt: "${promptText}". Judge this doodle honestly and explain why.`,
        imageDataUrl,
        maxTokens: 1200,
      }),
    ]);

    const guess = parseRequiredText(blindParsed?.guess, "blind guess", 140);

    let judgesList;
    if (Array.isArray(parsed?.judges) && parsed.judges.length > 0) {
      judgesList = parsed.judges.map((item, idx) => {
        const id = JUDGES[item?.id] ? item.id : judgeMode === "jury" ? "critique" : judgeMode;
        const label = JUDGES[id].name;
        return {
          id,
          name: label,
          score: parseRequiredScore(item?.score, `${label} score (#${idx + 1})`),
          comment: parseRequiredText(item?.comment, `${label} comment (#${idx + 1})`, 260),
        };
      });
    } else if (judgeMode !== "jury" && parsed && parsed.score !== undefined && parsed.comment !== undefined) {
      const id = judgeMode;
      const label = JUDGES[id].name;
      judgesList = [
        {
          id,
          name: label,
          score: parseRequiredScore(parsed.score, `${label} score`),
          comment: parseRequiredText(parsed.comment, `${label} comment`, 260),
        },
      ];
    } else {
      throw new Error(
        "The jury returned an incomplete verdict (missing judge scores). Please try again.",
      );
    }
    if (judgeMode === "jury" && judgesList.length < 3) {
      throw new Error(
        "The jury returned fewer than 3 judge scores. Please try again.",
      );
    }

    const score = Math.round(
      judgesList.reduce((sum, item) => sum + item.score, 0) / judgesList.length,
    );

    return {
      score,
      guess,
      recognizability: parseRequiredScore(parsed?.recognizability, "recognizability score"),
      creativity: parseRequiredScore(parsed?.creativity, "creativity score"),
      confidence: parseRequiredScore(parsed?.confidence, "confidence score"),
      tip: parseRequiredText(parsed?.tip, "drawing tip", 160),
      judges: judgesList,
      model: this.model,
    };
  }

  getUsageText() {
    const cost =
      this.estimatedCost === 0
        ? "$0.0000"
        : this.estimatedCost < 0.0001
          ? "<$0.0001"
          : `$${this.estimatedCost.toFixed(4)}`;
    return `${this.calls} ${this.calls === 1 ? "call" : "calls"} · ${cost}`;
  }
}
