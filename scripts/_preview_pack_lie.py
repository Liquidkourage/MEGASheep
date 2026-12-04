import io
import zipfile
from pathlib import Path

from PIL import Image

zpath = Path(r"C:\Users\liqui\Downloads\Cartoon Sheep.zip")
out = Path(r"C:\Users\liqui\.cursor\projects\c-Users-liqui-MEGASheep\assets")

with zipfile.ZipFile(zpath) as z:
    names = [n.replace("\\", "/") for n in z.namelist()]
    seqs = sorted({n.split("PNG Sequences/")[1].split("/")[0] for n in names if "PNG Sequences/" in n and n.lower().endswith(".png")})
    print("seqs", seqs)
    for folder in seqs:
        files = sorted(n for n in names if f"Cartoon Sheep - 01/PNG Sequences/{folder}/" in n and n.lower().endswith(".png"))
        print(f"{folder:20} {len(files)}")
        if not files:
            continue
        picks = [files[0], files[len(files)//2], files[-1]]
        imgs = [Image.open(io.BytesIO(z.read(n))).convert("RGBA") for n in picks]
        w, h = imgs[0].size
        sheet = Image.new("RGBA", (w * len(imgs), h), (40, 90, 50, 255))
        for i, im in enumerate(imgs):
            sheet.paste(im, (i * w, 0), im)
        safe = folder.replace(" ", "-").lower()
        sheet.save(out / f"pack-{safe}-ends.png")
        print(" saved", f"pack-{safe}-ends.png")
