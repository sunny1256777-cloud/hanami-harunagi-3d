# 3D Model Credits

All GLB files are optimized `lod1` assets from open-licensed datasets. No proprietary or unlicensed assets are used.

## Microsoft Rocketbox Avatar Library (MIT License)
Source: https://github.com/microsoft/Microsoft-Rocketbox
GLB conversion: https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb
Copyright (c) 2020 Microsoft Research — MIT License.
Citation: Gonzalez-Franco et al. (2020), *The Rocketbox library and the utility of freely available rigged avatars*, Frontiers in Virtual Reality, doi:10.3389/frvir.2020.561558.

Extensions: `EXT_meshopt_compression`, `KHR_mesh_quantization`, `KHR_texture_basisu` (requires `MeshoptDecoder` + `KTX2Loader` with `/assets/basis/` transcoder).

- `master.glb` — `male-adult-02` (`lods/male-adult-02/male-adult-02_lod1.glb`, 7312 src tris, MIT) — Cafe Master (Kissa Shione) — warm beige knit sweater & dark trousers
- `shopkeeper.glb` — `female-adult-09` (`lods/female-adult-09/female-adult-09_lod1.glb`, 9032 src tris, MIT) — Stationery Shopkeeper (Tsubame) — warm taupe cardigan & cream top
- `cyclist.glb` — `female-adult-05` (`lods/female-adult-05/female-adult-05_lod1.glb`, 8288 src tris, MIT) — Crossing Cyclist — blush-pink spring jacket, bob hair, jeans
- `walker_a.glb` — `male-adult-08` (`lods/male-adult-08/male-adult-08_lod1.glb`, 7364 src tris, MIT) — Street Walker A — light blue button-up shirt & dark slacks
- `walker_b.glb` — `male-adult-03` (`lods/male-adult-03/male-adult-03_lod1.glb`, 7200 src tris, MIT) — Street Walker B — older gentleman, tweed blazer & burgundy shirt
- `walker_c.glb` — `female-adult-14` (`lods/female-adult-14/female-adult-14_lod1.glb`, 8724 src tris, MIT) — Street Walker C — beige spring blazer, bob hair, dark slacks

## Objaverse Clean GLB Props (CC BY 4.0)
Source dataset: https://huggingface.co/datasets/codepawl/objaverse-clean-glb (from Objaverse 1.0 by Allen Institute for AI, ODC-By 1.0).
Changes: `lod1` meshopt/WebP decimated GLB tier.
Extensions: `EXT_meshopt_compression`, `EXT_texture_webp`, `KHR_mesh_quantization` (requires `MeshoptDecoder`; no KTX2 needed).

- `bicycle.glb` — **Bicycle ^^** (`bicycle-467c6873`, `lods/bicycle-467c6873/bicycle-467c6873_lod1.glb`) by pot4tochip (CC-BY-4.0, https://creativecommons.org/licenses/by/4.0/) — https://sketchfab.com/3d-models/467c6873188044ee85066fa3cea957f5 — City bicycle with front basket & rear rack (mint teal)
- `kettle.glb` — **Teapot Old 2 100517** (`teapot-old-2-100517-46376f79`, `lods/teapot-old-2-100517-46376f79/teapot-old-2-100517-46376f79_lod1.glb`) by aus792 (CC-BY-4.0, https://creativecommons.org/licenses/by/4.0/) — https://sketchfab.com/3d-models/46376f79fe094112b639f06c6661e0cb — Vintage worn metal kettle (3D scan)
- `potted_plant.glb` — **Flower pot with succulent plants** (`flower-pot-with-succulent-plants-acce0c2e`, `lods/flower-pot-with-succulent-plants-acce0c2e/flower-pot-with-succulent-plants-acce0c2e_lod1.glb`) by fuinur (CC-BY-4.0, https://creativecommons.org/licenses/by/4.0/) — https://sketchfab.com/3d-models/acce0c2e1e5b4986b4ff18198eb90e3e — Terracotta potted succulent plant
- `plant.glb` — **Pothos Potted Plant - Money Plant** (`pothos-potted-plant-money-plant-e9832f38`, `lods/pothos-potted-plant-money-plant-e9832f38/pothos-potted-plant-money-plant-e9832f38_lod1.glb`) by AllQuad (CC-BY-4.0, https://creativecommons.org/licenses/by/4.0/) — https://sketchfab.com/3d-models/e9832f38484f4f85b3f9081b51fa3799 — Pothos potted plant (money plant)
- `cat.glb` — **An Animated Cat** (`an-animated-cat-aec25699`, `lods/an-animated-cat-aec25699/an-animated-cat-aec25699_lod1.glb`) by Evil_Katz (CC-BY-4.0, https://creativecommons.org/licenses/by/4.0/) — https://sketchfab.com/3d-models/aec25699660043a29595f9572149d1e8 — Sleek dark sitting/grooming cat (optional; note scene cat is calico)
