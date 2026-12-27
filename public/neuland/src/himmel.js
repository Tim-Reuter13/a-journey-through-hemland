// Himmel: Streuung in der Luft gerechnet (Tabelle), räumliche Wolken als fortlaufend neu gerechnetes Himmelsbild,
// Sonne, Mond, Sterne. Liefert auch Lichtfarben und Umgebungslicht. Uhrzeit und Wetter kommen von außen.
import * as THREE from 'three';
import { rausch, NOISE } from '../mensch/haut.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep } = THREE.MathUtils;
const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';

// Von allen benutzt, die Himmelsfarbe in eine Richtung brauchen
export const HIMMEL = `uniform sampler2D tSky,tW0,tW1; uniform vec3 uS,uMo,uSL; uniform float uWm,uNacht;
  vec2 wuv(vec3 d){ vec2 q=d.xz/(1.+max(d.y,0.)); return q*.485+.5; }
  vec3 luft(vec3 d){ float el=asin(clamp(d.y,-1.,1.)), v=.5+.5*sign(el)*sqrt(abs(el)/1.5708); vec2 a=d.xz/max(1e-4,length(d.xz)), b=uS.xz/max(1e-4,length(uS.xz)); float u=sqrt(acos(clamp(dot(a,b),-1.,1.))/3.14159); return texture2D(tSky,vec2(u*.984+.008,v)).rgb; }
  vec4 wolke(vec3 d,float l){ vec2 q=wuv(d); vec4 a=textureLod(tW0,q,l), b=textureLod(tW1,q,l); return mix(a,b,uWm); }
  vec3 nachtluft(vec3 d){ float m=max(dot(d,uMo),0.); return uNacht*(vec3(.0035,.0062,.0125)*(1.2-.5*max(d.y,0.))+vec3(.010,.013,.018)*pow(m,12.)); }
  vec3 himmelF(vec3 d,float l){ vec3 c=luft(vec3(d.x,max(d.y,.003),d.z))+nachtluft(d); if(d.y>-.02){ vec4 w=wolke(d,l+1.6*smoothstep(.22,.02,d.y)); float f=smoothstep(-.01,.05,d.y); c=mix(c,c*w.a+w.rgb,f); } return c; }`;

const LUFT = `const float RE=6360.,RA=6440.; const vec3 bR=vec3(5.8,13.5,33.1)*1e-3; const float bM=5.2e-3; const vec3 bO=vec3(.65,1.881,.085)*1e-3; uniform vec3 uS; uniform float uDunst;
  vec3 dichte(float h){ return vec3(exp(-h/8.),exp(-h/1.25)*uDunst,max(0.,1.-abs(h-25.)/15.)); }
  float kugel(vec3 o,vec3 d,float r){ float b=dot(o,d), c=dot(o,o)-r*r, q=b*b-c; return q<0.?-1.:-b+sqrt(q); }
  float vorn(vec3 o,vec3 d,float r){ float b=dot(o,d), c=dot(o,o)-r*r, q=b*b-c; return q<0.?-1.:-b-sqrt(q); }
  vec3 durch(vec3 o,vec3 d){ float t=kugel(o,d,RA); vec3 s=vec3(0.); for(int i=0;i<8;i++){ float a=(float(i)+.5)/8.; a*=a; float w=2.*(float(i)+.5)/64.; vec3 p=o+d*t*a; s+=dichte(length(p)-RE)*w*t; } return exp(-(bR*s.x+bM*1.1*s.y+bO*s.z)); }`;

// Durchlässigkeit der Luft zur Sonne, gleiche Rechnung wie im Shader (für Licht- und Wolkenfarben)
export function sonnenfarbe(S, h = 0.05, dunst = 1) {
  const RE = 6360, RA = 6440, bR = [5.8e-3, 13.5e-3, 33.1e-3], bM = 5.2e-3, bO = [0.65e-3, 1.881e-3, 0.085e-3], o = [0, RE + h, 0], b = o[1] * S.y, c = o[1] * o[1] - RA * RA, t = -b + Math.sqrt(b * b - c), g = b * b - (o[1] * o[1] - RE * RE); if (S.y < 0 && g > 0) return [0, 0, 0];
  let s0 = 0, s1 = 0, s2 = 0; const n = 24; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = u * u, w = 2 * u / n, x = S.x * t * a, y = o[1] + S.y * t * a, z = S.z * t * a, H = Math.max(0, Math.hypot(x, y, z) - RE); s0 += Math.exp(-H / 8) * w * t; s1 += Math.exp(-H / 1.25) * dunst * w * t; s2 += Math.max(0, 1 - Math.abs(H - 25) / 15) * w * t; }
  return bR.map((r, i) => Math.exp(-(r * s0 + bM * 1.1 * s1 + bO[i] * s2)));
}

