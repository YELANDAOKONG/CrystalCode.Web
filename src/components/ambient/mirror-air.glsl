varying vec2 coord;
uniform sampler2D rawSky;
uniform float rain;
uniform sampler2D nextSky;
uniform float blend;
uniform vec2 drift;

vec4 cloudSample(vec2 uv) {
  if (blend == 0.) return texture(rawSky,uv);
  // Align both samples with the current wind displacement. Keep the
  // horizon and island silhouettes anchored in screen space.
  vec2 shift = drift * smoothstep(.15,.24,uv.y);
  return mix(texture(rawSky,uv + vec2(shift.x,0.)),
             texture(nextSky,uv + vec2(shift.y,0.)),blend);
}

void main() {
  vec4 sampleSky = cloudSample(coord);
  vec3 rgb = sampleSky.rgb * 2.;
  vec2 delta = screenDelta(coord);
  float r = length(delta);
  // Move the disc independently of the cached cloud volume. The same
  // masked light is reflected by the water pass on this frame.
  float glow = exp(-r * 22.) + .31 * exp(-r * (6. - 4. * haze));
  float transmission = rain > 0. ? .73 - rain * .54 : 1.;
  float disc = 1. - smoothstep(.031,.036,r);
  rgb += radiance * sampleSky.a * transmission * (halo * glow + 2. * disc);
  // The mask stores open sky. Integrate towards the source in screen
  // space, excluding the disc itself so gaps in the cloud cast rays.
  if (shafts > 0. && coord.y < source.y && r < 1.45) {
    float opening = 0.;
    float jitter = fract(dot(gl_FragCoord.xy,vec2(.75487766,.56984029)));
    for (int i = 0; i < 16; i++) {
      float t = .15 + .049 * (float(i) + jitter);
      opening += cloudSample(mix(coord,source,t)).a;
    }
    opening /= 16.;
    float beam = opening * (1. - opening) * sampleSky.a * 1.8;
    beam *= smoothstep(0.,.17,source.y - coord.y) * (1. - smoothstep(.92,1.45,r));
    rgb += radiance * shafts * beam * (1. + rain * rainLight) * exp(-r * 1.25);
  }
  if (flare > 0.) {
    vec2 axis = (.5 - source) * vec2(aspect,1.);
    float ghost = exp(-32. * length(delta - axis * .72))
      + .55 * exp(-110. * abs(length(delta - axis * 1.33) - .059));
    rgb += flare * radiance * mix(visibilityAtSource(rawSky),visibilityAtSource(nextSky),blend) * ghost * vec3(.24,.36,.42);
  }
  gl_FragColor = vec4(displayColor(rgb),sampleSky.a);
}
