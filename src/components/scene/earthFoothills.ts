// Angular scenery anchored to the compass. Regional colour is a palette,
// never a land-cover survey. All horizontal lattices wrap at south.
export const foothills = `
  // One row of irregular tapered crowns. Each tree occupies a stable
  // angular cell. Fade needles before they become smaller than a pixel.
  vec4 treeline(float turns,float h,float base,float count,float size,
                float seed,float pixel,float side,vec3 tint){
    float x=turns*count+.45*sin(turns*6.2831853*17.+seed);
    float variation=hash(vec2(mod(floor(x),count),seed+14.));
    float id=mod(floor(x),count);
    float r=hash(vec2(id,seed));
    float k=hash(vec2(seed,id+3.));
    float y=(h-base)/size;
    float t=(.04+.89*r+.46*variation)-y;
    float dx=fract(x)-.5+(k-.5)*.4+.034*sin(6.*y+id);
    float fine=1.-smoothstep(.014,.067,pixel/size);
    float twig=noise(vec2(id*11.+fract(x)*11.,y*48.+seed));
    float branch=sin(y*(63.+25.*k)+r*18.+abs(dx)*8.+twig*3.);
    float halfWidth=min(t,1.05)*(.32+.16*k+fine*(.14*branch+.62*(twig-.5)));
    float dist=min(t,halfWidth-abs(dx));
    float edge=max(.004,pixel/size);
    float alpha=smoothstep(-edge,edge,dist)*smoothstep(-.72,.15,y);
    alpha*=1.-smoothstep(.35,.50,abs(fract(x)-.5));
    float lit=clamp(.46+side*dx*1.8+.34*(k-.5)+.48*(twig-.5)*fine+.16*branch*fine,0.,1.);
    vec3 color=tint*(.25+.42*r+lit*lit*1.65);
    color*=mix(.55,1.,smoothstep(-.42,.35,y));
    return vec4(color,alpha);
  }

  vec3 foothills(vec3 ground,vec3 shade,vec3 region,vec3 veil,vec2 terrain,
                 float turns,float h,float nearLine,float aa,float pixel,
                 float side,float glow,float coverage){
    float green=smoothstep(.005,.084,region.g-region.r);
    float dry=smoothstep(.028,.1,region.r-region.g);
    float snow=smoothstep(.56,.83,min(region.r,min(region.g,region.b)));
    float distanceDown=nearLine-h;
    float fine=1.-smoothstep(.001,.005,pixel);
    vec2 p=vec2(turns*512.,h*96.);
    float sweep=noise(terrain*1.3+12.);
    float ravine=crestNoise(vec2(p.x+p.y*.51,p.y*.36));
    float boulder=crestNoise(vec2(p.x*2.+ravine*.65,p.y*1.3));
    float grain=crestNoise(vec2(p.x*8.+boulder,p.y*7.));
    float stray=crestNoise(vec2(p.x*16.+grain,p.y*15.));
    float flecks=(grain-.5)*fine+(stray-.5)*fine*fine*.36;
    // Break up the old vertical wash with patches that run across the slope.
    float cluster=.57*ravine+.43*boulder;
    vec3 sunTint=mix(vec3(1.),vec3(1.48,.82,.48),glow);
    vec3 soil=shade*mix(vec3(1.),vec3(1.38,.85,.57),dry*day);
    float ledge=(h+.12*sweep+.005*ravine+.002*boulder)*57.;
    float strata=sin(ledge)+.44*sin(ledge*2.7+3.);
    float ridges=(.36*strata+.45*(boulder-.5)+.31*flecks)*fine;
    soil*=max(.25,1.+day*(.36*(cluster-.5)+(.52*dry+.16*snow)*ridges));
    // A low, broken lip and sheltered face along each dry terrace.
    float seam=fract(ledge*.21+.18*cluster);
    float shelf=smoothstep(.03,.1,seam)*(1.-smoothstep(.1,.39,seam));
    float edge=smoothstep(.68,.92,seam)*(1.-smoothstep(.92,.99,seam));
    soil*=sunTint*(1.+dry*day*fine*(.22*edge-.36*shelf));
    vec3 cover=soil;
    if(green>.001){
      vec3 pine=mix(shade,vec3(.036,.089,.047),.68*day)*sunTint;
      float glade=smoothstep(.34,.84,cluster+.26*(sweep-.5));
      cover=mix(soil,pine*(.5+.74*glade+.37*flecks),green*.88);
    }
    float fog=.18*exp(-max(distanceDown,0.)*17.);
    vec3 slope=mix(max(vec3(0.),cover),veil,fog);
    float fade=smoothstep(-aa,aa,distanceDown);
    vec3 scene=mix(ground,slope,coverage*fade);
    if(green>.001 && h<nearLine+.08 && h>-.54){
      // Successive spurs cross at different bearings. The gap between
      // rows shows a progressively cooler, more distant canopy.
      for(int i=0;i<4;i++){
        float layer=float(i);
        float bend=noise(terrain*(.85+layer*.1)+layer*8.);
        float base=mix(nearLine,-.15,smoothstep(0.,2.,layer))-.012-.094*layer+(.073+layer*.024)*(bend-.5);
        float size=.017+.020*layer*layer;
        float count=i==0?925.:(i==1?565.:(i==2?297.:145.));
        vec3 needles=mix(shade,vec3(.027,.070,.048),.76*day)*sunTint;
        needles*=.96+.64*sweep-.19*layer;
        vec4 tree=treeline(turns+layer*.171,h,base,count,size,layer+4.,pixel,side,needles);
        float mist=.105*exp(-layer*1.3);
        vec3 wood=mix(tree.rgb,veil,mist);
        float clearing=smoothstep(.22,.49,bend+.18*sweep);
        float thicket=crestNoise(vec2(p.x,layer+8.));
        clearing*=smoothstep(.13,.53,thicket+.15*layer);
        float density=green*coverage*clearing*(1.-smoothstep(.40,.54,-h));
        density*=1.-smoothstep(.02,.08,h-nearLine);
        float undergrowth=smoothstep(.03,.32,(base-h)/size+.24*flecks);
        vec3 shadow=mix(needles*(.32+.55*cluster),veil,mist);
        scene=mix(scene,shadow,density*undergrowth*.64);
        scene=mix(scene,wood,tree.a*density);
      }
    }
    return scene;
  }
`;
