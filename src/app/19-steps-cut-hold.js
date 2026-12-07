  // ---------------- the steps view's page while a cut's handle is dragged ----------------
  // A drag of a cut's handle turns the cut, which no title, strip, list or layout shows (#1159): svApplyPage holds them
  // while the drag lasts, and the readout, which can read the turned branch, is written once a frame in svCutFrame.
  // svCutHeld: the page's parts are held for the drag; svCutRead: a move since the last frame left the readout to write
  let svCutHeld = false, svCutRead = false;
  // svApply's page: the layout, the shape list and the pane's title, strip and readout, or their hold during a cut drag
  function svApplyPage() {
    if (drag && drag.mode === 'cut') { svCutHeld = svCutRead = true; return; }
    applyLayout();
    buildShapeList();
    updateFocusUI();
  }
  // a frame (svFrame) while the page is held: the readout written and fitted in the frame that draws the turned cut, before
  // the draw, once however many moves came since the last frame. Once the drag has ended, the held parts are laid out
  function svCutFrame() {
    if (!svCutHeld) return;
    if (drag && drag.mode === 'cut') {
      if (svCutRead) { svCutRead = false; setReadouts(probe); }
      return;
    }
    svCutHeld = svCutRead = false;
    svApply();
  }
