import { describe, expect, it } from "vitest";
import { judge } from "@/lib/attacks/cases";
import { PASSWORDS } from "@/lib/attacks/passwords";
import { runAttack } from "@/lib/attacks/run";
import { OTHER_MESSAGE, TRIAL_MESSAGE, trialLoot, TRIALS, WEAK_PASSWORD } from "@/lib/attacks/trial";
import { encryptMessage } from "@/lib/graphlock/envelope";

describe("GraphLock without AES", () => {
  const lock = async (text: string, password: string) => (await encryptMessage(text, password, false)).token;

  it("the six attacks find nothing", async () => {
    const [token, twin, other] = [await lock(TRIAL_MESSAGE, WEAK_PASSWORD), await lock(TRIAL_MESSAGE, WEAK_PASSWORD), await lock(OTHER_MESSAGE, WEAK_PASSWORD)];
    const all = { token, twin, other, password: WEAK_PASSWORD, known: TRIAL_MESSAGE.slice(0, 180), word: TRIAL_MESSAGE.slice(0, 20) };
    for (const trial of TRIALS) {
      const loot = trialLoot(trial, all);
      expect("password" in loot).toBe(trial.attack === "changedText");
      const report = await runAttack(trial.attack, loot);
      expect(report.key, trial.attack).toBeNull();
      expect(judge(report.text, TRIAL_MESSAGE).outcome, trial.attack).toBe("held");
      if (trial.attack === "changedText") expect(report.text).toBe("");
    }
  }, 60_000);

  it("a password from the list opens it, and another one does not", async () => {
    expect(PASSWORDS).toContain(WEAK_PASSWORD);
    const guess = async (password: string) => runAttack("commonPasswords", { token: await lock("Meet me at noon.", password) });
    const weak = await guess(WEAK_PASSWORD);
    expect(weak.text).toBe("Meet me at noon.");
    expect(weak.key).toBe(`Password ${WEAK_PASSWORD}`);
    const strong = await guess("vk7qm-x2pfa-9tzrw-h4cde");
    expect(strong.text).toBe("");
    expect(strong.tried?.done).toBe(PASSWORDS.length);
  }, 120_000);
});
