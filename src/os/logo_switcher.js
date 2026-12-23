// Official Pixel Brand Mark — 03 · Silicon CPU Die (1:1 crisp 24x24 pixel art)
export const OFFICIAL_LOGO_PATH = "/assets/logos/logo_03_cpu.svg";

export function applySelectedLogo() {
  document.querySelectorAll(".brand-mh-svg").forEach((el) => {
    if (el.tagName === "IMG") {
      el.src = OFFICIAL_LOGO_PATH;
    }
  });
}

export function renderProBrandMarkup() {
  return `<img src="${OFFICIAL_LOGO_PATH}" width="24" height="24" alt="mharisputras logo" style="display:block;image-rendering:pixelated;" />`;
}
