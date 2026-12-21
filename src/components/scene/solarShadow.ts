// Receiver and blocker must use the same frame as the light direction.
export const solarShadow = `
 float solarVisibility(vec4 blocker, vec3 localPoint, vec3 solarDirection) {
   vec3 delta=blocker.xyz-localPoint;
   float depth=dot(delta,solarDirection);
   if(depth<=0. || blocker.w<=0.) return 1.;
   float distanceToAxis=length(delta-depth*solarDirection);
   float soft=min(blocker.w*.55,depth*.009+blocker.w*.035);
   return smoothstep(blocker.w-soft,blocker.w+soft,distanceToAxis);
 }
`;
