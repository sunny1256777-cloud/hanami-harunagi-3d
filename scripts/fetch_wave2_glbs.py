import os, json, struct, urllib.request

BASE_RB = "https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb/resolve/main/"
OUT = r"D:\Projects\hanami-game\public\assets\models"
os.makedirs(OUT, exist_ok=True)
HEADERS = {"User-Agent": "HanamiDev/1.0"}

def download(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 50000:
        with open(path, "rb") as f:
            if f.read(4) == b"glTF":
                print(f"CACHED {os.path.basename(path)} ({os.path.getsize(path)//1024} KB)")
                return True
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=45) as r:
        data = r.read()
    if data[:4] != b"glTF":
        print(f"BAD_MAGIC {os.path.basename(path)}: {data[:12]!r}")
        return False
    with open(path, "wb") as f:
        f.write(data)
    print(f"OK {os.path.basename(path)} ({len(data)//1024} KB)")
    return True

# 1. Fetch Rocketbox metadata
with urllib.request.urlopen(urllib.request.Request(BASE_RB + "metadata.jsonl", headers=HEADERS), timeout=20) as r:
    rb_rows = {json.loads(l)["id"]: json.loads(l) for l in r.read().decode().splitlines()}

# Pick 6 authentic diverse townsfolk matching HANAMI cast
cast = {
    "master.glb": "male-adult-02",       # warm cream sweater + dark pants (Cafe Master)
    "shopkeeper.glb": "female-adult-09", # beige cardigan + dark pants (Tsubame Stationery)
    "cyclist.glb": "female-adult-05",    # jacket + jeans + bob hair (Crossing cyclist)
    "walker_a.glb": "male-adult-10",     # East Asian man casual jacket
    "walker_b.glb": "male-adult-03",     # older gentleman in tweed blazer
    "walker_c.glb": "female-adult-08",   # woman t-shirt + jeans
}

credits = [
    "# 3D Model Credits\n",
    "## Microsoft Rocketbox Avatar Library (MIT License)",
    "Source: `https://github.com/microsoft/Microsoft-Rocketbox` (GLB conversion via `https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb`)",
    "Original art by the Rocketbox team, Microsoft Research. License: MIT.\n",
]

for out_name, rid in cast.items():
    row = rb_rows.get(rid)
    if not row:
        print("MISSING_RB", rid)
        continue
    files = row.get("files", {})
    rel = files.get("lod1") or files.get("mobile") or files.get("web") or row.get("file_name")
    url = BASE_RB + rel
    ok = download(url, os.path.join(OUT, out_name))
    if ok:
        credits.append(f"- `{out_name}` — `{rid}` (`{rel}`, MIT)")

# 2. Parse exact bone names & mesh metadata from master.glb
def inspect_glb(path):
    with open(path, "rb") as f:
        data = f.read()
    print(f"\nGLB_INSPECT: {os.path.basename(path)} ({len(data)} bytes)")
    magic, ver, length = struct.unpack_from("<4sII", data, 0)
    clen, ctype = struct.unpack_from("<II", data, 12)
    j = json.loads(data[20:20 + clen].decode("utf-8"))
    nodes = j.get("nodes", [])
    skins = j.get("skins", [])
    joint_names = []
    if skins:
        for ji in skins[0].get("joints", []):
            joint_names.append(nodes[ji].get("name", f"node_{ji}"))
    print("  magic:", magic, "ver:", ver, "meshes:", len(j.get("meshes", [])), "materials:", len(j.get("materials", [])), "animations:", [a.get("name") for a in j.get("animations", [])])
    print("  extensionsUsed:", j.get("extensionsUsed", []))
    print("  skins joints count:", len(joint_names))
    print("  BONES:", joint_names[:45])
    if len(joint_names) > 45:
        print("  BONES_MORE:", joint_names[45:])
    for m in j.get("meshes", [])[:2]:
        for pr in m.get("primitives", [])[:1]:
            ai = pr["attributes"].get("POSITION")
            if ai is not None:
                acc = j["accessors"][ai]
                print("  POS min/max:", acc.get("min"), acc.get("max"))
    for n in nodes:
        nm = n.get("name", "")
        if any(k in nm for k in ["UpperArm", "Forearm", "Thigh", "Calf", "Head", "Pelvis", "Spine", "Hips", "Arm", "Leg"]):
            if "Finger" not in nm and "Toe" not in nm:
                print(f"  NODE {nm:24s} t={n.get('translation')} r={n.get('rotation')}")

