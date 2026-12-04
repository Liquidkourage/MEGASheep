"""Bake comic bark arcs into Sheepdog yip sheets so they live in the sprite."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

SPRITES = Path(r"C:\Users\liqui\MEGASheep\public\sprites")
OLD = 160
CELL = 240
PAD_Y = CELL - OLD  # dog sits on the bottom of the larger cell
CREAM = (246, 236, 196, 255)
INK = (22, 18, 12, 230)


def frames_of(path: Path, count: int = 6) -> list[Image.Image]:
    sheet = Image.open(path).convert("RGBA")
    w = sheet.size[0] // count
    return [sheet.crop((i * w, 0, (i + 1) * w, sheet.size[1])) for i in range(count)]


def place_dog(src: Image.Image) -> Image.Image:
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    cell.paste(src, (0, PAD_Y), src)
    return cell


def draw_arcs(cell: Image.Image, origin: tuple[int, int], radii: list[int], width: int = 4) -> Image.Image:
    ink_layer = Image.new("RGBA", cell.size, (0, 0, 0, 0))
    cream_layer = Image.new("RGBA", cell.size, (0, 0, 0, 0))
    ink = ImageDraw.Draw(ink_layer)
    cream = ImageDraw.Draw(cream_layer)
    ox, oy = origin
    # Upper-right burst from the open mouth (PIL: 0deg = 3 o'clock, clockwise).
    start, end = 292, 28
    for r in radii:
        bbox = [ox - r, oy - r, ox + r, oy + r]
        ink.arc(bbox, start=start, end=end, fill=INK, width=width + 3)
        cream.arc(bbox, start=start, end=end, fill=CREAM, width=width)
    arcs = Image.alpha_composite(ink_layer, cream_layer)
    arcs = arcs.filter(ImageFilter.GaussianBlur(radius=0.35))
    return Image.alpha_composite(cell, arcs)


def pack(src_name: str, dest_name: str, origins: list[tuple[int, int] | None], radii: list[list[int] | None]) -> None:
    cells = []
    for src, origin, rads in zip(frames_of(SPRITES / src_name), origins, radii):
        cell = place_dog(src)
        if origin and rads:
            ox, oy = origin
            cell = draw_arcs(cell, (ox, oy + PAD_Y), rads)
        cells.append(cell)
    sheet = Image.new("RGBA", (CELL * len(cells), CELL), (0, 0, 0, 0))
    for i, cell in enumerate(cells):
        sheet.paste(cell, (i * CELL, 0), cell)
    dest = SPRITES / dest_name
    sheet.save(dest)
    print(dest.name, sheet.size)


def main() -> None:
    # Stand: closed, head-up, bark, head-up, bark, closed
    stand_up = (147, 47)
    stand_bark = (147, 44)
    pack(
        "dog-01-yip.png",
        "dog-01-yip.png",
        [None, stand_up, stand_bark, stand_up, stand_bark, None],
        [None, [16, 28], [22, 36, 52], [16, 28], [22, 36, 52], None],
    )
    sit_up = (132, 51)
    sit_bark = (132, 55)
    pack(
        "dog-01-yip-sit.png",
        "dog-01-yip-sit.png",
        [None, sit_up, sit_bark, sit_up, sit_bark, None],
        [None, [16, 28], [22, 36, 50], [16, 28], [22, 36, 50], None],
    )


if __name__ == "__main__":
    main()
