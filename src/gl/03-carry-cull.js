  // ---------------- the other sheets' copies past the block (#3303; run by 06-carry-cull.js) ----------------
  // A copy of the carried relief's other sheets (st.carry.copies) is drawn in pieces, each a grid of places in its own
  // tex1 (LAND_CARRY_TF_VS): its box's grid, its pole and branch point patches, its far patches, a seam's band. The draw
  // leaves out every triangle wholly past one side of the block (pastBlock) and every one with a corner whose place is not
  // finite (keptTri's w < 0.5), so a piece none of whose finite places lies on the inner side of one side draws nothing:
  // near a glide's arrival, zoomed in, most copies lie wholly above or below the block (the other sheets' strips).
  // CULL_TILES_FS: a piece's tiles, CULL_TILE x CULL_TILE of its N x N places each (CULL_SIDE tiles a side at most, a
  // grid of 1024 points), one pixel a tile in the tiles' texture from pixel uX0 of its row on: each channel 1 where one of
  // the tile's places is finite (not keptTri's w < 0.5) and not past a side (x: +x, y: -x, z: +y, w: -y), by pastBlock's
  // own expression (blockAt) and comparisons, so a place on a side is inside, as pastBlock keeps a triangle with a corner
  // there. CULL_FLAGS_FS: a piece's flag, pixel k of the flags' row: its tiles' channels or'd (uTiles[k]: its first tile's
  // pixel and its tiles a side). cullPast(t, k): flag k finds the piece past one side (a channel 0), as LAND_CARRY_VS reads it
  const CULL_TILE = 16, CULL_PIECES = 128, CULL_SIDE = 64;
  const CULL_TILES_FS = () => glsl`
uniform highp sampler2D uT1; uniform int uN; uniform vec4 uBox; uniform vec2 uAspect; uniform int uX0;
out vec4 oCull;
${BLOCK_AT}void main() {
  ivec2 t0 = (ivec2(gl_FragCoord.xy) - ivec2(uX0, 0)) * ${CULL_TILE};
  bvec4 in4 = bvec4(false);
  for (int j = 0; j < ${CULL_TILE}; j++) for (int i = 0; i < ${CULL_TILE}; i++) {
    ivec2 v = t0 + ivec2(i, j);
    if (v.x >= uN || v.y >= uN) continue;
    vec4 t = texelFetch(uT1, v, 0);
    if (t.w < 0.5) continue;
    vec2 p = blockAt(t.xy);
    in4 = bvec4(in4.x || !(p.x > uAspect.x), in4.y || !(p.x < -uAspect.x), in4.z || !(p.y > uAspect.y), in4.w || !(p.y < -uAspect.y));
  }
  oCull = vec4(in4);
}
`;
  const CULL_FLAGS_FS = glsl`
uniform highp sampler2D uCullT; uniform ivec2 uTiles[${CULL_PIECES}];
out vec4 oCull;
void main() {
  int k = int(gl_FragCoord.x);
  ivec2 a = uTiles[k];
  vec4 f = vec4(0.0);
  for (int j = 0; j < ${CULL_SIDE}; j++) {
    if (j >= a.y) break;
    for (int i = 0; i < ${CULL_SIDE}; i++) {
      if (i >= a.y) break;
      f = max(f, texelFetch(uCullT, ivec2(a.x + i, j), 0));
    }
  }
  oCull = f;
}
`;
  const CULL_PAST = `bool cullPast(highp sampler2D t, int k) { vec4 f = texelFetch(t, ivec2(k, 0), 0); return min(min(f.x, f.y), min(f.z, f.w)) < 0.5; }\n`;
