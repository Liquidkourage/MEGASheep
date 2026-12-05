"""Open Bandit's mouth and seat the tennis ball inside the jaws."""

import numpy as np
from PIL import Image, ImageDraw

FRAME = 160
BALL_PATH = "public/sprites/tennis-ball.png"


def largest(mask):
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    best = None
    ys, xs = np.where(mask)
    for y, x in zip(ys, xs):
        if seen[y, x]:
            continue
        stack = [(int(y), int(x))]
        seen[y, x] = True
        cells = []
        while stack:
            cy, cx = stack.pop()
            cells.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if ny < 0 or nx < 0 or ny >= h or nx >= w or seen[ny, nx] or not mask[ny, nx]:
                    continue
                seen[ny, nx] = True
                stack.append((ny, nx))
        if best is None or len(cells) > len(best):
            best = cells
    out = np.zeros_like(mask)
    for y, x in best or []:
        out[y, x] = True
    return out


def erode(mask, radius=3):
    h, w = mask.shape
    out = np.zeros_like(mask)
    ys, xs = np.where(mask)
    for y, x in zip(ys, xs):
        y0, y1 = int(y) - radius, int(y) + radius + 1
        x0, x1 = int(x) - radius, int(x) + radius + 1
        if y0 < 0 or x0 < 0 or y1 > h or x1 > w:
            continue
        if mask[y0:y1, x0:x1].all():
            out[y, x] = True
    return out


def dilate(mask, radius=1):
    h, w = mask.shape
    out = mask.copy()
    ys, xs = np.where(mask)
    for y, x in zip(ys, xs):
        y0, y1 = max(0, int(y) - radius), min(h, int(y) + radius + 1)
        x0, x1 = max(0, int(x) - radius), min(w, int(x) + radius + 1)
        out[y0:y1, x0:x1] = True
    return out


def metrics(arr):
    r, g, b, a = [arr[:, :, i] for i in range(4)]
    tan = (a > 180) & (r > 150) & (g > 70) & (g < 190) & (b < 130) & ((r.astype(np.int16) - b.astype(np.int16)) > 50)
    tan = largest(tan)
    if not tan.any():
        return None
    ys, xs = np.where(tan)
    color = np.median(arr[tan][:, :3], axis=0).astype(np.uint8)
    return tan, int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()), color


def carry_frame(frame, ball):
    src = np.array(frame.convert("RGBA"))
    found = metrics(src)
    if not found:
        return frame.copy()
    tan, left, top, right, bottom, color = found
    h, w = src.shape[:2]
    height = max(1, bottom - top)
    ink = (src[:, :, 3] > 160) & (src[:, :, 0] < 48) & (src[:, :, 1] < 48) & (src[:, :, 2] < 48)
    lip = top + max(5, int(height * 0.30))
    xx = np.arange(w)[None, :]
    yy = np.arange(h)[:, None]
    lower = (yy > lip) & (xx >= left - 2) & (xx <= right + 3) & (yy < bottom + 6)
    clear = lower & (tan | (ink & dilate(tan, 2)))
    painted = src.copy()
    painted[clear] = 0

    ball_d = max(22, int(height * 1.35))
    ball_img = ball.resize((ball_d, ball_d), Image.Resampling.LANCZOS)
    ball_left = int(right - ball_d * 0.66)
    ball_top = int(lip - ball_d * 0.16)
    out = Image.fromarray(painted)
    out.alpha_composite(ball_img, (ball_left, ball_top))

    jaw = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(jaw)
    fill = tuple(int(v) for v in color) + (255,)
    jx0 = left + 2
    jy0 = ball_top + int(ball_d * 0.28)
    jx1 = ball_left + ball_d - 1
    jy1 = ball_top + int(ball_d * 0.92)
    draw.ellipse((jx0, jy0, jx1, jy1), fill=fill)
    draw.arc((jx0 - 1, jy0, jx1 + 1, jy1 + 1), start=8, end=172, fill=(20, 16, 18, 255), width=2)
    jaw_px = np.array(jaw)
    jaw_px[: ball_top + int(ball_d * 0.72)] = 0
    out.alpha_composite(Image.fromarray(jaw_px))

    arr = np.array(out)
    snout = (yy <= lip) & (xx >= left - 8) & (xx <= right + 6) & (src[:, :, 3] > 20)
    arr[snout] = src[snout]
    return Image.fromarray(arr)


def build(src_path, frames, dest_path):
    sheet = Image.open(src_path).convert("RGBA")
    ball = Image.open(BALL_PATH).convert("RGBA")
    out = Image.new("RGBA", sheet.size, (0, 0, 0, 0))
    for i in range(frames):
        frame = sheet.crop((i * FRAME, 0, (i + 1) * FRAME, FRAME))
        out.paste(carry_frame(frame, ball), (i * FRAME, 0))
    out.save(dest_path)
    return out


if __name__ == "__main__":
    build("public/sprites/dog-01-gait.png", 4, "public/sprites/dog-01-gait-carry.png")
    build("public/sprites/dog-01-jump.png", 12, "public/sprites/dog-01-jump-carry.png")
    print("wrote carry sheets")
