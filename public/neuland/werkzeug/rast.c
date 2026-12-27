// Orthografischer Rasterer für Baumkarten. gcc -O3 -march=native -ffast-math -shared -fPIC
#include <math.h>
#include <stdint.h>
#include <string.h>
typedef struct{const uint8_t*d;int w,h;}Tex;
// P: xyz je Ecke (3 je Dreieck, schon im Bildraum: x,y in Pixeln, z Tiefe), N: Normalen Bildraum, U: uv, M: Material je Dreieck, X: 1 Wert je Dreieck
void rast(const float*P,const float*N,const float*U,const uint8_t*M,const float*X,long n,Tex*T,int W,int H,uint8_t*rgb,int8_t*nrm,float*zb,float*xb){
  for(long t=0;t<n;t++){const float*p=P+t*9;float ax=p[0],ay=p[1],bx=p[3],by=p[4],cx=p[6],cy=p[7];float ar=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(fabsf(ar)<1e-7f)continue;
    int x0=floorf(fminf(ax,fminf(bx,cx))),x1=ceilf(fmaxf(ax,fmaxf(bx,cx))),y0=floorf(fminf(ay,fminf(by,cy))),y1=ceilf(fmaxf(ay,fmaxf(by,cy)));if(x1<0||y1<0||x0>=W||y0>=H)continue;if(x0<0)x0=0;if(y0<0)y0=0;if(x1>W-1)x1=W-1;if(y1>H-1)y1=H-1;
    const float*u=U+t*6,*q=N+t*9;Tex*tx=T+M[t];float ia=1.f/ar;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){float px=x+.5f,py=y+.5f;float w0=((bx-px)*(cy-py)-(by-py)*(cx-px))*ia,w1=((cx-px)*(ay-py)-(cy-py)*(ax-px))*ia,w2=1-w0-w1;if(w0<-1e-4f||w1<-1e-4f||w2<-1e-4f)continue;
      float z=w0*p[2]+w1*p[5]+w2*p[8];long o=(long)y*W+x;if(z<=zb[o])continue;float uu=w0*u[0]+w1*u[2]+w2*u[4],vv=w0*u[1]+w1*u[3]+w2*u[5];uu-=floorf(uu);vv-=floorf(vv);int ix=uu*tx->w,iy=vv*tx->h;if(ix>=tx->w)ix=tx->w-1;if(iy>=tx->h)iy=tx->h-1;const uint8_t*c=tx->d+((long)iy*tx->w+ix)*4;if(c[3]<110)continue;
      zb[o]=z;rgb[o*3]=c[0];rgb[o*3+1]=c[1];rgb[o*3+2]=c[2];xb[o]=X[t];float nx=w0*q[0]+w1*q[3]+w2*q[6],ny=w0*q[1]+w1*q[4]+w2*q[7],nz=w0*q[2]+w1*q[5]+w2*q[8],l=sqrtf(nx*nx+ny*ny+nz*nz)+1e-9f;if(nz<0)l=-l;nrm[o*3]=nx/l*127;nrm[o*3+1]=ny/l*127;nrm[o*3+2]=nz/l*127;}}
}
