const base = document.body.dataset.base;
const docsUrl = document.body.dataset.docs;
const root = document.documentElement;

const isDark = () => (root.dataset.theme ? root.dataset.theme === "dark" : true);
root.dataset.mode = isDark() ? "dark" : "light";

document.querySelector(".theme")?.addEventListener("click", () => {
  const next = isDark() ? "light" : "dark";
  root.dataset.mode = next;
  const apply = () => {
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    paintGateBackdrop();
  };
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.startViewTransition(apply);
  } else {
    apply();
  }
});

// Package manager tabs & copy buttons
const cmdEl = document.querySelector("#pm-command");
document.querySelectorAll(".pm-bar [role='tab']").forEach(tab => {
  tab.addEventListener("click", () => {
    for (const other of tab.parentElement.querySelectorAll("[role='tab']")) {
      other.setAttribute("aria-selected", String(other === tab));
    }
    if (cmdEl) cmdEl.textContent = tab.dataset.pm;
  });
});

document.addEventListener("click", async event => {
  const pmCopy = event.target.closest(".pm-copy");
  if (pmCopy && cmdEl) {
    await navigator.clipboard.writeText(cmdEl.textContent);
    const label = pmCopy.textContent;
    pmCopy.textContent = pmCopy.dataset.copied || "Copied";
    setTimeout(() => (pmCopy.textContent = label), 1200);
    return;
  }
  const codeCopy = event.target.closest(".code-card-copy");
  if (codeCopy) {
    const pre = codeCopy.closest(".code-card")?.querySelector("pre");
    if (!pre) return;
    await navigator.clipboard.writeText(pre.textContent);
    const label = codeCopy.textContent;
    codeCopy.textContent = codeCopy.dataset.copied || "Copied";
    setTimeout(() => (codeCopy.textContent = label), 1200);
  }
});

// Liquid Merge Gate
const gate = document.querySelector(".merge-gate");
const backdrop = gate?.querySelector(".gate-backdrop");
const group = gate?.querySelector(".gate-group");
const dragOrb = gate?.querySelector(".gate-drag");
const targetOrb = gate?.querySelector(".gate-target");
const pulse = gate?.querySelector(".gate-pulse");

let gateProgress = 0;
let merged = false;
let dragging = false;
let startClientX = 0;
let startOffset = 0;
let currentOffset = 0;
let maxTravel = 0;
let springFrame = 0;

function measureGate() {
  if (!gate || !dragOrb) return;
  const rect = gate.getBoundingClientRect();
  const orbWidth = dragOrb.offsetWidth || 76;
  maxTravel = Math.max(1, rect.width - orbWidth - 20);
}

