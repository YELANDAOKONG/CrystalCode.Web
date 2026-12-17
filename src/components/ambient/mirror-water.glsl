varying vec2 coord;
uniform sampler2D sky;
uniform highp sampler3D field;
uniform float seconds;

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
    gl_FragColor = vec4(texture(sky,p).rgb,1.);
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
  vec3 deep = mix(vec3(.02,.035,.138),vec3(.021,.224,.601),day);
  color = mix(color/3.,deep,.17+.31*d);
  color += waves * (.062*a + .044*b + .028*c) * vec3(.62,.83,1.);
  color += waves * smoothstep(.41,.67,slope) * vec3(.27,.25,.22) * (.4+d);
  if (rain > 0.) {
    vec3 slate = mix(vec3(.054,.089,.186),vec3(.123,.232,.353),day);
    color = mix(color,slate,(.18+.43*rain)*smoothstep(0.,.5,d));
  }
  // Project the cloud mask onto the waves, then break the light path
  // into highlights on facets whose slope points toward the viewer.
  float reach = clamp(.16 + .64 * d,0.,1.);
  vec2 projected = vec2(mix(p.x, source.x, reach * .46), reach);
  float shade = 1. - texture(sky, projected + vec2(.018 * slope,.0)).a;
  color *= 1. - shadow * smoothstep(0.,.25,length(radiance)) * shade * .39 * smoothstep(0.,.14,d);
  float visibility = visibilityAtSource(sky);
  float rough = waves + rain * .8;
  float dx = (p.x - source.x) * aspect + (b-a) * rough * (.04 + .15*d);
  float path = exp(-abs(dx) / (.017 + rough * (.021 + .072*d)));
  float sparkle = smoothstep(.21,.65,abs(slope + (d-source.y)*.38));
  color += glint * radiance * visibility * path * (.085 + rough * sparkle * 1.32);
  gl_FragColor = vec4(displayColor(color),1.);
}
