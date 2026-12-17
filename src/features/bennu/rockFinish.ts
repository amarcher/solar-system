import type { MeshStandardMaterial } from 'three';

// Body-fixed grain is a display treatment. The measured surface alone
// determines the silhouette, self-shadowing and locations of boulders.
export function rockFinish(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0], room = false) {
  shader.vertexShader =
    'varying vec3 rockPoint;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n rockPoint=position;');
  shader.fragmentShader =
    `${room ? 'uniform vec3 center; uniform float units;' : ''}
    varying vec3 rockPoint;
    float grain(vec3 p) {
      vec3 q=fract(floor(p)*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z)-.5;
    }
    float dust(vec3 point) {
      vec3 f=fract(point);
      f=f*f*(3.-2.*f);
      vec3 p=floor(point);
      vec3 s=vec3(0.,1.,0.);
      return mix(mix(mix(grain(p),grain(p+s.yxx),f.x),mix(grain(p+s),grain(p+s.yyx),f.x),f.y),
        mix(mix(grain(p+s.xxy),grain(p+s.yxy),f.x),mix(grain(p+s.xyy),grain(p+1.),f.x),f.y),f.z);
    }
  ` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
    ${room ? 'if(distance(rockPoint,center)*units>.62) discard;' : ''}
    #include <color_fragment>
    float footprint=length(fwidth(rockPoint));
    float detail=.27*dust(rockPoint*.35) + .45*dust(rockPoint*1.6)*(1.-smoothstep(.5,1.3,footprint));
    float grit=dust(rockPoint*6.)*(1.-smoothstep(.08,.29,footprint))
        + .55*dust(rockPoint*17.)*(1.-smoothstep(.035,.1,footprint));
    diffuseColor.rgb*=1.+detail+.42*grit;
  `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      // Body-fixed, filtered grain in the tangent plane. Only the measured
      // terrain casts shadows. Keep the same material through the approach.
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 r1=cross(dy,normal),r2=cross(normal,dx);
      float det=dot(dx,r1);
      vec3 gradient=dFdx(grit)*r1+dFdy(grit)*r2;
      normal=normalize(normal-.045*${room ? 'units*' : ''}sign(det)*gradient/max(abs(det),${room ? '1.e-12' : '.00001'}));
    `,
      );
}
