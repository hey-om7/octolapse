import "./styles.css";
import { FFmpeg } from "@ffmpeg/ffmpeg";

const icons = {
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 15-4.5-4.5L8 19"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5"/></svg>',
  download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M5 20h14"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 5-7 7 7 7M5 12h14"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 5 7 7-7 7M19 12H5"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
};

const state = {
  frames: [],
  activeIndex: 0,
  fps: 24,
  playing: false,
  exporting: false,
  progress: 0,
  progressLabel: "",
  frameWidth: 0,
  frameHeight: 0,
  dragIndex: null,
};

let playTimer;
let ffmpeg = null;
let encoderLogs = [];
let toastTimer;

const app = document.querySelector("#app");

app.innerHTML = `
  <div class="shell">
    <header class="topbar">
      <a class="brand" href="./" aria-label="Octolapse home">
        <span class="brand-mark"><span></span><span></span><span></span></span>
        <span>octolapse</span>
      </a>
      <div class="topbar-right">
        <span class="privacy-pill">${icons.lock}<span>Local & private</span></span>
        <button class="icon-button help-button" id="about-button" aria-label="About Octolapse">?</button>
      </div>
    </header>

    <main class="workspace">
      <section class="intro">
        <div>
          <p class="eyebrow">3D PRINT TIMELAPSE STUDIO</p>
          <h1>Still frames. <em>Seamless motion.</em></h1>
          <p class="intro-copy">Create a smooth, lossless timelapse from your print photos — without sacrificing a single pixel.</p>
        </div>
        <div class="intro-action">
          <button class="button primary" id="add-top">${icons.plus}<span>Add images</span></button>
        </div>
      </section>

      <section class="editor-grid" id="editor">
        <div class="stage-card">
          <div class="stage-toolbar">
            <div class="stage-label"><span class="status-dot"></span><span id="stage-label">PREVIEW</span></div>
            <div class="stage-meta" id="stage-meta">No images added</div>
          </div>
          <div class="drop-zone" id="drop-zone">
            <div class="empty-state" id="empty-state">
              <div class="upload-art">
                <div class="art-card art-card-back"></div>
                <div class="art-card art-card-front">${icons.image}</div>
                <span class="art-plus">${icons.plus}</span>
              </div>
              <h2>Drop your print photos here</h2>
              <p>JPEG, PNG, or WebP · Add them all at once</p>
              <button class="button secondary" id="browse-button">${icons.plus}<span>Choose images</span></button>
              <span class="drop-hint">or paste images from your clipboard</span>
            </div>
            <div class="preview-wrap" id="preview-wrap" hidden>
              <img id="preview-image" alt="" />
              <div class="preview-vignette"></div>
              <span class="frame-count" id="frame-count"></span>
            </div>
          </div>
          <div class="transport" id="transport" hidden>
            <button class="icon-button" id="previous" aria-label="Previous frame">${icons.back}</button>
            <button class="play-button" id="play" aria-label="Play preview">${icons.play}</button>
            <button class="icon-button" id="next" aria-label="Next frame">${icons.next}</button>
            <div class="scrubber-wrap">
              <input id="scrubber" class="scrubber" type="range" min="0" max="0" value="0" aria-label="Preview position" />
            </div>
            <span id="timecode">00:00.0</span>
          </div>
        </div>

        <aside class="settings-card">
          <div class="settings-header">
            <div>
              <p class="eyebrow">OUTPUT</p>
              <h2>Timelapse settings</h2>
            </div>
            <span class="format-badge">MP4</span>
          </div>

          <div class="setting-group">
            <label for="fps-select">Playback speed</label>
            <div class="select-wrap">
              <select id="fps-select">
                <option value="12">12 fps · Classic</option>
                <option value="24" selected>24 fps · Smooth</option>
                <option value="30">30 fps · Fluid</option>
                <option value="60">60 fps · Ultra smooth</option>
              </select>
            </div>
            <p class="setting-note" id="duration-note">0 images · 0.0 sec runtime</p>
          </div>

          <div class="setting-group">
            <label>Resolution</label>
            <div class="resolution-readout">
              <span id="resolution-value">Source resolution</span>
              <small id="resolution-detail">Auto-detected after import</small>
            </div>
          </div>

          <div class="quality-panel">
            <span class="quality-icon">${icons.check}</span>
            <div>
              <strong>Lossless source quality</strong>
              <p>No resizing or quality reduction. Exports use lossless H.264 RGB.</p>
            </div>
          </div>

          <div class="export-area">
            <button class="button export-button" id="export-button" disabled>
              <span class="export-button-label">${icons.download}<span>Export MP4</span></span>
              <span class="export-size" id="export-size">—</span>
            </button>
            <p class="export-note">Processing happens on your device</p>
            <div class="export-progress" id="export-progress" hidden>
              <div class="progress-copy"><span id="progress-label">Preparing engine…</span><span id="progress-value">0%</span></div>
              <div class="progress-track"><span id="progress-fill"></span></div>
              <button class="cancel-button" id="cancel-export">Cancel export</button>
            </div>
          </div>
        </aside>
      </section>

      <section class="frames-section" id="frames-section" hidden>
        <div class="section-heading">
          <div>
            <div class="title-row">
              <h2>Timeline</h2>
              <span class="count-badge" id="count-badge">0 frames</span>
            </div>
            <p>Drag to reorder · Click to preview</p>
          </div>
          <div class="timeline-actions">
            <button class="text-button" id="add-more">${icons.plus}Add more</button>
            <button class="text-button danger" id="clear-all">${icons.trash}Clear all</button>
          </div>
        </div>
        <div class="frames-scroll" id="frames-list" role="list" aria-label="Timelapse frames"></div>
      </section>
    </main>

    <footer>
      <span>Every frame stays on your device.</span>
      <span>Made for patient makers.</span>
    </footer>
  </div>

  <input type="file" id="file-input" accept="image/jpeg,image/png,image/webp" multiple hidden />
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <dialog class="about-dialog" id="about-dialog">
    <button class="icon-button dialog-close" id="close-about" aria-label="Close">${icons.close}</button>
    <span class="dialog-icon">${icons.image}</span>
    <p class="eyebrow">ABOUT OCTOLAPSE</p>
    <h2>Your photos never leave your browser.</h2>
    <p>Octolapse uses a small editing interface and loads its video encoder only when you export. Frames are processed locally, in source resolution, into a lossless H.264 MP4.</p>
    <div class="dialog-note">Lossless RGB H.264 may not play in every legacy player. VLC, Chrome, and modern editing apps are recommended.</div>
    <button class="button primary" id="got-it">Got it</button>
  </dialog>
`;

