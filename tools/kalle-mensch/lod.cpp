// Vereinfacht das Menschennetz auf vorhandene Punkte (Quadrik-Fehler, Halbkantenkollaps); alle Punktdaten bleiben gültig.
#include <cstdio>
#include <vector>
#include <queue>
#include <cmath>
#include <cstdint>
#include <algorithm>
#include <set>
#include <map>
using namespace std; typedef vector<uint8_t> By;
struct Q{double a[10]={0};void pl(double x,double y,double z,double d,double w){double v[4]={x,y,z,d};int k=0;for(int i=0;i<4;i++)for(int j=i;j<4;j++)a[k++]+=w*v[i]*v[j];}double e(const float*p)const{double x=p[0],y=p[1],z=p[2];return a[0]*x*x+2*a[1]*x*y+2*a[2]*x*z+2*a[3]*x+a[4]*y*y+2*a[5]*y*z+2*a[6]*y+a[7]*z*z+2*a[8]*z+a[9];}void add(const Q&q){for(int i=0;i<10;i++)a[i]+=q.a[i];}};
int n,m;vector<float>P,N,UV;vector<uint32_t>I,K;vector<uint8_t>Z,SI,SW;
int main(int c,char**v){FILE*f=fopen("in.bin","rb");fread(&n,4,1,f);fread(&m,4,1,f);P.resize(n*3);N.resize(n*3);I.resize(m*3);K.resize(n);UV.resize(n*2);Z.resize(n*4);fread(P.data(),4,n*3,f);fread(N.data(),4,n*3,f);fread(I.data(),4,m*3,f);fread(K.data(),4,n,f);fread(UV.data(),4,n*2,f);fread(Z.data(),1,n*4,f);fclose(f);
 // kanonische Punkte und ihre Doppel an UV-Nähten
 vector<int>k(n);for(int i=0;i<n;i++)k[i]=K[i];for(int i=0;i<n;i++)while(k[k[i]]!=k[i])k[i]=k[k[i]];vector<vector<int>>dup(n);for(int i=0;i<n;i++)dup[k[i]].push_back(i);
 struct T{int c[3];int w[3];bool l=true;};vector<T>t(m);vector<vector<int>>vt(n);for(int i=0;i<m;i++){for(int j=0;j<3;j++){t[i].w[j]=I[i*3+j];t[i].c[j]=k[t[i].w[j]];}if(t[i].c[0]==t[i].c[1]||t[i].c[1]==t[i].c[2]||t[i].c[0]==t[i].c[2]){t[i].l=false;continue;}for(int j=0;j<3;j++)vt[t[i].c[j]].push_back(i);}
 vector<Q>q(n);map<pair<int,int>,int>ec;auto nor=[&](int a,int b,int c,double*o){double u[3],w[3];for(int i=0;i<3;i++){u[i]=P[b*3+i]-P[a*3+i];w[i]=P[c*3+i]-P[a*3+i];}o[0]=u[1]*w[2]-u[2]*w[1];o[1]=u[2]*w[0]-u[0]*w[2];o[2]=u[0]*w[1]-u[1]*w[0];return sqrt(o[0]*o[0]+o[1]*o[1]+o[2]*o[2]);};
 auto ge=[&](int i){double x=fabs(P[i*3]),y=P[i*3+1],z=P[i*3+2];double g=1;if(y>1.5)g=4;if(y>1.56&&z>.02&&x<.075)g=9;if(x>.42&&y<1.1)g=5;return g;}; // Gesicht und Hände behalten mehr
 for(int i=0;i<m;i++)if(t[i].l){double o[3];int a=t[i].c[0],b=t[i].c[1],c=t[i].c[2];double l=nor(a,b,c,o);if(l<1e-14)continue;for(int j=0;j<3;j++)o[j]/=l;double d=-(o[0]*P[a*3]+o[1]*P[a*3+1]+o[2]*P[a*3+2]);for(int j=0;j<3;j++)q[t[i].c[j]].pl(o[0],o[1],o[2],d,1+l*3e4);for(int j=0;j<3;j++){int x=t[i].c[j],y=t[i].c[(j+1)%3];ec[{min(x,y),max(x,y)}]++;}}
 vector<char>rand(n,0),naht(n,0);for(auto&e:ec)if(e.second!=2){rand[e.first.first]=rand[e.first.second]=1;}for(int i=0;i<n;i++)if(dup[i].size()>1)naht[i]=1;int nr=0,nn=0;for(int i=0;i<n;i++){nr+=rand[i];nn+=naht[i];}fprintf(stderr,"n %d Dreiecke %d Rand %d Naht %d\n",n,m,nr,nn);
 // Rand- und Nahtkanten bekommen Zusatzebenen
 for(auto&e:ec){int a=e.first.first,b=e.first.second;bool r=e.second!=2,s=naht[a]&&naht[b];if(!r&&!s)continue;double d[3],l=0;for(int i=0;i<3;i++){d[i]=P[b*3+i]-P[a*3+i];l+=d[i]*d[i];}l=sqrt(l)+1e-12;double u[3]={N[a*3],N[a*3+1],N[a*3+2]},o[3]={d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]},w=sqrt(o[0]*o[0]+o[1]*o[1]+o[2]*o[2])+1e-12;for(int i=0;i<3;i++)o[i]/=w;double D=-(o[0]*P[a*3]+o[1]*P[a*3+1]+o[2]*P[a*3+2]);q[a].pl(o[0],o[1],o[2],D,r?12:4);q[b].pl(o[0],o[1],o[2],D,r?12:4);}
 vector<int>ver(n,0);struct H{double e;int a,b,s;bool operator<(const H&o)const{return e>o.e;}};priority_queue<H>pq;
 auto kost=[&](int a,int b){if((rand[a]&&!rand[b])||(naht[a]&&!naht[b])||Z[a*4+3]!=Z[b*4+3])return 1e30;if((rand[a]||naht[a])){auto it=ec.find({min(a,b),max(a,b)});if(rand[a]&&(it==ec.end()||it->second==2))return 1e30;if(naht[a]&&dup[a].size()!=dup[b].size())return 1e30;}Q s=q[a];s.add(q[b]);double l=0;for(int i=0;i<3;i++){double d=P[a*3+i]-P[b*3+i];l+=d*d;}double dn=1-(N[a*3]*N[b*3]+N[a*3+1]*N[b*3+1]+N[a*3+2]*N[b*3+2]);return (max(0.,s.e(&P[b*3]))+l*.02+l*dn*4)*ge(a);};
 auto ring=[&](int a,set<int>&s){for(int i:vt[a])if(t[i].l)for(int j=0;j<3;j++)if(t[i].c[j]!=a)s.insert(t[i].c[j]);};auto push=[&](int a){set<int>s;ring(a,s);for(int b:s){double e=kost(a,b);if(e<1e29)pq.push({e,a,b,ver[a]});e=kost(b,a);if(e<1e29)pq.push({e,b,a,ver[b]});}};
 for(int i=0;i<n;i++)if(k[i]==i&&vt[i].size())push(i);int leb=0;for(auto&x:t)leb+=x.l;vector<char>tot(n,0);FILE*o=fopen("lod.bin","wb");
 for(int z=1;z<c;z++){int ziel=atoi(v[z]);while(leb>ziel&&!pq.empty()){H h=pq.top();pq.pop();if(tot[h.a]||tot[h.b]||h.s!=ver[h.a])continue;double e=kost(h.a,h.b);if(e>h.e*1.0001+1e-15){pq.push({e,h.a,h.b,ver[h.a]});continue;}
   set<int>ra,rb;ring(h.a,ra);if(!ra.count(h.b))continue;ring(h.b,rb);int g=0;for(int x:ra)g+=rb.count(x);if(g>(rand[h.a]?1:2))continue; // Verbindungsregel
   bool ok=true;for(int i:vt[h.a])if(t[i].l){int cc[3];bool hat=false;for(int j=0;j<3;j++){cc[j]=t[i].c[j];if(cc[j]==h.b)hat=true;}if(hat)continue;double o0[3],o1[3];double l0=nor(cc[0],cc[1],cc[2],o0);for(int j=0;j<3;j++)if(cc[j]==h.a)cc[j]=h.b;double l1=nor(cc[0],cc[1],cc[2],o1);double d=(o0[0]*o1[0]+o0[1]*o1[1]+o0[2]*o1[2])/(l0*l1+1e-30);if(d<.35||l1<1e-12){ok=false;break;}}if(!ok)continue;
   for(int i:vt[h.a])if(t[i].l){bool hat=false;for(int j=0;j<3;j++)if(t[i].c[j]==h.b)hat=true;if(hat){t[i].l=false;leb--;continue;}for(int j=0;j<3;j++)if(t[i].c[j]==h.a){int w=t[i].w[j],best=dup[h.b][0];double bd=1e9;for(int d:dup[h.b]){double du=UV[d*2]-UV[w*2],dv=UV[d*2+1]-UV[w*2+1],q=du*du+dv*dv;if(q<bd){bd=q;best=d;}}t[i].w[j]=best;t[i].c[j]=h.b;}vt[h.b].push_back(i);}
   if(rand[h.a]||naht[h.a]){ /* Randkanten neu eintragen */ for(int x:ra)if(x!=h.b){auto it=ec.find({min(h.a,x),max(h.a,x)});if(it!=ec.end()&&it->second!=2)ec[{min(h.b,x),max(h.b,x)}]=1;}}
   tot[h.a]=1;q[h.b].add(q[h.a]);ver[h.b]++;push(h.b);}
  uint32_t cnt=0;for(auto&x:t)cnt+=x.l;fwrite(&cnt,4,1,o);for(auto&x:t)if(x.l)for(int j=0;j<3;j++){uint16_t w=x.w[j];fwrite(&w,2,1,o);}fprintf(stderr,"Ziel %d -> %u\n",ziel,cnt);}
 fclose(o);}
