// Rumpfform an einer Stelle beschrieben: Netz, Auftrieb, Begehbarkeit und das Loch im Wasser rechnen alle damit.
// Schiffsraum: +z Bug, +y oben, 0 = Boden des Unterdecks. Wasserlinie etwa bei y = 1.05.
export const LH = 7.4, KIEL = -0.75, WL = 1.05, DECK = 2.2, REL = 3.05;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const sprung = z => 0.030 * Math.max(0, z) ** 2 * 0.55 + 0.018 * Math.max(0, -z - 1) ** 2; // Decksprung: Bug und Heck höher
export function halb(z, y) { // halbe Breite
  const u = z / LH, bug = u > 0 ? Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, u), 2.35)), 0.78) : 1 - 0.30 * u * u; const t = Math.max(0, (y - KIEL) / (REL - KIEL)), ho = Math.pow(ss(-0.05, 0.62, t), 0.62) * (0.93 + 0.09 * t), sch = u > 0 ? 1 - 0.42 * ss(0.25, 1, u) * (1 - ss(0.1, 0.9, t)) : 1 - 0.38 * ss(0.4, 1, -u) * (1 - ss(0.1, 0.7, t)); return 2.32 * bug * ho * sch;
}
export const RUMPF = `const float LH=7.4; float rs(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
  float halb(float z,float y){ float u=z/LH; if(abs(u)>1.) return 0.; float bug=u>0.?pow(max(0.,1.-pow(max(0.,u),2.35)),.78):1.-.30*u*u; float t=max(0.,(y+.75)/3.8), ho=pow(rs(-.05,.62,t),.62)*(.93+.09*t), sch=u>0.?1.-.42*rs(.25,1.,u)*(1.-rs(.1,.9,t)):1.-.38*rs(.4,1.,-u)*(1.-rs(.1,.7,t)); return 2.32*bug*ho*sch; }
  bool imRumpf(vec3 b,float r){ return b.y<3.0&&b.y>-.75&&abs(b.z)<LH+r&&abs(b.x)<halb(b.z,b.y)+r; }`;
