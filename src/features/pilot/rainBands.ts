// Illustrated, world-space rain shafts. Project the inclined drop paths
// back to their impact coordinates. Two crossing families of soft bands
// avoid a vanishing layer when the observer turns parallel to one family.
export const rainBands = `
const vec2 dropLean=vec2(.11,-.26);
vec2 rainCurtain(vec2 eye,vec2 dir,float y,float dy,float reach,float blur,float seed){
 float incidence=abs(dir.y);
 if(incidence<.18)return vec2(0.);
 float stepSize=134.;
 float plane=floor(eye.y/stepSize)+step(0.,dir.y);
 float travel=(plane*stepSize-eye.y)/dir.y;
 vec2 depth=vec2(0.);
 for(int i=0;i<3;i++){
   if(travel>min(378.,reach+20.))break;
   // Fade near the eye and across intersections with a solid surface.
   float weight=smoothstep(16.,82.,travel)*(1.-smoothstep(156.,378.,travel))
               *smoothstep(-20.,22.,reach-travel);
   float height=y+dy*travel;
   float crossTrack=eye.x+dir.x*travel;
   float bank=seed+plane*7.79;
   float fall=height+seconds*1.6;
   float fold=noise(vec2(crossTrack*.026,bank+fall*.012));
   float x=crossTrack+8.*fold;
   float body=noise(vec2(x*.014,bank));
   float fringe=noise(vec2(x*.055,bank+fall*.006));
   float fine=0.;
   if(blur<.1){
     fine=(noise(vec2(x*.27,bank+fall*.019))-.5)*.18
         +(noise(vec2(x*.74,bank+fall*.026))-.5)*.085;
   }
   float density=body+.37*(fringe-.5)+fine+.16*(fold-.5);
   float veil=smoothstep(.29,.88,density);
   float top=51.+32.*body+36.*fold;
   float cloud=smoothstep(top-33.,top+4.,height);
   weight*=1.-smoothstep(top+4.,top+56.,height);
   depth+=weight*vec2(veil*(.24+.76*smoothstep(-3.,26.,height)),cloud*(.4+.6*body));
   plane+=sign(dir.y);
   travel+=stepSize/incidence;
 }
 return depth*smoothstep(.18,.62,incidence);
}
vec3 rainBands(vec3 color,vec3 origin,vec3 ray,float reach,float blur){
 if(rain<=0. || reach<8. || !photographic)return color;
 vec2 p=origin.xz-dropLean*origin.y+seconds*vec2(.38,-.925);
 vec2 d=ray.xz-dropLean*ray.y;
 vec2 layers=rainCurtain(p+vec2(17.,-72.),d,origin.y,ray.y,reach,blur,7.2)
            +rainCurtain(p.yx+vec2(0.,53.),d.yx,origin.y,ray.y,reach,blur,43.1);
 float beam=pow(max(0.,dot(ray,sun)),12.);
 float light=beam*exp(-layers.y*2.);
 vec3 shaft=vec3(.275,.18,.125)+vec3(.57,.435,.28)*light;
 float amount=rain*(1.-.60*blur);
 color=mix(color,shaft,amount*(1.-exp(-.94*layers.x)));
 return mix(color,vec3(.121,.077,.062),amount*(1.-exp(-1.02*layers.y)));
}
`;
