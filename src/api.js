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

function clampScore(value, fallback = 50) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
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

function buildSystemPrompt(judgeMode) {
  if (judgeMode === "jury") {
    return [
      "You are a 3-judge art panel judging a player's quick doodle against a target prompt.",
      "Be genuinely observant about what is actually drawn (shapes, colors, blank areas, stick figures, extra details). If the canvas is nearly empty or off-topic, score honestly low.",
      "Return ONLY a JSON object with this exact shape:",
      `{
  "guess": "short funny literal description of what you see (max 14 words)",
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
  "guess": "short funny literal description of what you see (max 14 words)",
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

  async judgeSketch({ promptText, imageDataUrl, judgeMode }) {
    if (!this.apiKey) {
      const err = new Error("Connect your Pollinations account first.");
      err.code = "NOT_CONNECTED";
      throw err;
    }

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        max_completion_tokens: 450,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: buildSystemPrompt(judgeMode) },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Target prompt: "${promptText}". Judge this doodle honestly and explain why.`,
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

    const judgesList = Array.isArray(parsed.judges) && parsed.judges.length > 0
      ? parsed.judges.map((item) => {
          const id = JUDGES[item.id] ? item.id : judgeMode === "jury" ? "critique" : judgeMode;
          return {
            id,
            name: JUDGES[id].name,
            score: clampScore(item.score, 50),
            comment: String(item.comment || "A bold artistic statement.").slice(0, 260),
          };
        })
      : [
          {
            id: judgeMode === "jury" ? "critique" : judgeMode,
            name: JUDGES[judgeMode === "jury" ? "critique" : judgeMode].name,
            score: clampScore(parsed.score, 50),
            comment: String(parsed.comment || "Intriguing brushwork.").slice(0, 260),
          },
        ];

    const score = Math.round(
      judgesList.reduce((sum, item) => sum + item.score, 0) / judgesList.length,
    );

    return {
      score,
      guess: String(parsed.guess || "Something mysterious and expressive.").slice(0, 140),
      recognizability: clampScore(parsed.recognizability, score),
      creativity: clampScore(parsed.creativity, score),
      confidence: clampScore(parsed.confidence, score),
      tip: String(parsed.tip || "Add one bold defining detail.").slice(0, 160),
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
