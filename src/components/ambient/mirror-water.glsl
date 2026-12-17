varying vec2 coord;
uniform sampler2D sky;
uniform highp sampler3D field;
uniform float seconds;
uniform bool night;
uniform float span;
uniform float waves;
uniform float rain;

float ripple(vec2 uv, float t) {
  return texture(field,vec3(uv,t)/64.).r - .5;
}

void main() {
  const float horizon = .45;
  vec2 p = vec2(coord.x,(coord.y-horizon)/(1.-horizon));
  if(p.y >= 0.) {
    gl_FragColor = texture(sky,p);
    return;
  }
  float d = -p.y;
  // Perspective packs ripples tightly near the horizon. Two crossing
  // swell directions break up the reflection locally, even on a single row.
  vec2 uv = vec2(p.x * span * 4.5, log(d+.085) * 48.);
  float t = seconds * .34;
  float a = ripple(uv + vec2(t*.41,-t),t);
  float b = ripple(uv * vec2(2.44,2.75) + vec2(-t,t),5.+t*1.34);
  float c = ripple(uv * vec2(6.,5.2) - vec2(t,t*2.),11.+t);
  float slope = a + b*.54 + c*.23;
  if (rain > 0.) slope += rain * .56 * ripple(uv * vec2(9.,6.), t*5.);
  float bend = (.006 + d*.057) * (waves + rain * .83);
  vec2 samplePoint = vec2(p.x + bend * (b-a) / span, abs(d*1.06 + slope*bend));
  vec3 color = texture(sky,samplePoint).rgb;
  color += texture(sky,samplePoint + vec2(.0,bend*.14)).rgb;
  color += texture(sky,samplePoint - vec2(.0,bend*.14)).rgb;
  vec3 deep = night ? vec3(.02,.035,.138) : vec3(.021,.224,.601);
  color = mix(color/3.,deep,.17+.31*d);
  color += waves * (.062*a + .044*b + .028*c) * vec3(.62,.83,1.);
  color += waves * smoothstep(.41,.67,slope) * vec3(.27,.25,.22) * (.4+d);
  if (rain > 0.) {
    vec3 slate = night ? vec3(.054,.089,.186) : vec3(.123,.232,.353);
    color = mix(color,slate,(.18+.43*rain)*smoothstep(0.,.5,d));
  }
  gl_FragColor = vec4(color,1.);
}