const elements = Object.fromEntries(
  [
    "file-input",
    "add-top",
    "browse-button",
    "drop-zone",
    "empty-state",
    "preview-wrap",
    "preview-image",
    "frame-count",
    "stage-meta",
    "stage-label",
    "transport",
    "previous",
    "play",
    "next",
    "scrubber",
    "timecode",
    "fps-select",
    "duration-note",
    "resolution-value",
    "resolution-detail",
    "export-button",
    "export-size",
    "frames-section",
    "frames-list",
    "count-badge",
    "add-more",
    "clear-all",
    "export-progress",
    "progress-label",
    "progress-value",
    "progress-fill",
    "cancel-export",
    "toast",
    "about-dialog",
    "about-button",
    "close-about",
    "got-it",
  ].map((id) => [id, document.getElementById(id)]),
);

function openPicker() {
  elements["file-input"].click();
}

elements["add-top"].addEventListener("click", openPicker);
elements["browse-button"].addEventListener("click", openPicker);
elements["add-more"].addEventListener("click", openPicker);
elements["file-input"].addEventListener("change", async (event) => {
  await addFiles(event.target.files);
  event.target.value = "";
});

["dragenter", "dragover"].forEach((name) =>
  elements["drop-zone"].addEventListener(name, (event) => {
    event.preventDefault();
    elements["drop-zone"].classList.add("drag-active");
  }),
);

["dragleave", "drop"].forEach((name) =>
  elements["drop-zone"].addEventListener(name, (event) => {
    event.preventDefault();
    elements["drop-zone"].classList.remove("drag-active");
  }),
);

elements["drop-zone"].addEventListener("drop", (event) => addFiles(event.dataTransfer.files));

