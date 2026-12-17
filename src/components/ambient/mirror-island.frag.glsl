uniform highp sampler3D field;
uniform vec3 sunDir;
uniform float rain;
uniform sampler2D sky;
varying vec3 point;
void main() {
  if (point.y < 0.) discard;
  vec3 n = normalize(cross(dFdx(point),dFdy(point)));
  if (n.y < 0.) n = -n;
  float trees = texture(field,point * .019).r;
  float lit = max(0.,dot(n,sunDir)) * (.48 + trees * .52);
  vec3 rock = mix(vec3(.052,.074,.18),vec3(.14,.23,.47),day);
  vec3 pine = mix(vec3(.024,.057,.135),vec3(.035,.21,.31),day);
  vec3 base = mix(rock,pine,smoothstep(.68,1.,n.y + .23 * (trees - .5)));
  base += radiance * lit * vec3(.26,.28,.21);
  base += .16 * exp(-point.y * 2.) * (.3 + day);
  float fog = clamp(.075 + (-point.z - 120.) * .00135 + haze * .18 + rain * .28,0.,.91);
  vec3 mist = mix(texture(sky,vec2(.5,.042)).rgb,vec3(.27,.44,.83),day * .53);
  gl_FragColor = vec4(mix(base,mist,fog),1.);
}
