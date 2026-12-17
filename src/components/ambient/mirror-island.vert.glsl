uniform highp sampler3D field;
uniform vec3 offset;
uniform float relief;
uniform float islandShift;
varying vec3 point;

float ridge(vec2 p, vec2 center, vec2 size) {
  vec2 t = (p - center) / size;
  return max(0.,1. - length(t));
}
void main() {
  float z = 96. + uv.y * 525.;
  vec2 p = vec2(position.x * z * 1.65 + islandShift * z, z);
  vec3 q = vec3(p * .036,2.) + offset;
  float n = 0.;
  float gain = .55;
  for (int i=0; i<6; i++) {
    n += gain * (texture(field,q / 64.).r - .5);
    q = q.yzx * 2.14 + 4.;
    gain *= .58;
  }
  vec2 w = p + vec2(32.,19.) * n;
  float h = max(27.*ridge(w,vec2(-87.,238.),vec2(108.,71.)),
                18.*ridge(w,vec2(-30.,220.),vec2(78.,53.)));
  h = max(h, 21.*ridge(w,vec2(136.,276.),vec2(86.,68.)));
  h = max(h, 12.*ridge(w,vec2(94.,173.),vec2(47.,28.)));
  h = max(h, 11.*ridge(w,vec2(-136.,164.),vec2(52.,39.)));
  h = max(h, 46.*ridge(w,vec2(59.,507.),vec2(230.,99.)));
  h = max(h, 39.*ridge(w,vec2(-332.,478.),vec2(295.,120.)));
  h = max(h, 48.*ridge(w,vec2(370.,502.),vec2(213.,108.)));
  h = max(h, 22.*ridge(w,vec2(-115.,211.),vec2(63.,48.)));
  h = max(h, 13.*ridge(w,vec2(-67.,172.),vec2(36.,30.)));
  h = max(h, 8.*ridge(w,vec2(26.,261.),vec2(32.,32.)));
  h = (h * (1. + .83*n) + 6.*n - 2.4) * relief;
  point = vec3(position.x * z * 1.65, h, -z);
  gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
}
