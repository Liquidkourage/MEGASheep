"""One-shot: knock out generated title/sign backgrounds and crop."""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ASSETS = Path(r"C:\Users\liqui\.cursor\projects\c-Users-liqui-MEGASheep\assets")
OUT = Path(r"C:\Users\liqui\MEGASheep\public\sprites")


def flood_key(im, keymask, feather=5):
    arr = np.array(im.convert("RGBA"))
    h, w = arr.shape[:2]
    vis = np.zeros((h, w), dtype=bool)
    edge_y = np.concatenate([np.zeros(w, dtype=int), np.full(w, h - 1), np.arange(h), np.arange(h)])
    edge_x = np.concatenate([np.arange(w), np.arange(w), np.zeros(h, dtype=int), np.full(h, w - 1)])
    seeds = keymask[edge_y, edge_x]
    vis[edge_y[seeds], edge_x[seeds]] = True
    # binary dilation flood via iterative grow restricted to keymask
    grow = vis.copy()
    struct = np.ones((3, 3), dtype=bool)
    while True:
        nxt = ndimage.binary_dilation(grow, structure=struct) & keymask
        if np.array_equal(nxt, grow):
            break
        grow = nxt
    vis = grow
    alpha = arr[:, :, 3].astype(np.float32)
    alpha[vis] = 0
    dist = ndimage.distance_transform_edt(~vis)
    edge = (dist > 0) & (dist <= feather) & (arr[:, :, 3] > 0)
    alpha[edge] = np.minimum(alpha[edge], (dist[edge] / feather) * 255.0)
    arr[:, :, 3] = alpha.astype(np.uint8)
    return Image.fromarray(arr), vis


def crop_alpha(im, pad=8):
    arr = np.array(im)
    ys, xs = np.where(arr[:, :, 3] > 12)
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0 = max(0, y0 - pad)
    x0 = max(0, x0 - pad)
    y1 = min(arr.shape[0], y1 + pad)
    x1 = min(arr.shape[1], x1 + pad)
    return im.crop((x0, y0, x1, y1)), (x0, y0, x1, y1)


def title_keymask(rgb):
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    mn = np.minimum(np.minimum(r, g), b)
    mx = np.maximum(np.maximum(r, g), b)
    sat = mx - mn
    cream = (r.astype(np.int16) - b.astype(np.int16)) > 18
    near_white = (mn > 236) & (sat < 22) & ~cream
    return near_white


def sign_keymask(rgb):
    r, g, b = rgb[:, :, 0].astype(np.int16), rgb[:, :, 1].astype(np.int16), rgb[:, :, 2].astype(np.int16)
    # hot pink / magenta key ~ (222, 22, 110)
    dist = np.sqrt((r - 222) ** 2 + (g - 22) ** 2 + (b - 110) ** 2)
    hue_pink = (r > 140) & (g < 90) & (b > 50) & ((r - g) > 70)
    return (dist < 95) | hue_pink


def cream_mask(rgb):
    r, g, b = rgb[:, :, 0].astype(np.int16), rgb[:, :, 1].astype(np.int16), rgb[:, :, 2].astype(np.int16)
    return (r > 220) & (g > 200) & (b > 150) & (b < 230) & ((r - b) > 20) & (g > b)


def process_title():
    im = Image.open(ASSETS / "megasheep-title.jpg")
    rgb = np.array(im.convert("RGB"))
    keyed, _ = flood_key(im, title_keymask(rgb), feather=3)
    cropped, box = crop_alpha(keyed, pad=6)
    out = OUT / "megasheep-title.png"
    cropped.save(out, "PNG")
    print("title", cropped.size, "from", box, "->", out)


def process_sign():
    im = Image.open(ASSETS / "meadow-sign-key.jpg")
    rgb = np.array(im.convert("RGB"))
    keyed, vis = flood_key(im, sign_keymask(rgb), feather=4)
    cropped, box = crop_alpha(keyed, pad=4)
    out = OUT / "meadow-sign.png"
    cropped.save(out, "PNG")
    arr = np.array(cropped)
    cream = cream_mask(arr[:, :, :3]) & (arr[:, :, 3] > 200)
    ys, xs = np.where(cream)
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    h, w = arr.shape[:2]
    print("sign", cropped.size, "from", box, "->", out)
    print("cream px", x0, y0, x1, y1)
    print(
        "face percent left={:.1f} top={:.1f} width={:.1f} height={:.1f}".format(
            100 * x0 / w,
            100 * y0 / h,
            100 * (x1 - x0) / w,
            100 * (y1 - y0) / h,
        )
    )
    print(
        "css inset: left {:.2f}% top {:.2f}% right {:.2f}% bottom {:.2f}%".format(
            100 * x0 / w,
            100 * y0 / h,
            100 * (w - x1) / w,
            100 * (h - y1) / h,
        )
    )


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    process_title()
    process_sign()
