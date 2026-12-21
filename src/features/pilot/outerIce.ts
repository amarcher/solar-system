// Galileo PIA01059 and PIA03455 inspire these synthetic landforms.
// All samples live in the moon frame, including across tile and LOD seams.
// Height here perturbs lighting only. Large landforms live in relief.ts.
export const outerRelief = `
 vec3 surfaceDir=normalize(patchPoint);
 vec3 bed=surfaceDir*1900.;
 float samplingWidth=length(fwidth(bed));
 float visibleFines=1.-smoothstep(.014,.066,samplingWidth);
 float visibleBlocks=1.-smoothstep(.055,.24,samplingWidth);
 float weather=crystals(bed*.41);
 float cut=crystals(bed*1.84+weather*.44);
 float chips=crystals(bed*7.6+cut*.57)*visibleBlocks;
 float dust=crystals(bed*24.+chips*.41)*visibleFines;
 float iceHeight;
 vec3 iceColor;
 #ifdef GROOVED_ICE
   // The same across-fault direction as 0.68*x+y-0.31*z in the
   // landing basis. Warp bundles together, then break individual ribs.
   float crossFault=dot(bed,vec3(-.358,-.656,1.));
   float shear=crystals(bed*.77+vec3(weather,0.,-.23));
   float breakage=smoothstep(-.09,.16,shear+.19*cut);
   float striation=crossFault*5.2+3.1*weather+.91*cut+.33*chips+1.8*breakage;
   float ridge=1.-abs(sin(striation*.5+.24*sin(striation)));
   float fractures=abs(sin(striation*1.78+2.5*cut+weather));
   float joint=(1.-smoothstep(.02,.32,fractures))*visibleBlocks;
   float slabs=smoothstep(-.32,.28,cut+.83*weather+chips*.43);
   float flank=(ridge-.36)*(.09+.98*slabs*breakage)*(1.-smoothstep(.22,.66,samplingWidth));
   iceHeight=.095*flank+.038*cut+.016*chips+.003*dust-.006*joint;
   iceColor=mix(vec3(.59,.52,.49),vec3(1.26,1.38,1.47),
     smoothstep(-.42,.41,flank+.36*cut+.29*chips+.21*weather+.21*shear));
   iceColor*=1.-.36*joint*slabs;
   roughnessFactor=.82-.18*slabs;
 #else
   // Bright residual knobs occur in groups above dark low ground.
   float debris=crystals(bed*3.95+vec3(cut,-cut,weather)*.6)*visibleBlocks;
   float knobField=smoothstep(-.28,.31,weather+cut*.41);
   float spine=clamp((debris+.42*cut+.29*chips+.16*dust)*1.75,0.,1.);
   float knobs=spine*spine*knobField;
   iceHeight=.049*knobs+.036*cut+.016*debris+.012*chips+.004*dust;
   iceColor=mix(vec3(.69,.63,.58),vec3(1.32,1.22,1.08),smoothstep(-.34,.44,cut+weather));
   iceColor=mix(iceColor,vec3(2.3,2.49,2.61),smoothstep(.01,.85,knobs));
   roughnessFactor=.91-.32*knobs;
 #endif
 iceColor*=1.+.57*chips+.74*dust;
 // Convert the height gradient to view space before direct lighting.
 vec3 sx=-dFdx(vViewPosition)*1900./length(patchPoint);
 vec3 sy=-dFdy(vViewPosition)*1900./length(patchPoint);
 vec3 tx=cross(sy,normal),ty=cross(normal,sx);
 float determinantIce=dot(tx,sx);
 vec3 slopeIce=(tx*dFdx(iceHeight)+ty*dFdy(iceHeight))*sign(determinantIce)/max(abs(determinantIce),1.e-10);
 float visibleSlope=smoothstep(.04,.4,abs(dot(normal,normalize(vViewPosition))));
 normal=normalize(normal-visibleSlope*slopeIce/(1.+length(slopeIce)*.92));
`;

export const outerLight = `
 float recess=clamp(.96+iceHeight*1.8,.52,1.);
 vec3 exposure=vec3(.91,.95,1.)*(.169+.42*max(0.,dot(nWorld,incoming)));
 reflectedLight.indirectDiffuse+=diffuseColor.rgb*exposure;
 reflectedLight.indirectDiffuse*=iceColor*recess;
 reflectedLight.directDiffuse*=iceColor;
`;
