// Meer: drei Wellenfelder (groß, mittel, fein) aus einem Seegangsspektrum, per inverser FFT je Bild neu gerechnet.
// Ausgabe je Feld: Versatz (x, Höhe, z, –) und Neigung (dh/dx, dh/dz, Faltung, Schaum) als Halbfließkomma.
#define N 128
#define NN (N*N)
#define C 3
typedef unsigned int u32; typedef unsigned short u16;
#define E(n) __attribute__((export_name(#n)))
static float h0r[C][NN],h0i[C][NN],h1r[C][NN],h1i[C][NN],om[C][NN],kx[C][NN],kz[C][NN],ph[C][NN];
static float R[5][NN],I[5][NN],T[NN],hr[C][NN],hi[C][NN];
static float D[C][3][NN],foam[C][NN];
static u16 oD[C*NN*4],oS[C*NN*4];
static float cw[N],sw[N]; static int rv[N];
E(p) float* p(int w,int c){ switch(w){case 0:return h0r[c];case 1:return h0i[c];case 2:return h1r[c];case 3:return h1i[c];case 4:return om[c];case 5:return kx[c];case 6:return kz[c];case 7:return D[c][0];case 8:return (float*)oD;case 9:return (float*)oS;case 10:return foam[0];case 11:return cw;case 12:return sw;} return 0; }
E(anfang) void anfang(void){ for(int i=0;i<N;i++){int r=0;for(int b=0;b<7;b++) r|=((i>>b)&1)<<(6-b); rv[i]=r;} }
static void spalten(float*restrict r,float*restrict m){ // FFT entlang der Zeilenfolge, alle Spalten gleichzeitig
  for(int i=0;i<N;i++){int j=rv[i]; if(j>i) for(int k=0;k<N;k++){float a=r[i*N+k];r[i*N+k]=r[j*N+k];r[j*N+k]=a;a=m[i*N+k];m[i*N+k]=m[j*N+k];m[j*N+k]=a;}}
  for(int s=1;s<N;s<<=1){int st=N/(2*s); for(int j=0;j<s;j++){float c=cw[j*st],w=sw[j*st]; for(int i=j;i<N;i+=2*s){float*restrict ar=r+i*N,*restrict ai=m+i*N,*restrict br=r+(i+s)*N,*restrict bi=m+(i+s)*N;
    for(int k=0;k<N;k++){float x=br[k]*c-bi[k]*w,y=br[k]*w+bi[k]*c;br[k]=ar[k]-x;bi[k]=ai[k]-y;ar[k]+=x;ai[k]+=y;}}}}
}
static void quer(float*a){ for(int y=0;y<N;y+=8) for(int x=y;x<N;x+=8) for(int j=y;j<y+8;j++) for(int i=(x==y?j+1:x);i<x+8;i++){float t=a[j*N+i];a[j*N+i]=a[i*N+j];a[i*N+j]=t;} }
static void fft(int q){ spalten(R[q],I[q]); quer(R[q]); quer(I[q]); spalten(R[q],I[q]); }
static inline float fl(float x){ int i=(int)x; return (float)(i-(x<(float)i)); }
static inline void sc(float x,float*s,float*c){ // sin/cos von 2π·x
  x=x-fl(x+.5f); float y=x*2.f; float a=y<0?-y:y; float z=y*(4.f-4.f*a); float az=z<0?-z:z; float w=.225f*(z*az-z)+z; *s=w; float u=x+.25f; u=u-fl(u+.5f); y=u*2.f; a=y<0?-y:y; z=y*(4.f-4.f*a); az=z<0?-z:z; *c=.225f*(z*az-z)+z; }
