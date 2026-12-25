import urllib.request, json, os
from PIL import Image, ImageDraw

url = "https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb/resolve/main/metadata.jsonl"
req = urllib.request.Request(url, headers={"User-Agent": "HanamiDev/1.0"})
with urllib.request.urlopen(req, timeout=20) as r:
    rows = [json.loads(l) for l in r.read().decode().splitlines()]

out_dir = r"D:\Projects\hanami-game\reference\rocketbox_thumbs"
os.makedirs(out_dir, exist_ok=True)
wanted = [
    "male-adult-01","male-adult-02","male-adult-03","male-adult-04","male-adult-05","male-adult-06",
    "male-adult-07","male-adult-08","male-adult-09","male-adult-10","male-adult-11","male-adult-12",
    "female-adult-01","female-adult-02","female-adult-03","female-adult-04","female-adult-05","female-adult-06",
    "female-adult-07","female-adult-08","female-adult-09","female-adult-10","female-adult-11","female-adult-12",
    "business-male-01","business-male-02","business-female-01","chef-female-01","delivery-male-01","gardener-male-01",
]
by_id = {r["id"]: r for r in rows}
thumbs = []
for wid in wanted:
    r = by_id.get(wid)
    if not r:
        continue
    wb = (r.get("web_bytes") or 0) // 1024
    mb = (r.get("mobile_bytes") or 0) // 1024
    l1 = (r.get("lod1_bytes") or 0) // 1024
    files = r.get("files", {})
    print(f"{wid:20s} tris={r.get('triangles')} web={wb}KB lod1={l1}KB mob={mb}KB files={list(files.keys())}")
    tpath = os.path.join(out_dir, wid + ".webp")
    if not os.path.exists(tpath):
        turl = "https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb/resolve/main/" + r["thumbnail"]
        try:
            with urllib.request.urlopen(urllib.request.Request(turl, headers={"User-Agent": "HanamiDev/1.0"}), timeout=12) as tr:
                open(tpath, "wb").write(tr.read())
        except Exception as e:
            print("THUMB_ERR", wid, e)
            continue
    thumbs.append((wid, tpath))

TW, TH = 160, 180
sheet = Image.new("RGB", (6 * TW, 5 * TH), (238, 238, 238))
dr = ImageDraw.Draw(sheet)
for i, (wid, tp) in enumerate(thumbs[:30]):
    im = Image.open(tp).convert("RGB").resize((TW - 4, TH - 22))
    x, y = (i % 6) * TW, (i // 6) * TH
    sheet.paste(im, (x + 2, y + 2))
    dr.text((x + 6, y + TH - 18), wid, fill=(0, 0, 0))
sheet.save(r"D:\Projects\hanami-game\reference\rocketbox_sheet.jpg", quality=88)
print("SHEET_OK", len(thumbs))
