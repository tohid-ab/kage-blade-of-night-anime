const lines = {
  sound: '<path d="m11 4-6 5H2v6h3l6 5zM15 8q4 4 0 8M18 4q8 8 0 16"/>',
  mute: '<path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  full: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  small: '<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
  swords:
    '<path d="M18 17 3 2l.6 4L16 18.4m-2-1 4-4M17 17l4 4m-2 .4 2.4-2.4M14 9l7-7-.6 4L16 10.4M9.5 14.5 7 17M6 13.5l4.5 4.5M7 17l-4 4m2 .4L2.6 19"/>',
  people:
    '<circle cx="12" cy="7" r="3.6"/><path d="M5 20v-1a7 6 0 0 1 14 0v1zM18.1 5a3.5 3.5 0 0 1 .3 6.5M21.9 18q0-3-2.3-4M5.9 5a3.5 3.5 0 0 0-.3 6.5M2.1 18q0-3 2.3-4"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/><path d="M5 9h3m-3 3h3m8-3h3m-3 3h3"/>',
  settings:
    '<path d="M9.5 4 10 2h4l.5 2 2.4 1.4 2.1-.6 2 3.4-1.6 1.6v4.4l1.6 1.6-2 3.4-2.1-.6-2.4 1.4-.5 2h-4l-.5-2-2.4-1.4-2.1.6-2-3.4 1.6-1.6V9.8L3 8.2l2-3.4 2.1.6z"/><circle cx="12" cy="12" r="3.6"/>',
  wave: '<path d="M2 17c6.5.4 6-12 14-12q6 0 6 6c-1-3-7-4-7 1 0 4 5 4 6 1M2 20c5 0 5-2 8-2 4 0 5 4 12 0M3 13q1-4 4-6"/>',
  fire: '<path d="M8 4c2 7-5 6-4 12a8.5 8.5 0 0 0 16-5c-1-3-3-5-8-9 1 5 0 7-2 9 0-3 0-4-2-7Zm4 17q-5-2 1-8 4 6-1 8Z"/>',
  bolt: '<path d="M15 2 4 14h7l-2 8 11-13h-7z"/>',
  dash: '<path d="m10 5 7 7-7 7m6-14 7 7-7 7M1 12h11M3 8h5m-5 8h5"/>',
  map: '<path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/>',
  pause: '<path stroke-width="3" d="M8 5v14m8-14v14"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  crest:
    '<circle cx="12" cy="12" r="8"/><path d="m12 1 2.7 8.3L23 12l-8.3 2.7L12 23l-2.7-8.3L1 12l8.3-2.7Z" fill="currentColor"/>',
  play: '<path d="m6 3 14 9-14 9z"/>',
  gate: '<path d="m2 4 4 1h12l4-1M3 9h18M7 5 6 21m11-16 1 16M12 5v4"/>',
  repeat: '<path d="M4 11a8 8 0 1 1 2 6M4 4v7h7"/>',
  heart: '<path d="M12 20 3 11C-1 4 7 1 12 7 17 1 25 4 21 11Z"/>',
}
export const icon = (key, size = 24) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${lines[key]}</svg>`
