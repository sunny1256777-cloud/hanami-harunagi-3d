import os, shutil
from PIL import Image

TEX_DIR = r"D:\Projects\hanami-game\public\assets\textures"
BACKUP = r"D:\Projects\hanami-game\reference\textures_orig"
os.makedirs(BACKUP, exist_ok=True)

before_total = 0
after_total = 0

for name in sorted(os.listdir(TEX_DIR)):
    src = os.path.join(TEX_DIR, name)
    if not os.path.isfile(src):
        continue
    sz_before = os.path.getsize(src)
    before_total += sz_before
    if not name.lower().endswith(".jpg"):
        after_total += sz_before
        print(f"SKIP {name}: {sz_before//1024}KB")
        continue
    bk = os.path.join(BACKUP, name)
    if not os.path.exists(bk):
        shutil.copy2(src, bk)
    im = Image.open(bk)
    if name.endswith("_rough.jpg"):
        im = im.convert("L")
        if max(im.size) > 512:
            im = im.resize((512, 512), Image.Resampling.LANCZOS)
        im.save(src, "JPEG", quality=70, optimize=True, progressive=True)
    elif name.endswith("_nor.jpg"):
        im = im.convert("RGB")
        # 768px normal map at q=78 keeps crisp micro-grain at 1/5th the byte size!
        if max(im.size) > 768:
            im = im.resize((768, 768), Image.Resampling.LANCZOS)
        im.save(src, "JPEG", quality=78, optimize=True, progressive=True)
    else:
        im = im.convert("RGB")
        im.save(src, "JPEG", quality=76, optimize=True, progressive=True)
    sz_after = os.path.getsize(src)
    after_total += sz_after
    print(f"OPT  {name:22s} {sz_before//1024:4d}KB -> {sz_after//1024:4d}KB ({100*(1-sz_after/max(sz_before,1)):4.1f}% saved)")

print(f"\nTOTAL TEXTURES: {before_total/1024/1024:.2f} MB -> {after_total/1024/1024:.2f} MB ({100*(1-after_total/max(before_total,1)):.1f}% saved)")
