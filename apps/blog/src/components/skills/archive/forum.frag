uniform sampler2D room, air, actor, brass, chips;
uniform vec2 size;
uniform bool tall;
varying vec2 vUv;

// The actor camera has a 660 x 620 gate, with a shorter lens in portrait.
// Both cameras see the last sliver of the garment reflected in the desk.
vec3 figure(vec2 uv, vec3 scene) {
  vec2 gate = tall ? vec2(1.1,.62)*38./46. : vec2(.4125,.62);
  vec2 p = vec2(.5,1.) + (uv-vec2(.5,tall ? .88 : .96))/gate;
  if(any(lessThan(p,vec2(0.))) || any(greaterThan(p,vec2(1.)))) return scene;
  vec4 marble = texture2D(actor,p);
  marble.a *= smoothstep(0.,.02,p.y);
  if(tall) {
    // Keep the brass rim in front of the cape, and let firelight through.
    float radius = length((p-vec2(.084,.235))/vec2(.09,.12));
    marble.a *= texture2D(brass,p).a*smoothstep(.45,1.,radius);
  }
  // Like the temple, split the channels on the casting, leaving the
  // background unsplit. The sky and the clouds are sampled only once.
  vec2 dx = vec2(1./(size.x*gate.x),0.);
  marble.r = texture2D(actor,p+dx).r;
  marble.b = texture2D(actor,p-dx).b;
  return mix(scene,marble.rgb,marble.a);
}

void main(){
  vec3 scene = texture2D(room,vUv).rgb;
  vec2 sky = vec2(vUv.x,1.-(1.-vUv.y)/.56);
  if(sky.y>=0.) {
    vec4 mist = texture2D(air,sky);
    scene += mist.a * mist.rgb * (1.-scene);
  }
  float pigment = texture2D(chips,gl_FragCoord.xy/48.).r;
  vec3 light = figure(vUv,scene)*mix(1.,pigment/.857,.46);
  gl_FragColor = vec4(dither(light),1.);
}
