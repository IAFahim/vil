// The Canal Haat paths already have measured dirt-strip geometry. Shade only
// their surface; collision and the independently authored masonry ramp stay.
export function applyHaatPath(material,soil){
 if(!soil)throw new TypeError('Haat path needs the existing ground atlas');
 material.customProgramCacheKey=()=> 'vil-haat-trampled-earth-v1';
 material.onBeforeCompile=shader=>{
  shader.uniforms.vilSoil={value:soil};
  shader.vertexShader='varying vec2 vHaat; varying float vTrack;\n'+
   shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvHaat=(modelMatrix*vec4(transformed,1.)).xz; vTrack=uv.x;');
  shader.fragmentShader='uniform sampler2D vilSoil; varying vec2 vHaat; varying float vTrack;\n'+
   shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 u=vHaat;
    vec3 fineSoil=texture2D(vilSoil,u*1.23).rgb;
    vec2 skew=mat2(.859,.513,-.513,.859)*u;
    vec3 bound=texture2D(vilSoil,skew*.244).rgb;
    vec3 reach=texture2D(vilSoil,skew*.067).rgb;
    float across=abs(vTrack*2.0-1.0);
    float edge=smoothstep(.51,.985,across+(bound.r-.52)*.27);
    float wear=(1.0-smoothstep(.12,.73,across))*smoothstep(.31,.69,bound.g*.6+reach.r*.4);
    float damp=smoothstep(.37,.70,reach.r*.53+bound.r*.47)*(.36+.33*edge);
    float grit=(fineSoil.g-.5)*.38+(bound.r-.5)*.24+fineSoil.b*.13;
    vec3 worked=diffuseColor.rgb*(.93+grit)+vec3(.068,.048,.036)*wear;
    vec3 shoulder=diffuseColor.rgb*vec3(.75,1.04,.65)*(1.03+grit*.92);
    diffuseColor.rgb=mix(worked,shoulder,edge*.72);
    diffuseColor.rgb*=1.0-damp*.37;
    // Break only the outside millimetres of the outline. The centre never discards.
    if (across>.875 && across+(fineSoil.r-.43)*.18+(bound.g-.5)*.10>1.01) discard;
   `);
 };
 const inner=material.roughness;
 material.roughness=Math.max(inner,.96);
 return material;
}
