from pathlib import Path

import numpy as np
from PIL import Image

im = np.array(Image.open(Path(r"C:\Users\liqui\MEGASheep\public\sprites\sheep-01-idle.png")).convert("RGBA"))
frame = im[:, :160]
alpha = frame[:, :, 3]
rgb = frame[:, :, :3].astype(np.float32)
lum = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
edge = (alpha > 200) & (lum < 40)
print("idle outline mean rgb", rgb[edge].mean(0), "std", rgb[edge].std(0), "count", int(edge.sum()))
print("idle outline mean a", float(alpha[edge].mean()))
