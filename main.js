// Fills in the download links from the latest GitHub release, picks out the
// visitor's system, and reveals the feature rows as they scroll into view.
// Without JavaScript (or if GitHub can't be reached) every link still goes to
// the releases page.

document.documentElement.classList.add("js");

const REPO = "Samuel-Roach/pgm-pilot";
const RELEASES = `https://github.com/${REPO}/releases`;

const OS_NAMES = { mac: "macOS", windows: "Windows", linux: "Linux" };

// Which system a release file is for, from its name.
function osOf(name) {
  const n = name.toLowerCase();
  if (/\.(sha256|sha512|sig|asc|txt|json)$/.test(n)) return null;
  if (/(macos|mac-|darwin|apple|\.dmg$)/.test(n)) return "mac";
  if (/(windows|win64|win32|\.exe$|\.msi$)/.test(n)) return "windows";
  if (/(linux|\.appimage$|\.deb$)/.test(n)) return "linux";
  return null;
}

// A short label for a file's processor, when one system has several files.
function archOf(name, os) {
  const n = name.toLowerCase();
  if (n.includes("universal")) return "Universal";
  if (/(arm64|aarch64)/.test(n)) return os === "mac" ? "Apple silicon" : "ARM64";
  if (/(x86_64|x64|amd64)/.test(n)) return os === "mac" ? "Intel" : "x64";
  return "Download";
}

function visitorOs() {
  const p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || navigator.userAgent;
  if (/mac|iphone|ipad/i.test(p)) return "mac";
  if (/win/i.test(p)) return "windows";
  if (/linux|x11|cros/i.test(p)) return "linux";
  return null;
}

function megabytes(bytes) {
  return `${(bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0)} MB`;
}

const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12M7 11l5 5 5-5M4 20h16"/></svg>';

function downloadButton(asset, label) {
  const a = document.createElement("a");
  a.className = "button";
  a.href = asset.browser_download_url;
  a.innerHTML = `${arrow}<span></span>`;
  a.querySelector("span").textContent = label;
  return a;
}

// The buttons start disabled ("Coming soon"). They're enabled once a release
// with files is found, or pointed at the releases page if GitHub can't be asked.
function enable(a, href, label) {
  a.href = href;
  a.removeAttribute("aria-disabled");
  if (label) a.querySelector("span").textContent = label;
}

function releasesPage() {
  enable(document.getElementById("primary-download"), RELEASES, "Download");
  document.querySelectorAll(".platform [data-link]").forEach((a) => enable(a, RELEASES, "Download"));
}

async function fillDownloads() {
  const os = visitorOs();
  const primary = document.getElementById("primary-download");
  const meta = document.getElementById("release-meta");

  if (os) document.querySelector(`.platform[data-os="${os}"]`)?.classList.add("current");

  let release;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (res.status === 404) return;
    if (!res.ok) return releasesPage();
    release = await res.json();
  } catch {
    return releasesPage();
  }

  if (!(release.assets || []).some((a) => osOf(a.name))) return;

  const byOs = { mac: [], windows: [], linux: [] };
  for (const asset of release.assets || []) {
    const o = osOf(asset.name);
    if (o) byOs[o].push(asset);
  }
  // A universal macOS build comes first.
  byOs.mac.sort((a, b) => (b.name.includes("universal") ? 1 : 0) - (a.name.includes("universal") ? 1 : 0));

  const version = release.tag_name || release.name || "";
  const date = release.published_at ? new Date(release.published_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";

  for (const [o, assets] of Object.entries(byOs)) {
    const row = document.querySelector(`.platform[data-os="${o}"]`);
    if (!row) continue;
    const file = row.querySelector("[data-file]");
    const link = row.querySelector("[data-link]");
    if (assets.length === 0) {
      file.textContent = "Coming soon";
      link.setAttribute("aria-disabled", "true");
      continue;
    }
    file.innerHTML = "";
    const code = document.createElement("code");
    code.textContent = assets[0].name;
    file.append(code, document.createTextNode(` · ${megabytes(assets[0].size)}`));
    // One button per file; several files are told apart by processor.
    const buttons = document.createElement("div");
    buttons.className = "platform-buttons";
    for (const asset of assets) buttons.append(downloadButton(asset, assets.length > 1 ? archOf(asset.name, o) : "Download"));
    link.replaceWith(buttons);
  }

  const mine = os && byOs[os][0];
  if (mine) {
    enable(primary, mine.browser_download_url, `Download for ${OS_NAMES[os]}`);
    meta.textContent = [version, date, megabytes(mine.size)].filter(Boolean).join(" · ");
  } else {
    enable(primary, RELEASES + "/latest", "Download");
    meta.textContent = [version, date].filter(Boolean).join(" · ") || meta.textContent;
  }
  const ready = Object.keys(byOs).filter((o) => byOs[o].length).map((o) => OS_NAMES[o]);
  const later = Object.keys(byOs).filter((o) => !byOs[o].length).map((o) => OS_NAMES[o]);
  const list = (names) => names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names.at(-1) : names[0];
  document.getElementById("download-sub").textContent = `${version ? version + " for " : "For "}${list(ready)}.` + (later.length ? ` ${list(later)} to\u00a0follow.` : "");
}