document.addEventListener("paste", (event) => {
  const images = [...event.clipboardData.items]
    .filter((item) => item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter(Boolean);
  if (images.length) addFiles(images);
});

function naturalCompare(a, b) {
  return a.name.localeCompare(b.name, undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

async function readDimensions(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { width: image.naturalWidth, height: image.naturalHeight, url };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(`Could not read ${file.name}`);
  }
}

async function addFiles(fileList) {
  if (state.exporting) return;
  const files = [...fileList]
    .filter((file) => /^image\/(jpeg|png|webp)$/i.test(file.type))
    .sort(naturalCompare);
  if (!files.length) {
    showToast("Choose JPEG, PNG, or WebP images.");
    return;
  }

  const limited = files.slice(0, 750);
  if (files.length > 750) showToast("Added the first 750 images to keep processing responsive.");

  try {
    const newFrames = await Promise.all(
      limited.map(async (file) => {
        const dimensions = await readDimensions(file);
        return {
          id: crypto.randomUUID(),
          file,
          ...dimensions,
        };
      }),
    );
    stopPlayback();
    const firstAdd = state.frames.length === 0;
    state.frames.push(...newFrames);
    if (firstAdd) state.activeIndex = 0;
    render();
    if (getDimensionSets().size > 1) {
      showToast("Some images have different dimensions. Match sizes to export without resizing.");
    } else {
      showToast(`${newFrames.length} frame${newFrames.length === 1 ? "" : "s"} added`);
    }
  } catch (error) {
    showToast(error.message || "One or more images could not be read.");
  }
}

function getDimensionSets() {
  return new Set(state.frames.map((frame) => `${frame.width}×${frame.height}`));
}

function render() {
  const hasFrames = state.frames.length > 0;
  elements["empty-state"].hidden = hasFrames;
  elements["preview-wrap"].hidden = !hasFrames;
  elements["transport"].hidden = !hasFrames;
  elements["frames-section"].hidden = !hasFrames;
  elements["export-button"].disabled = !hasFrames || state.exporting || getDimensionSets().size > 1;

  if (hasFrames) {
    const frame = state.frames[state.activeIndex] || state.frames[0];
    elements["preview-image"].src = frame.url;
    elements["preview-image"].alt = frame.file.name;
    elements["frame-count"].textContent = `${state.activeIndex + 1} / ${state.frames.length}`;
    elements["stage-label"].textContent = state.playing ? "PLAYING" : "PREVIEW";
    elements["stage-meta"].textContent = `${frame.width} × ${frame.height} · ${frame.file.name}`;
    elements["scrubber"].max = Math.max(0, state.frames.length - 1);
    elements["scrubber"].value = state.activeIndex;
    elements["timecode"].textContent = formatTime(state.activeIndex / state.fps);
    elements["count-badge"].textContent = `${state.frames.length} frame${state.frames.length === 1 ? "" : "s"}`;
    renderFrames();
  } else {
    elements["stage-label"].textContent = "PREVIEW";
    elements["stage-meta"].textContent = "No images added";
  }

  const duration = state.frames.length / state.fps;
  elements["duration-note"].textContent = `${state.frames.length} image${state.frames.length === 1 ? "" : "s"} · ${duration.toFixed(1)} sec runtime`;
  elements["export-size"].textContent = state.frames.length
    ? `${state.frames.length} @ ${state.fps}fps`
    : "—";

  if (hasFrames && getDimensionSets().size === 1) {
    const first = state.frames[0];
    state.frameWidth = first.width;
    state.frameHeight = first.height;
    elements["resolution-value"].textContent = `${first.width} × ${first.height}`;
    elements["resolution-detail"].textContent = "Original dimensions · No scaling";
  } else if (hasFrames) {
    elements["resolution-value"].textContent = "Mixed dimensions";
    elements["resolution-detail"].textContent = "Remove mismatched frames to preserve source quality";
  } else {
    elements["resolution-value"].textContent = "Source resolution";
    elements["resolution-detail"].textContent = "Auto-detected after import";
  }

  elements["export-progress"].hidden = !state.exporting;
}

function renderFrames() {
  elements["frames-list"].innerHTML = state.frames
    .map(
      (frame, index) => `
        <article class="frame-card${index === state.activeIndex ? " active" : ""}" draggable="${!state.exporting}" data-index="${index}" role="listitem">
          <button class="frame-thumb" data-action="select" aria-label="Preview ${frame.file.name}">
            <img src="${frame.url}" alt="" loading="lazy" />
            <span class="frame-number">${String(index + 1).padStart(2, "0")}</span>
          </button>
          <div class="frame-info">
            <span title="${frame.file.name}">${frame.file.name}</span>
            <button class="remove-frame" data-action="remove" aria-label="Remove ${frame.file.name}">${icons.trash}</button>
          </div>
        </article>
      `,
    )
    .join("");

  elements["frames-list"].querySelectorAll(".frame-card").forEach((card) => {
    const index = Number(card.dataset.index);
    card.querySelector('[data-action="select"]').addEventListener("click", () => {
      stopPlayback();
      state.activeIndex = index;
      render();
    });
    card.querySelector('[data-action="remove"]').addEventListener("click", () => removeFrame(index));
    card.addEventListener("dragstart", () => {
      state.dragIndex = index;
      card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => {
      state.dragIndex = null;
      card.classList.remove("dragging");
    });
    card.addEventListener("dragover", (event) => event.preventDefault());
    card.addEventListener("drop", (event) => {
      event.preventDefault();
      if (state.dragIndex === null || state.dragIndex === index) return;
      const [moved] = state.frames.splice(state.dragIndex, 1);
      state.frames.splice(index, 0, moved);
      state.activeIndex = index;
      render();
    });
  });
}

function removeFrame(index) {
  if (state.exporting) return;
  stopPlayback();
  const [removed] = state.frames.splice(index, 1);
  URL.revokeObjectURL(removed.url);
  state.activeIndex = Math.min(state.activeIndex, Math.max(0, state.frames.length - 1));
  render();
}

elements["clear-all"].addEventListener("click", () => {
  if (state.exporting) return;
  stopPlayback();
  state.frames.forEach((frame) => URL.revokeObjectURL(frame.url));
  state.frames = [];
  state.activeIndex = 0;
  render();
});

elements["fps-select"].addEventListener("change", (event) => {
  state.fps = Number(event.target.value);
  stopPlayback();
  render();
});

elements["previous"].addEventListener("click", () => stepFrame(-1));
elements["next"].addEventListener("click", () => stepFrame(1));
elements["play"].addEventListener("click", togglePlayback);
elements["scrubber"].addEventListener("input", (event) => {
  stopPlayback();
  state.activeIndex = Number(event.target.value);
  render();
});

function stepFrame(direction) {
  stopPlayback();
  state.activeIndex =
    (state.activeIndex + direction + state.frames.length) % state.frames.length;
  render();
}

function togglePlayback() {
  if (state.playing) {
    stopPlayback();
  } else {
    state.playing = true;
    if (state.activeIndex >= state.frames.length - 1) state.activeIndex = 0;
    playTimer = window.setInterval(() => {
      state.activeIndex += 1;
      if (state.activeIndex >= state.frames.length) {
        stopPlayback();
        return;
      }
      render();
    }, 1000 / state.fps);
    elements["play"].innerHTML = icons.pause;
    elements["play"].setAttribute("aria-label", "Pause preview");
    render();
  }
}

function stopPlayback() {
  window.clearInterval(playTimer);
  state.playing = false;
  elements["play"].innerHTML = icons.play;
  elements["play"].setAttribute("aria-label", "Play preview");
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = (seconds % 60).toFixed(1).padStart(4, "0");
  return `${String(minutes).padStart(2, "0")}:${remaining}`;
}

document.addEventListener("keydown", (event) => {
  if (
    event.target.closest("input, select, button, textarea") ||
    !state.frames.length ||
    state.exporting
  ) {
    return;
  }
  if (event.code === "Space") {
    event.preventDefault();
    togglePlayback();
  }
  if (event.code === "ArrowLeft") stepFrame(-1);
  if (event.code === "ArrowRight") stepFrame(1);
});

elements["about-button"].addEventListener("click", () => elements["about-dialog"].showModal());
elements["close-about"].addEventListener("click", () => elements["about-dialog"].close());
elements["got-it"].addEventListener("click", () => elements["about-dialog"].close());
elements["about-dialog"].addEventListener("click", (event) => {
  if (event.target === elements["about-dialog"]) elements["about-dialog"].close();
});

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements["toast"].textContent = message;
  elements["toast"].classList.add("visible");
  toastTimer = window.setTimeout(() => elements["toast"].classList.remove("visible"), 3600);
}

function setProgress(progress, label) {
  const bounded = Math.min(100, Math.max(0, Math.round(progress * 100)));
  state.progress = bounded;
  elements["progress-fill"].style.width = `${bounded}%`;
  elements["progress-value"].textContent = `${bounded}%`;
  elements["progress-label"].textContent = label;
}

async function ensureFFmpeg() {
  if (ffmpeg?.loaded) return ffmpeg;
  ffmpeg = new FFmpeg();
  ffmpeg.on("progress", ({ progress }) => {
    if (state.exporting) setProgress(0.15 + progress * 0.8, "Encoding lossless video…");
  });
  ffmpeg.on("log", ({ message }) => {
    encoderLogs.push(message);
    if (encoderLogs.length > 40) encoderLogs.shift();
  });
  const base = new URL("./ffmpeg/", document.baseURI);
  await ffmpeg.load({
    coreURL: new URL("ffmpeg-core.js", base).href,
    wasmURL: new URL("ffmpeg-core.wasm", base).href,
  });
  return ffmpeg;
}

async function createLosslessPreviewFrame(file, width, height) {
  const bitmap = await createImageBitmap(file, {
    colorSpaceConversion: "default",
    premultiplyAlpha: "none",
  });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", {
    alpha: true,
    colorSpace: "srgb",
    willReadFrequently: false,
  });
  if (!context) throw new Error(`Could not prepare ${file.name} for export.`);

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const png = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`Could not preserve ${file.name}.`))),
      "image/png",
    );
  });
  return new Uint8Array(await png.arrayBuffer());
}

