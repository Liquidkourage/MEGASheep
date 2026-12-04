"""Cut 4-frame JPEGs into 8-frame transparent SNES sheep sheets."""
from pathlib import Path
from PIL import Image, ImageFilter, ImageChops

ASSETS = Path(r"C:\Users\liqui\.cursor\projects\c-Users-liqui-MEGASheep\assets")
OUT = Path(r"C:\Users\liqui\MEGASheep\public\sprites")
CELL_W, CELL_H = 160, 128
FOOT_PAD = 4
SIDE_PAD = 6


def knockout(im: Image.Image, thresh: int = 36) -> Image.Image:
    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            if max(r, g, b) <= thresh:
                px[x, y] = (0, 0, 0, 0)
            elif r < 28 and g < 36 and b < 52:
                px[x, y] = (0, 0, 0, 0)
    alpha = im.split()[-1].filter(ImageFilter.MinFilter(3))
    im.putalpha(alpha)
    return im


def split_row(im: Image.Image, count: int = 4) -> list[Image.Image]:
    w, h = im.size
    col = w // count
    frames = []
    for i in range(count):
        crop = im.crop((i * col, 0, (i + 1) * col if i < count - 1 else w, h))
        bbox = crop.split()[-1].getbbox()
        if not bbox:
            frames.append(crop)
            continue
        frames.append(crop.crop(bbox))
    return frames


def fit_cell(sheep: Image.Image) -> Image.Image:
    cell = Image.new("RGBA", (CELL_W, CELL_H), (0, 0, 0, 0))
    max_w = CELL_W - SIDE_PAD * 2
    max_h = CELL_H - FOOT_PAD - 2
    sw, sh = sheep.size
    scale = min(max_w / sw, max_h / sh)
    nw = max(1, int(round(sw * scale)))
    nh = max(1, int(round(sh * scale)))
    scaled = sheep.resize((nw, nh), Image.Resampling.NEAREST)
    x = (CELL_W - nw) // 2
    y = CELL_H - FOOT_PAD - nh
    cell.paste(scaled, (x, y), scaled)
    return cell


def sheet_from(names: list[str], dest: Path, preview: Path, duration_ms: int) -> None:
    cells = []
    for name in names:
        im = knockout(Image.open(ASSETS / name))
        for frame in split_row(im):
            cells.append(fit_cell(frame))
    sheet = Image.new("RGBA", (CELL_W * len(cells), CELL_H), (0, 0, 0, 0))
    for i, cell in enumerate(cells):
        sheet.paste(cell, (i * CELL_W, 0), cell)
    dest.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dest)
    preview_frames = []
    for cell in cells:
        bg = Image.new("RGBA", cell.size, (11, 28, 46, 255))
        bg.alpha_composite(cell)
        preview_frames.append(bg.convert("P", palette=Image.ADAPTIVE, colors=64))
    preview_frames[0].save(
        preview,
        save_all=True,
        append_images=preview_frames[1:],
        duration=duration_ms,
        loop=0,
        disposal=2,
    )
    print(dest.name, sheet.size, "frames", len(cells))


if __name__ == "__main__":
    sheet_from(["graze-8a.jpg", "graze-8b.jpg"], OUT / "sheep-graze-sheet.png", ASSETS / "graze-8.gif", 100)
    sheet_from(["walk-8a.jpg", "walk-8b.jpg"], OUT / "sheep-walk-sheet.png", ASSETS / "walk-8.gif", 83)
    sheet_from(["stand-8a.jpg", "stand-8b.jpg"], OUT / "sheep-stand-sheet.png", ASSETS / "stand-8.gif", 125)
