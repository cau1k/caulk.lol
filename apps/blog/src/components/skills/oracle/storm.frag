uniform sampler2D temple, sky, noiseMap;
uniform vec2 size, origin, focus;
uniform float time, age, flare, power, seal;
varying vec2 vUv;

float noiseAt(vec2 p) { return texture2D(noiseMap,p).r; }
float bell(float x,float center,float width){float d=(x-center)/width;return exp(-d*d);}
vec3 templeAt(vec2 p){return linearToOutputTexel(texture2D(temple,clamp(p,0.,1.))).rgb;}

void main(){
  float aspect=size.x/size.y;
  vec2 uv=vUv, px=1./size;
  vec2 metric=vec2(aspect,1.);
  vec2 d=(uv-origin)*metric;
  float dist=length(d);
  float ring=bell(dist,age*1.16,.048)*exp(-age*2.4)*power;
  float local=exp(-dist*3.5);
  float lane=floor(uv.y*87.);
  float kick=sin(lane*2.11+floor(time*19.))*flare;
  vec2 ripple=d/max(dist,.001)/metric*ring*.024;
  vec2 broad=vec2(noiseAt(uv*.6+vec2(time*.017,-time*.012)),
                  noiseAt(uv*.75+vec2(-time*.011,0.)));
  vec2 bend=uv+ripple+vec2((broad.x-.46)*.004+kick*.011*(.25+local),0.);
  float split=(1.+12.*flare*local+6.*ring)*px.x;
  vec2 portal=mix(focus,vec2(.5,.5),smoothstep(.05,.89,seal));
  vec2 sealPoint=(uv-portal)*metric;
  float radius=.026+.71*seal*seal;
  float reach=length(sealPoint);
  bend+=sealPoint/metric*(.085*seal*exp(-reach/max(.01,radius)))*sin(22.*reach-4.*seal);
  vec4 actor=texture2D(temple,bend);
  vec3 surface=vec3(templeAt(bend+vec2(split,0.)).r,linearToOutputTexel(actor).g,templeAt(bend-vec2(split,0.)).b);
  // The horizon drifts and refracts separately from the foreground masonry.
  vec2 skyUv=(bend-.5)*min(vec2(1.),vec2(aspect/1.5,1.5/aspect))*.92+.5;
  skyUv+=(broad-.47)*.065+vec2(sin(time*.065)*.018,cos(time*.047)*.012);
  vec3 horizon=texture2D(sky,skyUv).rgb*vec3(.75,.74,.84);
  vec2 p=vec2(uv.x*aspect,uv.y);
  float warp=noiseAt(p*vec2(.43,1.05)+vec2(time*.022,0.));
  vec2 wind=vec2(-time*.022,time*.009);
  vec2 bankUv=p*vec2(.55,1.1)+wind+vec2(warp*.28,warp*.11);
  float back=noiseAt(bankUv);
  float crest=.47+.14*sin(p.x*3.7+time*.15)+.33*(back-.45);
  float bank=clamp((back-.20)*2.35,0.,.93)*bell(uv.y,crest,.27);
  float shade=clamp((back-noiseAt(bankUv+vec2(.013,.027)))*5.+.46,0.,1.);
  vec3 mist=mix(vec3(.115,.12,.23),vec3(.45,.43,.56),shade);
  horizon=mix(horizon,mist,bank*.95);
  // Ragged, backlit anvils sweep above the horizon. Break the edges into visible
  // steps like a console cloud texture, with an illuminated underside on a strike.
  vec2 towerUv=p*vec2(.68,.95)+vec2(-time*.019,time*.006)+broad*.32;
  float tower=noiseAt(towerUv);
  float bankEdge=.96-.35*abs(uv.x*2.-1.)-(tower-.42)*1.38;
  float roof=smoothstep(bankEdge-.038,bankEdge+.045,uv.y);
  float shelf=bell(uv.y,bankEdge+.018,.063);
  float carving=floor(clamp((tower-noiseAt(towerUv+vec2(-.021,.035)))*4.5+.49,0.,1.)*9.)/9.;
  vec3 anvil=mix(vec3(.10,.085,.17),vec3(.31,.27,.41),carving)+shelf*vec3(.09,.075,.13);
  anvil+=flare*local*(.15+.7*shelf)*vec3(.75,.70,.96);
  horizon=mix(horizon,anvil,roof*.86);
  vec3 scene=mix(horizon,surface,actor.a);
  // Low mist crosses the plinth. Taller banks curl around the silhouette from both sides.
  float side=abs(uv.x*2.-1.);
  vec2 veilUv=p*vec2(.72,1.65)+vec2(time*.034,-time*.012)+vec2(warp*.23,back*.17);
  float veil=noiseAt(veilUv);
  float top=.22+side*.22+.13*sin(p.x*3.4-time*.21)+.56*(veil-.46);
  float density=smoothstep(.24,.66,veil)*(bell(uv.y,top,.135)*.90+bell(uv.y,.12,.21)*.36);
  float curl=noiseAt(veilUv*1.97-vec2(time*.021,0.)+warp);
  density=clamp(density*(.76+curl*.76)+side*side*.32*bell(uv.y,.40+.13*(curl-.45),.28),0.,.88);
  float rim=clamp(.48+(veil-noiseAt(veilUv+vec2(.02,.035)))*6.,0.,1.);
  vec3 fog=mix(vec3(.16,.18,.30),vec3(.53,.53,.65),rim);
  float flicker=flare*(.16+local*.84);
  fog+=vec3(.48,.44,.60)*flicker;
  scene=mix(scene,fog,clamp(floor(density*25.+.5)/25.,0.,.88));
  scene+=vec3(.46,.47,.62)*flicker*(.24+bank*.60+density*.42);
  scene+=vec3(.24,.48,.51)*ring*(.22+veil);
  // A struck relic turns into a bronze armillary seal. The engraved rings pass the
  // camera at different radii; their centre stays on the selected relic until the push-in.
  if(seal>.002){
    vec2 q=sealPoint/max(radius,.001);
    float r=length(q);
    float angle=atan(q.y,q.x)+seal*1.4;
    float unit=max(.007,1.15/(size.y*radius));
    float ringA=min(abs(r-.94),min(abs(r-.79),abs(r-.70)));
    float ringB=min(abs(r-.52),min(abs(r-.29),abs(r-.21)));
    float radial=abs(sin(angle*28.))*r*.052+max(.80-r,0.)+max(r-.93,0.);
    float compass=abs(sin((angle-seal*2.)*4.))*r*.19+max(.32-r,0.)+max(r-.69,0.);
    float diamond=abs(abs(q.x*cos(seal)+q.y*sin(seal))+abs(q.y*cos(seal)-q.x*sin(seal))-.69);
    float lines=min(min(ringA,ringB),min(radial,min(compass,diamond)));
    float etch=1.-smoothstep(unit,unit*2.7,lines);
    float glow=exp(-lines*38.)*.45;
    float appear=smoothstep(.002,.12,seal);
    scene*=1.-.46*appear*(1.-smoothstep(.91,1.04,r));
    scene+=appear*(etch*mix(vec3(.91,.74,.40),vec3(.52,1.,.91),clamp(1.-ringB*9.,0.,1.))+glow*vec3(.29,.70,.65));
  }
  // Quantize only the atmospheric light, with a small ordered screen-door grain.
  float grain=fract(dot(mod(gl_FragCoord.xy,4.),vec2(.5,.28125)));
  gl_FragColor=vec4(floor(clamp(scene,0.,1.)*74.+grain)/74.,1.);
}
