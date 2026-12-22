// Curated doodle prompts and judge personas for SketchCourt.

export const PROMPTS = [
  { text: "A very nervous toaster", diff: "Classic" },
  { text: "A cat pretending to be a lawyer", diff: "Chaos" },
  { text: "A bicycle designed by a fish", diff: "Chaos" },
  { text: "The Wi-Fi signal escaping", diff: "Tricky" },
  { text: "A penguin applying for a mortgage", diff: "Chaos" },
  { text: "An angry cloud on vacation", diff: "Classic" },
  { text: "A ghost struggling with chopsticks", diff: "Tricky" },
  { text: "A tiny dragon boiling tea", diff: "Classic" },
  { text: "A snail late for a meeting", diff: "Classic" },
  { text: "An octopus trying to play guitar", diff: "Tricky" },
  { text: "A cactus giving bad hugs", diff: "Classic" },
  { text: "A wizard losing his car keys", diff: "Tricky" },
  { text: "A grumpy moon brushing its teeth", diff: "Chaos" },
  { text: "A dinosaur scared of a butterfly", diff: "Classic" },
  { text: "A detective potato", diff: "Classic" },
  { text: "A robot watering a houseplant", diff: "Classic" },
  { text: "A slice of pizza running a marathon", diff: "Tricky" },
  { text: "A sleepy lighthouse keeper", diff: "Classic" },
];

export const JUDGES = {
  critique: {
    id: "critique",
    name: "Madame Critique",
    role: "Museum Curator",
    voice: "refined, witty, delightfully snobby museum curator who speaks in crisp short sentences",
  },
  hype: {
    id: "hype",
    name: "Coach Hype",
    role: "Cheerleader",
    voice: "wildly encouraging, funny coach who finds genius even in chaotic stick figures",
  },
  literal: {
    id: "literal",
    name: "Captain Literal",
    role: "Forensic Engineer",
    voice: "deadpan literal engineer who audits shapes, proportions, and missing limbs matter-of-factly",
  },
};

export function getDailyPromptIndex() {
  const epochMs = Date.UTC(2026, 11, 1);
  const day = Math.max(0, Math.floor((Date.now() - epochMs) / 86_400_000));
  return day % PROMPTS.length;
}

export function stampForScore(score) {
  if (score >= 90) return { label: "MASTERPIECE", color: "#10b981" };
  if (score >= 75) return { label: "GALLERY WORTHY", color: "#22c55e" };
  if (score >= 55) return { label: "CHARMING CHAOS", color: "#eab308" };
  if (score >= 35) return { label: "BOLD MISTAKE", color: "#f97316" };
  return { label: "ABSTRACT CRIME", color: "#e8553e" };
}
