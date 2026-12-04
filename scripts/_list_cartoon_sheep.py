import zipfile
from collections import defaultdict

z = zipfile.ZipFile(r"C:\Users\liqui\Downloads\Cartoon Sheep.zip")
anims = defaultdict(list)
others = []
for n in z.namelist():
    if not n.lower().endswith(".png"):
        continue
    parts = n.replace("\\", "/").split("/")
    if "PNG Sequences" in parts:
        sheep = parts[1]
        anim = parts[3]
        anims[(sheep, anim)].append(n)
    else:
        others.append(n)

print("ANIMATIONS")
for key in sorted(anims):
    files = sorted(anims[key])
    info = z.getinfo(files[0])
    print(f"{key[0]:22} {key[1]:16} frames={len(files):3} first={files[0].split('/')[-1]} size0={info.file_size}")

print("OTHER PNG", len(others))
for n in others[:60]:
    print(" ", n)