function revealFeatures() {
  const rows = document.querySelectorAll(".feature");
  if (!("IntersectionObserver" in window)) {
    rows.forEach((r) => r.classList.add("seen"));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add("seen");
        io.unobserve(e.target);
      }
    }
  }, { rootMargin: "0px 0px -10% 0px" });
  rows.forEach((r) => io.observe(r));
}

// Joins the last two words of a block with a no-break space, so a line never
// holds a single word on its own. CSS text-wrap does this in newer browsers.
function keepLastWordsTogether(root = document) {
  root.querySelectorAll("h1, h2, h3, p, li, dd").forEach((el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    // The space before the final word: look back through the text nodes,
    // skipping trailing whitespace, until one holds a space.
    let seenWord = false;
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i].nodeValue;
      const trimmed = seenWord ? t : t.replace(/\s+$/, "");
      // Whitespace between elements, such as between list items, stays as it is.
      if (t.trim().length === 0) continue;
      const at = trimmed.lastIndexOf(" ", seenWord ? undefined : trimmed.length - 1);
      if (at >= 0) {
        texts[i].nodeValue = t.slice(0, at) + "\u00a0" + t.slice(at + 1);
        break;
      }
      seenWord = true;
    }
  });
}

keepLastWordsTogether();
revealFeatures();
if (document.getElementById("platforms")) fillDownloads();

// Docs: mark the contents entry for the part being read. The contents are
// always open beside the text, and start folded when they sit above it.
(function docsContents() {
  const box = document.querySelector(".contents");
  if (!box) return;
  const narrow = window.matchMedia("(max-width: 960px)");
  const fit = () => (narrow.matches ? box.removeAttribute("open") : box.setAttribute("open", ""));
  fit();
  narrow.addEventListener("change", fit);
  box.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => narrow.matches && box.removeAttribute("open")));

  const links = new Map([...box.querySelectorAll("a")].map((a) => [a.getAttribute("href").slice(1), a]));
  const targets = [...links.keys()].map((id) => document.getElementById(id)).filter(Boolean);
  // The current part is the last heading that has scrolled past a line near
  // the top; a sub-heading also marks the section it's in.
  let queued = false;
  const mark = () => {
    queued = false;
    let current = targets[0];
    for (const t of targets) {
      const el = t.tagName === "SECTION" ? t.querySelector("h2") || t : t;
      if (el.getBoundingClientRect().top <= 140) current = t;
    }
    links.forEach((a) => a.classList.remove("here"));
    links.get(current.id)?.classList.add("here");
    const section = current.closest("section");
    if (section && section.id !== current.id) links.get(section.id)?.classList.add("here");
  };
  window.addEventListener("scroll", () => {
    if (!queued) { queued = true; requestAnimationFrame(mark); }
  }, { passive: true });
  mark();
})();

// The demo loop plays muted on its own. Anyone who asks for less motion gets
// the still poster and play controls instead.
(() => {
  const video = document.querySelector(".hero-shot video");
  if (!video) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const apply = () => {
    if (still.matches) { video.pause(); video.removeAttribute("autoplay"); video.controls = true; }
    else { video.controls = false; video.play().catch(() => { video.controls = true; }); }
  };
  apply();
  still.addEventListener("change", apply);
})();
