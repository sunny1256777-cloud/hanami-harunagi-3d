// Interactive gameplay systems: Kissa Shione order menu & 3-step pour-over coffee brewing,
// Tsubame Stationery postcard/notebook inspect & flip, 35mm film camera, and persistent photo album.
import * as THREE from "three";
import { getLocationName, clamp } from "./config.js";
import { makePostcardTex, makeNotebookCoverTex } from "./textures.js";

const STORAGE_KEY = "hanami_harunagi_album_v1";

export class HanamiInteractions {
  constructor(ctx) {
    this.ctx = ctx; // { camera, renderer, audio, interiors, settings, onModeChange }
    this.wallet = 3000;
    this.keptItems = [];
    this.selectedMenuItem = "coffee";
    this.withMilk = false;
    this.brewWithOwner = true;

    // Brewing state
    this.brewActive = false;
    this.brewStep = 0; // 1 = filter, 2 = grounds, 3 = pour, 4 = done
    this.pourProgress = 0;
    this.isPouring = false;
    this.savedCamPose = null;
    this.steamGroup = null;
    this.steamPuffs = [];

    // Inspecting postcard / notebook state
    this.inspectActive = false;
    this.inspectItem = null;
    this.inspectFlipped = false;
    this.inspectMesh = null;

    // Camera mode state
    this.cameraMode = false;
    this.focalMm = 35;
    this.evShift = 0.0;
    this.album = this.loadAlbum();
    this.editingPhotoIdx = -1;

    this.initDOM();
    this.buildSteam();
    this.buildInspectRig();
  }

