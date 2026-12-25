# Automated multi-angle visual verification script for HANAMI (Harunagi-chō)
import os, time, sys, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

DIST = r"D:\Projects\hanami-game\dist"
OUT = r"D:\Projects\hanami-game\verify_out"
os.makedirs(OUT, exist_ok=True)
PORT = 4182

class QuietHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".wasm": "application/wasm",
        ".glb": "model/gltf-binary",
        ".hdr": "application/octet-stream",
    }
    def log_message(self, *args):
        pass

handler = functools.partial(QuietHandler, directory=DIST)
httpd = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()

errors = []
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--ignore-gpu-blocklist"],
        )
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.on("pageerror", lambda e: (errors.append(f"PAGEERROR: {e}"), print(f"PAGEERROR: {e}", flush=True)))
        page.on("console", lambda m: (errors.append(f"CONSOLE_{m.type}: {m.text}"), print(f"CONSOLE_{m.type}: {m.text}", flush=True)) if m.type == "error" else None)
        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_function("() => window.__hanami !== undefined && window.__hanami.whenLoaded !== undefined", timeout=45000)
        page.evaluate("() => Promise.race([window.__hanami.whenLoaded, new Promise(r => setTimeout(r, 25000))])")
        time.sleep(2.0)
        page.evaluate("() => { window.__hanami.setPaused(true); window.__hanami.renderFrame(); }")
        time.sleep(0.5)
        page.evaluate("() => { window.__hanami.renderFrame(); }")

        def snap(name):
            page.evaluate("() => window.__hanami.renderFrame()")
            time.sleep(0.15)
            path = os.path.join(OUT, name)
            page.screenshot(path=path, timeout=45000)
            print("SAVED", name, page.evaluate("() => window.__hanami.stats()"), flush=True)

        # 1. Title screen over live street
        snap("01_title.png")

        # 2. Main street looking North toward crossing, 30 mark, 止まれ, hill
        page.evaluate("() => window.__hanami.startWalk()")
        page.evaluate("() => window.__hanami.teleport(0.0, 23.0, 0.0, 0.02)")
        snap("02_main_street.png")

        # 3. Harunagi Crossing with Green-Cream Railcar #22 passing & booms closed!
        page.evaluate("() => { window.__hanami.setTrainAt(0.0); window.__hanami.teleport(-0.8, 8.2, -0.02, 0.05); }")
        snap("03_crossing_train.png")

        # 4. Hashimoto store + glowing vending machine + yellow crates + pink payphone
        page.evaluate("() => { window.__hanami.setTrainAt(76.0); window.__hanami.teleport(-0.6, 28.0, 1.38, -0.03); }")
        snap("04_vending_store.png")

        # 5. Kissa Shione exterior & open door + display case
        page.evaluate("() => { window.__hanami.setDoors(true, true); window.__hanami.teleport(-0.8, -11.4, 1.35, 0.02); }")
        snap("05_cafe_exterior.png")

        # 6. Kissa Shione interior counter + owner + pendant lamps
        page.evaluate("() => { window.__hanami.teleport(-6.8, -12.8, 1.56, -0.02, 3.25); }")
        snap("06_cafe_interior.png")

        # 7. Interactive pour-over coffee brewing step 3!
        page.evaluate("() => window.__hanami.startBrewStep(3)")
        snap("07_coffee_brew.png")

        # 8. Postcard shop Tsubame Stationery interior
        page.evaluate("() => { document.getElementById('brew-cancel-btn').click(); window.__hanami.teleport(5.6, 16.5, -1.3, -0.06); }")
        snap("08_postcard_shop.png")

        # 9. Tenbōdai Overlook panoramic vista + sakura + sea + islands + breakwater
        page.evaluate("() => window.__hanami.teleport(-0.6, -51.5, Math.PI, -0.17)")
        snap("09_overlook.png")

        # 10. Harbour promenade + waiting shelter + sakura + pier + bobbing ferry
        page.evaluate("() => window.__hanami.teleport(2.2, 45.2, 1.98, -0.03)")
        snap("10_harbour.png")

        # 11. Calico cat resting on the stone wall cap (exact lookAt verification!)
        page.evaluate("() => { window.__hanami.teleport(-3.5, -24.4, 0, 0, 5.25); window.__hanami.lookAtPos(-5.1, 4.78, -26.2); }")
        snap("11_cat_wall.png")

        # 12. 35mm camera mode!
        page.evaluate("() => { window.__hanami.teleport(-0.6, 8.2, 0.0, 0.05); window.__hanami.openCamera(true); }")
        snap("12_camera_mode.png")

        # 13. Cafe Order Menu overlay (camera closed cleanly!)
        page.evaluate("() => { window.__hanami.openCamera(false); window.__hanami.teleport(-6.8, -12.8, 1.56, -0.02, 3.25); window.__hanami.openCafe(); }")
        snap("13_cafe_menu.png")

        # 14. Postcard inspect in hand!
        page.evaluate("() => { document.getElementById('cafe-close').click(); window.__hanami.teleport(6.2, 16.5, -1.2, -0.08); window.__hanami.inspectCard(0); }")
        snap("14_postcard_inspect.png")

        # 15. Settings modal
        page.evaluate("() => { document.getElementById('inspect-close-btn').click(); window.__hanami.openSettings(); }")
        snap("15_settings.png")

        # 16. Close-up of Rocketbox crossing cyclist woman & bicycle.glb!
        page.evaluate("() => { document.getElementById('settings-done').click(); window.__hanami.setTrainAt(76.0); window.__hanami.teleport(1.6, 8.6, 0.0, 0.0, 1.38); window.__hanami.lookAtPos(1.85, 1.05, 5.4); }")
        snap("16_human_street_closeup.png")

        # 17. Close-up face & sweater/vest of Kissa Shione Master behind the counter (vs f_024.jpg!)
        page.evaluate("() => { window.__hanami.teleport(-9.15, -13.15, 0.0, 0.0, 3.16); window.__hanami.lookAtPos(-10.82, 3.04, -13.2); }")
        snap("17_master_closeup.png")

        # 18. Tight close-up of cat.glb grounded on the stone wall cap!
        page.evaluate("() => { window.__hanami.teleport(-4.15, -25.15, 0.0, 0.0, 5.05); window.__hanami.lookAtPos(-5.1, 4.78, -26.2); }")
        snap("18_cat_closeup.png")

        browser.close()
finally:
    httpd.shutdown()

print(f"\nERRORS ({len(errors)}):")
for e in errors:
    print(" ", e)
sys.exit(0 if len(errors) == 0 else 1)
