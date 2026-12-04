"""Restore the thick cartoon ink line the black-key ate on generated sleep sheets."""
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

SPRITES = Path(r"C:\Users\liqui\MEGASheep\public\sprites")
PREVIEW = Path(r"C:\Users\liqui\.cursor\projects\c-Users-liqui-MEGASheep\assets")
CELL = 160
INK = (22, 19, 18, 255)
OUTLINE = 2
FILES = ("sheep-01-sleep.png", "sheep-02-sleep.png", "sheep-03-sleep.png")


def stroke_cell(cell: Image.Image) -> Image.Image:
    pad = OUTLINE + 2
    bbox = cell.split()[-1].getbbox()
    if not bbox:
        return cell
    cropped = cell.crop(bbox)
    sw, sh = cropped.size
    max_w = CELL - pad * 2
    max_h = CELL - pad * 2
    scale = min(max_w / sw, max_h / sh, 1.0)
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    scaled = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    placed = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    x = (CELL - nw) // 2
    y = CELL - pad - nh
    placed.paste(scaled, (x, y), scaled)

    alpha = placed.split()[-1]
    dilated = alpha
    for _ in range(OUTLINE):
        dilated = dilated.filter(ImageFilter.MaxFilter(3))
    ring = ImageChops.subtract(dilated, alpha)
    ink = Image.new("RGBA", (CELL, CELL), INK)
    ink.putalpha(ring)

    out = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    out.alpha_composite(ink)
    out.alpha_composite(placed)
    return out


def restore(path: Path) -> None:
    sheet = Image.open(path).convert("RGBA")
    frames = sheet.width // CELL
    restored = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    for i in range(frames):
        cell = sheet.crop((i * CELL, 0, (i + 1) * CELL, CELL))
        restored.paste(stroke_cell(cell), (i * CELL, 0))
    restored.save(path)
    print(path.name, restored.size, "frames", frames)

    dirt = Image.new("RGBA", (CELL * 2, CELL * 2), (139, 98, 55, 255))
    sample = restored.crop((0, 0, CELL, CELL)).resize((CELL * 2, CELL * 2), Image.Resampling.NEAREST)
    dirt.alpha_composite(sample)
    dirt.save(PREVIEW / f"preview-{path.stem}-outlined-dirt.png")


def main() -> None:
    for name in FILES:
        restore(SPRITES / name)


if __name__ == "__main__":
    main()
