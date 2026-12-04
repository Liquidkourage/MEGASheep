import io
import zipfile
from pathlib import Path
from PIL import Image

zip_path = Path(r"C:\Users\liqui\Downloads\Cartoon Sheep.zip")
out = Path(r"C:\Users\liqui\.cursor\projects\c-Users-liqui-MEGASheep\assets\cartoon-sheep-preview")
out.mkdir(parents=True, exist_ok=True)

samples = [
    "PNG/Cartoon Sheep - 01/PNG Sequences/Eating/Eating_000.png",
    "PNG/Cartoon Sheep - 01/PNG Sequences/Eating/Eating_006.png",
    "PNG/Cartoon Sheep - 01/PNG Sequences/Walking/Walking_000.png",
    "PNG/Cartoon Sheep - 01/PNG Sequences/Walking/Walking_008.png",
    "PNG/Cartoon Sheep - 01/PNG Sequences/Idle Blinking/Idle Blinking_000.png",
    "PNG/Cartoon Sheep - 01/PNG Sequences/Idle/Idle_000.png",
    "PNG/Cartoon Sheep - 02/PNG Sequences/Walking/Walking_000.png",
    "PNG/Cartoon Sheep - 03/PNG Sequences/Walking/Walking_000.png",
    "PNG/Cartoon Sheep - 02/PNG Sequences/Eating/Eating_000.png",
    "PNG/Cartoon Sheep - 03/PNG Sequences/Eating/Eating_000.png",
]

with zipfile.ZipFile(zip_path) as z:
    for name in samples:
        raw = z.read(name)
        im = Image.open(io.BytesIO(raw))
        print(name, im.mode, im.size, "bbox", im.split()[-1].getbbox() if im.mode == "RGBA" else None)
        dest = out / Path(name).name.replace(" ", "-")
        # prefix with variant
        variant = name.split("/")[1][-2:]
        dest = out / f"{variant}-{Path(name).name.replace(' ', '-')}"
        im.save(dest)
        print(" wrote", dest)
