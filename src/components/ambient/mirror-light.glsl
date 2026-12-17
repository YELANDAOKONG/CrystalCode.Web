uniform vec2 source;
uniform vec3 radiance;
uniform float aspect;
uniform float day;
uniform float dusk;
uniform float halo;
uniform float haze;
uniform float scattering;
uniform float rim;
uniform float shafts;
uniform float shadow;
uniform float glint;
uniform float rainLight;
uniform float flare;
uniform float tone;
uniform float stars;

vec2 screenDelta(vec2 uv) {
  return (uv - source) * vec2(aspect,1.);
}

// Keep the blue midtones intact and roll off only bright highlights.
vec3 displayColor(vec3 rgb) {
  vec3 excess = max(rgb - .72, 0.);
  return min(rgb, .72) + excess / (1. + 5. * tone * excess);
}

// Average across the disc to avoid flickering glints at a moving cloud edge.
float visibilityAtSource(sampler2D mask) {
  vec2 r = vec2(.019 / aspect, .019);
  return .25 * (texture(mask,source + r).a + texture(mask,source - r).a
    + texture(mask,source + vec2(r.x,-r.y)).a + texture(mask,source + vec2(-r.x,r.y)).a);
}
