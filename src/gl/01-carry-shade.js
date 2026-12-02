  // the deferred colour of the carried layers (GLR.carryLayers' defer): the layer's fragments wrote their source points (CARRY_FS,
  // uDefer 1) with their keys as the depth; this pass colours each covered pixel once, dcolor of the chain at its source point
  const CARRY_SHADE_FS = `
uniform int uGs; uniform int uGt;
uniform highp sampler2D uDSrc; uniform highp sampler2D uDDep;
out vec4 o;
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  float d = texelFetch(uDDep, ip, 0).r;
  if (d >= 1.0 && fwidth(d) == 0.0) { o = vec4(0.0); return; }
  vec2 sa = texelFetch(uDSrc, ip, 0).xy;
  vec4 c = vec4(dcolor(chainRange(sa, uGs, uGt)), 1.0);
  o = d < 1.0 ? c : vec4(0.0);
}
`;
