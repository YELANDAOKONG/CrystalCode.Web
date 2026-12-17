// The sky occupies the whole render target. y = 0 is the horizon.
varying vec2 coord;
uniform highp sampler3D field;
uniform float seconds;
uniform float span;
uniform vec3 cloudShift;
uniform vec3 offset;
uniform float coverage;
uniform float wind;
uniform bool islands;
uniform bool night;

float noise3(vec3 p) {
  return texture(field, p / 64.).r * 2. - 1.;
}

float puff(vec3 p, vec3 center, float radius, float squash) {
  vec3 d = p - center;
  d.y *= squash;
  return radius - length(d);
}

// Intersect the view ray with overlapping cells of ascending moist air.
// Wind shears the upper cells faster than the relatively sheltered base.
float density(vec3 p, bool detail) {
  float time = seconds * wind;
  p.x -= (.06 + .09 * p.y) * sin(time * .041);
  float d = puff(p, vec3(-.58 + .109*cloudShift.z,.646 + .092*cloudShift.y,-.06), .185, .91);
  d = max(d, puff(p, vec3(-.72,.46 + .064*cloudShift.y,.01), .255, 1.));
  d = max(d, puff(p, vec3(-.395,.47 - .084*cloudShift.z,.04), .226, 1.22));
  d = max(d, puff(p, vec3(-.39,.318,.22), .21, 1.43));
  d = max(d, puff(p, vec3(-.9,.33,.045), .38, 2.46));
  d = max(d, puff(p, vec3(-1.39,.28,-.09), .48, 3.68));
  d = max(d, puff(p, vec3(-.045,.285,-.055), .305, 1.88));
  d = max(d, puff(p, vec3(.34,.235,.04), .16, 1.94));
  d = max(d, puff(p, vec3(1.18 + .18*cloudShift.y,.29,-.09), .43, 2.42));
  d = max(d, puff(p, vec3(1.42 + .21*cloudShift.y,.456 + .13*cloudShift.z,-.15), .214, 1.));
  d += (coverage - .5) * .28;
  if (d < -.19) return d;
  vec3 q = p * 8. + vec3(16.1, 35., 2.8) + offset;
  q.y -= time * .034;
  q.z += time * .023;
  float n = noise3(q);
  q = q.yzx * 2.07 + vec3(0., time * .048, 3.);
  n += .53 * noise3(q);
  n += .27 * noise3(q * 2.11);
  if (detail) {
    n += .15 * noise3(q * 4.35) + .076 * noise3(q * 8.7);
  }
  return min(d + .108 * n, p.y - .118 + .031 * n);
}

vec4 cloudBank(vec2 xy) {
  vec4 sum = vec4(0.);
  float z = .54;
  vec3 sun = vec3(.76,.83,-.23);
  for (int i=0; i<44; ++i) {
    vec3 p = vec3(xy,z);
    float d = density(p, true);
    if (d > 0.) {
      // Short samples carve out the silvery edges. Longer ones darken
      // parts of the cloud that sit under another cell.
      float shadow = max(0., density(p + sun * .035, false)) * 14.;
      shadow += max(0., density(p + sun * .105, false)) * 9.;
      shadow += max(0., density(p + sun * .24, false)) * 6.;
      float light = exp(-shadow * 1.27);
      float fill = clamp(.16 + .59 * p.y + .32 * z, .0, 1.);
      vec3 shade = night ? mix(vec3(.073,.087,.246), vec3(.404,.38,.727),fill)
                         : mix(vec3(.103,.22,.64), vec3(.676,.78,1.),fill);
      vec3 rim = night ? vec3(.867,.816,1.) : vec3(1.1,1.035,1.04);
      vec3 color = mix(shade, rim, light * (.68 + .39 * p.y));
      float a = (1. - sum.a) * smoothstep(0.,.048,d);
      sum += vec4(color,1.) * a;
    }
    if (sum.a > .987 || z < -.42) break;
    z -= clamp(-d * .38, .011, .087);
  }
  return sum;
}

float hill(float x, float seed) {
  float y = 0.;
  float gain = .042;
  for(int i=0; i<6; ++i) {
    y += gain * noise3(vec3(x,seed,4.));
    gain *= .48;
    x *= 2.17;
  }
  return y;
}

void main() {
  float anchor = .40 + .34 * cloudShift.x;
  vec2 p = vec2((coord.x - anchor) * span - .58, coord.y);
  vec3 high = night ? vec3(.014,.034,.164) : vec3(.044,.19,.665);
  vec3 low = night ? vec3(.34,.275,.61) : vec3(.31,.636,.994);
  vec3 sky = mix(low, high, pow(p.y,.74));
  vec3 haze = night ? vec3(.99,.493,.632) : vec3(1.,.786,.847);
  sky = mix(sky,haze,.86 * exp(-p.y * 9.));
  if(night) {
    vec2 grid = p * 92.;
    float star = noise3(vec3(floor(grid) + .5, 5.5));
    float radius = length(fract(grid) - .5);
    sky += smoothstep(.86,1.,star) * exp(-radius * 10.) * 1.7;
  }
  if (p.y < .28) {
    float vapor = noise3(vec3(p.x*3. - seconds*wind*.016, p.y*67., 3.));
    sky += .085 * vapor * (1.-smoothstep(.09,.28,p.y));
  }
  vec4 bank = coverage > 0. ? cloudBank(p) : vec4(0.);
  bank *= smoothstep(0.,.14,coverage) * (1. - smoothstep(.914,1.02,p.y));
  sky = sky * (1.-bank.a) + bank.rgb;

  // Lower ridges recede into the fine scattering layer over the sea.
  if(islands && p.y < .16) {
    float x = (coord.x - .35 + cloudShift.y * .12) * max(span,2.);
    float farHill = .035 + hill(x*4.,12.+offset.z) + .049*exp(-8.*pow(abs(x-.87),2.));
    float nearHill = -.026 + hill(x*4.8,33.+offset.x) + .116 * exp(-5.*x*x)
      + .066 * exp(-17.*pow(abs(x-1.43),2.));
    vec3 farColor = night ? vec3(.232,.197,.43) : vec3(.33,.434,.751);
    vec3 nearColor = night ? vec3(.049,.066,.182) : vec3(.081,.193,.555);
    sky = mix(sky,farColor,1.-smoothstep(farHill-.006,farHill+.006,p.y));
    float slope = hill(x*24. + p.y*13.,17.);
    sky = mix(sky,nearColor + slope,1.-smoothstep(nearHill-.002,nearHill+.002,p.y));
    sky = mix(sky,farColor,.42*exp(-p.y*36.));
  }
  gl_FragColor = vec4(sky,1.);
}
