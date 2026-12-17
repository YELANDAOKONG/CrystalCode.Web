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
  vec2 delta = vec2((source.x - .5) * span, source.y) - xy;
  vec3 sun = normalize(vec3(delta.x,delta.y + .24,-.38));
  float forward = exp(-2.7 * length(delta));
  for (int i=0; i<44; ++i) {
    vec3 p = vec3(xy,z);
    float d = density(p, true);
    if (d > 0.) {
      // Short samples carve out the silvery edges. Longer ones darken
      // parts of the cloud that sit under another cell.
      float depth = max(0., density(p + sun * .035, false)) * 14.;
      depth += max(0., density(p + sun * .105, false)) * 9.;
      depth += max(0., density(p + sun * .24, false)) * 6.;
      float light = exp(-depth * 1.27);
      float fill = clamp(.16 + .59 * p.y + .32 * z, .0, 1.);
      vec3 shade = mix(mix(vec3(.073,.087,.246), vec3(.33,.31,.61),fill),
        mix(vec3(.103,.22,.64), vec3(.676,.78,1.),fill),day);
      shade = mix(shade,vec3(.46,.22,.32) + fill * vec3(.46,.34,.08),dusk * .91);
      // A softer, longer scattering path fills shaded lobes.
      float bounce = scattering * exp(-depth * .32) * (.18 + .19 * forward);
      vec3 color = shade + radiance * bounce;
      color = mix(color,vec3(.17,.16,.31 - dusk * .2) + radiance * (.91 + .45 * rim * forward),
        light * (.52 + .37 * p.y) * smoothstep(0.,.42,length(radiance)));
      color += radiance * rim * forward * exp(-d * 48.) * light;
      if (rain > 0.) {
        float base = 1. - smoothstep(.15,.85,p.y);
        vec3 slate = mix(vec3(.044,.052,.114), vec3(.099,.154,.263),day);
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
  vec3 high = mix(vec3(.014,.034,.164),vec3(.044,.19,.665),day);
  vec3 low = mix(vec3(.24,.21,.51),vec3(.31,.636,.994),day);
  vec3 sky = mix(low, high, pow(p.y,.74));
  float air = exp(-p.y * (10. - haze * 7.));
  sky = mix(sky,mix(vec3(.41,.29,.59),vec3(1.,.84,.89),day),air * (.45 + haze * .5));
  sky = mix(sky, mix(vec3(1.,.55,.27),vec3(.52,.29,.62),smoothstep(0.,.65,p.y)),
    dusk * exp(-p.y * 1.35));
  float radiusToLight = length(screenDelta(coord));
  float glow = exp(-radiusToLight * 22.) + .31 * exp(-radiusToLight * (6. - 4. * haze));
  sky += radiance * (halo * glow + 2. * (1. - smoothstep(.031,.036,radiusToLight)));
  if(day < 1.) {
    vec2 grid = p * 92.;
    float star = noise3(vec3(floor(grid) + .5, 5.5));
    float radius = length(fract(grid) - .5);
    sky += smoothstep(.86,1.,star) * exp(-radius * 10.) * 2. * stars * (1. - day) * (1. - dusk);
  }
  if (p.y < .28) {
    float vapor = noise3(vec3(p.x*3. - seconds*wind*.016, p.y*67., 3.));
    sky += .085 * vapor * (1.-smoothstep(.09,.28,p.y));
  }
  vec4 bank = coverage > 0. ? cloudBank(p) : vec4(0.);
  bank *= smoothstep(0.,.14,coverage) * (1. - smoothstep(.914,1.02,p.y));
  if (rain > 0.) {
    vec3 overcast = mix(vec3(.09,.122,.237),vec3(.27,.394,.565),day);
    sky = mix(sky,overcast,.27 + rain * .54);
  }
  sky = sky * (1.-bank.a) + bank.rgb;

  float openSky = 1. - bank.a;
  // Lower ridges recede into the fine scattering layer over the sea.
  if(islands && p.y < .16) {
    float x = (coord.x - .35 + islandShift) * max(span,2.);
    float farHill = .035 + hill(x*4.,12.+offset.z) + .049*exp(-8.*pow(abs(x-.87),2.));
    float nearHill = -.026 + hill(x*4.8,33.+offset.x) + .116 * exp(-5.*x*x)
      + .066 * exp(-17.*pow(abs(x-1.43),2.));
    openSky *= smoothstep(-.006,.006,p.y-max(nearHill,farHill));
    vec3 farColor = mix(vec3(.232,.197,.43),vec3(.33,.434,.751),day);
    vec3 nearColor = mix(vec3(.049,.066,.182),vec3(.081,.193,.555),day);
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
    vec3 mist = mix(vec3(.263,.302,.454),vec3(.56,.655,.748),day);
    mist += rainLight * radiance * exp(-radiusToLight * 1.9) * (.6 + streaks * .25);
    float veil = .32 * exp(-p.y*11.) + shaft * (.57 + .21 * streaks);
    sky = mix(sky,mist,veil * (.22 + .78 * rain));
  }
  gl_FragColor = vec4(sky * .5,openSky);
}
