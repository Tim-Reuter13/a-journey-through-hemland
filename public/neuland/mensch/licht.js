// Himmel, Umgebungslicht und Kamerabild: gerechneter Himmel mit Wolken, daraus das Umgebungslicht, dann HDR-Bild mit
// Lichthof, Verdeckung in Ecken, Tiefenunschärfe im Nahbild, Filmkurve, Korn und Randabdunklung.
import * as THREE from 'three';
import { rausch, NOISE } from './haut.js';

const HIMMEL = `uniform vec3 uS; uniform float uR,uZ,uEnv; ${NOISE}
  vec3 himmel(vec3 d){ float h=max(d.y,0.), mu=max(dot(d,uS),0.); vec3 zen=vec3(.060,.165,.43), hor=vec3(.46,.60,.76); vec3 c=mix(hor,zen,1.-exp(-h*3.4)); c+=vec3(1.,.60,.28)*pow(mu,5.)*.22*exp(-h*3.); c+=vec3(1.,.82,.58)*(pow(mu,48.)*.42+pow(mu,420.)*1.6)*(1.-uR);
    if(d.y>.015){ vec2 p=d.xz/(d.y+.16)*.16; vec3 q=vec3(p+uZ*vec2(.00045,.00016),.31); float n=nt(q).b*.62+nt(q*3.1+.2).b*.26+nt(q*9.3+.5).b*.12, cv=mix(.545,.36,uR); float de=smoothstep(cv,cv+.17,n); vec3 q2=q+vec3(uS.xz*.022,0.); float n2=nt(q2).b*.62+nt(q2*3.1+.2).b*.26+nt(q2*9.3+.5).b*.12; float li=clamp(.62+(n-n2)*4.2-de*.30,0.,1.); vec3 wc=mix(vec3(.36,.40,.47),vec3(1.28,1.18,1.05),li)*(1.-uR*.55); wc+=vec3(1.,.8,.55)*pow(mu,24.)*.7*(1.-de)*(1.-uR); c=mix(c,wc,de*smoothstep(.015,.16,d.y)*.94); }
    c=mix(c,vec3(.33,.36,.39)*(.6+.5*h),uR*.75); return c; }`;

