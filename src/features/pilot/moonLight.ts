export const moonLight = `
vec3 moonLight(vec3 n,vec3 sun,vec3 offset,vec2 radii,vec3 albedo){
   float dist=length(offset+n-sun*dot(n,sun));
   float direct=smoothstep(radii.x,radii.y,dist);
   float rim=smoothstep(radii.x-1.7,radii.x+.18,dist);
   vec3 copper=mix(vec3(.21,.027,.008),vec3(.66,.17,.035),rim*rim);

   // Exposure follows the brightest part of the disk. Refraction is
   // faint beside direct light, then becomes visible near totality.
   float bright=smoothstep(radii.x,radii.y,length(offset)+1.);
   float exposure=1./(.035+.965*bright);
   vec3 light=exposure*(vec3(direct)+.035*copper*(1.-direct));
   vec3 surface=albedo*(.17+1.44*pow(max(0.,dot(n,sun)),.52))*light;
   surface/=1.+.68*surface;
   return surface;
}`;
