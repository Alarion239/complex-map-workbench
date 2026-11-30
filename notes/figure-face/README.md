# The figures' typeface: STIX Two or New Computer Modern (#1707)

The figure export sets its labels in STIX Two, the app's MathJax font. The alternative is MathJax 4's default, New Computer
Modern (`@mathjax/mathjax-newcm-font` 4.1.3, Apache-2.0). Each crop below has **A, STIX Two (today)** above **B, New
Computer Modern**, cut from the same region of the same page.

## How the crops were made
- The integration head's export, the Homework preset at 11 pt (`{ for: 'homework', sizeId: 'ol11', text: 11 }`, 358.66 pt
  wide), built in the browser with `Figure.build` and `Figure.pdf`: example 9 (the pane key) and example 1's last plane
  (axis titles and the carried key). Face B is the same build on a test page whose MathJax config has
  `output.font = 'mathjax-newcm'` and the font's files served locally; nothing else differs.
- Each PDF was placed with `\includegraphics` in a **real pdfLaTeX** document (TeX Live, `article`, 11 pt, Computer Modern,
  1 in margins), beside a line of body text and a caption with math, and rendered at 300 dpi with `pdftoppm`.
  The body text and the caption are the document's own, identical in A and B.

## The crops
1. `1-key-beside-text-A-over-B.png`: the axis titles «Im w₂» and «Re w₂», the tick labels and the carried key («colour carried from z»), under two lines of body text.
2. `2-axis-labels-A-over-B.png`: the tick labels and «Re w₂» at 300 dpi.
3. `3-ring-and-band-key-A-over-B.png`: the ring key, «×1.69 / per band / arg and |F|», and the caption line below the figure.

## What they show
- B's strokes are thinner and its letters wider and rounder: the words and numbers match the body text and the caption's
  math (`f_2(w)=w^2`, `F`) in weight and shape. A's are a little darker and narrower, a Times-like second face beside
  the text.
- The digits, the minus signs and the italic letters are close in both. The difference is in the words («per band»,
  «colour carried from z», «Re», «Im») and in the overall weight.
- STIX Two's x-height is 0.473 em and Computer Modern's 0.431 em (#1707's measurement), so A's words stand about 10 % taller at the same size.

## What B would cost (measured on the integration head, 99edd3c08)
- **The published page** (`dist/complex-map-workbench.html`, 4,584,711 bytes now; `t_publish`'s budget is 4.7 MB) loads
  MathJax's font from the CDN, so the page grows only by the code that starts a second MathJax output for the export
  (a few KB; not written here).
- **The offline page** (7,360,833 bytes now) inlines the font gzipped. NCM's `svg.js` is 976,702 bytes (569,128 for STIX
  Two's) and adds **479,164 bytes** to the page's base64 block; with all 40 of its dynamic ranges (9,968,318 bytes raw
  against STIX Two's 25 ranges, 2,604,531 bytes) it would add **4,625,164 bytes**. Which ranges a figure needs, by
  language, is not measured: the Latin one is in `svg.js`; Cyrillic is a dynamic range.
- **The screen:** one MathJax output has one font. Swapping `output.font` on the page (what the test page did) changes
  the screen's math too. To keep the screen in STIX Two and change only the export, the composer needs its own MathJax
  output (a second instance) with the NCM font, loaded when the Export dialog opens. That is an M-size piece of work.

## The question for Alexander
**A** keep STIX Two. **B** New Computer Modern for the figures only, the screen unchanged.