static inline u16 hf(float f){ union{float f;u32 u;}v; v.f=f; u32 s=(v.u>>16)&0x8000u; v.u&=0x7fffffffu; v.f*=1.925929944e-34f; u32 h=(v.u+0x1000u)>>13; return (u16)(s|(h>0x7bffu?0x7bffu:h)); }
E(rechne) void rechne(float dt,float see,float chop,const float*restrict Lk){ // see: Höhenfaktor, Lk: Kachelgröße je Feld
  for(int c=0;c<C;c++){ float*restrict P=ph[c]; const float*restrict O=om[c]; float d=dt*.15915494f;
    for(int i=0;i<NN;i++){ float x=P[i]+O[i]*d; x-=fl(x); P[i]=x; float s,k; sc(x,&s,&k); hr[c][i]=(h0r[c][i]*k-h0i[c][i]*s+h1r[c][i]*k+h1i[c][i]*s)*see; hi[c][i]=(h0r[c][i]*s+h0i[c][i]*k+h1i[c][i]*k-h1r[c][i]*s)*see; } }
  // reelle Felder paarweise packen: X+iY
#define DX(c,i) float xr=-kx[c][i]*hi[c][i]*chop,xi=kx[c][i]*hr[c][i]*chop;
#define DZ(c,i) float zr=-kz[c][i]*hi[c][i]*chop,zi=kz[c][i]*hr[c][i]*chop;
  for(int i=0;i<NN;i++){DX(0,i) R[0][i]=hr[0][i]-xi;I[0][i]=hi[0][i]+xr;}
  for(int i=0;i<NN;i++){DZ(0,i) R[1][i]=zr-hi[1][i];I[1][i]=zi+hr[1][i];}
  for(int i=0;i<NN;i++){DX(1,i) DZ(1,i) R[2][i]=xr-zi;I[2][i]=xi+zr;}
  for(int i=0;i<NN;i++){DX(2,i) R[3][i]=hr[2][i]-xi;I[3][i]=hi[2][i]+xr;}
  for(int i=0;i<NN;i++){DZ(2,i) R[4][i]=zr;I[4][i]=zi;}
  for(int q=0;q<5;q++) fft(q);
  float*src[C][3]={{I[0],R[0],R[1]},{R[2],I[1],I[2]},{I[3],R[3],R[4]}};
  for(int c=0;c<C;c++){ for(int a=0;a<3;a++){ float*restrict d=D[c][a]; const float*restrict s=src[c][a]; for(int i=0;i<NN;i++) d[i]=s[i]; }
    float q=N/(2.f*Lk[c]); float*X=D[c][0],*H=D[c][1],*Z=D[c][2],*F=foam[c]; u16*o=oD+c*NN*4,*n=oS+c*NN*4; float ab=dt*(c==0?.22f:c==1?.45f:.9f), bi=c==0?.62f:c==1?.52f:.42f;
    static float jj[NN],sx[NN],sz[NN];
    for(int y=0;y<N;y++){ int u=((y+1)&(N-1))*N,d=((y-1)&(N-1))*N,r=y*N; for(int x=0;x<N;x++){ int a=(x+1)&(N-1),b=(x-1)&(N-1),i=r+x; float xx=(X[r+a]-X[r+b])*q,zz=(Z[u+x]-Z[d+x])*q,xz=(X[u+x]-X[d+x])*q; sx[i]=(H[r+a]-H[r+b])*q; sz[i]=(H[u+x]-H[d+x])*q; jj[i]=(1.f+xx)*(1.f+zz)-xz*xz; } }
    for(int i=0;i<NN;i++){ float f=F[i]-ab; float g=(bi-jj[i])*1.9f; f=f<g?g:f; f=f<0?0:f>1?1:f; F[i]=f; }
    for(int i=0;i<NN;i++){ o[i*4]=hf(X[i]);o[i*4+1]=hf(H[i]);o[i*4+2]=hf(Z[i]);o[i*4+3]=0; n[i*4]=hf(sx[i]);n[i*4+1]=hf(sz[i]);n[i*4+2]=hf(jj[i]);n[i*4+3]=hf(F[i]); } }
}
E(phase) void phase(int c,int i,float v){ ph[c][i]=v; }
E(L) float* L(void){ static float l[4]; return l; }
E(feder) int feder(void){ return 0; }
// Höhe der Oberfläche an einem festen Ort (Versatz rückgerechnet), nur die beiden groben Felder
static inline float bil(const float*a,float u,float v){ float fu=fl(u),fv=fl(v); int x=(int)fu&(N-1),y=(int)fv&(N-1),X=(x+1)&(N-1),Y=(y+1)&(N-1); u-=fu;v-=fv; return (a[y*N+x]*(1-u)+a[y*N+X]*u)*(1-v)+(a[Y*N+x]*(1-u)+a[Y*N+X]*u)*v; }
E(hoehe) float hoehe(float x,float z,float k){ float px=x,pz=z,h=0; const float*Lk=L(); for(int it=0;it<3;it++){ float dx=0,dz=0; h=0; for(int c=0;c<2;c++){ float s=N/Lk[c],u=px*s,v=pz*s; dx+=bil(D[c][0],u,v);dz+=bil(D[c][2],u,v);h+=bil(D[c][1],u,v);} px=x-dx*k;pz=z-dz*k; } return h*k; }
E(hoehen) void hoehen(const float*p,float*o,int n){ for(int i=0;i<n;i++) o[i]=hoehe(p[i*3],p[i*3+1],p[i*3+2]); }
E(platz) float* platz(void){ static float b[1024]; return b; }
E(schaum) float schaum(float x,float z){ const float*Lk=L(); return bil(foam[0],x*N/Lk[0],z*N/Lk[0])+.5f*bil(foam[1],x*N/Lk[1],z*N/Lk[1]); }
E(memcpy) void*memcpy(void*d,const void*s,__SIZE_TYPE__ n){ char*a=d;const char*b=s; while(n--)*a++=*b++; return d; }
E(memset) void*memset(void*d,int v,__SIZE_TYPE__ n){ char*a=d; while(n--)*a++=(char)v; return d; }
