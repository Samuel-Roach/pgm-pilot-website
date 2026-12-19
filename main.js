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

async function fillDownloads() {
  const os = visitorOs();
  const primary = document.getElementById("primary-download");
  const primaryLabel = document.getElementById("primary-label");
  const meta = document.getElementById("release-meta");

  if (os) {
    primaryLabel.textContent = `Download for ${OS_NAMES[os]}`;
    document.querySelector(`.platform[data-os="${os}"]`)?.classList.add("current");
  }

  let release;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (res.status === 404) {
      meta.textContent = "No release yet: the first builds will appear on GitHub Releases.";
      return;
    }
    if (!res.ok) return;
    release = await res.json();
  } catch {
    return;
  }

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
      file.textContent = "Not in this release";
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
    primary.href = mine.browser_download_url;
    meta.textContent = [version, date, megabytes(mine.size)].filter(Boolean).join(" · ");
  } else {
    primary.href = RELEASES + "/latest";
    meta.textContent = [version, date].filter(Boolean).join(" · ") || meta.textContent;
  }
  document.getElementById("download-sub").textContent = `${version ? version + ": " : ""}one file for each system. There's no installer.`;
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

revealFeatures();
if (document.getElementById("platforms")) fillDownloads();

// Docs: mark the contents entry for the section being read; on phones the
// contents start folded.
(function docsToc() {
  const toc = document.querySelector(".toc");
  if (!toc) return;
  if (window.matchMedia("(max-width: 860px)").matches) toc.querySelector("details")?.removeAttribute("open");
  const links = new Map([...toc.querySelectorAll("a")].map((a) => [a.getAttribute("href").slice(1), a]));
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => a.classList.remove("here"));
      links.get(e.target.id)?.classList.add("here");
    }
  }, { rootMargin: "-20% 0px -70% 0px" });
  document.querySelectorAll(".doc section[id]").forEach((s) => io.observe(s));
})();
