const paths = {
  brand: '<path d="M4 5h16v11h-8l-4 4v-4H4z"/><path d="M8 10h2m4 0h2"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  message:
    '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5h-2L5 22v-5a7.5 7.5 0 0 1 4.5-13h3a7.5 7.5 0 0 1 7.5 7.5Z"/><path d="M9 11.5h.02m3.98 0h.02m3.98 0h.02"/>',
  chat: '<path d="M4 5h16v12h-9l-5 3v-3H4z"/><path d="M8 10h8m-8 3h4"/>',
  book: '<path d="M5 4h13v16H6a2 2 0 0 1 0-4h12M5 4a1 1 0 0 0-1 1v13m4-10h6m-6 4h4"/>',
  code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-2-14-4 18"/>',
  external: '<path d="M7 17 17 7M7 7h10v10"/>',
  pin: '<path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  reset: '<path d="M4 11a8 8 0 1 1 1.8 6M4 5v6h6"/>',
  moon: '<path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5 8.5 8.5 0 1 0 20.5 14.3Z"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  send: '<path d="m21 3-6 18-3.5-8.5L3 9zM12 12 21 3"/>',
  user: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.8 8.2-2 5.6-5.6 2 2-5.6 5.6-2Z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8 2 2-2 2m-2-2 2 2m-4 0 2 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  bag: '<path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 10V6a3 3 0 1 1 6 0v4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  signal: '<path d="M5 16v3m5-7v7m5-11v11m5-15v15"/>',
}
export const icon = (id, css = '') =>
  `<svg class="icon ${css}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id]}</svg>`