if os.path.exists(os.path.join(OUT, "master.glb")):
    print("FILE_SIZE_ON_DISK:", os.path.getsize(os.path.join(OUT, "master.glb")))
    inspect_glb(os.path.join(OUT, "master.glb"))

# 3. Quick search in objaverse-clean-glb metadata (stream first 18MB only to be fast!) for cat & bicycle & kettle
print("\nScanning objaverse-clean-glb for CC cat / bicycle / kettle / plant...")
BASE_OB = "https://huggingface.co/datasets/codepawl/objaverse-clean-glb/resolve/main/"
found = {"cat": [], "bicycle": [], "kettle": [], "plant": []}
try:
    req = urllib.request.Request(BASE_OB + "metadata.jsonl", headers={**HEADERS, "Range": "bytes=0-16000000"})
    with urllib.request.urlopen(req, timeout=25) as r:
        raw = r.read().decode("utf-8", errors="ignore")
    for ln in raw.splitlines()[:-1]:
        try:
            d = json.loads(ln)
        except Exception:
            continue
        lic = (d.get("license") or "").lower()
        if "cc" not in lic or "nc" in lic or "nd" in lic:
            continue
        title = (d.get("title") or "").lower()
        cid = (d.get("id") or "").lower()
        kb = (d.get("lod1_bytes") or d.get("mobile_bytes") or d.get("web_bytes") or 0) // 1024
        if kb < 30 or kb > 2400:
            continue
        score = d.get("quality_score") or 0
        if ("cat" in title.split() or "calico" in title or "kitten" in title) and "cartoon" not in title and "low" not in title and "minecraft" not in title and "lego" not in title and "catch" not in title:
            found["cat"].append((score, d.get("likes",0), kb, d))
        elif ("bicycle" in title.split() or "bike" in title.split()) and "motor" not in title and "exercise" not in title and "cartoon" not in title and "low" not in title:
            found["bicycle"].append((score, d.get("likes",0), kb, d))
        elif ("kettle" in title.split() or "teapot" in title.split()) and "bell" not in title and "cartoon" not in title:
            found["kettle"].append((score, d.get("likes",0), kb, d))
        elif ("potted" in title and "plant" in title) and "cartoon" not in title and "low" not in title:
            found["plant"].append((score, d.get("likes",0), kb, d))
except Exception as e:
    print("OB_SCAN_ERR:", e)

credits.append("\n## Optional Objaverse Clean GLB Props (CC0 / CC-BY)")
for k, items in found.items():
    items.sort(key=lambda x: (x[0], x[1]), reverse=True)
    print(f"CANDIDATES {k}: {len(items)}")
    for sc, lk, kb, d in items[:3]:
        print(f"  [{k}] {d['id']} | {d['title']} | {d['license']} | score={sc} likes={lk} kb={kb}")
    if items:
        best = items[0][3]
        rel = best.get("files", {}).get("lod1") or best.get("files", {}).get("mobile") or best.get("files", {}).get("web") or best.get("file_name")
        out_p = os.path.join(OUT, f"{k}.glb")
        try:
            if download(BASE_OB + rel, out_p):
                credits.append(f"- `{k}.glb` — `{best['title']}` by {best.get('authors','')} (`{best.get('license')}`, {best.get('source_url','')})")
        except Exception as e:
            print(f"DL_ERR {k}: {e}")

with open(os.path.join(OUT, "CREDITS.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(credits) + "\n")
print("\nDONE! Saved CREDITS.md")
