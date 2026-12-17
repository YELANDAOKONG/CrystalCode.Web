uniform float seconds;
uniform float extent;
uniform float eye;
uniform float swell;
uniform float waveTime;
uniform float rain;
varying vec3 point;
varying vec3 surface;

void wave(vec2 dir, float k, float amplitude, vec2 p, inout vec3 slope) {
  float phase = k * dot(dir,p) - sqrt(9.81*k) * (.4 * seconds + .6 * waveTime);
  float a = amplitude * (swell + .14*rain);
  point.xz += .48 * dir * a * cos(phase);
  point.y += a * sin(phase);
  slope.xz -= dir * a * k * cos(phase);
  slope.y -= .48 * a * k * sin(phase);
}

void main() {
  // Logarithmic spacing keeps most vertices close to the viewer.
  float z = .54 * eye * pow(1600. / (.54 * eye),uv.y);
  vec2 p = vec2(position.x * (z * extent * 1.08 + .8),-z);
  point = vec3(p.x,0.,p.y);
  surface = vec3(0.,1.,0.);
  wave(vec2(.28,.96),.72,.049,p,surface);
  wave(vec2(-.8,.6),1.43,.022,p,surface);
  wave(vec2(.6,.8),2.87,.009,p,surface);
  gl_Position = projectionMatrix * viewMatrix * vec4(point,1.);
}
