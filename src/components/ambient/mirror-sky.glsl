// The sky occupies the whole render target. y = 0 is the horizon.
varying vec2 coord;
uniform highp sampler3D field;
uniform float seconds;
uniform float span;
uniform vec4 cells[MAX_CELLS];
uniform float squash[MAX_CELLS];
uniform int cellCount;
uniform float islandShift;
uniform vec3 offset;
uniform float coverage;
uniform float rain;
uniform float stormX;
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
  float d = -1.;
  for (int i = 0; i < cellCount; i++) {
    vec4 cell = cells[i];
    if (abs(cell.x - p.x) > cell.w + .38) continue;
    d = max(d, puff(p, cell.xyz, cell.w, squash[i]));
  }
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
      if (rain > 0.) {
        float base = 1. - smoothstep(.15,.85,p.y);
        vec3 slate = night ? vec3(.044,.052,.114) : vec3(.099,.154,.263);
        color = mix(color, slate, (.39 + .5 * rain) * (.16 + .84 * base));
      }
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
  vec2 p = vec2((coord.x - .5) * span, coord.y);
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
  if (rain > 0.) {
    vec3 overcast = night ? vec3(.09,.122,.237) : vec3(.27,.394,.565);
    sky = mix(sky,overcast,.27 + rain * .54);
  }
  sky = sky * (1.-bank.a) + bank.rgb;

  // Lower ridges recede into the fine scattering layer over the sea.
  if(islands && p.y < .16) {
    float x = (coord.x - .35 + islandShift) * max(span,2.);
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
  if (rain > 0. && p.y < .36) {
    // Streaks merge into a continuous rain shaft in the distance.
    float x = p.x - stormX - .075 * sin(seconds * wind * .041) - wind * (.2 - p.y) * .28;
    float streaks = noise3(vec3(22.*x, 3.*p.y + seconds*.73, offset.x))
                  + .43 * noise3(vec3(83.*x, 6.*p.y + seconds, offset.z));
    float shaft = (1. - smoothstep(.11,.38+.24*rain,abs(x))) * (1. - smoothstep(.11,.34,p.y));
    vec3 mist = night ? vec3(.263,.302,.454) : vec3(.56,.655,.748);
    float veil = .32 * exp(-p.y*11.) + shaft * (.57 + .21 * streaks);
    sky = mix(sky,mist,veil * (.22 + .78 * rain));
  }
  gl_FragColor = vec4(sky,1.);
}
