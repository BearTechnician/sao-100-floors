// ai_assisted: true · human_reviewed: false
// One bedding field for the gorge, displaced terrain and hand-placed cliff
// pieces. Project through world space so that rotated pieces share strata.
export const rockSurface = /* glsl */`
void weatherRock(vec3 p, vec3 n, float range, float rain,
                 inout vec3 colour, inout float roughness) {
  float detail = 1.-smoothstep(38.,170.,range);
  if (detail<=0.) return;
  vec2 w = p.xz;
  float run = dot(w, vec2(.78,.61));
  float fold = sin(dot(w,vec2(.21,-.09))) + .38*sin(.48*run+.13*p.y);
  float bed = p.y * 1.16 + fold * .58 + .25*sin(.72*run+.53*p.y);
  float edge = abs(fract(bed)-.5);
  float cleft = (1.-smoothstep(.012,.089,edge))*(1.-smoothstep(18.,68.,range));
  float oxide = smoothstep(.48,.87, sin(1.87*bed+.41*fold)*.5+.5);
  float seam = sin(dot(w,vec2(.94,-1.19))+.21*fold+.03*p.y);
  float streak = smoothstep(.63,.95,seam+.16*sin(3.7*run+.09*p.y));
  float wall = 1.-smoothstep(.48,.94,abs(n.y));
  float film = rain*wall*(.13+.78*streak);
  vec3 tint = mix(vec3(.94,.986,1.04),vec3(1.096,1.012,.915),oxide);
  tint *= 1. - wall*(cleft*.23+streak*.12) - film*.23;
  colour *= mix(vec3(1.),tint,detail);
  roughness = mix(roughness,.37,detail*film);
}
`;
