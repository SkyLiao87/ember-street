"use strict";
const icon = (() => {
  const shapes = {
    brand:
      '<path d="M2 23V8c3-1 6-4 10-6 4 2 7 5 10 6v15Z" fill="none" stroke="#c5a874"/><circle cx="15.6" cy="8.5" r="3.3" fill="#db925d" stroke="none"/><path d="m3.6 16.6 4.7-7.2 4.5 7.2m-2.4.3 4.1-5.8 5.3 7.8M5 19.5l5-.1m3.7.2h5.5" stroke="#f0dfb8"/>',
    sun: '<circle cx="12" cy="12" r="4.6" fill="#d89d57"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2 2m11.6 11.6 2 2M4.2 19.8l2-2M17.8 6.2l2-2"/>',
    moon: '<path d="M18.8 16.7A8.4 8.4 0 0 1 8.4 4.2a8.7 8.7 0 1 0 10.4 12.5Z" fill="#afbfc0"/><path d="m17 2 .5 2 2 .5-2 .6-.5 2-.6-2-2-.6 2-.5Z"/>',
    journal: '<path d="M4 3h14a2 2 0 0 1 2 2v15H6a2 2 0 0 1-2-2ZM8 3v17m3-12h6m-6 4h5"/>',
    tools:
      '<path d="m4 20 9-9a5 5 0 0 0 6-6l-3 3-3-3 3-3a5 5 0 0 0-6 6l-9 9Zm10-5 5 6 3-3-6-5M3 3l3 1 2 4-2 1-3-3Z"/>',
    wood: '<path d="m2 13 12-6 7 3-12 6Z" fill="#c99b6d"/><path d="m2 13 7 3v4l-7-3Zm7 3 12-6v4L9 20Z" fill="#d5b589"/><path d="m3 9 11-6 7 3-11 6Z" fill="#e0bb8b"/><path d="m3 9 7 3v3l-7-3Zm7 3 11-6v3l-11 6Z" fill="#c8996a"/><path d="m8 8 6-3m0 8 4-2" stroke-width=".8"/>',
    metal:
      '<path d="m2 13 13-8 6 3-13 8Z" fill="#a3b1ac"/><path d="m3 14 5 2v4l-5-2Zm5 2 13-8v4L8 20Z" fill="#bac5bb"/><path d="m7 11 6-3m3-1 2 1" stroke-width=".8"/>',
    cloth:
      '<path d="m3 8 10-5 8 5-10 6Z" fill="#d3b3a0"/><path d="m3 8 8 6 10-6-1 4-9 5-8-5Z" fill="#e4caba"/><path d="m3 14 8 5 9-5v2l-9 5-9-5Z" fill="#c49f8e"/><path d="m7 8 6-3m1 6 4-2" stroke-width=".8"/>',
    food: '<path d="M5 6h14v12c0 4-14 4-14 0Z" fill="#b28665"/><path d="M5 10c3 2 11 2 14 0v5c-4 2-11 2-14 0Z" fill="#e3caa4"/><ellipse cx="12" cy="6" rx="7" ry="2.5" fill="#d4c6aa"/><path d="m10 6 4-.2M8 17v1" stroke-width="1"/>',
    med: '<path d="M3 8h18v13H3z" fill="#ecddc2"/><path d="M8 8V5h8v3m-4 3v7m-3-4h6"/>',
    flag: '<path d="M5 21V3m0 1c4-3 8 4 15 0l-2 5 2 3c-6 4-11-3-15 0" fill="currentColor" fill-opacity=".18"/>',
    home: '<path d="m2 11 10-8 10 8-2 1v9h-6v-6h-4v6H4v-9Zm14-5V3h3v5"/>',
    door: '<path d="M4 21h16M7 20V3h11v18M9 5l7 2v12l-7 2Z"/><path d="M13.5 12h.1"/>',
    cross: '<path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z" fill="currentColor" fill-opacity=".24"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 6 6"/>',
    person: '<circle cx="12" cy="7.5" r="3.6"/><path d="M4 21c0-5.5 3-8.2 8-8.2s8 2.7 8 8.2Z"/>',
    ally: '<path d="m3 22 1-5 5-3h6l5 3 1 5" fill="#98aa91"/><path d="m7 7 1 6 3 2h3l3-3 1-5" fill="#d9b58a"/><path d="M6 7c1-5 10-7 13 1l-7-1-4 2H5Z" fill="#899b84"/><path d="m9 17 3 3 3-3m-5-6h.2m4 0h.1" stroke-width="1"/>',
    board:
      '<path d="m2 9 3-5 17 10-3 5Zm1 7L19 5l3 4L6 20Z" fill="#c9a47c"/><path d="m6 9 .2.2m11 6 .2.2"/>',
    lamp: '<path d="M9 6V4a3 3 0 0 1 6 0v2M7 8h10l2 10H5ZM6 21h12M8 6h8" /><path d="m12 11 2 5h-4Z" fill="#d9ac68"/>',
    cursor: '<path d="m4 3 5 17 3-7 7-2Z"/>',
    cart: '<path d="M2 5h3l3 10h12M8 12l12-3 1 4-12 3" fill="#d4b187"/><circle cx="10" cy="18" r="2"/><circle cx="19" cy="17" r="2"/>',
    crate: '<path d="m3 7 9-4 9 4v11l-9 4-9-4Z" fill="#c9ab80"/><path d="m3 7 9 4 9-4M12 11v11m-5-3V9m10 10V9" fill="none"/><path d="m7 5 9 4" stroke="#f3dec1"/>',
    fuel: '<path d="M5 7 8 4h8l3 4v13H5Z" fill="#bf8668"/><path d="M9 7V5h5v2M14 4l3-2 3 3-3 2M8 11l8 7m-8 0 8-7" fill="none"/><path d="M8 9h4" stroke="#f3dec1"/>',
    battery: '<path d="M4 8h16v12H4z" fill="#8ca89b"/><path d="M6 8V5h3v3m6 0V5h3v3M7 14h4m-2-2v4m5-2h4" fill="none"/>',
    toolkit: '<path d="M3 9h18v11H3z" fill="#be9b74"/><path d="M8 9V6h8v3M3 13h18m-11-1h4v3h-4Z" fill="#e1c4a3"/>',
    pickup: '<path d="M2 11h7l2-5h6l3 5h2v6H2Z" fill="#c5a57a"/><path d="M11 11l1.3-3h4l1.7 3Z" fill="#9fb6a8"/><circle cx="6" cy="17" r="2.6" fill="#6e7767"/><circle cx="17.5" cy="17" r="2.6" fill="#6e7767"/>',
    sedan: '<path d="m2 13 3-2 3-5h7l4 5 3 2v4H2Z" fill="#a5b9b2"/><path d="m7 11 2-3h5l2 3Z" fill="#c2d2c9"/><circle cx="6" cy="17" r="2.5" fill="#6e7767"/><circle cx="18" cy="17" r="2.5" fill="#6e7767"/>',
    truck: '<path d="M2 5h12v12H2Z" fill="#c8ab8c"/><path d="M14 10h4l4 4v3h-8Z" fill="#a5b9ac"/><path d="M17 12h1l2 2h-3Z" fill="#c2d2c9"/><circle cx="6" cy="17" r="2.5" fill="#6e7767"/><circle cx="18" cy="17" r="2.5" fill="#6e7767"/>',
    tin: '<path d="m5 8 1 10c1 3 11 3 12-1l1-10" fill="#c3c8b7"/><ellipse cx="12" cy="7" rx="7" ry="3"/><path d="m9 12 6-1M2 7 1 4m20 6 2-2"/>',
    bow: '<path d="M4 6q8-3 14 7l2 6M4 6l16 13L12 10m-7 9 8-10m-6 3 3 3"/>',
    bolt: '<path d="m4 20 14-14m-4 0 5-2-1 5M4 15l1 4 4 1"/>',
    wall: '<path d="m2 8 14-5 6 3v12l-14 4-6-3Z" fill="#c7ad88"/><path d="m2 8 6 3 14-5M8 11v10m1-6 12-4m-12 8 12-4M14 9v4m4 0v4m-6 0v3"/>',
    window: '<path d="m3 5 17-2v16L3 22Z" fill="#b2c7b9"/><path d="m6 8 11-2v10L6 18Zm5-1v10m-5-4 11-2"/>',
    club: '<path d="m3 18 5-5 7-10q3-3 6 1t-1 6L10 16l-5 6-3-3Z" fill="#c3a078"/><path d="m5 17 3 3m-1-5 3 3"/>',
    brace: '<path d="m3 19 4-5 4 3-4 4H3Z" fill="#8c9c88"/><path d="m7 13 8-9 5 4-8 10Z" fill="#b9a374"/><path d="m10 11 5 4m-3-6 5 4m0-9 2-2 3 2-2 3"/>',
    parts: '<path d="m4 8 3-4 5 1 3-2 5 4-1 4 2 4-4 5-5-1-3 2-6-4 1-4-2-3Z" fill="#a2afa0"/><ellipse cx="12" cy="12" rx="3.7" ry="3.2" fill="#ebe7d2"/>',
    pads: '<path d="m3 8 11-4 7 5v9l-11 3-7-5Z" fill="#e2d8be"/><path d="m3 8 8 5 10-4m-10 4v8m2-14 2 2m-4 1 5-2" stroke="#8c654c"/>',
    wrap: '<path d="M6 8c0-5 9-7 12-2l2 8c1 5-9 8-12 3Z" fill="#d8cbb0"/><ellipse cx="11.5" cy="7.6" rx="5" ry="3" fill="#ece2c8"/><path d="M10 8q0-2 3-1m-4 8-5 2-2 3 7 1 4-3"/>',
    pin: '<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 0 1 14 0Z"/><circle cx="12" cy="9" r="2"/>',
    sound: '<path d="M3 9h4l6-5v16l-6-5H3Zm13-1c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>',
    mute: '<path d="M3 9h4l6-5v16l-6-5H3Zm14 0 5 6m0-6-5 6"/>',
    pause: '<path d="M6 4h4v16H6Zm8 0h4v16h-4Z" fill="currentColor" stroke="none"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9 8a3 3 0 0 1 6 1c0 2-3 2-3 5m0 3h.1"/>',
    check: '<path d="m3 12 6 6L21 6"/>',
    hit: '<path d="m4 20 6-6m-3-3 6 6m-3-6L19 2l3 1-1 4-9 9Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    radio: '<path d="m5 8 13-6M3 8h18v12H3z" fill="#d3c6a1"/><path d="M6 12h6m-6 3h6m-6 2h5"/><circle cx="17" cy="14" r="2"/>',
    heart: '<path d="M12 21 3.5 12C-2 5 6 0 12 7c6-7 14-2 8.5 5Z" fill="#c58c74"/>',
    arrow: '<path d="M3 12h16m-6-6 6 6-6 6"/>',
  };
  return (name) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (shapes[name] || shapes.pin) +
    "</svg>";
})();
