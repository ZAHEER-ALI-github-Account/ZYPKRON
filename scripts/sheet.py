# Joins screenshots into one picture: python scripts/sheet.py out.png scale columns a.png b.png ...
import sys
from PIL import Image
out, scale, cols, files = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), sys.argv[4:]
ims = [Image.open(f).convert("RGB") for f in files]
ims = [i.resize((round(i.width * scale), round(i.height * scale)), Image.LANCZOS) for i in ims]
w, h = max(i.width for i in ims), max(i.height for i in ims)
rows = -(-len(ims) // cols)
sheet = Image.new("RGB", (cols * (w + 6), rows * (h + 6)), (70, 0, 70))
for n, i in enumerate(ims):
    sheet.paste(i, ((n % cols) * (w + 6), (n // cols) * (h + 6)))
sheet.save(out)
