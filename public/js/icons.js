'use strict';
// Schlichte Liniensymbole (24×24, Strichfarbe = Textfarbe) für Leiste, HUD und Knöpfe

const ICONS = {
  tilt: '<rect x="8" y="3.5" width="8" height="15" rx="1.8" transform="rotate(18 12 11)"/><path d="M3.5 19.5c2.5 1.7 5.5 2 8.5 2s6-.3 8.5-2"/>',
  path: '<path d="M4 20c3-1 5-4 6-7s3-6 6-7"/><path d="M8 21c2.5-1.2 4.2-3.6 5.2-6.4S15.5 9 19 8"/><circle cx="17.5" cy="3.5" r="1.5"/>',
  lift: '<path d="M2 5l20-3"/><path d="M12 3.5v4"/><rect x="6" y="7.5" width="12" height="10" rx="2.5"/><path d="M6 12h12"/><path d="M9 21h6"/>',
  build: '<path d="M3 11l9-7 9 7"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-5h4v5"/>',
  land: '<path d="M9 4L3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4z"/><path d="M9 4v13M15 6.5v13"/>',
  natur: '<path d="M12 3l5 7h-3l4 6H6l4-6H7l5-7z"/><path d="M12 16v5"/>',
  abriss: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6.5 7l1 13h9l1-13"/><path d="M10 11v6M14 11v6"/>',
  view: '<path d="M12 4l9 4.5-9 4.5-9-4.5L12 4z"/><path d="M3 12.5l9 4.5 9-4.5"/><path d="M3 16.5l9 4.5 9-4.5"/>',
  money: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5a4.5 4.5 0 1 0 0 7"/><path d="M7 10.5h6M7 13.5h6"/>',
  date: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  guests: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 20c.8-4 3.6-6 7-6s6.2 2 7 6"/>',
  goal: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8L12 3.5z"/>',
  play: '<path d="M8 5.5v13l10-6.5-10-6.5z" fill="currentColor"/>',
  pause: '<rect x="7" y="5.5" width="3.2" height="13" rx="1" fill="currentColor"/><rect x="13.8" y="5.5" width="3.2" height="13" rx="1" fill="currentColor"/>',
  skip: '<path d="M4.5 6v12l8-6-8-6z" fill="currentColor"/><path d="M12 6v12l7-6-7-6z" fill="currentColor"/><path d="M20 6v12"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M12 5.5l2.5 6.5h-5L12 5.5z" fill="currentColor"/><path d="M12 18.5L9.5 12h5L12 18.5z"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  camera: '<path d="M4 8.5h3l1.8-2.5h6.4L17 8.5h3V19H4z"/><circle cx="12" cy="13.3" r="3.4"/>',
};
const ICON = (name, cls) => '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
