"""Pack purchased Cartoon Sheep PNG sequences into compact sprite sheets."""
import io
import zipfile
from pathlib import Path

from PIL import Image

ZIP_PATH = Path(r"C:\Users\liqui\Downloads\Cartoon Sheep.zip")
OUT = Path(r"C:\Users\liqui\MEGASheep\public\sprites")
CELL = 160
PAD = 10

SHEEP = ("01", "02", "03")
ANIMS = {
    "eat": ("Eating", "Eating"),
    "walk": ("Walking", "Walking"),
    "idle": ("Idle Blinking", "Idle Blinking"),
}


def seq_paths(sheep: str, folder: str, prefix: str) -> list[str]:
    root = f"PNG/Cartoon Sheep - {sheep}/PNG Sequences/{folder}/"
    names = []
    with zipfile.ZipFile(ZIP_PATH) as z:
        for name in z.namelist():
            if name.startswith(root) and name.lower().endswith(".png"):
                names.append(name)
    return sorted(names)


def load_rgba(z: zipfile.ZipFile, name: str) -> Image.Image:
    return Image.open(io.BytesIO(z.read(name))).convert("RGBA")


def union_bbox(images: list[Image.Image]) -> tuple[int, int, int, int]:
    box = None
    for im in images:
        b = im.split()[-1].getbbox()
        if not b:
            continue
        if box is None:
            box = list(b)
        else:
            box[0] = min(box[0], b[0])
            box[1] = min(box[1], b[1])
            box[2] = max(box[2], b[2])
            box[3] = max(box[3], b[3])
    if box is None:
        raise RuntimeError("no opaque pixels")
    return tuple(box)


def fit_cell(sheep: Image.Image) -> Image.Image:
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    sw, sh = sheep.size
    scale = min((CELL - 4) / sw, (CELL - 4) / sh)
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    scaled = sheep.resize((nw, nh), Image.Resampling.LANCZOS)
    x = (CELL - nw) // 2
    y = CELL - 2 - nh
    cell.paste(scaled, (x, y), scaled)
    return cell


def write_sheet(cells: list[Image.Image], dest: Path) -> None:
    sheet = Image.new("RGBA", (CELL * len(cells), CELL), (0, 0, 0, 0))
    for i, cell in enumerate(cells):
        sheet.paste(cell, (i * CELL, 0), cell)
    dest.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dest, optimize=True)
    print(f"{dest.name:22} {sheet.size} frames={len(cells)} bytes={dest.stat().st_size}")


def main() -> None:
    needed = []
    for sheep in SHEEP:
        for folder, prefix in ANIMS.values():
            needed.extend(seq_paths(sheep, folder, prefix))

    frames = {}
    with zipfile.ZipFile(ZIP_PATH) as z:
        for name in needed:
            frames[name] = load_rgba(z, name)

    crop = union_bbox(list(frames.values()))
    l, t, r, b = crop
    l = max(0, l - PAD)
    t = max(0, t - PAD)
    r = min(480, r + PAD)
    b = min(480, b + PAD)
    print("crop", (l, t, r, b), "size", r - l, b - t)

    for sheep in SHEEP:
        for key, (folder, prefix) in ANIMS.items():
            cells = []
            for name in seq_paths(sheep, folder, prefix):
                cells.append(fit_cell(frames[name].crop((l, t, r, b))))
            write_sheet(cells, OUT / f"sheep-{sheep}-{key}.png")


if __name__ == "__main__":
    main()