export class Licht {
  constructor(renderer, scene, W, low) {
    Object.assign(this, { r: renderer, scene, W, low }); const s = W.sunDir;
    const u = this.u = { uS: { value: s }, uR: { value: 0 }, uZ: { value: 0 }, uEnv: { value: 0 }, uN3: { value: rausch() } };
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; ${HIMMEL} void main(){ vec3 d=normalize(p); vec3 c=himmel(d); if(uEnv>.5){ c=mix(c,vec3(.105,.115,.062)*(1.-uR*.5),smoothstep(.02,-.05,d.y)); } else c+=vec3(1.,.93,.80)*smoothstep(.99988,.99994,dot(d,uS))*40.*(1.-uR); gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }`.replace('#include <tonemapping_fragment>', '\n#include <tonemapping_fragment>') });
    this.dom = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 20), mat); this.dom.renderOrder = 0.9; /* zuletzt: nur wo sonst nichts ist */ this.dom.frustumCulled = false; scene.add(this.dom);
    this.pm = new THREE.PMREMGenerator(renderer); this.es = new THREE.Scene(); this.em = new THREE.Mesh(this.dom.geometry, mat); this.umgebung();
    scene.fog = new THREE.FogExp2(0x9fb4c6, 0.0036);
    // ── Bildkette ──
    const hf = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }; this.hf = hf; this.w = this.h = 0; this.tri = new THREE.BufferGeometry(); this.tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qs = new THREE.Scene(); this.q = new THREE.Mesh(this.tri); this.q.frustumCulled = false; this.qs.add(this.q);
    const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', M = (fs, un, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, uniforms: un, depthTest: false, depthWrite: false, ...o });
    this.mDn = M('uniform sampler2D t; uniform vec2 px; uniform float f; vec3 S(vec2 o){ vec3 c=min(texture2D(t,v+o*px).rgb,vec3(30.)); if(f>.5) c*=1./(1.+max(c.r,max(c.g,c.b))*.35); return c; } void main(){ gl_FragColor=vec4(S(vec2(0.))*.25+(S(vec2(-1.,-1.))+S(vec2(1.,-1.))+S(vec2(-1.,1.))+S(vec2(1.,1.)))*.125+(S(vec2(-2.,0.))+S(vec2(2.,0.))+S(vec2(0.,-2.))+S(vec2(0.,2.)))*.0625,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, f: { value: 0 } });
    this.mUp = M('uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,v).rgb*.25; for(int i=0;i<4;i++){ float a=float(i)*1.5708; c+=texture2D(t,v+vec2(cos(a),sin(a))*px*1.4).rgb*.125; c+=texture2D(t,v+vec2(cos(a+.785),sin(a+.785))*px*1.7).rgb*.0625; } gl_FragColor=vec4(c*k,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mAO = M(`uniform sampler2D d; uniform vec2 px,nf; uniform vec2 tf; uniform float zt; float Z(vec2 u){ float z=texture2D(d,u).r; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); } vec3 P(vec2 u){ float z=Z(u); return vec3((u*2.-1.)*tf*z,z); }
      void main(){ vec3 p=P(v); if(p.z>40.){ gl_FragColor=vec4(1.); return; } vec3 a=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y)); if(abs(a2.z)<abs(a.z)) a=a2; if(abs(b2.z)<abs(b.z)) b=b2; vec3 n=normalize(cross(b,a)); if(n.z>0.) n=-n; float r=.32, o=0., ro=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283; float rs=min(r/(p.z*tf.y)*.5,.16);
        for(int i=0;i<10;i++){ float t=(float(i)+.5)/10., an=ro+float(i)*2.4; vec2 u=v+vec2(cos(an)*tf.y/tf.x,sin(an))*rs*t; vec3 q=P(u)-p; float l=length(q)+1e-4; o+=max(0.,dot(n,q)/l-.10)*smoothstep(r*1.6,r*.3,l); } gl_FragColor=vec4(vec3(clamp(1.-o/10.*1.9,0.,1.)),1.); }`, { d: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, tf: { value: new THREE.Vector2() }, zt: { value: 0 } });
    this.mBl = M('uniform sampler2D t,d; uniform vec2 px; void main(){ float z0=texture2D(d,v).r,w=0.,s=0.; for(int y=-2;y<=1;y++) for(int x=-2;x<=1;x++){ vec2 u=v+(vec2(x,y)+.5)*px; float k=max(1e-3,1.-abs(texture2D(d,u).r-z0)*(3000.*(1.0001-z0)*8.+200.)); s+=texture2D(t,u).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }', { t: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() } });
    this.mEnd = M(`uniform sampler2D t,b,b2,ao,d; uniform float uAO,uT,uDof,uFok,uAsp; uniform vec2 nf,px; float Z(vec2 u){ float z=texture2D(d,u).r; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); } float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 c=texture2D(t,v).rgb; { vec3 n=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25; c=max(vec3(0.),c+clamp(c-n,-.06,.06)*.42); }
        if(uAO>.5) c*=mix(vec3(1.),pow(vec3(texture2D(ao,v).r),vec3(.95,1.,1.04)),.85);
        if(uDof>.01){ float z=Z(v); float co=clamp((abs(z-uFok)-.16)/(z>uFok?1.5:.3),0.,1.)*uDof; vec3 u1=vec3(0.); for(int i=0;i<16;i++){ float a=float(i)*2.4+h(gl_FragCoord.xy)*6.28, r=sqrt((float(i)+.5)/16.); vec2 o=vec2(cos(a)/uAsp,sin(a))*r*.011*co; vec2 q=v+o; float zq=Z(q); q=mix(v,q,step(.0,zq-uFok+.12)); u1+=min(texture2D(t,q).rgb,vec3(6.)); } c=mix(c,u1/16.,smoothstep(.02,.2,co)); }
        c=mix(c,texture2D(b,v).rgb,.055); vec2 e=v-.5; c*=1.-dot(e,e)*.52; float g=h(gl_FragCoord.xy+fract(uT)*91.); c+=(g-.5)*(.004+.018*sqrt(max(c,vec3(0.)))); c=max(c,vec3(0.)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        { float l=dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722)); gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,1.10); gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*gl_FragColor.rgb*(3.-2.*gl_FragColor.rgb),.42); }
        #include <colorspace_fragment>
      }`, { t: { value: null }, b: { value: null }, b2: { value: null }, ao: { value: null }, d: { value: null }, uAO: { value: 0 }, uT: { value: 0 }, uDof: { value: 0 }, uFok: { value: 1 }, uAsp: { value: 1 }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() } });
    renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.18; this.dof = 0; this.fok = 2;
  }
  umgebung() { this.es.add(this.em); this.u.uEnv.value = 1; const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; const t = this.pm.fromScene(this.es, 0.02, 0.1, 400); this.r.toneMapping = tm; this.env?.dispose(); this.env = t; this.scene.environment = t.texture; this.u.uEnv.value = 0; this.envR = this.u.uR.value; }
  groesse(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; for (const x of [this.A, this.ao, this.ao2, ...(this.B || [])]) x?.dispose();
    this.A = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.low ? 2 : 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.A.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.B = []; let a = w, b = h; for (let i = 0; i < (this.low ? 4 : 5); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.B.push(new THREE.WebGLRenderTarget(a, b, this.hf)); } if (!this.low) { this.ao = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...this.hf, type: THREE.UnsignedByteType }); this.ao2 = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...this.hf, type: THREE.UnsignedByteType }); }
  }
  pass(m, ziel) { this.q.material = m; this.r.setRenderTarget(ziel); this.r.render(this.qs, this.oc); }
  male(cam, t, regen) {
    const r = this.r, s = r.getDrawingBufferSize(new THREE.Vector2()); this.groesse(s.x, s.y); this.u.uR.value = regen; this.u.uZ.value = t; if (Math.abs(regen - this.envR) > 0.12 || (regen !== this.envR && (regen === 0 || regen === 1))) this.umgebung(); this.dom.position.copy(cam.position);
    this.A.resolveDepthBuffer = !!this.ao || this.dof > 0.005; // Tiefe nur auflösen, wenn sie danach gebraucht wird
    r.setRenderTarget(this.A); r.render(this.scene, cam); const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; const ac = r.autoClear; r.autoClear = false;
    const D = this.mDn.uniforms; this.B.forEach((b, i) => { const src = i ? this.B[i - 1] : this.A; D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.f.value = i ? 0 : 1; this.pass(this.mDn, b); }); const U = this.mUp.uniforms; for (let i = this.B.length - 1; i > 0; i--) { const src = this.B[i]; U.t.value = src.texture; U.px.value.set(1 / src.width, 1 / src.height); U.k.value = 0.9; this.pass(this.mUp, this.B[i - 1]); }
    const E = this.mEnd.uniforms, tan = Math.tan(cam.fov * Math.PI / 360); if (this.ao) { const O = this.mAO.uniforms; O.d.value = this.A.depthTexture; O.px.value.set(2 / this.w, 2 / this.h); O.nf.value.set(cam.near, cam.far); O.tf.value.set(tan * cam.aspect, tan); this.pass(this.mAO, this.ao); const L = this.mBl.uniforms; L.t.value = this.ao.texture; L.d.value = this.A.depthTexture; L.px.value.set(2 / this.w, 2 / this.h); this.pass(this.mBl, this.ao2); E.ao.value = this.ao2.texture; } E.uAO.value = this.ao ? 1 : 0;
    E.t.value = this.A.texture; E.b.value = this.B[0].texture; E.d.value = this.A.depthTexture; E.uT.value = t; E.uDof.value = this.dof; E.uFok.value = this.fok; E.uAsp.value = cam.aspect; E.nf.value.set(cam.near, cam.far); E.px.value.set(1 / this.w, 1 / this.h); this.pass(this.mEnd, null); r.autoClear = ac; r.shadowMap.autoUpdate = auto;
  }
}
