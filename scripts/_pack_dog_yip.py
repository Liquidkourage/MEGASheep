"""Pack Bandit yip poses into 6-frame strips matching existing dog cells."""
from pathlib import Path

import numpy as np
from PIL import Image

SPRITES = Path(r"C:\Users\liqui\MEGASheep\public\sprites")
ASSETS = Path(r"C:\Users\liqui\.cursor\projects\c-Users-liqui-MEGASheep\assets")
CELL = 160


def key_magenta(src: Path) -> Image.Image:
    im = np.array(Image.open(src).convert("RGBA"))
    h, w = im.shape[:2]
    rgb = im[:, :, :3].astype(np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    pink = (r > 160) & (g < 90) & (b > 70) & ((r - g) > 70)
    bg = pink | ((r > 170) & (g < 85) & (b > 100) & ((r - g) > 80))
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    im[:, :, 3] = alpha
    ys, xs = np.where(alpha > 40)
    pad = 8
    y0, y1 = max(0, int(ys.min()) - pad), min(h, int(ys.max()) + pad + 1)
    x0, x1 = max(0, int(xs.min()) - pad), min(w, int(xs.max()) + pad + 1)
    return Image.fromarray(im).crop((x0, y0, x1, y1))


def cell_from_sheet(path: Path, index: int = 0) -> Image.Image:
    sheet = Image.open(path).convert("RGBA")
    return sheet.crop((index * CELL, 0, (index + 1) * CELL, CELL))


def fit_like(src: Image.Image, template: Image.Image) -> Image.Image:
    """Place src in a 160 cell, matching the template's feet and width so a thrown head can rise."""
    talpha = np.array(template.split()[-1])
    ys, xs = np.where(talpha > 40)
    ty1 = int(ys.max()) + 1
    tx0, tx1 = int(xs.min()), int(xs.max()) + 1
    tw = tx1 - tx0

    salpha = np.array(src.split()[-1])
    sys, sxs = np.where(salpha > 40)
    sy0, sy1 = int(sys.min()), int(sys.max()) + 1
    sx0, sx1 = int(sxs.min()), int(sxs.max()) + 1
    cropped = src.crop((sx0, sy0, sx1, sy1))
    cw, ch = cropped.size
    scale = tw / cw
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    if nh > CELL - 4:
        scale = (CELL - 4) / ch
        nw = max(1, int(round(cw * scale)))
        nh = max(1, int(round(ch * scale)))
    scaled = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    x = tx0 + (tw - nw) // 2
    y = max(2, ty1 - nh)
    cell.paste(scaled, (x, y), scaled)
    return cell


def write_sheet(cells: list[Image.Image], dest: Path) -> None:
    sheet = Image.new("RGBA", (CELL * len(cells), CELL), (0, 0, 0, 0))
    for i, cell in enumerate(cells):
        sheet.paste(cell, (i * CELL, 0), cell)
    sheet.save(dest)
    print(dest.name, sheet.size)


def main() -> None:
    sit0 = cell_from_sheet(SPRITES / "dog-01-sit.png")
    idle0 = cell_from_sheet(SPRITES / "dog-01-idle.png")
    sit_up = fit_like(key_magenta(ASSETS / "dog-yip-sit-headup.jpg"), sit0)
    sit_bark = fit_like(key_magenta(ASSETS / "dog-yip-sit-bark.jpg"), sit0)
    stand_up = fit_like(key_magenta(ASSETS / "dog-yip-stand-headup.jpg"), idle0)
    stand_bark = fit_like(key_magenta(ASSETS / "dog-yip-stand-bark.jpg"), idle0)

    write_sheet([sit0, sit_up, sit_bark, sit_up, sit_bark, sit0], SPRITES / "dog-01-yip-sit.png")
    write_sheet([idle0, stand_up, stand_bark, stand_up, stand_bark, idle0], SPRITES / "dog-01-yip.png")


if __name__ == "__main__":
    main()
