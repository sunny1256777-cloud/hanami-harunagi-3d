import os, shutil, json, struct, urllib.request

# 1. Copy Three.js offline KTX2 Basis transcoder to public/assets/basis/
src_basis = r"D:\Projects\hanami-game\node_modules\three\examples\jsm\libs\basis"
dst_basis = r"D:\Projects\hanami-game\public\assets\basis"
os.makedirs(dst_basis, exist_ok=True)
for fn in ("basis_transcoder.js", "basis_transcoder.wasm"):
    shutil.copy2(os.path.join(src_basis, fn), os.path.join(dst_basis, fn))
print("COPIED basis transcoder to public/assets/basis/")

# 2. Replace cat.glb (was dispenser) with real Cat (cat-16c3444c)
BASE_OB = "https://huggingface.co/datasets/codepawl/objaverse-clean-glb/resolve/main/"
OUT = r"D:\Projects\hanami-game\public\assets\models"
H = {"User-Agent": "HanamiDev/1.0"}

# Find exact file paths for cat-16c3444c and bicycle-467c6873 and check extensions
with urllib.request.urlopen(urllib.request.Request(BASE_OB + "metadata.jsonl", headers={**H, "Range": "bytes=0-16000000"}), timeout=25) as r:
    raw = r.read().decode("utf-8", errors="ignore")
for ln in raw.splitlines()[:-1]:
    try:
        d = json.loads(ln)
    except Exception:
        continue
    if d.get("id") in ("cat-16c3444c", "bicycle-467c6873", "teapot-d9dba4e5"):
        rel = d.get("files", {}).get("lod1") or d.get("files", {}).get("web") or d.get("file_name")
        print("FOUND:", d["id"], d["title"], rel, d.get("license"))
        if d["id"] == "cat-16c3444c":
            with urllib.request.urlopen(urllib.request.Request(BASE_OB + rel, headers=H), timeout=40) as rr:
                blob = rr.read()
            if blob[:4] == b"glTF":
                open(os.path.join(OUT, "cat.glb"), "wb").write(blob)
                print("REPLACED cat.glb with real Cat!", len(blob) // 1024, "KB")
        if d["id"] == "teapot-d9dba4e5":
            with urllib.request.urlopen(urllib.request.Request(BASE_OB + rel, headers=H), timeout=40) as rr:
                blob = rr.read()
            if blob[:4] == b"glTF":
                open(os.path.join(OUT, "kettle.glb"), "wb").write(blob)
                print("REPLACED kettle.glb with CC0 Teapot!", len(blob) // 1024, "KB")

# 3. Inspect extensions on every GLB in public/assets/models/
print("\nALL_GLBS_SUMMARY:")
for fn in sorted(os.listdir(OUT)):
    if not fn.endswith(".glb"):
        continue
    data = open(os.path.join(OUT, fn), "rb").read()
    clen, _ = struct.unpack_from("<II", data, 12)
    j = json.loads(data[20:20 + clen].decode("utf-8"))
    exts = j.get("extensionsUsed", [])
    imgs = [im.get("mimeType") for im in j.get("images", [])]
    skins = len(j.get("skins", []))
    anims = [a.get("name") for a in j.get("animations", [])]
    print(f"  {fn:18s} {len(data)//1024:4d}KB  skins={skins} anims={anims} exts={exts} imgs={imgs[:3]}")
