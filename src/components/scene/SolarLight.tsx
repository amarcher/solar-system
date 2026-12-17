export const vertex = `
  varying vec2 tex;
  void main(){
    tex = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`;
export const beams = `
  varying vec2 tex;
  uniform float elapsed;
  uniform float opacity;
  void main() {
    float u = tex.x;
    float v = tex.y * 7.;
    float edge = abs(fract(v)-.5);
    float stripe = 1.-smoothstep(0., max(.018, fwidth(v)),edge);
    float pulse = fract(u*1.6 + elapsed*.48 + .13*sin(floor(v)*7.));
    float wave = exp(-8.*pulse)*smoothstep(0.,.028,pulse);
    float fade = smoothstep(.2,.72,u)*(1.-smoothstep(.93,1.,u))*sin(tex.y*3.14159);
    gl_FragColor = vec4(1.,.76,.38,opacity*fade*(.095+stripe*(.13+wave)+.4*wave*exp(-edge*13.)));
  }`;
export const glow = `
  varying vec2 tex;
  void main(){
    float d = max(0.,length(tex-.5)*6.-1.);
    gl_FragColor=vec4(1.,.55,.1,(.72*exp(-d*10.)+.36*exp(-d*3.))*(1.-smoothstep(1.,2.,d)));
  }`;
