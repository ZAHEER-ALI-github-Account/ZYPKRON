import { randomInt } from "./ciphers/shared";

/** 32 characters that are hard to confuse, so each one adds 5 bits. */
const SAFE = "abcdefghjkmnpqrstuvwxyz234567892";

export function generatePassword(): string {
  const chars = Array.from({ length: 20 }, () => SAFE[randomInt(SAFE.length)]);
  return [0, 5, 10, 15].map((i) => chars.slice(i, i + 5).join("")).join("-");
}

export interface Strength {
  level: 0 | 1 | 2 | 3;
  hint: string;
}

const COMMON = /password|qwerty|12345|abcde|letmein|admin|welcome|iloveyou|pakistan|karachi|(.)\1{3}/i;

/** A rough hint only. It cannot know if a password was leaked or is easy to guess about someone. */
export function passwordStrength(password: string): Strength {
  const length = [...password.normalize("NFKC")].length;
  if (length < 8) return { level: 0, hint: "Too short. Use at least 8 characters." };
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((k) => k.test(password)).length;
  const score = length + kinds * 2 - (COMMON.test(password) ? 8 : 0);
  if (new Set(password).size < 5 || score < 14) {
    return { level: 1, hint: "Weak. A computer could guess this. Try a longer phrase." };
  }
  if (score < 22) return { level: 2, hint: "Fair. A few more words would make it stronger." };
  return { level: 3, hint: "Strong length. Do not use it anywhere else." };
}
