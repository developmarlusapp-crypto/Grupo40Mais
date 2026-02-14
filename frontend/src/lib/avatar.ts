// PATH: src/lib/avatar.ts
export const FALLBACK_AVATAR =
    "data:image/svg+xml;base64," +
    btoa(`
  <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">
    <rect width="100%" height="100%" fill="#eee"/>
    <circle cx="60" cy="48" r="22" fill="#bbb"/>
    <rect x="20" y="78" width="80" height="32" rx="16" fill="#ccc"/>
  </svg>
`);
