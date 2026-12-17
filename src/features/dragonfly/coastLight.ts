// A perspective camera over the polar map. Radar hue separates the broad
// shorelines. Relief, small coves, glint, cloud shadows and haze are art.
const pitch = 1.24;
const fov = 1.28;

// Invert the same perspective as the shader for drag and pinch. Cap at
// the haze band so touching sky cannot fling the plate past the pole.
export function projectedOffset(x: number, y: number, height: number, tilt: number) {
  const angle = pitch * tilt;
  const c = Math.cos(angle);
  const depth = Math.max(.21, c + fov * (y / height) * Math.sin(angle));
  return {x: x * c / depth, y: y / depth};
}

const fragment = `#version 300 es
precision highp float;
uniform sampler2D radar;
uniform vec2 size;
uniform vec2 center;
uniform float width;
uniform float tilt;
uniform float time;
out vec4 color;
float hash(vec2 p){
  vec3 s=fract(p.xyx*vec3(.1031,.1030,.0973));
  s+=dot(s,s.yzx+33.33);
  return fract((s.x+s.y)*s.z);
}
float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  float sum=0.,a=.5;
  for(int i=0;i<5;i++){
    sum+=a*noise(p);
    p=mat2(1.62,-1.29,1.29,1.62)*p+3.2;
    a*=.52;
  }
  return sum;
}
vec3 plate(vec2 p,float lod){
  return textureLod(radar,p/vec2(2746.,2687.),lod).rgb;
}
float rock(vec2 p){
  vec3 a=plate(p,1.75);
  vec3 b=plate(p,.9);
  vec3 c=mix(a,b,.42);
  return smoothstep(.04,.34,c.r-c.b+.12*c.r);
}
void main(){
  vec2 screen=gl_FragCoord.xy/size-.5;
  vec2 uv=screen*vec2(size.x/size.y,1.);
  vec2 origin=center*vec2(2746.,2687.);
  float pitch=${pitch}*tilt;
  float h=cos(pitch)-${fov}*uv.y*sin(pitch);
  float distanceScale=cos(pitch)/max(.035,h);
  vec2 p=origin+vec2(uv.x,-uv.y/cos(pitch))*distanceScale*size.y/width*2746.;
  vec2 sunPos=vec2(.075,.305);
  vec2 dir=uv-sunPos;
  float glow=length(dir);
  float skyH=uv.y-.26;
  float mist=fbm(vec2(uv.x*4.,skyH*26.)+vec2(.012*time,0.));
  vec3 haze=mix(vec3(.67,.407,.18),vec3(1.,.79,.475),exp(-2.8*glow));
  vec3 sky=haze*(1.-1.25*max(0.,skyH))*(.87+.24*mist);
  sky+=vec3(1.,.78,.44)*(.38*exp(-10.*glow)+.36*exp(-1400.*glow*glow));
  vec3 light=sky;
  if(h>.035){
    float lod=clamp(log2(distanceScale*2746./width),0.,5.);
    vec3 raw=plate(p,lod);
    // Outside the rectangular scan, preserve the black letterbox of
    // the original flat view during the transition.
    vec2 fraction=p/vec2(2746.,2687.);
    bool outside=any(lessThan(fraction,vec2(0.))) || any(greaterThan(fraction,vec2(1.)));
    float clouds=fbm(p*vec2(.017,.032)+time*vec2(.021,.004));
    float grit=fbm(p*.85);
    vec2 warped=p+vec2(grit-.5,noise(p*.45)-.5)*1.6;
    float cover=rock(warped);
    float ridge=fbm(p*.16+grit*.45);
    float slope=rock(warped+vec2(.4,1.))-rock(warped-vec2(.4,1.));
    float litFace=fbm((p+vec2(.22,-.55))*.16+grit*.45)-ridge;
    float sunlit=clamp(.62+.6*(ridge-.5)+.5*slope+.18*(grit-.5)+1.45*litFace,.08,1.);
    vec3 land=mix(vec3(.12,.068,.041),vec3(.67,.438,.23),sunlit);
    land*=.63+.65*clouds;
    vec2 wave=p*vec2(.35,1.8);
    float ripples=fbm(wave+vec2(0.,.15*time))-.5;
    float beam=uv.x-sunPos.x+.042*ripples+.018*(clouds-.5);
    float shine=exp(-abs(beam)*23.)*exp(-abs(skyH)*4.7);
    vec3 sea=vec3(.052,.044,.04)+vec3(.14,.092,.04)*(clouds+.2*ripples);
    sea+=vec3(1.,.80,.5)*shine*(1.1+1.5*ripples);
    float mask=smoothstep(.32,.68,cover);
    vec3 ground=mix(sea,land,mask);
    ground+=vec3(.16,.115,.065)*smoothstep(.6,.85,clouds);
    float opacity=exp(-.32*distanceScale*length(vec3(uv,1.)));
    opacity*=smoothstep(.04,.32,h);
    // White gaps contain no radar coverage. Leave them in atmospheric haze.
    opacity*=1.-smoothstep(.80,.96,min(raw.r,min(raw.g,raw.b)));
    opacity*=1.-smoothstep(.438,.497,length(p/vec2(2746.,2687.)-.5));
    light=mix(sky,ground,opacity);
    light=mix(outside?vec3(0.):raw,light,smoothstep(.0,.72,tilt));
  }
  light+=(hash(gl_FragCoord.xy)-.5)*.016*tilt;
  color=vec4(light,1.);
}`;

export function coastLight(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
  if (!gl) throw Error('WebGL unavailable');
  const program = gl.createProgram()!;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, `#version 300 es
      void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) || 'Coast shader');
  gl.useProgram(program);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (gl.getError() !== gl.NO_ERROR) throw Error('Radar texture unavailable');
  const uniform = (name:string) => gl.getUniformLocation(program,name);
  const size=uniform('size'), center=uniform('center'), width=uniform('width'), tilt=uniform('tilt'), time=uniform('time');
  return {
    draw(x:number,y:number,w:number,angle:number,t:number) {
      const scale = Math.min(devicePixelRatio,1.5,1500/Math.max(canvas.clientWidth,canvas.clientHeight));
      const cw=Math.round(canvas.clientWidth*scale), ch=Math.round(canvas.clientHeight*scale);
      if (!cw || !ch) return;
      if(canvas.width!==cw || canvas.height!==ch) {
        canvas.width=cw;
        canvas.height=ch;
        gl.viewport(0,0,cw,ch);
      }
      gl.uniform2f(size,cw,ch);
      gl.uniform2f(center,x,y);
      gl.uniform1f(width,w*scale);
      gl.uniform1f(tilt,angle);
      gl.uniform1f(time,t);
      gl.drawArrays(gl.TRIANGLES,0,3);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteTexture(texture);
    },
  };
}