  initDOM() {
    this.$ = (id) => document.getElementById(id);

    // Cafe menu
    document.querySelectorAll(".cafe-item").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        this.selectedMenuItem = el.dataset.item;
        document.querySelectorAll(".cafe-item").forEach((x) => x.classList.remove("selected"));
        el.classList.add("selected");
        this.updateCafeMenuTotals();
      });
    });
    this.$("opt-milk").addEventListener("click", () => {
      this.withMilk = !this.withMilk;
      const b = this.$("opt-milk");
      b.textContent = this.withMilk ? "On" : "Off";
      b.classList.toggle("on", this.withMilk);
    });
    this.$("opt-brew").addEventListener("click", () => {
      this.brewWithOwner = !this.brewWithOwner;
      const b = this.$("opt-brew");
      b.textContent = this.brewWithOwner ? "On" : "Off";
      b.classList.toggle("on", this.brewWithOwner);
    });
    this.$("cafe-close").addEventListener("click", () => this.closeCafeMenu());
    this.$("cafe-order").addEventListener("click", () => this.placeCafeOrder());

    // Brew HUD
    this.$("brew-action-btn").addEventListener("mousedown", () => {
      if (this.brewStep === 3) this.isPouring = true;
    });
    window.addEventListener("mouseup", () => {
      this.isPouring = false;
    });
    this.$("brew-action-btn").addEventListener("click", () => this.advanceBrewClick());
    this.$("brew-cancel-btn").addEventListener("click", () => this.endBrew());

    // Inspect HUD
    this.$("inspect-flip-btn").addEventListener("click", () => {
      this.inspectFlipped = !this.inspectFlipped;
    });
    this.$("inspect-buy-btn").addEventListener("click", () => this.buyInspected());
    this.$("inspect-close-btn").addEventListener("click", () => this.closeInspect());

    // Camera shutter button
    this.$("cam-shutter-btn").addEventListener("click", () => this.snapPhoto());

    // Album modal
    this.$("album-close").addEventListener("click", () => this.closeAlbum());
    this.$("album-back-btn").addEventListener("click", () => {
      this.$("album-detail-view").classList.add("hidden");
      this.$("album-grid-view").classList.remove("hidden");
      this.renderAlbumGrid();
    });
    this.$("album-clear").addEventListener("click", () => {
      this.album = [];
      this.saveAlbum();
      this.renderAlbumGrid();
    });
    this.$("album-caption-input").addEventListener("input", (e) => {
      if (this.editingPhotoIdx >= 0 && this.album[this.editingPhotoIdx]) {
        this.album[this.editingPhotoIdx].caption = e.target.value;
        this.saveAlbum();
      }
    });
    this.$("album-download-btn").addEventListener("click", () => {
      const p = this.album[this.editingPhotoIdx];
      if (!p) return;
      const a = document.createElement("a");
      a.href = p.dataUrl;
      a.download = `hanami-${p.place.toLowerCase().replace(/\s+/g, "-")}.jpg`;
      a.click();
    });
  }

  buildSteam() {
    this.steamGroup = new THREE.Group();
    const sMat = new THREE.MeshBasicMaterial({ color: "#f6f8fa", transparent: true, opacity: 0.24, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.032 + i * 0.005, 8, 8), sMat.clone());
      puff.visible = false;
      this.steamGroup.add(puff);
      this.steamPuffs.push({ mesh: puff, phase: i * 0.35 });
    }
    this.steamGroup.position.copy(this.ctx.interiors.cafeCounterWorldPos);
    this.ctx.scene.add(this.steamGroup);
  }

  buildInspectRig() {
    this.inspectPivot = new THREE.Group();
    this.inspectMesh = new THREE.Group();
    this.inspectPivot.add(this.inspectMesh);
    this.inspectPivot.visible = false;
    this.ctx.camera.add(this.inspectPivot);
    this.inspectPivot.position.set(0, -0.02, -0.58);
  }

  showToast(msg, ms = 2800) {
    const el = this.$("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.add("hidden"), ms);
  }

  showDialogue(speaker, text, ms = 3600) {
    if (!this.ctx.settings.subtitles) return;
    const el = this.$("dialogue-line");
    el.innerHTML = `<strong>${speaker}:</strong> ${text}`;
    el.classList.remove("hidden");
    clearTimeout(this._dlgT);
    this._dlgT = setTimeout(() => el.classList.add("hidden"), ms);
  }

  // ---- Kissa Shione Order Menu & Pour-Over Coffee ----
  getCafePrice() {
    if (this.selectedMenuItem === "toast") return 350;
    if (this.selectedMenuItem === "soda") return 450;
    return 550;
  }

  updateCafeMenuTotals() {
    this.$("cafe-total").textContent = `¥ ${this.getCafePrice()}`;
    this.$("cafe-wallet").textContent = `¥ ${this.wallet.toLocaleString()}`;
  }

  openCafeMenu() {
    if (this.brewActive || this.cameraMode) return;
    this.updateCafeMenuTotals();
    this.$("cafe-modal").classList.remove("hidden");
    document.exitPointerLock?.();
    this.ctx.onModeChange("modal");
  }

  closeCafeMenu() {
    this.$("cafe-modal").classList.add("hidden");
    this.ctx.onModeChange("walk");
  }

  placeCafeOrder() {
    const price = this.getCafePrice();
    if (this.wallet < price) {
      this.showToast("Not enough yen in wallet.");
      return;
    }
    this.wallet -= price;
    this.ctx.audio.playCoinClink();
    this.closeCafeMenu();
    const props = this.ctx.interiors.brewProps;

    if (this.selectedMenuItem === "coffee" && this.brewWithOwner) {
      this.startBrew();
    } else {
      props.servedCup.visible = true;
      const itemLabel = this.selectedMenuItem === "toast" ? "Thick toast" : this.selectedMenuItem === "soda" ? "Lemon soda" : "Blend coffee";
      this.showDialogue("Master", this.selectedMenuItem === "soda" ? "Cold from Setouchi lemons. Enjoy." : "Careful, it's hot.");
      this.showToast(`Served ${itemLabel} · Wallet ¥${this.wallet.toLocaleString()}`);
    }
  }

  startBrew() {
    const { camera, interiors } = this.ctx;
    this.savedCamPose = {
      pos: camera.position.clone(),
      quat: camera.quaternion.clone(),
    };
    this.brewActive = true;
    this.brewStep = 1;
    this.pourProgress = 0;
    this.isPouring = false;
    const props = interiors.brewProps;
    props.paperFilter.visible = false;
    props.grounds.visible = false;
    props.coffeeLiquid.visible = false;
    props.waterStream.visible = false;
    props.kettle.position.set(-0.22, 0.0, 0.35);
    props.kettle.rotation.set(0, 0, 0);

    // Position camera right above Kissa Shione bar looking nicely at dripper + kettle!
    const cp = interiors.cafeCounterWorldPos;
    camera.position.set(cp.x + 0.56, cp.y + 0.54, cp.z + 0.42);
    camera.lookAt(cp.x, cp.y + 0.16, cp.z + 0.02);

    this.ctx.onModeChange("brew");
    this.updateBrewHUD();
    this.$("brew-hud").classList.remove("hidden");
  }

  updateBrewHUD() {
    const title = this.$("brew-step-title");
    const sub = this.$("brew-step-sub");
    const btn = this.$("brew-action-btn");
    const wrap = this.$("brew-progress-wrap");
    if (this.brewStep === 1) {
      title.textContent = "1. Paper filter";
      sub.textContent = "Place the folded filter inside the ceramic dripper.";
      btn.textContent = "Place filter";
      wrap.classList.add("hidden");
    } else if (this.brewStep === 2) {
      title.textContent = "2. Coffee grounds";
      sub.textContent = "Add a fresh scoop of Kissa Shione house blend.";
      btn.textContent = "Add grounds";
      wrap.classList.add("hidden");
    } else if (this.brewStep === 3) {
      title.textContent = "3. Hot water";
      sub.textContent = "Hold button (or Space) to tilt the gooseneck kettle and pour.";
      btn.textContent = "Hold to pour";
      wrap.classList.remove("hidden");
    } else {
      title.textContent = "Ready to drink";
      sub.textContent = "Warm, fragrant, brewed slowly beside the rain-washed window.";
      btn.textContent = "Finish";
      wrap.classList.add("hidden");
    }
  }

  advanceBrewClick() {
    const props = this.ctx.interiors.brewProps;
    if (this.brewStep === 1) {
      props.paperFilter.visible = true;
      this.ctx.audio.playDoorSlide();
      this.brewStep = 2;
      this.updateBrewHUD();
    } else if (this.brewStep === 2) {
      props.grounds.visible = true;
      this.ctx.audio.playTone(320, 0.09, "triangle", 0.12);
      this.brewStep = 3;
      this.updateBrewHUD();
    } else if (this.brewStep === 4) {
      this.endBrew();
      this.showDialogue("Master", this.withMilk ? "Careful, it's hot. Milk on the side." : "Careful, it's hot.");
      this.showToast(`Blend coffee brewed · Wallet ¥${this.wallet.toLocaleString()}`);
    }
  }

  endBrew() {
    this.brewActive = false;
    this.isPouring = false;
    this.ctx.interiors.brewProps.waterStream.visible = false;
    this.ctx.interiors.brewProps.servedCup.visible = true;
    this.$("brew-hud").classList.add("hidden");
    if (this.savedCamPose) {
      this.ctx.camera.position.copy(this.savedCamPose.pos);
      this.ctx.camera.quaternion.copy(this.savedCamPose.quat);
    }
    this.ctx.onModeChange("walk");
  }

  // ---- Tsubame Stationery Postcards & Notebook Inspect ----
  inspectPostcard(pc) {
    this.openInspect({
      id: pc.id,
      title: `${pc.jp} — ${pc.title}`,
      price: pc.price,
      desc: pc.desc,
      isNotebook: false,
      frontTex: makePostcardTex(pc.id, false),
      backTex: makePostcardTex(pc.id, true),
    });
  }

  inspectNotebook() {
    this.openInspect({
      id: "notebook",
      title: "つばめ手帳 — Tsubame Notebook",
      price: 480,
      desc: "Thread-bound pocket field notebook with cream grid paper and foil swallows.",
      isNotebook: true,
      frontTex: makeNotebookCoverTex(),
      backTex: makePostcardTex("swallow", true),
    });
  }

  openInspect(item) {
    this.inspectItem = item;
    this.inspectFlipped = false;
    this.inspectActive = true;
    while (this.inspectMesh.children.length) this.inspectMesh.remove(this.inspectMesh.children[0]);

    const w = item.isNotebook ? 0.24 : 0.34;
    const h = item.isNotebook ? 0.32 : 0.23;
    const geo = new THREE.BoxGeometry(w, h, 0.012);
    const mats = [
      new THREE.MeshStandardMaterial({ color: "#e8e2d4" }),
      new THREE.MeshStandardMaterial({ color: "#e8e2d4" }),
      new THREE.MeshStandardMaterial({ color: "#e8e2d4" }),
      new THREE.MeshStandardMaterial({ color: "#e8e2d4" }),
      new THREE.MeshStandardMaterial({ map: item.frontTex, roughness: 0.55 }),
      new THREE.MeshStandardMaterial({ map: item.backTex, roughness: 0.55 }),
    ];
    this.inspectMesh.add(new THREE.Mesh(geo, mats));
    this.inspectPivot.visible = true;

    this.$("inspect-title").textContent = item.title;
    this.$("inspect-price").textContent = `¥ ${item.price}`;
    this.$("inspect-desc").textContent = item.desc;
    this.$("inspect-hud").classList.remove("hidden");
    document.exitPointerLock?.();
    this.ctx.onModeChange("inspect");
  }

  buyInspected() {
    if (!this.inspectItem) return;
    if (this.wallet < this.inspectItem.price) {
      this.showToast("Not enough yen in wallet.");
      return;
    }
    this.wallet -= this.inspectItem.price;
    this.keptItems.push(this.inspectItem.id);
    this.ctx.audio.playCoinClink();
    this.showDialogue("Shopkeeper", "Your change. Thank you.");
    this.showToast(`Bought ${this.inspectItem.title} · Wallet ¥${this.wallet.toLocaleString()}`);
    this.closeInspect();
  }

  closeInspect() {
    this.inspectActive = false;
    this.inspectPivot.visible = false;
    this.$("inspect-hud").classList.add("hidden");
    this.ctx.onModeChange("walk");
  }

  // ---- 35mm Camera Mode & Persistent Photo Album ----
  toggleCameraMode(forceState = null) {
    if (this.brewActive || this.inspectActive) return;
    this.cameraMode = forceState !== null ? forceState : !this.cameraMode;
    this.$("camera-overlay").classList.toggle("hidden", !this.cameraMode);
    if (this.cameraMode) {
      this.updateCameraOverlay();
    } else {
      this.ctx.camera.fov = this.ctx.settings.fov;
      this.ctx.camera.updateProjectionMatrix();
      this.ctx.renderer.toneMappingExposure = this.ctx.settings.brightness / 100;
    }
  }

  adjustZoom(deltaY) {
    if (!this.cameraMode) return;
    this.focalMm = clamp(this.focalMm + (deltaY > 0 ? -5 : 5), 24, 85);
    this.updateCameraOverlay();
  }

  adjustEV(delta) {
    if (!this.cameraMode) return;
    this.evShift = clamp(Math.round((this.evShift + delta) * 10) / 10, -1.0, 1.0);
    this.updateCameraOverlay();
  }

  updateCameraOverlay() {
    // Convert 35mm equivalent focal length into vertical FOV cleanly
    const fov = clamp(2 * Math.atan(12 / this.focalMm) * (180 / Math.PI) * 1.45, 22, 78);
    this.ctx.camera.fov = fov;
    this.ctx.camera.updateProjectionMatrix();
    this.ctx.renderer.toneMappingExposure = (this.ctx.settings.brightness / 100) * Math.pow(2, this.evShift * 0.65);

    const place = getLocationName(this.ctx.camera.position.x, this.ctx.camera.position.z, this.ctx.settings.jpUI);
    this.$("cam-place").textContent = place;
    this.$("cam-focal").textContent = `${this.focalMm} mm`;
    this.$("cam-ev").textContent = `${this.evShift >= 0 ? "+" : ""}${this.evShift.toFixed(1)} EV`;
  }

  snapPhoto() {
    if (!this.cameraMode) return;
    const { renderer, scene, camera, audio, settings } = this.ctx;
    audio.playShutter();
    // Flash effect
    const fl = this.$("shutter-flash");
    fl.classList.remove("hidden");
    fl.classList.add("flash");
    requestAnimationFrame(() => setTimeout(() => fl.classList.remove("flash"), 45));

    // Render crisp clean frame directly to canvas & capture JPEG data URL
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL("image/jpeg", 0.9);
    const place = getLocationName(camera.position.x, camera.position.z, settings.jpUI);
    this.album.unshift({
      dataUrl,
      place,
      caption: "",
      focal: this.focalMm,
      ev: this.evShift,
      date: "5 April, 14:28",
      res: `${renderer.domElement.width} × ${renderer.domElement.height}`,
    });
    if (this.album.length > 18) this.album.pop();
    this.saveAlbum();
    this.showToast(`Saved photo (${place}) — Press J for Album`);
  }

  loadAlbum() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  saveAlbum() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.album));
    } catch {
      // storage full fallback
    }
  }

  openAlbum() {
    document.exitPointerLock?.();
    this.$("album-detail-view").classList.add("hidden");
    this.$("album-grid-view").classList.remove("hidden");
    this.renderAlbumGrid();
    this.$("album-modal").classList.remove("hidden");
    this.ctx.onModeChange("modal");
  }

  closeAlbum() {
    this.$("album-modal").classList.add("hidden");
    this.ctx.onModeChange("walk");
  }

  renderAlbumGrid() {
    const grid = this.$("album-grid");
    this.$("album-count").textContent = `${this.album.length} kept photograph${this.album.length === 1 ? "" : "s"}`;
    if (this.album.length === 0) {
      grid.innerHTML = `<div class="album-empty">No photographs yet. Press <strong>F</strong> while walking to open your 35mm camera.</div>`;
      return;
    }
    grid.innerHTML = this.album
      .map(
        (p, idx) => `
      <div class="album-thumb" data-idx="${idx}">
        <img src="${p.dataUrl}" alt="${p.place}" />
        <div class="album-thumb-cap">${p.caption || p.place}</div>
        <div class="album-thumb-meta">${p.date} · ${p.focal} mm</div>
      </div>`
      )
      .join("");
    grid.querySelectorAll(".album-thumb").forEach((el) => {
      el.addEventListener("click", () => {
        const idx = Number(el.dataset.idx);
        this.editingPhotoIdx = idx;
        const p = this.album[idx];
        this.$("album-detail-img").src = p.dataUrl;
        this.$("album-detail-meta").textContent = `${p.place}   ${p.date}   ${p.res}   ${p.focal} mm   ${p.ev >= 0 ? "+" : ""}${p.ev.toFixed(1)} EV`;
        this.$("album-caption-input").value = p.caption || "";
        this.$("album-grid-view").classList.add("hidden");
        this.$("album-detail-view").classList.remove("hidden");
      });
    });
  }

  // ---- Per-frame animations ----
  update(dt, t) {
    // Animate coffee pour-over kettle & stream + steam wisps!
    const props = this.ctx.interiors.brewProps;
    if (this.brewActive && this.brewStep === 3) {
      if (this.isPouring) {
        this.pourProgress = Math.min(1, this.pourProgress + dt * 0.34);
        this.$("brew-progress-bar").style.width = `${Math.round(this.pourProgress * 100)}%`;
        props.kettle.position.lerp(new THREE.Vector3(-0.28, 0.337, 0.0), dt * 6);
        props.kettle.rotation.z += (-0.72 - props.kettle.rotation.z) * dt * 6;
        props.waterStream.visible = true;
        props.coffeeLiquid.visible = true;
        props.coffeeLiquid.scale.y = Math.max(1, this.pourProgress * 12);
        props.coffeeLiquid.position.y = 0.015 + this.pourProgress * 0.055;
        if (Math.random() < 0.25) this.ctx.audio.playPourTick();
        if (this.pourProgress >= 1) {
          this.isPouring = false;
          props.waterStream.visible = false;
          this.brewStep = 4;
          this.updateBrewHUD();
        }
      } else {
        props.waterStream.visible = false;
        props.kettle.position.lerp(new THREE.Vector3(-0.22, 0.0, 0.35), dt * 4);
        props.kettle.rotation.z *= 0.88;
      }
    }

    // Subtle rising steam wisps whenever pouring or cup is served
    const steaming = (this.brewActive && this.pourProgress > 0.05) || props.servedCup.visible;
    this.steamPuffs.forEach((p) => {
      p.mesh.visible = steaming;
      if (!steaming) return;
      const life = ((t * 0.65 + p.phase) % 1.0);
      p.mesh.position.set(Math.sin(t * 1.8 + p.phase * 4) * 0.025, 0.26 + life * 0.34, Math.cos(t * 1.4 + p.phase * 3) * 0.025);
      p.mesh.material.opacity = (1 - life) * 0.28;
    });

    // Smooth flip animation on held postcard/notebook
    if (this.inspectActive) {
      const targetRot = this.inspectFlipped ? Math.PI : 0;
      this.inspectMesh.rotation.y += (targetRot - this.inspectMesh.rotation.y) * Math.min(dt * 8, 1);
      this.inspectMesh.position.y = Math.sin(t * 1.6) * 0.008;
    }

    if (this.cameraMode) {
      this.$("cam-place").textContent = getLocationName(this.ctx.camera.position.x, this.ctx.camera.position.z, this.ctx.settings.jpUI);
    }
  }
}