export class Himmel {
  constructor(renderer, scene, low) {
    Object.assign(this, { r: renderer, scene, low }); this.S = V(0.6, 0.3, 0.5).normalize(); this.M = V(-0.4, 0.6, -0.5).normalize(); this.L = V(0, 1, 0); this.stunde = 17; this.dunst = 1; this.wolken = 0.42; this.regen = 0;
    const N = this.N = low ? 1024 : 1536, rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    this.lut = rt(96, 160); this.W = [0, 1, 2].map(() => rt(N, N, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false }));
    this.u = { tSky: { value: this.lut.texture }, tW0: { value: this.W[0].texture }, tW1: { value: this.W[1].texture }, uS: { value: this.S }, uMo: { value: this.M }, uSL: { value: V() }, uWm: { value: 0 }, uNacht: { value: 0 } };
    this.tri = new THREE.BufferGeometry(); this.tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qs = new THREE.Scene(); this.q = new THREE.Mesh(this.tri); this.q.frustumCulled = false; this.qs.add(this.q);
    const M = (fs, un) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false });
    this.mL = M(`${LUFT} void main(){ float az=v.x-.008; az=clamp(az/.984,0.,1.); az=az*az*3.14159; float e=v.y*2.-1., el=sign(e)*e*e*1.5708; vec3 s=normalize(vec3(sqrt(max(0.,1.-uS.y*uS.y)),uS.y,0.)), d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az)), o=vec3(0.,RE+.06,0.); float t=kugel(o,d,RA), g=vorn(o,d,RE); if(g>0.) t=g; vec3 c=vec3(0.), T=vec3(1.); float mu=dot(d,s), pr=.0597*(1.+mu*mu), g1=.78, pm=.1194*(1.-g1*g1)*(1.+mu*mu)/((2.+g1*g1)*pow(1.+g1*g1-2.*g1*mu,1.5)); pm=min(pm,3.);
      float la=0.; for(int i=0;i<32;i++){ float u=(float(i)+.5)/32.; float x=u*u*t, dt=2.*u/32.*t; vec3 p=o+d*x; float h=max(0.,length(p)-RE); vec3 q=dichte(h), ex=bR*q.x+bM*1.1*q.y+bO*q.z; vec3 up=normalize(p); float sh=vorn(p,s,RE)>0.?0.:1.; vec3 L=sh*durch(p,s); vec3 sc=bR*q.x, sm=vec3(bM*q.y); float hz=smoothstep(-.18,.35,uS.y); vec3 ms=(sc+sm)*vec3(.9,1.,1.12)*hz*hz*.030; vec3 st=exp(-ex*dt); vec3 S=(sc*pr+sm*pm)*L+ms; c+=T*(S-S*st)/max(ex,vec3(1e-7)); T*=st; }
      gl_FragColor=vec4(c*21.,1.); }`, { uS: this.u.uS, uDunst: { value: 1 } });
    // Wolken: Strahl durch zwei Schichten, Licht mit Selbstschatten und hellem Rand
    this.mW = M(`${NOISE} uniform vec3 uS,uSC,uAm,uAh; uniform float uZ,uCov,uReg; uniform vec2 uV;
      float dn(vec3 p,float fein){ float h=(p.y-1100.)/1500.; if(h<0.||h>1.) return 0.; vec3 q=vec3(p.x+uV.x,p.y*1.35,p.z+uV.y); float w=nt(q*.0000185+.13).b*.62+nt(q*.0000545+.41).b*.38; float cov=smoothstep(.62-uCov*.42,.80-uCov*.30,w); float f=smoothstep(0.,.10,h)*smoothstep(1.,.30+.5*w,h); float b=nt(q*.000155).b*.6+nt(q*.00046+.3).b*.4; float d=cov*f-(1.-b)*.62+.10*uReg; if(fein>.5&&d>0.) d-=.26*(1.-nt(q*.0017).b)*(1.-clamp(d*2.,0.,1.)*.6)+.07*(1.-nt(q*.0052).b); return clamp(d*3.2,0.,1.); }
      void main(){ vec2 q=(v-.5)/.485; float r2=dot(q,q); if(r2>1.06){ gl_FragColor=vec4(0.,0.,0.,1.); return; } vec3 d=normalize(vec3(2.*q.x,max(.004,1.-r2),2.*q.y)); float R=6360000., y=d.y; float t0=-R*y+sqrt(R*R*y*y+2.*R*1100.+1100.*1100.), t1=-R*y+sqrt(R*R*y*y+2.*R*2600.+2600.*2600.); t1=min(t1,t0+9000.+t0*.35);
        float st=(t1-t0)/float(ST), jt=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453), T=1.; vec3 c=vec3(0.); float mu=dot(d,uS); float ph=mix(.0796*(1.-.6*.6)/pow(1.+.36-1.2*mu,1.5),.0796*(1.-.09)/pow(1.09+.6*mu,1.5),.35)*12.57; float dist=0., gw=0.;
        for(int i=0;i<ST;i++){ float t=t0+(float(i)+jt)*st; vec3 p=d*t; p.y+=t*t*(1.-y*y)/(2.*R); float de=dn(p,1.); if(de>.002){ float o=0., s2=90.; for(int k=0;k<5;k++){ o+=dn(p+uS*s2*(1.+float(k)*.55)*1.,k<2?1.:0.)*s2; s2*=1.75; } float h=clamp((p.y-1100.)/1500.,0.,1.); float sg=.0062; float li=exp(-o*sg)+.32*exp(-o*sg*.28)+.10*exp(-o*sg*.07); float pu=1.-.75*exp(-de*3.2); vec3 L=uSC*li*pu*(.55+.45*ph)+mix(uAh,uAm,h)*(.45+.75*h)*(1.-.35*uReg); float a=exp(-de*sg*st*1.2); c+=T*(1.-a)*L; gw+=T*(1.-a)*t; T*=a; if(T<.01) break; } }
        // hohe Schleier
        { float tc=(7200.)/max(.06,y+.03); vec3 p=d*tc; vec2 w=p.xz+uV*1.6; float n=nt(vec3(w*vec2(.000016,.000040),.7)).b*.6+nt(vec3(w*vec2(.00007,.00021),.2)).b*.4; float a=smoothstep(.50,.86,n)*.42*smoothstep(.02,.22,y); vec3 L=uSC*(.42+.5*ph)*.8+uAm*.6; c+=T*a*L; T*=1.-a; }
        float dk=(1.-T)>.001?gw/(1.-T):0.; float lu=exp(-dk/52000.); c=mix(uAh*(1.-T),c,lu); gl_FragColor=vec4(max(c,vec3(0.)),clamp(T,0.,1.)); }`.replace(/\bST\b/g, low ? '34' : '46'), { uS: { value: V() }, uSC: { value: V() }, uAm: { value: V() }, uAh: { value: V() }, uZ: { value: 0 }, uCov: { value: 0.42 }, uReg: { value: 0 }, uV: { value: new THREE.Vector2() }, uN3: { value: rausch() } });
    this.drift = new THREE.Vector2(); this.teil = 0; this.GX = 8; this.ALLE = 64; this.zeit = 0;
    // Kuppel
    const dm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...this.u, uN3: { value: rausch() }, uT: { value: 0 }, uEnv: { value: 0 }, uBo: { value: V(0.02, 0.05, 0.06) } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); vec4 q=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=vec4(q.xy,q.w*.9999995,q.w); }',
      fragmentShader: `varying vec3 p; uniform float uT,uEnv; uniform vec3 uBo; ${NOISE} ${HIMMEL} float hs(vec3 x){ return fract(sin(dot(x,vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){ vec3 d=normalize(p); vec3 c=himmelF(d,0.); float T=d.y>0.?wolke(d,0.).a:1.;
        if(uEnv<.5){ float m=dot(d,uS); c+=uSL*T*(smoothstep(.999955,.999972,m)*260.+pow(max(m,0.),2600.)*3.2+pow(max(m,0.),240.)*.10);
          if(uNacht>.01){ vec3 g=d*220., k=floor(g); float h=hs(k); vec3 o=fract(g)-.5; float s=step(.988,h)*smoothstep(.34,.0,length(o))*(h-.988)*83.; s*=.6+.4*sin(uT*(2.+h*40.)+h*600.); float mw=smoothstep(.45,.0,abs(dot(d,normalize(vec3(.42,.55,-.72)))))*nt(d*1.7).b; float s2=step(.975,hs(k+7.))*smoothstep(.3,0.,length(o))*mw*.5; c+=(s*vec3(.9,.95,1.1)*.55+s2*vec3(.6,.7,1.)*.25+mw*mw*vec3(.010,.010,.016))*uNacht*T*smoothstep(.0,.2,d.y);
            float mm=dot(d,uMo); if(mm>.99985){ vec3 mx=normalize(cross(uMo,vec3(0.,1.,0.))), my=cross(mx,uMo); vec2 q=vec2(dot(d,mx),dot(d,my))/.0172; float r=length(q); float cr=nt(vec3(q*.21,.3)).b*.7+nt(vec3(q*.8,.6)).b*.3; vec3 mc=vec3(.95,.97,1.)*mix(.42,1.05,smoothstep(.35,.62,cr)); c=mix(c,mc*1.5*T,smoothstep(1.,.96,r)*uNacht); } c+=vec3(.5,.6,.8)*pow(max(mm,0.),900.)*.35*uNacht*T; } }
        else c=mix(c,uBo,smoothstep(.03,-.06,d.y)); if(uEnv<.5) c=mix(c,uBo*.55,step(d.y,-.012)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }); this.dom = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), dm); this.dom.frustumCulled = false; this.dom.renderOrder = 0.9; scene.add(this.dom);
    this.pm = new THREE.PMREMGenerator(renderer); this.es = new THREE.Scene(); this.em = new THREE.Mesh(this.dom.geometry, dm); this.es.add(this.em); this.am = V(); this.ho = V(); this.envZ = 0;
  }
  pass(m, ziel) { const r = this.r, a = r.autoClear, s = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; this.q.material = m; r.setRenderTarget(ziel); r.render(this.qs, this.oc); r.setRenderTarget(null); r.autoClear = a; r.shadowMap.autoUpdate = s; }
  // Sonnenstand aus der Uhrzeit (6 auf, 20 unter)
  setzeZeit(h) {
    this.stunde = h = (h % 24 + 24) % 24; const a = (h - 13) / 14 * Math.PI, el = Math.cos(a) * 1.02, az = 1.30 + a * 0.92; this.S.set(Math.sin(az) * Math.sqrt(Math.max(0.02, 1 - Math.min(0.98, el * el * 0.92))), Math.max(-0.6, el * 0.93), Math.cos(az) * Math.sqrt(Math.max(0.02, 1 - Math.min(0.98, el * el * 0.92)))).normalize();
    const n = (h + 12) % 24, am = (n - 13) / 14 * Math.PI, em = Math.cos(am) * 0.8, zm = 0.6 + am * 0.8; this.M.set(Math.sin(zm), Math.max(-0.4, em) * 1.1 + 0.12, Math.cos(zm)).normalize();
    const S = this.S, f = sonnenfarbe(S, 0.05, this.dunst), t = smoothstep(S.y, -0.045, 0.02), trueb = 1 - 0.82 * this.regen; this.sonne = V(f[0], f[1], f[2]).multiplyScalar(t * trueb); this.nacht = 1 - smoothstep(S.y, -0.16, 0.015); this.u.uNacht.value = this.nacht; this.u.uSL.value.copy(this.sonne);
  }
  lutNeu() { this.mL.uniforms.uDunst.value = this.dunst; this.pass(this.mL, this.lut); this.lS = this.S.clone(); this.messe(); }
  // Umgebungsfarben grob nachrechnen (oben, am Horizont)
  messe() { const s = this.S.y, k = smoothstep(s, -0.2, 0.35), h = sonnenfarbe(V(Math.cos(0.12), 0.12, 0), 0.05, this.dunst); const d = Math.max(0, s); this.am.set(0.10 + 0.16 * d, 0.17 + 0.30 * d, 0.34 + 0.55 * d).multiplyScalar(k * 1.35); const f = this.sonne, w = 1 - smoothstep(s, 0.05, 0.4); this.ho.set(0.42 + 0.5 * f.x * w, 0.48 + 0.22 * f.y * w, 0.58).multiplyScalar(k * 0.95); if (this.regen > 0) { const g = 0.28 * k, q = this.regen * 0.8; this.am.lerp(V(g, g * 1.06, g * 1.14), q); this.ho.lerp(V(g * 1.1, g * 1.16, g * 1.22), q); } this.am.add(V(0.003, 0.005, 0.010).multiplyScalar(this.nacht)); this.ho.add(V(0.003, 0.005, 0.009).multiplyScalar(this.nacht)); }
  wolkenU() { const U = this.mW.uniforms, S = this.S, h = this.nacht > 0.85; U.uS.value.copy(h ? this.M : S.y < 0.02 ? V(S.x, 0.02, S.z).normalize() : S); const f = sonnenfarbe(S.y < -0.02 ? V(S.x, -0.02, S.z).normalize() : S, 1.8, this.dunst); if (h) U.uSC.value.set(0.020, 0.024, 0.034); else U.uSC.value.set(f[0], f[1], f[2]).multiplyScalar(smoothstep(S.y, -0.10, 0.02) * 2.9 * (1 - 0.8 * this.regen)); U.uAm.value.copy(this.am).multiplyScalar(1.25); U.uAh.value.copy(this.ho).multiplyScalar(0.8); U.uCov.value = clamp(this.wolken + this.regen * 0.55, 0, 1.1); U.uReg.value = this.regen; U.uV.value.copy(this.drift); }
  kachel(i) { const n = this.N / this.GX, z = this.W[2]; z.scissorTest = true; z.scissor.set((i % this.GX) * n, Math.floor(i / this.GX) * n, n, n); z.viewport.set(0, 0, this.N, this.N); this.pass(this.mW, z); }
  mips(t) { t.texture.generateMipmaps = true; const r = this.r, g = r.getContext(), p = r.properties.get(t.texture); if (p.__webglTexture) { r.state.bindTexture(g.TEXTURE_2D, p.__webglTexture); g.generateMipmap(g.TEXTURE_2D); r.state.unbindTexture(); } t.texture.generateMipmaps = false; }
  tausch() { this.mips(this.W[2]); const [a, b, c] = this.W; this.W = [b, c, a]; this.u.tW0.value = this.W[0].texture; this.u.tW1.value = this.W[1].texture; this.u.uWm.value = 0; this.teil = 0; }
  sofort() { this.lutNeu(); this.wolkenU(); for (let k = 0; k < 2; k++) { if (k) this.drift.x += 25; for (let i = 0; i < this.ALLE; i++) this.kachel(i); this.tausch(); if (!k) { /* beide Bilder gleich füllen */ } } this.umgebung(); }
  umgebung() { const U = this.em.material.uniforms, tm = this.r.toneMapping; U.uEnv.value = 1; U.uBo.value.copy(this.ho).multiplyScalar(0.18); this.r.toneMapping = THREE.NoToneMapping; const t = this.pm.fromScene(this.es, 0.02, 0.1, 2000); this.r.toneMapping = tm; this.env?.dispose(); this.env = t; this.scene.environment = t.texture; U.uEnv.value = 0; U.uBo.value.set(0.035, 0.10, 0.15).multiply(this.am).multiplyScalar(2.6); this.envZ = 0; }
  // je Bild: ein Stück Wolken weiterrechnen, ab und zu Umgebungslicht erneuern
  update(dt, wind, cam) {
    this.zeit += dt; this.drift.x -= wind.x * dt * 2.2; this.drift.y -= wind.z * dt * 2.2; if (!this.lS || this.lS.angleTo(this.S) > 0.004) this.lutNeu();
    if (this.teil === 0) this.wolkenU(); const jeB = Math.max(1, Math.round(dt * 60 * 0.4)); for (let k = 0; k < Math.min(3, jeB) && this.teil < this.ALLE; k++) this.kachel(this.teil++); this.u.uWm.value = this.teil / this.ALLE; if (this.teil >= this.ALLE) this.tausch();
    this.envZ += dt; if (this.envZ > 14) this.umgebung(); this.dom.position.copy(cam.position); this.dom.material.uniforms.uT.value = this.zeit;
    this.L.copy(this.S.y > -0.03 ? this.S : this.M);
  }
}
