// A short worked khal margin at the canal haat. Metres, not UV or camera distance:
// the exposure is reconstructed from the actual rendered ground triangles.
import {WATER_Y} from './world-network.mjs';
export const REACH=Object.freeze({x:6862,z:1972.432,grade:.076,full:29,fade:49,half:10,outer:15});
const F=n=>Number(n).toFixed(3);
const {x,z,grade,full,fade,half,outer}=REACH;
// Re-use the existing filtered soil atlas. The shader adds no geometry, textures,
// lights or draw passes. The wet/dry boundary varies in height rather than
// drawing a stripe parallel to the water. Only exposed low banks receive silt.
export const haatBankColor=`
 float film=0.;
 vec2 khal=q-vec2(${F(x)},${F(z)});
 float crossBank=abs(khal.y-khal.x*${F(grade)});
 float shoreMask=(1.-smoothstep(${F(full)},${F(fade)},abs(khal.x)))*
                 (1.-smoothstep(${F(half)},${F(outer)},crossBank));
 float hBank=vTerrainY-${F(WATER_Y)};
 if(shoreMask>0. && hBank<1.40){
   float mottled=(md.r-.5)*.88+(lg.r-.5)*1.38+(sm.g-.5)*.20;
   float toe=hBank-mottled*.34;
   float dryMix=smoothstep(.08,.71,toe);
   float grassLine=.81+.31*sin(khal.x*.23+lg.r*3.)+.29*sin(khal.x*.74+md.r*3.4)+mottled*.68;
   float exposed=shoreMask*(1.-smoothstep(grassLine-.2,grassLine+.25,hBank));
   float wetFilm=1.-smoothstep(.02,.38,toe);
   // Fine silt deposited in runnels, not a painted uniform brown strip.
   float streak=sin((khal.y-khal.x*${F(grade)})*9.+md.r*9.+lg.r*8.);
   float resolved=1.-smoothstep(.065,.25,aa);
   float rib=max(streak,0.)*resolved*.15*smoothstep(.1,.53,toe);
   vec3 clay=mix(vec3(.062,.054,.038),vec3(.230,.159,.088),dryMix);
   clay*=clamp(.96+v*.88+mottled*.46+rib+.18*sm.b,.51,1.48);
   vec3 stubble=vec3(.195,.187,.076)*(1.+v*.71);
   float fibres=smoothstep(.49,.70,md.g*.58+sm.g*.42+.12*lg.r);
   clay=mix(clay,stubble,.55*dryMix*fibres);
   diffuseColor.rgb=mix(diffuseColor.rgb,clay,exposed);
   film=exposed*wetFilm;
 }`;
// Damp lower silt has a wider soft highlight than dry soil but is not a mirror.
export const haatBankRoughness='roughnessFactor=mix(roughnessFactor,.53,film);';
