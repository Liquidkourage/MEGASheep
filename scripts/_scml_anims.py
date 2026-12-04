import zipfile
import re

z = zipfile.ZipFile(r"C:\Users\liqui\Downloads\Cartoon Sheep.zip")
data = z.read("PNG/Cartoon Sheep - 01/Vector Parts/Animations.scml").decode("utf-8", errors="replace")
for m in re.finditer(r'<animation id="(\d+)" name="([^"]+)" length="(\d+)"[^>]*>', data):
    print(f"id={m.group(1):3} name={m.group(2):16} length_ms={m.group(3)}")
