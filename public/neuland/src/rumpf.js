// Rumpfform an einer Stelle beschrieben: Netz, Auftrieb, Begehbarkeit und das Loch im Wasser rechnen alle damit.
// Eine Kogge: flacher, breiter Boden, steile Seiten, voller Bug. Schiffsraum: +z Bug, +y oben, 0 = Boden des Unterdecks, Wasserlinie etwa y = 1.05.
export const LH = 8.2, KIEL = -0.6, WL = 1.05, DECK = 2.35, REL = 3.25, BR = 2.72;
const kl = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = kl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const sprung = z => 0.020 * Math.max(0, z) ** 2 * 0.62 + 0.013 * Math.max(0, -z - 1) ** 2; // Reling steigt zu Bug und Heck
export const bugZ = y => LH * (0.87 + 0.13 * Math.pow(kl((y - KIEL) / (DECK - KIEL)), 0.7)); // Steven fällt nach vorn aus
export function halb(z, y) { // halbe Breite
  const L = z > 0 ? bugZ(y) : LH, u = z / L; if (Math.abs(u) >= 1.0001) return 0; const t = (y - KIEL) / (REL - KIEL), ho = Math.pow(ss(-0.10, 0.42, t), 0.42) * (0.95 + 0.06 * t), bug = u > 0 ? Math.pow(Math.max(0, 1 - Math.pow(u, 2.7)), 0.72) : 1 - 0.24 * u * u, sch = u > 0 ? 1 - 0.40 * ss(0.3, 1, u) * (1 - ss(0.1, 0.8, t)) : 1 - 0.18 * ss(0.45, 1, -u) * (1 - ss(0.1, 0.6, t)); return BR * bug * ho * sch;
}
export const RUMPF = `const float LH=8.2; float rs(float a,float b,float x){ x=clamp((x-a)/(b-a),0.,1.); return x*x*(3.-2.*x); }
  float halb(float z,float y){ float L=z>0.?LH*(.87+.13*pow(clamp((y+.6)/2.95,0.,1.),.7)):LH; float u=z/L; if(abs(u)>1.) return 0.; float t=(y+.6)/3.85, ho=pow(rs(-.10,.42,t),.42)*(.95+.06*t), bug=u>0.?pow(max(0.,1.-pow(u,2.7)),.72):1.-.24*u*u, sch=u>0.?1.-.40*rs(.3,1.,u)*(1.-rs(.1,.8,t)):1.-.18*rs(.45,1.,-u)*(1.-rs(.1,.6,t)); return 2.72*bug*ho*sch; }
  bool imRumpf(vec3 b,float r){ return b.y<3.2&&b.y>-.6&&abs(b.z)<LH+r&&abs(b.x)<halb(b.z,b.y)+r; }`;
