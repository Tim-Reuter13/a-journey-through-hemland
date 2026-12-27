// Rechenkern für Stoff und Haare: dieselben Formeln wie in kleidung.js und hair.js, nur als WebAssembly.
// clang --target=wasm32 -O3 -ffast-math -msimd128 -mbulk-memory -nostdlib -Wl,--no-entry -Wl,--import-memory -Wl,--export-dynamic -Wl,--export=__heap_base -Wl,-z,stack-size=65536 -o kern.wasm kern.c
#include <wasm_simd128.h>
#define E __attribute__((visibility("default"),used))
typedef float f; typedef unsigned char u8; typedef unsigned short u16; typedef unsigned int u32;
#define SQ(x) __builtin_sqrtf(x)
static inline f mn(f a,f b){return a<b?a:b;} static inline f mxx(f a,f b){return a>b?a:b;} static inline f ab(f x){return __builtin_fabsf(x);} static inline f fl(f x){return __builtin_floorf(x);}
static f si(f x){ x*=.15915494f; x-=fl(x+.5f); f y=x*(8.f-16.f*ab(x)); return y*(.775f+.225f*ab(y)); } static inline f co(f x){return si(x+1.5707963f);}
static f ex(f x){ if(x>20.f) return 0; f y=-x*.015625f; y=1.f+y*(1.f+y*(.5f+y*(.16666667f+y*.041666667f))); for(int i=0;i<6;i++) y*=y; return y; } // e^-x
static f at2(f y,f x){ f ax=ab(x),ay=ab(y),a=mn(ax,ay)/(mxx(ax,ay)+1e-20f),s=a*a,r=((-.0464964749f*s+.15931422f)*s-.327622764f)*s*a+a; if(ay>ax) r=1.57079637f-r; if(x<0) r=3.14159274f-r; return y<0?-r:r; }
static f ac(f x){ f a=ab(x); f r=(((-.0187293f*a+.074261f)*a-.2121144f)*a+1.5707288f)*SQ(1.f-a); return x<0?3.14159265f-r:r; }

// Leinenpunkte und Außenrichtung aus dem Skelett
E void ziel(int n,const f*R,const f*O,const f*RN,const u16*si_,const f*sw,const f*BM,f*T,f*Z){
  for(int i=0;i<n;i++){ v128_t m0=wasm_f32x4_splat(0),m1=m0,m2=m0; for(int k=0;k<4;k++){ f w=sw[i*4+k]; if(w==0) continue; const f*b=BM+si_[i*4+k]*12; v128_t W=wasm_f32x4_splat(w); m0=wasm_f32x4_add(m0,wasm_f32x4_mul(W,wasm_v128_load(b))); m1=wasm_f32x4_add(m1,wasm_f32x4_mul(W,wasm_v128_load(b+4))); m2=wasm_f32x4_add(m2,wasm_f32x4_mul(W,wasm_v128_load(b+8))); }
    int j=i*3; v128_t p=wasm_f32x4_make(R[j]+O[j],R[j+1]+O[j+1],R[j+2]+O[j+2],1),q=wasm_f32x4_make(RN[j],RN[j+1],RN[j+2],0); f a[4],b[4],c[4],d[4]; 
    #define H(v) (wasm_f32x4_extract_lane(v,0)+wasm_f32x4_extract_lane(v,1)+wasm_f32x4_extract_lane(v,2)+wasm_f32x4_extract_lane(v,3))
    v128_t x0=wasm_f32x4_mul(m0,p),x1=wasm_f32x4_mul(m1,p),x2=wasm_f32x4_mul(m2,p),y0=wasm_f32x4_mul(m0,q),y1=wasm_f32x4_mul(m1,q),y2=wasm_f32x4_mul(m2,q); T[j]=H(x0);T[j+1]=H(x1);T[j+2]=H(x2); f A=H(y0),B=H(y1),C=H(y2),l=1.f/(SQ(A*A+B*B+C*C)+1e-12f); Z[j]=A*l;Z[j+1]=B*l;Z[j+2]=C*l; }
}
E void mit(int n,f*X,f*O,f*T0,const f*T1){ int m=n*3,k=0; for(;k+4<=m;k+=4){ v128_t t=wasm_v128_load(T1+k),d=wasm_f32x4_sub(t,wasm_v128_load(T0+k)); wasm_v128_store(X+k,wasm_f32x4_add(wasm_v128_load(X+k),d)); wasm_v128_store(O+k,wasm_f32x4_add(wasm_v128_load(O+k),d)); wasm_v128_store(T0+k,t);} for(;k<m;k++){ f d=T1[k]-T0[k]; X[k]+=d;O[k]+=d;T0[k]=T1[k]; } }

