import type { LanguageCode } from "../types.ts";

const hindiPattern = /[\u0900-\u097F]/u;
const tamilPattern = /[\u0B80-\u0BFF]/u;

const hindiHints = ["kal", "subah", "shaam", "appointment", "doctor", "cancel", "reschedule"];
const tamilHints = ["naalai", "maruththuvr", "doctor", "appointment", "maalai", "kaalai"];

export function detectLanguage(utterance: string, fallback: LanguageCode): LanguageCode {
  const text = utterance.trim();
  if (!text) {
    return fallback;
  }
  if (hindiPattern.test(text)) {
    return "hi-IN";
  }
  if (tamilPattern.test(text)) {
    return "ta-IN";
  }

  const lower = text.toLowerCase();
  if (hindiHints.some((hint) => lower.includes(hint))) {
    return "hi-IN";
  }
  if (tamilHints.some((hint) => lower.includes(hint))) {
    return "ta-IN";
  }
  return "en-IN";
}
