from pathlib import Path

from PIL import Image

sprites = Path(r"C:\Users\liqui\MEGASheep\public\sprites")
out = Path(r"C:\Users\liqui\.cursor\projects\c-Users-liqui-MEGASheep\assets")
dirt = (139, 98, 55, 255)
cell = 160
scale = 3

def frame(name):
    im = Image.open(sprites / name).convert("RGBA").crop((0, 0, cell, cell))
    return im.resize((cell * scale, cell * scale), Image.Resampling.NEAREST)

idle = frame("sheep-01-idle.png")
sleep = frame("sheep-01-sleep.png")
w, h = idle.size
sheet = Image.new("RGBA", (w * 2 + 24, h + 24), dirt)
for i, src in enumerate((idle, sleep)):
    bg = Image.new("RGBA", (w, h), dirt)
    bg.alpha_composite(src)
    sheet.paste(bg, (12 + i * (w + 0), 12))
sheet.save(out / "compare-idle-sleep-outline.png")
print("saved")