// Ein Bild Stoff: Trägheit, Wind, Schwerkraft, Fäden, Leine, Haut, Boden
E void schritt(int n,int ne,int nl,int S,int voll,int lose,f h,f wx,f wz,f nass,f t,f boden,int nk,const f*kug,f*X,f*O,f*T0,const f*T1,const f*N,const f*mx,const f*hh,const u16*Ed,const f*L,const u8*los,const f*F,const f*R){
  f gr=-9.81f*h*h, wl=SQ(wx*wx+wz*wz), vm=9*h, vm2=vm*vm; f wa=si(0);(void)wa;
  for(int s=1;s<=S;s++){ f fr=(f)s/S;
    for(int i=0;i<n;i++){ if(!voll&&!los[i]) continue; int k=i*3; f w=mn(1,F[i*4]+F[i*4+1]+nass); f vx=X[k]-O[k],vy=X[k+1]-O[k+1],vz=X[k+2]-O[k+2],zi=(.030f+.012f*wl)*(1-.5f*w),fl_=si(t*7.1f+R[k]*21+R[k+1]*16)*.6f+si(t*12.7f+R[k+2]*33)*.4f;
      vx+=(wx*h*(1+.6f*fl_)-vx)*zi; vy+=(wl*h*.35f*fl_-vy)*zi; vz+=(wz*h*(1+.6f*fl_)-vz)*zi; f v2=vx*vx+vy*vy+vz*vz; if(v2>vm2){ f q=vm/SQ(v2); vx*=q;vy*=q;vz*=q; } O[k]=X[k];O[k+1]=X[k+1];O[k+2]=X[k+2]; X[k]+=vx*.996f; X[k+1]+=vy*.996f+gr*(los[i]?1:.8f+.6f*w); X[k+2]+=vz*.996f; }
    for(int it=0;it<3;it++){ int m=it==0?nl:ne;
      for(int e=0;e<m;e++){ int ea=Ed[e*2],eb=Ed[e*2+1]; if(!voll&&!los[ea]) continue; f*A=X+ea*3,*B=X+eb*3; f dx=B[0]-A[0],dy=B[1]-A[1],dz=B[2]-A[2],d=SQ(dx*dx+dy*dy+dz*dz)+1e-9f,g=e<ne?(d>L[e]?.48f:.22f):.05f,q=(d-L[e])/d*g; dx*=q;dy*=q;dz*=q; A[0]+=dx;A[1]+=dy;A[2]+=dz;B[0]-=dx;B[1]-=dy;B[2]-=dz; }
      if(it==2) for(int i=0;i<n;i++){ int k=i*3; if(los[i]){ for(int c=0;c<nk;c++){ const f*K=kug+c*4; f dx=X[k]-K[0],dy=X[k+1]-K[1],dz=X[k+2]-K[2],d2=dx*dx+dy*dy+dz*dz; if(d2<K[3]*K[3]&&d2>1e-9f){ f q=K[3]/SQ(d2); X[k]=K[0]+dx*q;X[k+1]=K[1]+dy*q;X[k+2]=K[2]+dz*q; for(int a=0;a<3;a++) O[k+a]+=(X[k+a]-O[k+a])*.25f; } }
          f gy=boden+.004f+(i%5)*.0012f; if(X[k+1]<gy){ X[k+1]=gy; O[k]+=(X[k]-O[k])*.6f; O[k+1]=gy; O[k+2]+=(X[k+2]-O[k+2])*.6f; } continue; }
        if(!voll) continue; f kl=mn(1,F[i*4]+F[i*4+1]+nass),tx=T0[k]+(T1[k]-T0[k])*fr,ty=T0[k+1]+(T1[k+1]-T0[k+1])*fr,tz=T0[k+2]+(T1[k+2]-T0[k+2])*fr,r=mx[i]*(1-.45f*kl),dx=X[k]-tx,dy=X[k+1]-ty,dz=X[k+2]-tz,d2=dx*dx+dy*dy+dz*dz; if(d2>r*r){ f q=r/SQ(d2); X[k]=tx+dx*q;X[k+1]=ty+dy*q;X[k+2]=tz+dz*q; }
        f nx=N[k],ny=N[k+1],nz=N[k+2],p=(X[k]-tx)*nx+(X[k+1]-ty)*ny+(X[k+2]-tz)*nz,ti=-(hh[i]-.0035f)*(1-.2f*kl); if(p<ti){ f q=ti-p; X[k]+=nx*q;X[k+1]+=ny*q;X[k+2]+=nz*q; for(int a=0;a<3;a++) O[k+a]+=(X[k+a]-O[k+a])*.12f; } else if(kl>.25f){ f q=(p-ti)*.10f*kl; X[k]-=nx*q;X[k+1]-=ny*q;X[k+2]-=nz*q; } }
    } }
  for(int k=0;k<n*3;k++) T0[k]=T1[k];
}
// Normalen und sichtbares Netz
E void zeichne(int n,int nt,int nr,const f*X,const u32*T,f*S,const u32*rv,const f*Q,f*P,f*N,f*F){
  for(int i=0;i<n*3;i++) S[i]=0; for(int i=0;i<nt;i+=3){ const f*a=X+T[i]*3,*b=X+T[i+1]*3,*c=X+T[i+2]*3; f ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx; for(int k=0;k<3;k++){ f*s=S+T[i+k]*3; s[0]+=x;s[1]+=y;s[2]+=z; } }
  for(int i=0;i<n;i++){ f*s=S+i*3,l=1.f/(SQ(s[0]*s[0]+s[1]*s[1]+s[2]*s[2])+1e-20f); s[0]*=l;s[1]*=l;s[2]*=l; }
  for(int i=0;i<nr;i++){ int j=rv[i]*3; for(int k=0;k<3;k++){ P[i*3+k]=X[j+k]; N[i*3+k]=S[j+k]; } wasm_v128_store(F+i*4,wasm_v128_load(Q+rv[i]*4)); }
}

