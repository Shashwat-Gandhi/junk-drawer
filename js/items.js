// Item ids are the contract between levels, the renderer, and generated art.
export const ITEMS = [
  { id: "screw", name: "Screw" },
  { id: "button", name: "Button" },
  { id: "coin", name: "Coin" },
  { id: "key", name: "Key" },
  { id: "battery", name: "Battery" },
  { id: "clip", name: "Clip" },
  { id: "marble", name: "Marble" },
  { id: "cap", name: "Cap" },
  { id: "die", name: "Die" },
  { id: "ring", name: "Ring" },
];

export const ITEM_IDS = ITEMS.map((item) => item.id);

const FACES = {
  screw: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="#d5dbe3" d="M30 6h4l2 8h7l-9 8 2 22-4 8-4-8 2-22-9-8h7z"/>
      <path fill="#9aa3af" d="M28 14h8v4h-8zm-2 8h12l-1 6H27zm2 10h8l-1 8h-6z"/>
      <path fill="#6b7380" d="M30 8h4v4h-4z"/>
      <path stroke="#6b7380" stroke-width="1.6" d="M27 20h10M28 26h8"/>
    </svg>`,
  button: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="18" fill="#e24b4b"/>
      <circle cx="32" cy="32" r="14" fill="#ff6b63"/>
      <circle cx="32" cy="32" r="5" fill="#f4f0ea"/>
      <circle cx="26" cy="26" r="2" fill="#7a2430"/>
      <circle cx="38" cy="26" r="2" fill="#7a2430"/>
      <circle cx="26" cy="38" r="2" fill="#7a2430"/>
      <circle cx="38" cy="38" r="2" fill="#7a2430"/>
    </svg>`,
  coin: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="36" rx="16" ry="14" fill="#c48a14"/>
      <ellipse cx="32" cy="32" rx="16" ry="14" fill="#f0c14b"/>
      <ellipse cx="32" cy="32" rx="10" ry="8" fill="none" stroke="#a87412" stroke-width="2"/>
      <path fill="#a87412" d="M30 26h4v12h-4z"/>
    </svg>`,
  key: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="24" cy="26" r="12" fill="#e0b15a"/>
      <circle cx="24" cy="26" r="6" fill="#f6e7c4"/>
      <path fill="#e0b15a" d="M32 23h20v6H32z"/>
      <path fill="#e0b15a" d="M44 29h4v6h-4zm6 0h4v4h-4z"/>
    </svg>`,
  battery: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="22" y="8" width="20" height="6" rx="2" fill="#8d97a3"/>
      <rect x="16" y="14" width="32" height="42" rx="6" fill="#f2f5f8"/>
      <rect x="20" y="28" width="24" height="24" rx="4" fill="#3db87a"/>
      <path fill="#1f6b45" d="M30 34h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>
    </svg>`,
  clip: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="none" stroke="#c5ced8" stroke-width="6" stroke-linecap="round" d="M40 16c0-6-8-8-12-4L16 28c-6 8-2 16 6 16h8c6 0 10-6 10-12V24"/>
      <path fill="none" stroke="#8b97a6" stroke-width="3" stroke-linecap="round" d="M36 22v8c0 4-2 6-6 6"/>
    </svg>`,
  marble: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="34" r="16" fill="#3a7bd5"/>
      <path fill="#7eb6ff" d="M20 30c6-8 16-8 22-2 2 6-6 10-14 8-6-2-10-2-8-6z" opacity=".85"/>
      <circle cx="24" cy="26" r="4" fill="#fff" opacity=".85"/>
      <path fill="#1d4e93" d="M30 38c6 2 12 0 14-4-6 6-12 6-14 4z"/>
    </svg>`,
  cap: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <ellipse cx="32" cy="40" rx="16" ry="6" fill="#1f6b45"/>
      <path fill="#3db87a" d="M16 28h32l-4 12H20z"/>
      <rect x="18" y="22" width="28" height="8" rx="3" fill="#69d39a"/>
      <path stroke="#1f6b45" stroke-width="2" d="M22 30l4 8M32 28v10M42 30l-4 8"/>
    </svg>`,
  die: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="14" y="14" width="36" height="36" rx="8" fill="#f7f4ef"/>
      <rect x="14" y="14" width="36" height="36" rx="8" fill="none" stroke="#e4d3bc" stroke-width="2"/>
      <circle cx="26" cy="26" r="3" fill="#2a1c12"/>
      <circle cx="38" cy="32" r="3" fill="#2a1c12"/>
      <circle cx="26" cy="38" r="3" fill="#2a1c12"/>
    </svg>`,
  ring: `
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="36" r="14" fill="none" stroke="#e0b15a" stroke-width="8"/>
      <circle cx="32" cy="36" r="8" fill="none" stroke="#f6e7c4" stroke-width="2"/>
      <circle cx="32" cy="20" r="6" fill="#7ec8e3"/>
      <circle cx="30" cy="18" r="2" fill="#fff" opacity=".8"/>
    </svg>`,
};

export function itemFace(id) {
  return FACES[id] ?? FACES.coin;
}

export function itemName(id) {
  return ITEMS.find((item) => item.id === id)?.name ?? id;
}