async function exportVideo() {
  if (!state.frames.length || state.exporting || getDimensionSets().size > 1) return;
  stopPlayback();
  encoderLogs = [];
  state.exporting = true;
  setProgress(0, "Loading video engine…");
  render();

  try {
    const engine = await ensureFFmpeg();
    const workDir = `octolapse-${Date.now()}`;
    await engine.createDir(workDir);
    setProgress(0.06, "Reading source images…");
    const list = [];
    const framePaths = [];
    const frameDuration = 1 / state.fps;

    for (let index = 0; index < state.frames.length; index += 1) {
      const frame = state.frames[index];
      const frameName = `frame-${String(index).padStart(5, "0")}.png`;
      const framePath = `${workDir}/${frameName}`;
      framePaths.push(framePath);
      await engine.writeFile(
        framePath,
        await createLosslessPreviewFrame(frame.file, frame.width, frame.height),
      );
      list.push(`file '${frameName}'`, `duration ${frameDuration.toFixed(8)}`);
      setProgress(
        0.05 + (index / state.frames.length) * 0.1,
        `Reading source images… ${index + 1}/${state.frames.length}`,
      );
    }
    list.push(`file '${list[list.length - 2].slice(6, -1)}'`);
    await engine.writeFile(`${workDir}/frames.txt`, list.join("\n"));
    setProgress(0.15, "Encoding lossless video…");

    const outputName = `${workDir}/octolapse.mp4`;
    const exitCode = await engine.exec([
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      `${workDir}/frames.txt`,
      "-r",
      String(state.fps),
      "-fps_mode",
      "cfr",
      "-c:v",
      "libx264rgb",
      "-crf",
      "0",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "gbrp",
      "-color_range",
      "pc",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "iec61966-2-1",
      "-colorspace",
      "rgb",
      "-x264-params",
      "colorprim=bt709:transfer=iec61966-2-1:colormatrix=gbr",
      "-movflags",
      "+faststart",
      outputName,
    ]);

    if (exitCode !== 0) {
      console.error("FFmpeg export failed:", encoderLogs.join("\n"));
      throw new Error("The video encoder could not process these images.");
    }
    setProgress(0.97, "Preparing download…");
    const data = await engine.readFile(outputName);
    const blob = new Blob([data], { type: "video/mp4" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `octolapse-${state.frameWidth}x${state.frameHeight}-${state.fps}fps.mp4`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    setProgress(1, "Export complete");
    showToast("Lossless MP4 exported successfully.");
    window.setTimeout(() => cleanupWorkFiles(engine, workDir, framePaths), 1000);
  } catch (error) {
    if (state.exporting) {
      showToast(error.message || "Export failed. Try fewer images or close other tabs.");
      console.error(error);
    }
  } finally {
    state.exporting = false;
    render();
  }
}

async function cleanupWorkFiles(engine, workDir, framePaths) {
  try {
    for (const framePath of framePaths) await engine.deleteFile(framePath);
    await engine.deleteFile(`${workDir}/frames.txt`);
    await engine.deleteFile(`${workDir}/octolapse.mp4`);
    await engine.deleteDir(workDir);
  } catch (error) {
    console.warn("Could not remove temporary video files.", error);
  }
}

elements["export-button"].addEventListener("click", exportVideo);
elements["cancel-export"].addEventListener("click", async () => {
  if (!ffmpeg || !state.exporting) return;
  state.exporting = false;
  ffmpeg.terminate();
  ffmpeg = null;
  showToast("Export cancelled.");
  render();
});

render();