// ── Haare ──
#define J 7
#define KU 64
#define KV 32
static const f*km; static f KY,KZ;
static f haut(f lx,f ly,f lz,f*sr){ f y=ly-KY,z=lz-KZ,r=SQ(lx*lx+y*y+z*z)+1e-6f,u=(at2(lx,z)*.15915494f+.5f)*KU-.5f,c=y/r; c=c<-1?-1:c>1?1:c; f v=ac(c)*.31830989f*KV-.5f,a=fl(u),b=fl(v); b=b<0?0:b>KV-2?KV-2:b; f p=u-a,g=v-b; g=g<0?0:g>1?1:g; int A=((int)a+KU)%KU,B=(A+1)%KU,o=(int)b*KU; *sr=r; return (km[o+A]*(1-p)+km[o+B]*p)*(1-g)+(km[o+KU+A]*(1-p)+km[o+KU+B]*p)*g; }
static inline void dreh(const f*q,f*v){ f x=q[0],y=q[1],z=q[2],w=q[3],tx=2*(y*v[2]-z*v[1]),ty=2*(z*v[0]-x*v[2]),tz=2*(x*v[1]-y*v[0]); f a=v[0]+w*tx+y*tz-z*ty,b=v[1]+w*ty+z*tx-x*tz,c=v[2]+w*tz+x*ty-y*tx; v[0]=a;v[1]=b;v[2]=c; }
// P: [px,py,pz, qx,qy,qz,qw, h, wx,wy,wz, wet, T, gy, kmx, frei, low, KY,KZ, grx,gry,grz]
E void haar(int on,const f*P,int ns,const f*sp,f*X,f*O,const f*R,const f*sl,const f*st,const f*gl,const f*k_){
  km=k_; KY=P[17];KZ=P[18]; const f*p=P,*q=P+3; f qi[4]={-q[0],-q[1],-q[2],q[3]},h=P[7],wx0=P[8],wz0=P[10],wet=P[11],T=P[12],gy=P[13],kmx=P[14]; int frei=P[15]>.5f,low=P[16]>.5f; f wl=SQ(P[8]*P[8]+P[9]*P[9]+P[10]*P[10]),drag=2.6f*(1-wet*.5f),k=mn(1,drag*h*(1+wl*.12f)),ih=1.f/h; const f*gr=P+19;
  for(int g=0;g<on;g++){ int b=g*J; f L=sl[g],gx=si(T*7.3f+g*1.7f)*.5f+si(T*3.1f+g*.6f)*.6f,gz=co(T*6.1f+g*2.3f)*.5f,wx=wx0*(1+gx*.55f)+wl*gz*.25f,wy=wl*gx*.22f,wz=wz0*(1+gz*.55f)+wl*gx*.2f;
    for(int j=0;j<J;j++){ int i=(b+j)*3; f a[3]={R[i],R[i+1],R[i+2]}; dreh(q,a); a[0]+=p[0];a[1]+=p[1];a[2]+=p[2]; if(!j){ for(int c=0;c<3;c++) X[i+c]=O[i+c]=a[c]; continue; }
      f vx=(X[i]-O[i])*ih,vy=(X[i+1]-O[i+1])*ih,vz=(X[i+2]-O[i+2])*ih; O[i]=X[i];O[i+1]=X[i+1];O[i+2]=X[i+2]; vx+=(wx-vx)*k+gr[0]*h; vy+=(wy-vy)*k+gr[1]*h; vz+=(wz-vz)*k+gr[2]*h; f vm=vx*vx+vy*vy+vz*vz; if(vm>81){ vm=9/SQ(vm); vx*=vm;vy*=vm;vz*=vm; }
      f fk=1-ex(st[b+j]*(1-wet*.55f)*h); X[i]+=vx*h;X[i+1]+=vy*h;X[i+2]+=vz*h; X[i]+=(a[0]-X[i])*fk; X[i+1]+=(a[1]-X[i+1])*fk; X[i+2]+=(a[2]-X[i+2])*fk; }
    for(int it=0;it<3;it++){ for(int j=1;j<J;j++){ f*I=X+(b+j)*3,*M=I-3; f dx=I[0]-M[0],dy=I[1]-M[1],dz=I[2]-M[2],d=SQ(dx*dx+dy*dy+dz*dz)+1e-6f,e=(d-L)/d,wa=j==1?0:.35f,wb=1-wa; dx*=e;dy*=e;dz*=e; M[0]+=dx*wa;M[1]+=dy*wa;M[2]+=dz*wa; I[0]-=dx*wb;I[1]-=dy*wb;I[2]-=dz*wb; }
      if((it==2||(it==0&&!low))&&gl[g]>.035f) for(int j=1;j<J;j++){ f*I=X+(b+j)*3,*o=O+(b+j)*3,l[3]={I[0]-p[0],I[1]-p[1],I[2]-p[2]},m=.0035f+(j/(f)J)*.004f*(1-wet); dreh(qi,l); { f y0=l[1]-KY,z0=l[2]-KZ,rr=l[0]*l[0]+y0*y0+z0*z0; int tu=1; if(rr>(kmx+m)*(kmx+m)){ if(!frei) tu=0; } else { f r,Q=haut(l[0],l[1],l[2],&r)+m; if(r<Q){ f z=Q/r; l[0]*=z; l[1]=KY+(l[1]-KY)*z; l[2]=KZ+(l[2]-KZ)*z; } } if(tu&&frei&&l[2]>.038f&&l[1]<.045f){ f a=ab(l[0]),G=.070f+m*.6f-.35f*mxx(0,l[1]-.02f); if(a<G&&a>1e-5f){ l[0]+=(l[0]>0?1:-1)*(G-a)*.6f; l[2]-=(G-a)*.35f; } } }
        dreh(q,l); I[0]=l[0]+p[0];I[1]=l[1]+p[1];I[2]=l[2]+p[2]; for(int c=0;c<ns;c++){ const f*s=sp+c*4; f dx=I[0]-s[0],dy=I[1]-s[1],dz=I[2]-s[2],d2=dx*dx+dy*dy+dz*dz; if(d2<s[3]*s[3]&&d2>1e-8f){ f z=s[3]/SQ(d2); I[0]=s[0]+dx*z;I[1]=s[1]+dy*z;I[2]=s[2]+dz*z; for(int a=0;a<3;a++) o[a]+=(I[a]-o[a])*.3f; } }
        if(I[1]<gy){ I[1]=gy; o[0]+=(I[0]-o[0])*.5f; o[2]+=(I[2]-o[2])*.5f; } } } }
}
E void nachTex(int m,const f*X,f*D){ for(int i=0;i<m;i++){ D[i*4]=X[i*3];D[i*4+1]=X[i*3+1];D[i*4+2]=X[i*3+2]; } }
// Mimik: nur die Änderung seit dem letzten Mal auftragen
E void mimik(int n,f s,const u16*ix,const f*v,const f*N,f*d,int o){ for(int i=0;i<n;i++){ f*p=d+ix[i]*4,*q=p+o; int j=i*3; p[0]+=s*v[j];p[1]+=s*v[j+1];p[2]+=s*v[j+2]; q[0]+=s*N[j];q[1]+=s*N[j+1];q[2]+=s*N[j+2]; } }