function paintGateBackdrop(labelOverride) {
  if (!gate || !backdrop) return;
  const rect = gate.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  const dpr = Math.min(devicePixelRatio || 1, 2);
  backdrop.width = Math.round(w * dpr);
  backdrop.height = Math.round(h * dpr);
  const c = backdrop.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  const night = isDark();
  // Subtle recessed pill gradient
  const bg = c.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, night ? "#141418" : "#ededf0");
  bg.addColorStop(0.5, night ? "#19191f" : "#f4f4f6");
  bg.addColorStop(1, night ? "#121216" : "#e8e8ec");
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  // Fine architectural optical grid so glass refraction is immediately legible
  c.strokeStyle = night ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.075)";
  c.lineWidth = 1;
  const step = 18;
  for (let x = step; x < w; x += step) {
    c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke();
  }
  for (let y = step; y < h; y += step) {
    c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke();
  }

  // Subtle chromatic prism glow near the target droplet that intensifies as you approach
  const glowX = w - 48;
  const glow = c.createRadialGradient(glowX, h / 2, 4, glowX, h / 2, 86);
  const boost = 0.14 + gateProgress * 0.28;
  glow.addColorStop(0, night ? `rgba(125, 211, 252, ${boost})` : `rgba(59, 130, 246, ${boost})`);
  glow.addColorStop(0.55, night ? `rgba(167, 139, 250, ${boost * 0.5})` : `rgba(139, 92, 246, ${boost * 0.45})`);
  glow.addColorStop(1, "transparent");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);

  // Crisp centered prompt label (refracted in real time by the WebGL glass droplet)
  const label = labelOverride ?? (merged ? gate.dataset.opening : gate.dataset.hint);
  c.fillStyle = night ? "rgba(250, 250, 250, 0.72)" : "rgba(9, 9, 11, 0.68)";
  c.font = `500 14.5px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(label, w / 2, h / 2 + 0.5);

  group?.invalidate?.();
}

function setOffset(px) {
  currentOffset = Math.max(0, Math.min(maxTravel, px));
  gateProgress = maxTravel > 0 ? currentOffset / maxTravel : 0;
  if (dragOrb) dragOrb.style.transform = `translate3d(${currentOffset}px, 0, 0)`;
  gate?.setAttribute("aria-valuenow", String(Math.round(gateProgress * 100)));
  gate?.toggleAttribute("data-near", gateProgress > 0.58);
  paintGateBackdrop();
}

function completeMerge() {
  if (merged) return;
  merged = true;
  dragging = false;
  gate?.removeAttribute("data-dragging");
  gate?.setAttribute("data-merged", "");
  setOffset(maxTravel);
  paintGateBackdrop(gate.dataset.opening);

  if (pulse && targetOrb) {
    const r = targetOrb.getBoundingClientRect();
    pulse.style.setProperty("--pulse-x", `${r.left + r.width / 2}px`);
    pulse.style.setProperty("--pulse-y", `${r.top + r.height / 2}px`);
    pulse.classList.add("active");
  }
  const delay = matchMedia("(prefers-reduced-motion: reduce)").matches ? 80 : 420;
  setTimeout(() => { location.href = docsUrl; }, delay);
}

function springBack() {
  cancelAnimationFrame(springFrame);
  const start = currentOffset;
  const t0 = performance.now();
  const duration = 340;
  const tick = now => {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    setOffset(start * (1 - eased));
    if (p < 1 && !dragging && !merged) springFrame = requestAnimationFrame(tick);
  };
  springFrame = requestAnimationFrame(tick);
}

if (gate && dragOrb && backdrop) {
  measureGate();
  paintGateBackdrop();

  try {
    await import(`${base}/glass/define.js`);
    group.source = backdrop;
    await customElements.whenDefined("edinstvo-glass-group");
    paintGateBackdrop();
  } catch (error) {
    gate.setAttribute("data-fallback", "");
    console.warn("Landing glass gate uses CSS fallback.", error);
  }

  dragOrb.addEventListener("pointerdown", event => {
    if (merged) return;
    cancelAnimationFrame(springFrame);
    measureGate();
    dragging = true;
    startClientX = event.clientX;
    startOffset = currentOffset;
    gate.setAttribute("data-dragging", "");
    dragOrb.setPointerCapture(event.pointerId);
  });

  dragOrb.addEventListener("pointermove", event => {
    if (!dragging || merged) return;
    const next = startOffset + (event.clientX - startClientX);
    setOffset(next);
    if (gateProgress >= 0.82) completeMerge();
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    gate.removeAttribute("data-dragging");
    if (!merged) {
      if (gateProgress >= 0.72) completeMerge();
      else springBack();
    }
  };
  dragOrb.addEventListener("pointerup", endDrag);
  dragOrb.addEventListener("pointercancel", endDrag);

  // Keyboard accessibility: Enter / Space / ArrowRight
  gate.addEventListener("keydown", event => {
    if (merged) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      measureGate();
      completeMerge();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      measureGate();
      setOffset(currentOffset + maxTravel * 0.25);
      if (gateProgress >= 0.82) completeMerge();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      measureGate();
      setOffset(currentOffset - maxTravel * 0.25);
    }
  });

  addEventListener("resize", () => {
    measureGate();
    setOffset(merged ? maxTravel : currentOffset);
  }, { passive: true });
}
