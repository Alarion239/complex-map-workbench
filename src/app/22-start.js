  // (the script runs at the end of the body, with the LEDs parsed and init, which waits for DOMContentLoaded, still to come: a frame can come between)
  nameLeds();
  const start = () => { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); };
  // a link opened in a page with nothing saved: its figure is decoded and stored before init, which opens it as the saved
  // state, with no first example built and no reload; a link that does not open so (damaged, newer, refused by storage) is
  // left to init, whose link handling says why
  let fresh = false;
  try { fresh = !!linkIn() && localStorage.getItem(LS_KEY) == null; } catch (e) { fresh = false; }
  if (fresh) Params.decodeLink(linkIn()).then((st) => storeFigure(st, 'link')).catch(() => '').then(start); else start();
