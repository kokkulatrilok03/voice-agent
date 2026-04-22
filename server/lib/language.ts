import type { LanguageCode } from "../types.ts";

const hindiPattern = /[\u0900-\u097F]/u;
const tamilPattern = /[\u0B80-\u0BFF]/u;

const hindiHints = ["kal", "subah", "shaam", "buking", "booking karo", "radd", "badal do", "haan", "nahi"];
const tamilHints = ["naalai", "maalai", "kaalai", "vendam", "maatru", "pannunga", "venum"];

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
  const latinOnly = /^[\x00-\x7F\s.,!?'"():;-]+$/.test(text);

  // If the transcript is plain ASCII English text, prefer English unless
  // we see strong transliterated Hindi/Tamil hints.
  if (latinOnly && /\b(i|want|need|book|cancel|reschedule|appointment|doctor|tomorrow|today|morning|evening)\b/.test(lower)) {
    const hasHindiHint = hindiHints.some((hint) => lower.includes(hint));
    const hasTamilHint = tamilHints.some((hint) => lower.includes(hint));
    if (!hasHindiHint && !hasTamilHint) {
      return "en-IN";
    }
  }

  if (hindiHints.some((hint) => lower.includes(hint))) {
    return "hi-IN";
  }
  if (tamilHints.some((hint) => lower.includes(hint))) {
    return "ta-IN";
  }
  return "en-IN";
}
