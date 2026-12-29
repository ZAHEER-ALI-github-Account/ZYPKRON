"""Counts letters and four-letter groups in English books and writes lib/attacks/english-data.ts.

Usage: python scripts/english-table.py book.txt [more books]
The table was made from eight public-domain books of Project Gutenberg: 11, 35, 84, 98, 174, 1342, 1661 and 2701.
Only the counts are kept, never the text.
"""
import collections, math, re, sys

KEEP, LEVELS = 12000, 24
quads, letters = collections.Counter(), collections.Counter()
for name in sys.argv[1:]:
    text = open(name, encoding="utf-8").read()
    text = re.split(r"\*\*\* ?START OF[^\n]*\n", text)[-1]
    text = re.split(r"\*\*\* ?END OF", text)[0]
    text = re.sub("[^A-Z]", "", text.upper())
    letters.update(text)
    quads.update(text[i:i + 4] for i in range(len(text) - 3))
total = sum(quads.values())
top = quads.most_common(KEEP)
high, low = math.log10(top[0][1] / total), math.log10(top[-1][1] / total)
step = (high - low) / (LEVELS - 1)
groups = [[] for _ in range(LEVELS)]
for q, n in top:
    groups[round((math.log10(n / total) - low) / step)].append(q)
n = sum(letters.values())
with open("lib/attacks/english-data.ts", "w", encoding="utf-8", newline="\n") as f:
    f.write("/** Made by scripts/english-table.py from public-domain books. Do not edit by hand. */\n\n")
    f.write("/** Share of each letter, A to Z. */\n")
    f.write("export const LETTER_SHARE = [" + ", ".join(f"{letters[c] / n:.5f}" for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ") + "];\n\n")
    f.write("/** log10 of the share of the rarest group in the table, of the next level, and the average of the groups that are not in it. */\n")
    f.write(f"export const LOWEST = {low:.4f};\nexport const LEVEL = {step:.4f};\nexport const MISSING = {math.log10((1 - sum(c for _, c in top) / total) / (26 ** 4 - KEEP)):.4f};\n\n")
    f.write(f"/** The {KEEP} most common four-letter groups, joined together, from the rarest level to the most common. */\n")
    f.write("export const QUADGRAMS = [\n" + "".join(f'  "{"".join(sorted(g))}",\n' for g in groups) + "];\n")
print(total, "groups counted,", len(quads), "different, kept", KEEP, "covering", round(sum(c for _, c in top) / total * 100, 1), "%")
