// Kalles Körper als Distanzfeld: Knochenbasis, jeder Muskel einzeln, Gesicht, Ohren, Hände, Kleidung. Alles von Hand beschrieben.
#pragma once
#include <cmath>
#include <algorithm>
#include <vector>
#include <cstring>
#include <cstdio>
#include <cstdlib>
typedef float F;
struct V3 { F x, y, z; };
static inline V3 v(F x, F y, F z) { return {x, y, z}; }
static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static inline V3 operator*(V3 a, F k) { return {a.x * k, a.y * k, a.z * k}; }
static inline F dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static inline F len(V3 a) { return std::sqrt(dot(a, a)); }
static inline V3 nrm(V3 a) { F l = len(a); return l > 1e-12f ? a * (1 / l) : v(0, 1, 0); }
static inline F cl(F x, F a = 0, F b = 1) { return x < a ? a : x > b ? b : x; }
static inline F mix(F a, F b, F t) { return a + (b - a) * t; }
static inline V3 mix(V3 a, V3 b, F t) { return a + (b - a) * t; }
static inline F ss(F x) { x = cl(x); return x * x * (3 - 2 * x); }
static inline F ss(F a, F b, F x) { return ss((x - a) / (b - a)); }
static inline F G(F x, F s) { return std::exp(-x * x / (2 * s * s)); }
static inline F smin(F a, F b, F k) { F h = std::max(k - std::fabs(a - b), 0.f) / k; return std::min(a, b) - h * h * k * .25f; }
static inline F smax(F a, F b, F k) { return -smin(-a, -b, k); }
static inline F ell(V3 p, V3 c, V3 r) { V3 q = p - c; V3 a = {q.x / r.x, q.y / r.y, q.z / r.z}, b = {a.x / r.x, a.y / r.y, a.z / r.z}; F k0 = len(a), k1 = len(b); return k1 < 1e-6f ? -std::min(r.x, std::min(r.y, r.z)) : k0 * (k0 - 1) / k1; }
static inline F sph(V3 p, V3 c, F r) { return len(p - c) - r; }
static inline F rc(V3 p, V3 a, V3 b, F r0, F r1, F *tt = 0) { V3 ab = b - a; F t = cl(dot(p - a, ab) / dot(ab, ab)); if (tt) *tt = t; return len(p - (a + ab * t)) - mix(r0, r1, t); }
// Quadratische Bézierkurve: nächster Punkt über Abtasten + Newton, dadurch ohne Ringe
static inline F naht(V3 p, V3 a, V3 b, V3 c, V3 &q) { V3 A = a - b * 2.f + c, B = (b - a) * 2.f, E = a - p; F bt = 0, bd = 1e9; for (int i = 0; i <= 4; i++) { F t = i * .25f; V3 r = E + (B + A * t) * t; F d = dot(r, r); if (d < bd) { bd = d; bt = t; } } for (int i = 0; i < 4; i++) { V3 r = E + (B + A * bt) * bt, g = B + A * (2 * bt); F n = dot(r, g), h = dot(g, g) + 2 * dot(r, A); if (h < dot(g, g) * .3f) h = dot(g, g) * .3f; bt = cl(bt - n / h); } q = a + (B + A * bt) * bt; return bt; }
static inline F fern(V3 p, V3 a, V3 b, V3 c, F r) { V3 m = (a + b + c) * .3333f; F R = std::max(len(a - m), std::max(len(b - m), len(c - m))); return len(p - m) - R - r; }
static inline F bez(V3 p, V3 a, V3 b, V3 c, F r0, F r1, F r2, F *tt = 0) { if (!tt) { F w = fern(p, a, b, c, std::max(r0, std::max(r1, r2)) * 1.3f); if (w > .05f) return w; } V3 q; F t = naht(p, a, b, c, q), rm = 2 * r1 - .5f * (r0 + r2); if (tt) *tt = t; return len(p - q) - (r0 * (1 - t) * (1 - t) + 2 * rm * t * (1 - t) + r2 * t * t); }
// Muskel: Spindel entlang einer Kurve, quer zur Faser abgeflacht (n = Dickenrichtung, f = Dicke/Breite)
static inline F mus(V3 p, V3 a, V3 b, V3 c, F r, V3 n, F f, F *tt = 0, F *bw = 0) {
  F w = fern(p, a, b, c, r); if (w > .05f) { if (bw) *bw = 0; return w; } V3 q; F t = naht(p, a, b, c, q); V3 T = nrm((b - a) * (1 - t) + (c - b) * t); n = nrm(n - T * dot(n, T)); V3 d = p - q; F dn = dot(d, n); V3 e = d + n * (dn * (1 / f - 1)); F rr = r * (.30f + .70f * std::pow(std::max(0.f, std::sin(3.14159f * (t * .94f + .03f))), .8f)); F l = len(e), g = l > 1e-7f ? len(d) / l : 1; if (tt) *tt = t; if (bw) *bw = std::pow(std::max(0.f, std::sin(3.14159f * t)), 1.1f); return (l - rr) * std::max(g, f); }
static inline F hash(int x, int y, int z) { unsigned h = (unsigned)x * 374761393u + (unsigned)y * 668265263u + (unsigned)z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return ((h ^ (h >> 16)) & 0xffffff) / 16777215.f; }
static inline F noi(V3 p) { F fx = std::floor(p.x), fy = std::floor(p.y), fz = std::floor(p.z); int X = fx, Y = fy, Z = fz; F u = p.x - fx, w = p.y - fy, t = p.z - fz; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); t = t * t * (3 - 2 * t);
  return mix(mix(mix(hash(X, Y, Z), hash(X + 1, Y, Z), u), mix(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), w), mix(mix(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), mix(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), w), t) * 2 - 1; }

// ── Maße, passend zu Kalles Physikskelett ──
const F SH = .183f, HXX = .095f, ARM = .7f;
struct Look { F mus = 1, fett = 0, kiefer = 1, kinn = 1, nase = 1, braue = .88f, lippe = 1, backe = 0, stirn = 0, hals = 1, augen = 0; } L;
static const F sA = std::sin(ARM), cA = std::cos(ARM);
// Armraum: x seitlich nach außen, y den Arm hinauf (Schulter 0, Ellbogen −0.29, Handgelenk −0.55), z vorn
static inline V3 toArm(V3 p) { F x = p.x - SH, y = p.y - 1.43f; return v(x * cA + y * sA, -(x * sA - y * cA), p.z + .01f); }
static inline V3 fromArm(V3 q) { return v(SH + q.x * cA - q.y * sA, 1.43f + q.x * sA + q.y * cA, q.z - .01f); }

// Muskelgruppen (je Seite). Reihenfolge = Kanal in der Laufzeit
enum { M_PECO, M_PECU, M_DELA, M_DELL, M_DELP, M_BIC, M_TRIL, M_TRIS, M_BRA, M_FLEX, M_EXT, M_BRR, M_TRAO, M_TRAM, M_LAT, M_SCAP, M_ERE, M_SERR, M_OBL, M_ABO, M_ABU, M_SCM, M_N };
struct Hit { F w[M_N]; }; // Bauchanteil jedes Muskels an dieser Stelle

struct Ctx { V3 p, a; F d; Hit *h; };
static inline void add(F &d, F m, F k, Hit *h, int id, F bw) { if (h) { F w = bw * ss(.012f, -.004f, m); if (w > h->w[id]) h->w[id] = w; } d = smin(d, m, k); }

static F armSdf(V3 q, Hit *h) { // Ober- und Unterarm
  F b, m = L.mus, d = rc(q, v(0, .0, 0), v(0, -.29f, 0), .035f + L.fett * .004f, .0305f); V3 X = v(1, 0, 0), Z = v(0, 0, 1);
  // Unterarm: oben rund, am Handgelenk breit und flach
  { V3 e = v(q.x * mix(1.f, 1.34f, ss(-.33f, -.54f, q.y)), q.y, q.z * mix(1.f, .93f, ss(-.33f, -.54f, q.y))); d = smin(d, rc(e, v(0, -.285f, 0), v(0, -.565f, 0), .0325f, .0265f), .02f); }
  add(d, mus(q, v(-.004f, -.045f, .018f), v(-.011f, -.17f, .046f), v(.002f, -.292f, .016f), .0285f * m, Z, .95f, 0, &b), .010f, h, M_BIC, b);
  add(d, mus(q, v(.018f, -.14f, .008f), v(.027f, -.21f, .018f), v(.004f, -.30f, .014f), .0175f * m, X, .8f, 0, &b), .012f, h, M_BRA, b);
  add(d, mus(q, v(-.012f, -.03f, -.018f), v(-.026f, -.15f, -.040f), v(.0f, -.262f, -.022f), .0255f * m, Z, .95f, 0, &b), .010f, h, M_TRIL, b);
  add(d, mus(q, v(.014f, -.045f, -.018f), v(.030f, -.125f, -.034f), v(.004f, -.250f, -.023f), .0225f * m, v(.6f, 0, -.8f), .85f, 0, &b), .010f, h, M_TRIS, b);
  d = smin(d, bez(q, v(0, -.21f, -.030f), v(0, -.25f, -.031f), v(0, -.287f, -.031f), .008f, .010f, .012f), .012f); // Trizepssehne bis zum Ellenhaken
  d = smin(d, sph(q, v(0, -.290f, -.0265f), .0135f), .014f); d = smin(d, sph(q, v(-.0315f, -.281f, -.004f), .0105f), .016f); d = smin(d, sph(q, v(.0285f, -.283f, .0f), .010f), .016f);
  add(d, mus(q, v(.020f, -.245f, .012f), v(.030f, -.345f, .024f), v(.008f, -.475f, .020f), .0205f * m, v(.7f, 0, .7f), .85f, 0, &b), .010f, h, M_BRR, b);
  add(d, mus(q, v(.026f, -.282f, -.006f), v(.034f, -.37f, -.012f), v(.012f, -.505f, -.006f), .0195f * m, X, .85f, 0, &b), .009f, h, M_EXT, b);
  add(d, mus(q, v(-.028f, -.285f, -.002f), v(-.038f, -.37f, .004f), v(-.012f, -.51f, .008f), .0215f * m, X, .9f, 0, &b), .010f, h, M_FLEX, b);
  add(d, mus(q, v(-.014f, -.295f, -.022f), v(-.018f, -.38f, -.026f), v(-.006f, -.51f, -.018f), .017f * m, Z, .9f, 0, &b), .010f, h, M_FLEX, b * .7f);
  d = smin(d, sph(q, v(.011f, -.538f, -.0225f), .0085f), .010f); d = smin(d, sph(q, v(.004f, -.543f, .0245f), .0085f), .012f); // Griffel von Elle und Speiche
  for (int i = 0; i < 2; i++) d = smin(d, rc(q, v(-.0205f, -.48f, .004f + i * .008f), v(-.0195f, -.565f, .003f + i * .006f), .0022f, .0024f), .0045f); // Beugesehnen
  return d;
}
// Finger: Grundgelenk in Armraum, Spreizwinkel
struct Fin { F z, y, l1, l2, r, sp; }; static const Fin FI[4] = {{.031f, -.642f, .045f, .040f, .0082f, .085f}, {.0105f, -.642f, .050f, .045f, .0085f, .02f}, {-.0105f, -.642f, .047f, .042f, .0081f, -.045f}, {-.031f, -.636f, .036f, .033f, .0070f, -.12f}};
static const V3 TA = {-.006f, -.585f, .034f}, TD = {-.1494f, -.7871f, .5984f};
static F finger(V3 p, F l1, F l2, F r, bool dau, F *nail) { // p im Fingerraum: −y zur Spitze, +x Handrücken
  F m = l1, dst = l2 * .54f, lm = l1 + dst, e = l1 + l2; V3 q = v(p.x * 1.04f, p.y, p.z); F d = rc(q, v(0, .004f, 0), v(0, -m, 0), r * 1.06f, r * .97f); d = smin(d, rc(q, v(0, -m, 0), v(0, -lm, 0), r * .97f, r * .90f), .004f); d = smin(d, rc(q, v(0, -lm, 0), v(-.0006f, -(e - r * .84f), 0), r * .90f, r * .80f), .004f);
  d = smin(d, ell(p, v(.0006f, -m, 0), v(r * 1.00f, r * 1.3f, r * 1.02f)), .004f); d = smin(d, ell(p, v(.0004f, -lm, 0), v(r * .91f, r * 1.0f, r * .93f)), .003f); // Knöchel
  d = smin(d, ell(p, v(-r * .20f, -m * .5f, 0), v(r * .90f, m * .42f, r * .92f)), .003f); d = smin(d, ell(p, v(-r * .15f, -(m + lm) * .5f, 0), v(r * .84f, dst * .5f, r * .87f)), .003f); d = smin(d, ell(p, v(-r * .2f, -(e - r * 1.05f), 0), v(r * .74f, r * 1.05f, r * .82f)), .003f); // Polster
  for (int i = 0; i < 3; i++) { F y0 = i == 0 ? m : lm, o = i == 2 ? 0 : 0; d += .00035f * G(p.y + y0 + o + (i - .5f) * .0016f * (i < 2), .00045f) * (p.x > 0 ? .5f * ss(.1f, .6f, p.x / r) : 1.5f * ss(.0f, -.5f, p.x / r)); } // Beugefalten
  if (nail) { F ny = -(e - r * .95f), nx = r * .70f; V3 c = v(nx, ny, 0); F w = r * .70f, l = r * .92f; F u = (p.y - ny) / l, z = p.z / w; F in = std::pow(std::fabs(u), 3.5f) + std::pow(std::fabs(z), 3.f); *nail = p.x > r * .2f ? cl((1 - in) * 6 + .5f) : 0; F rd = mix(r * .90f, r * .80f, cl((-p.y - lm) / (l2 * .46f))); F surf = std::sqrt(std::max(0.f, rd * rd - p.z * p.z * .7f)) + .0006f; d = smin(d, std::max(std::max(std::fabs(p.x - surf + .0004f) - .0007f, std::fabs(p.z) - w * .98f), std::fabs(p.y - ny + .0008f) - l), .0006f); d += .0005f * cl(1 - std::fabs(in - 1.12f) * 5) * (p.x > r * .2f ? 1 : 0); }
  return d; }
static F handSdf(V3 q, F *nail) {
  F d = 1e9; if (nail) *nail = 0;
  { V3 c = v(.0008f, -.606f, 0); V3 a = q - c; F wz = mix(.0385f, .0335f, ss(-.01f, .05f, a.y)); V3 e = v(std::fabs(a.x) - .0035f, std::fabs(a.y) - .024f, std::fabs(a.z) - (wz - .012f)); V3 m = v(std::max(e.x, 0.f), std::max(e.y, 0.f), std::max(e.z, 0.f)); d = len(m) + std::min(std::max(e.x, std::max(e.y, e.z)), 0.f) - .0105f; }
  d = smin(d, rc(v(q.x * 1.3f, q.y, q.z), v(0, -.552f, 0), v(0, -.59f, 0), .0265f, .027f), .016f);
  d = smin(d, ell(q, v(-.0085f, -.598f, -.0255f), v(.0125f, .030f, .012f)), .008f); d = smin(d, bez(q, v(-.006f, -.565f, .017f), v(-.012f, -.585f, .034f), TA + TD * .012f, .012f, .0148f, .0115f), .010f);
  d = smax(d, -ell(q, v(-.030f, -.612f, .002f), v(.0195f, .022f, .015f)), .012f); // hohle Hand
  { V3 a = v(-.0118f, -.575f, .010f), b = v(-.0128f, -.600f, .004f), c = v(-.0122f, -.622f, .024f); d += .0007f * G(std::max(0.f, bez(q, a, b, c, 0, 0, 0)), .0009f) * (q.x < 0); d += .0006f * G(std::max(0.f, bez(q, v(-.012f, -.612f, .034f), v(-.013f, -.612f, 0), v(-.012f, -.625f, -.034f), 0, 0, 0)), .0008f) * (q.x < 0); }
  F f = 1e9, nn = 0; for (int i = 0; i < 4; i++) { const Fin &I = FI[i]; V3 a = v(.0005f, I.y, I.z), o = q - a; F s = std::sin(I.sp), c = std::cos(I.sp); V3 l = v(o.x, o.y * c - o.z * s, o.y * s + o.z * c); F n = 0, dd = finger(l, I.l1, I.l2, I.r, false, nail ? &n : 0); if (n > nn && dd < .002f) nn = n; f = std::min(f, dd);
    d = smin(d, sph(q, v(.0042f, I.y + .002f, I.z * 1.0f), .0094f), .007f); // Mittelhandköpfchen
    d = smin(d, rc(q, v(.0118f, -.574f, I.z * .42f), v(.0128f, I.y + .006f, I.z * .98f), .0013f, .0017f), .0045f); /* Strecksehne */ }
  d = smin(d, f, .0065f);
  { // Daumen: eigene Achsen
    V3 Y = TD * -1.f; V3 X = v(.8f, -.01f, .6f); X = nrm(X - Y * dot(X, Y)); V3 Z = cross(X, Y); V3 o = q - TA, l = v(dot(o, X), dot(o, Y), dot(o, Z)); F n = 0; F dd = finger(l, .045f, .034f, .0106f, true, nail ? &n : 0); if (n > nn && dd < .002f) nn = n; d = smin(d, dd, .008f); }
  if (nail) *nail = nn; return d;
}

// ── Kopf ──
const V3 EYE = {.0315f, 1.667f, .0735f}; const F ER = .0132f;
struct Kopf { F lid = 0; };
static F ohr(V3 p) { // rechts/links gespiegelt; p mit x>0
  // Ohrraum: nach außen ox, nach oben oy, nach hinten oz
  V3 o = p - v(.0735f, 1.663f, -.0095f); F ca = std::cos(.42f), sa = std::sin(.42f); V3 q = v(o.x * ca - (-o.z) * sa, o.y, o.x * sa + (-o.z) * ca); { F c = std::cos(-.13f), s = std::sin(-.13f); q = v(q.x, q.y * c - q.z * s, q.y * s + q.z * c); } if (q.x < -.03f || q.x > .04f || std::fabs(q.y) > .05f || std::fabs(q.z) > .045f) return std::max(.012f, len(q) - .055f);
  F d = ell(q, v(.003f, .003f, .006f), v(.0052f, .0285f, .0165f)); // Platte
  // Helix: vom Ansatz über oben nach hinten zum Läppchen
  F h = bez(q, v(.0045f, .004f, -.0045f), v(.006f, .040f, -.012f), v(.0085f, .0295f, .010f), .0022f, .0027f, .0030f); h = std::min(h, bez(q, v(.0085f, .0295f, .010f), v(.0100f, .018f, .0265f), v(.0072f, -.010f, .0185f), .0030f, .0030f, .0027f)); h = smin(h, bez(q, v(.0072f, -.010f, .0185f), v(.0055f, -.021f, .013f), v(.0045f, -.0285f, .003f), .0027f, .0035f, .0052f), .004f);
  d = smin(d, h, .0045f); d = smin(d, ell(q, v(.0035f, -.0265f, .0005f), v(.0042f, .0085f, .0075f)), .006f);
  // Anthelix mit Gabelung, Antitragus
  F a = bez(q, v(.0060f, -.013f, .0085f), v(.0088f, .002f, .0165f), v(.0074f, .018f, .0065f), .0022f, .0026f, .0020f); a = std::min(a, bez(q, v(.0078f, .010f, .0105f), v(.0078f, .0155f, .006f), v(.0055f, .0135f, -.002f), .0021f, .0018f, .0014f)); d = smin(d, a, .0035f);
  d = smax(d, -ell(q, v(.0110f, .0005f, .0025f), v(.0092f, .0118f, .0082f)), .003f); d = smax(d, -bez(q, v(.0095f, .023f, -.001f), v(.0115f, .022f, .015f), v(.0102f, .002f, .0205f), .0016f, .0024f, .0017f), .002f); // Muschel, Kahn
  d = smin(d, ell(q, v(.0060f, -.0015f, -.0062f), v(.0036f, .0058f, .0034f)), .003f); d = smin(d, ell(q, v(.0062f, -.0125f, .0058f), v(.0032f, .0034f, .0036f)), .003f); // Tragus, Antitragus
  d = smin(d, ell(q, v(-.004f, .0f, .002f), v(.0085f, .020f, .010f)), .004f); d = smax(d, -ell(q, v(.0055f, .0005f, -.0005f), v(.007f, .0038f, .0034f)), .002f); return d; }

static F lidY(F x, bool oben) { // Lidrand in der Vorderansicht: x innen −, außen + (relativ zur Augenmitte), leicht nach außen ansteigend
  F u = (x + .0005f) / .0148f; F k = std::max(0.f, 1 - u * u); return oben ? .00020f + .0054f * std::pow(k, .62f) * (1 - .10f * u) + .0010f * u : -.0002f - .0046f * std::pow(k, .75f) * (1 + .16f * u) + .0010f * u; }

// Gesicht als zusammenhängende Fläche: Abstand von der Kopfachse je Höhe und Winkel (0° vorn … 90° seitlich), nach echten Kopfmaßen
static const int GN = 14; static const F GY[GN] = {1.765f, 1.748f, 1.730f, 1.710f, 1.690f, 1.668f, 1.651f, 1.636f, 1.6205f, 1.606f, 1.594f, 1.582f, 1.568f, 1.553f};
static const F GR[GN][9] = { // 0      15      30      45      60      75      90      105     120
  {.0540f, .0535f, .0525f, .0510f, .0495f, .0485f, .0485f, .050f, .052f}, {.0722f, .0715f, .0695f, .0662f, .0635f, .0625f, .0630f, .064f, .066f}, {.0855f, .0845f, .0813f, .0760f, .0718f, .0702f, .0710f, .072f, .074f}, {.0915f, .0905f, .0870f, .0805f, .0748f, .0722f, .0732f, .074f, .076f},
  {.0935f, .0925f, .0888f, .0812f, .0738f, .0706f, .0716f, .073f, .075f}, {.0850f, .0840f, .0815f, .0770f, .0728f, .0700f, .0697f, .070f, .070f}, {.0850f, .0862f, .0848f, .0792f, .0740f, .0704f, .0690f, .068f, .066f}, {.0868f, .0878f, .0842f, .0762f, .0704f, .0676f, .0668f, .065f, .062f},
  {.0890f, .0882f, .0836f, .0748f, .0676f, .0642f, .0638f, .062f, .058f}, {.0905f, .0886f, .0820f, .0722f, .0644f, .0610f, .0608f, .059f, .055f}, {.0905f, .0881f, .0804f, .0700f, .0618f, .0582f, .0582f, .056f, .052f}, {.0880f, .0856f, .0772f, .0662f, .0582f, .0550f, .0545f, .052f, .048f},
  {.0880f, .0838f, .0722f, .0600f, .0520f, .0485f, .0475f, .045f, .043f}, {.0850f, .0798f, .0665f, .0542f, .0462f, .0422f, .0410f, .040f, .038f}};
static inline F c4(F a, F b, F c, F d, F t) { return b + .5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
static F gesichtR(F th, F y) { F u = cl(th / .2617994f, 0, 7.999f); int k = (int)u; F t = u - k; int i = 0; while (i < GN - 2 && y < GY[i + 1]) i++; F s = cl((y - GY[i]) / (GY[i + 1] - GY[i])); auto Z = [&](int r) { r = r < 0 ? 0 : r > GN - 1 ? GN - 1 : r; const F *q = GR[r]; return c4(q[k ? k - 1 : 1], q[k], q[k + 1], q[k + 2 > 8 ? 8 : k + 2], t); }; return c4(Z(i - 1), Z(i), Z(i + 1), Z(i + 2), s); }
static F kopfSdf(V3 p0, bool mund = true) {
  V3 p = p0; p.x = std::sqrt(p0.x * p0.x + 2.2e-6f); { F un = ss(1.70f, 1.66f, p0.y); p.x += (.0007f * un * std::sin(p0.y * 61.f) + noi(p0 * 17.f) * .0004f) * cl(p0.x / .012f, -1, 1); p.y += .0006f * (p0.x > 0 ? 1.f : -1.f) * ss(.01f, .03f, p.x) * un; } // kein Gesicht ist ganz gleichseitig
  F y = p.y, z = p.z, x = p.x, kj = L.kiefer;
  F d = ell(p, v(0, 1.7025f, -.0085f), v(.0738f, .0855f, .0950f)); d = smin(d, ell(p, v(0, 1.690f, -.030f), v(.0735f, .078f, .0735f)), .03f); // Schädel
  { F th = std::atan2(x, z), yy = cl(y, 1.553f, 1.765f), sk = 1 + (kj - 1) * ss(1.625f, 1.585f, y) * ss(.5f, 1.f, th) + L.backe * 8 * ss(1.67f, 1.62f, y); F R = gesichtR(th, yy) * sk, l = std::sqrt(x * x + z * z); const F e = .002f, dt = .03f; F ry = (gesichtR(th, cl(yy + e, 1.553f, 1.765f)) - gesichtR(th, cl(yy - e, 1.553f, 1.765f))) / (2 * e), rt = (gesichtR(std::min(th + dt, 2.09f), yy) - gesichtR(std::max(th - dt, 0.f), yy)) / (2 * dt * std::max(R, .03f)); F g = (l - R) / std::sqrt(1 + ry * ry + rt * rt);
    g = smax(g, -.0125f - z + .55f * std::max(0.f, y - 1.640f) * -1.f, .014f); F rand = 1.5530f + (.0830f - z) * .42f; g = smax(g, (rand - y) * .92f, .011f); g = smax(g, y - 1.768f, .02f); d = smin(d, g, .016f); }
  d = smin(d, ell(p, v(0, 1.586f, .036f), v(.036f, .020f, .040f)), .024f); // Mundboden
  // Kinn, Kieferwinkel
  d = smin(d, ell(p, v(0, 1.5670f, .0775f + (L.kinn - 1) * .012f), v(.0185f * L.kinn, .0125f * L.kinn, .0128f)), .012f); d = smin(d, ell(p, v(.0082f, 1.5655f, .0805f), v(.0085f, .0078f, .0072f)), .012f); d = smin(d, sph(p, v(.0425f * kj, 1.5965f, .0010f), .0105f), .016f);
  // Jochbein: Kante vom Ohr zur Wange, darunter die Mulde
  d = smin(d, bez(p, v(.0630f, 1.6560f, .010f), v(.0600f, 1.6530f, .042f), v(.0415f, 1.6480f, .0665f), .0045f, .0062f, .0085f), .018f); d += .0008f * G(std::max(0.f, bez(p, v(.0585f, 1.6260f, .020f), v(.0510f, 1.6200f, .046f), v(.0400f, 1.6100f, .062f), 0, 0, 0)), .010f) * (1 - cl(L.backe * 400));
  // Brauenwulst mit Glabella, Augenhöhle
  F br = L.braue; d = smin(d, bez(p, v(.0080f, 1.6840f, .0895f), v(.0290f, 1.6895f, .0905f), v(.0525f, 1.6815f, .0580f), .0055f * br, .0062f * br, .0030f), .016f); d = smin(d, ell(p, v(0, 1.6870f, .0860f), v(.0120f, .0085f, .0095f)), .012f);
  d = smax(d, -ell(p, v(.0305f, 1.6680f, .0985f), v(.0190f, .0116f, .0215f)), .014f); d = smax(d, -ell(p, v(.0165f, 1.6715f, .0960f), v(.0065f, .0075f, .0130f)), .008f);
  // Nase
  F ns = L.nase; { F n = bez(p, v(0, 1.6760f, .0822f), v(0, 1.6540f, .0935f), v(0, 1.6350f, .1025f), .0064f, .0068f * ns, .0068f * ns); n = smin(n, sph(p, v(0, 1.6305f, .1035f), .0074f * ns), .0066f); n = smin(n, sph(p, v(.0040f, 1.6297f, .1043f), .0053f * ns), .005f); // Rücken, Spitze
    n = smin(n, ell(p, v(.0118f * ns, 1.6262f, .0915f), v(.0054f, .0062f, .0092f)), .0068f); n = smin(n, ell(p, v(0, 1.6222f, .0970f), v(.0034f, .0044f, .0085f)), .0045f); n = smin(n, rc(p, v(.0062f, 1.668f, .0795f), v(.0120f, 1.6350f, .0860f), .0076f, .0076f), .012f);
    d = smin(d, n, .0085f); d += .0007f * G(len(p - v(.0184f, 1.6285f, .0885f)) - .0010f, .0022f); // Nasenflügelfurche
    d = smax(d, -ell(p, v(.0066f * ns, 1.6186f, .0960f), v(.0034f, .0046f, .0058f)), .0018f); d = smax(d, -ell(p, v(.0060f * ns, 1.6255f, .0930f), v(.0026f, .0058f, .0042f)), .002f); }
  // Nasolabialfalte, Tränenrinne
  d += .0008f * G(std::max(0.f, bez(p, v(.0225f, 1.6250f, .086f), v(.0290f, 1.6150f, .083f), v(.0325f, 1.6030f, .076f), 0, 0, 0)), .0038f); d += .0007f * G(std::max(0.f, bez(p, v(.0160f, 1.6595f, .084f), v(.0220f, 1.6500f, .084f), v(.0350f, 1.6460f, .074f), 0, 0, 0)), .0026f);
  // Lippen
  { F lp = L.lippe, my = 1.5970f; F bogen = .0013f * G(x - .0058f, .0036f) - .0010f * G(x, .0024f); V3 a = v(0, my + .0030f, .0905f), b = v(.0135f, my + .0038f, .0895f), c = v(.0255f, my - .0004f, .0800f); F o = bez(v(p.x, p.y - bogen, p.z), a, b, c, .0045f * lp, .0040f * lp, .0010f), u = bez(p, v(0, my - .0046f, .0892f), v(.0140f, my - .0052f, .0885f), v(.0245f, my - .0010f, .0800f), .0053f * lp, .0047f * lp, .0010f);
    d = smin(d, o, .0045f); d = smin(d, u, .0040f); d += .0007f * G(x, .0030f) * ss(my + .008f, my + .012f, y) * ss(1.6215f, 1.618f, y) * ss(.08f, .087f, z); /* Philtrum */
    d += .0012f * G(y - 1.5830f, .0035f) * G(x, .0140f) * ss(.07f, .082f, z); /* Lippenkinnfurche */ d = smin(d, sph(p, v(.0290f, my - .0010f, .0720f), .0060f), .012f); d += .0008f * G(len(v(x - .0272f, y - my + .0008f, 0)), .0018f) * ss(.05f, .06f, z);
    if (mund) { F sp = std::fabs(y - (my + .0006f * G(x, .004f) - .0005f * G(x - .009f, .006f) - .0014f * ss(.015f, .026f, x))) - .00070f * cl(1.05f - std::pow(x / .0240f, 4.f)); F sl = std::max(sp, std::max(x - .0245f, .060f - z)); d = smax(d, -sl, .0012f); d = smax(d, -ell(p, v(0, my - .002f, .0525f), v(.0235f, .0160f, .0290f)), .002f); } }
  // Lider: eine Hautschale um den Augapfel, darin die Lidspalte
  { V3 e = p - EYE; F r = len(e); F sch = std::fabs(r - .01445f) - .00105f; sch = std::max(sch, -e.z + .001f); F ho = ell(p, v(EYE.x + .0005f, EYE.y + .0004f, EYE.z), v(.0182f, .0148f, .0156f)); d = smin(d, ho, .0065f); d = smax(d, -(r - .01335f), .0004f); d = smin(d, std::max(sch, std::fabs(e.y) - .013f), .0022f);
    d += .0011f * G(e.y - (.0090f - .10f * e.x - .0000f) + 14.f * e.x * e.x, .0009f) * ss(.0185f, .012f, std::fabs(e.x)) * ss(0.f, .006f, e.z); // Lidfalte
    d += .0005f * G(e.y + .0098f - 9.f * e.x * e.x, .0014f) * ss(.018f, .010f, std::fabs(e.x)) * ss(0.f, .006f, e.z); // Falte unter dem Auge
    F ex = -e.x; ex = e.x; F up = lidY(ex, true), lo = lidY(ex, false); F sp = std::max(e.y - up, lo - e.y); sp = std::max(sp, std::fabs(ex + .0005f) - .0148f); sp *= .8f; sp = std::max(sp, .004f - e.z); d = smax(d, -sp, .0009f);
    d = smin(d, ell(p, v(EYE.x - .0148f, EYE.y - .0006f, EYE.z + .0062f), v(.0022f, .0018f, .0020f)), .0010f); /* Tränenkarunkel */ }
  d = smin(d, ohr(p), .0035f);
  d += .00008f * noi(p0 * 160.f) * ss(1.70f, 1.66f, y); return d; }

// ── Hals und Rumpf ──
// Umriss: halbe Breite, Tiefe vorn, Tiefe hinten je Höhe
static const F PY[14] = {1.50f, 1.46f, 1.42f, 1.37f, 1.31f, 1.25f, 1.19f, 1.13f, 1.08f, 1.03f, .98f, .93f, .88f, .83f};
static const F PW[14] = {.128f, .150f, .164f, .170f, .165f, .154f, .143f, .1360f, .1375f, .1470f, .1590f, .1680f, .1700f, .166f};
static const F PF[14] = {.030f, .050f, .070f, .086f, .092f, .089f, .084f, .0800f, .0790f, .0790f, .0790f, .0780f, .076f, .072f};
static const F PB[14] = {.076f, .092f, .102f, .108f, .106f, .097f, .084f, .0740f, .0740f, .0840f, .0980f, .1120f, .118f, .114f};
static inline F cr(const F *T, F y) { int i = 0; while (i < 11 && y < PY[i + 1]) i++; if (i < 1) i = 1; if (i > 11) i = 11; F t = cl((y - PY[i]) / (PY[i + 1] - PY[i]), i == 1 ? -1.f : 0.f, 1.f), a = T[i - 1], b = T[i], c = T[i + 1], d = T[i + 2]; if (t < 0) return b + (b - a) * t; return b + .5f * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); }
static F umriss(V3 p, F ex) { F y = cl(p.y, .80f, 1.50f), W = cr(PW, y) + ex, A = cr(PF, y) + ex, B = cr(PB, y) + ex; W += L.fett * .012f * G(y - 1.03f, .10f); A += L.fett * .030f * G(y - 1.09f, .085f); F zc = (A - B) * .5f, D = (A + B) * .5f, x = p.x, z = p.z - zc, n = 2.35f; F r = std::pow(std::pow(std::fabs(x) / W, n) + std::pow(std::fabs(z) / D, n), 1 / n), l = std::sqrt(x * x + z * z); if (r < 1e-3f) return -std::min(W, D); return l * (1 - 1 / r) * .92f; }
static F rumpfSdf(V3 p0, Hit *h) {
  V3 p = p0; p.x = std::sqrt(p0.x * p0.x + 4e-6f) + noi(p0 * 9.f) * .0012f; F x = p.x, y = p.y, z = p.z, b, m = L.mus, f = L.fett, dk = .4f + .6f * m; V3 X = v(1, 0, 0), Z = v(0, 0, 1);
  F d = umriss(p, 0); { F o = y - 1.462f + x * .10f; d = smax(d, o, .05f); d = smax(d, .84f - y, .02f); }
  d = smin(d, bez(p, v(.05f, 1.452f, -.034f), v(.12f, 1.450f, -.026f), v(.178f, 1.436f, -.012f), .046f, .046f, .044f), .035f);
  // Hals
  d = smin(d, rc(p, v(0, 1.440f, -.026f), v(0, 1.605f, -.014f), .0585f * L.hals, .0505f * L.hals), .035f); d = smin(d, ell(p, v(0, 1.5300f, .0375f), v(.0095f, .0145f, .0095f)), .016f); d = smin(d, rc(p, v(0, 1.52f, .030f), v(0, 1.462f, .022f), .0120f, .0125f), .016f);
  add(d, mus(p, v(.060f, 1.626f, -.016f), v(.052f, 1.535f, .014f), v(.011f, 1.4530f, .036f), .0130f, v(.7f, 0, .7f), .8f, 0, &b), .012f, h, M_SCM, b); d = smax(d, -sph(p, v(0, 1.4600f, .0560f), .0120f), .018f);
  // Trapez: vom Hinterkopf über den Nacken zur Schulterhöhe, dann die flache Raute im Rücken
  add(d, mus(p, v(.016f, 1.600f, -.046f), v(.048f, 1.492f, -.048f), v(.168f, 1.458f, -.026f), .036f * dk, nrm(v(.35f, .75f, -.5f)), .72f, 0, &b), .024f, h, M_TRAO, b);
  add(d, ell(p, v(.052f, 1.418f, -.082f), v(.066f, .036f, .0275f * dk)), .018f, h, M_TRAM, 1); add(d, mus(p, v(.012f, 1.195f, -.086f), v(.034f, 1.320f, -.098f), v(.098f, 1.405f, -.088f), .042f, Z, .42f * dk, 0, &b), .016f, h, M_TRAM, b * .9f);
  // Schulterblatt: Untergrätenmuskel, großer Rundmuskel, Gräte
  add(d, mus(p, v(.074f, 1.325f, -.086f), v(.112f, 1.366f, -.093f), v(.176f, 1.402f, -.054f), .044f, nrm(v(.25f, 0, -1)), .50f * dk, 0, &b), .014f, h, M_SCAP, b); add(d, mus(p, v(.110f, 1.290f, -.078f), v(.150f, 1.322f, -.076f), v(.194f, 1.372f, -.040f), .029f * dk, nrm(v(.5f, 0, -.85f)), .72f, 0, &b), .014f, h, M_SCAP, b * .8f); d = smin(d, bez(p, v(.050f, 1.408f, -.094f), v(.110f, 1.432f, -.097f), v(.172f, 1.456f, -.046f), .0055f, .0060f, .0075f), .016f);
  // Rückenstrecker mit der Rinne dazwischen, breiter Rückenmuskel
  add(d, bez(p, v(.029f, .950f, -.080f), v(.031f, 1.085f, -.0530f), v(.035f, 1.270f, -.076f), .021f, .030f * dk, .022f), .030f, h, M_ERE, ss(.95f, 1.03f, y) * ss(1.30f, 1.18f, y)); d += (.0052f - .0034f * ss(1.22f, 1.08f, y)) * G(x, .0110f) * ss(-.03f, -.06f, z) * ss(1.50f, 1.40f, y) * ss(.93f, .99f, y); d -= .0011f * G(x, .005f) * ss(-.03f, -.06f, z) * (.5f + .5f * std::cos(y * 190)) * ss(1.46f, 1.40f, y) * ss(1.0f, 1.08f, y);
  add(d, mus(p, v(.172f, 1.365f, -.026f), v(.172f, 1.225f, -.040f), v(.066f, 1.040f, -.056f), .070f, nrm(v(.70f, 0, -.7f)), .42f * dk, 0, &b), .034f, h, M_LAT, b);
  d = smax(d, -ell(p, v(.046f, .995f, -.110f), v(.009f, .010f, .008f)), .020f); // Grübchen über dem Kreuzbein
  add(d, ell(p, v(.078f, .895f, -.072f), v(.080f, .085f, .066f)), .035f, h, M_ERE, 0); d += .006f * G(x, .008f) * ss(-.05f, -.08f, z) * ss(.96f, .92f, y);
  // Schlüsselbein mit Gruben darüber und darunter
  d = smin(d, bez(p, v(.014f, 1.4500f, .0400f), v(.082f, 1.4500f, .0640f), v(.170f, 1.4640f, .0060f), .0074f, .0058f, .0070f), .012f); d += .0050f * G(len(v((x - .078f) * .6f, y - 1.4700f, 0)), .013f) * ss(0.f, .03f, z) * (1 - f * .6f); d += .0018f * G(len(v((x - .110f) * .7f, y - 1.432f, 0)), .012f) * ss(0.f, .03f, z);
  // Großer Brustmuskel: fächerförmige Platte, unterer Rand, Zug zur Achsel
  { V3 c = v(.082f, 1.3700f, .058f), o = p - c; F s = std::sin(.42f), k = std::cos(.42f); V3 q = v(o.x * k - o.z * s, o.y, o.x * s + o.z * k); { F s2 = std::sin(.20f), k2 = std::cos(.20f); q = v(q.x * k2 + q.y * s2, -q.x * s2 + q.y * k2, q.z); } F pe = ell(q, v(0, 0, 0), v(.088f, .066f, .0475f * dk)); pe = smax(pe, -(q.y + .0540f - q.x * q.x * 3.2f), .016f); F ob = ss(1.35f, 1.41f, y); F w0 = ss(.0f, .02f, x); if (h) { F w = ss(.014f, -.004f, pe) * w0; h->w[M_PECO] = std::max(h->w[M_PECO], w * ob); h->w[M_PECU] = std::max(h->w[M_PECU], w * (1 - ob)); } d = smin(d, pe, .014f); add(d, mus(p, v(.115f, 1.398f, .060f), v(.175f, 1.412f, .054f), v(.226f, 1.380f, .014f), .044f * dk, v(.3f, .1f, 1), .72f, 0, &b), .030f, h, M_PECO, b * .6f);
    d += .0045f * G(x, .0085f) * ss(1.28f, 1.32f, y) * ss(1.46f, 1.42f, y) * ss(.02f, .06f, z); F nn = len(v(x - .1040f, y - 1.3290f, 0)); d -= (.0022f * G(nn, .0030f) + .0008f * G(nn, .0105f)) * ss(.04f, .07f, z); }
  // Sägemuskel: Zacken über den Rippen
  for (int i = 0; i < 4; i++) { F yy = 1.292f - i * .031f; add(d, mus(p, v(.112f - i * .004f, yy - .014f, .066f - i * .002f), v(.143f - i * .004f, yy + .004f, .044f), v(.153f - i * .002f, yy + .024f, .004f), .0155f, nrm(v(.8f, 0, .6f)), .62f * dk, 0, &b), .010f, h, M_SERR, b); }
  // Schräge Bauchmuskeln
  add(d, mus(p, v(.128f, 1.200f, .022f), v(.138f, 1.100f, .032f), v(.092f, .985f, .055f), .050f, nrm(v(.75f, 0, .6f)), .45f * dk, 0, &b), .024f, h, M_OBL, b); add(d, mus(p, v(.100f, 1.040f, -.050f), v(.146f, 1.060f, -.006f), v(.112f, 1.022f, .045f), .040f, X, .50f, 0, &b), .024f, h, M_OBL, b * .6f);
  { // Gerader Bauchmuskel: Streifen mit weißer Linie und Quersehnen
    F fl = cl(1 - f * 1.5f), yq = y + (p0.x > 0 ? .003f : -.002f); F e = ell(p, v(.0335f, 1.150f, .0480f), v(.0375f, .165f, .0405f * dk)); F bauch = ss(.010f, -.004f, e); if (h) { F o = ss(1.12f, 1.18f, y); h->w[M_ABO] = std::max(h->w[M_ABO], bauch * o); h->w[M_ABU] = std::max(h->w[M_ABU], bauch * (1 - o)); } d = smin(d, e, .016f); F vo = ss(.03f, .06f, z);
    d += .0042f * fl * G(x, .0055f) * ss(1.02f, 1.10f, y) * ss(1.30f, 1.26f, y) * vo; for (int i = 0; i < 3; i++) d += .0034f * fl * G(yq - 1.2230f + i * .0560f - .12f * (x - .03f) * (i - 1), .0052f) * ss(.078f, .058f, x) * vo; d += .0032f * fl * G(x - .0700f + std::max(0.f, 1.18f - y) * .10f, .0080f) * ss(.98f, 1.06f, y) * ss(1.27f, 1.23f, y) * vo;
    d += .0075f * G(len(v(x, (y - 1.0750f) * .75f, 0)), .0050f) * vo + f * .004f * G(len(v(x * .6f, y - 1.075f, 0)), .011f) * vo; d += .0050f * (1 - f * .5f) * G(std::max(0.f, bez(p, v(.140f, 1.015f, .040f), v(.105f, .960f, .070f), v(.045f, .900f, .080f), 0, 0, 0)), .011f); /* Leistenfurche */ }
  d -= .0030f * G(std::max(0.f, bez(p, v(.018f, 1.283f, .086f), v(.066f, 1.262f, .092f), v(.114f, 1.175f, .056f), 0, 0, 0)), .0090f) * (1 - f); // Rippenbogen
  for (int i = 0; i < 4; i++) d -= .0011f * (1 - f) * G(y - 1.262f + i * .030f + .25f * (.16f - x), .0065f) * ss(.09f, .13f, x) * ss(-.07f, -.02f, z) * ss(.06f, .03f, z); // Rippen an der Flanke
  // Deltamuskel: drei Köpfe
  d = smin(d, ell(p, v(.200f, 1.418f, -.010f), v(.046f, .046f, .050f)), .02f);
  add(d, mus(p, v(.138f, 1.4500f, .028f), v(.214f, 1.4480f, .056f), v(.280f, 1.3420f, .010f), .034f * dk, nrm(v(.35f, .3f, .9f)), .85f, 0, &b), .013f, h, M_DELA, b); add(d, mus(p, v(.176f, 1.4580f, -.010f), v(.262f, 1.4680f, -.012f), v(.286f, 1.3400f, -.010f), .035f * dk, nrm(v(.8f, .6f, 0)), .85f, 0, &b), .013f, h, M_DELL, b); add(d, mus(p, v(.128f, 1.4360f, -.062f), v(.216f, 1.4380f, -.082f), v(.280f, 1.3400f, -.026f), .034f * dk, nrm(v(.35f, .3f, -.9f)), .85f, 0, &b), .013f, h, M_DELP, b);
  return d; }

static F koerper(V3 p, Hit *h, F *nail, int was) { // was: 1 Rumpf+Arme, 2 Kopf, 4 Hände
  if (nail) *nail = 0; V3 a = v(std::fabs(p.x), p.y, p.z); V3 q = toArm(a); F d = 1e9;
  if (was & 1) { if (a.x < .36f) d = rumpfSdf(p, h); if (q.y < .04f) { F ar = armSdf(q, h); d = d > 1e8 ? ar : smin(d, ar, .016f); } }
  if ((was & 4) && q.y < -.50f && std::fabs(q.x) < .1f) { F hd = handSdf(q, nail); d = d > 1e8 ? hd : smin(d, hd, .010f); }
  if (was & 2) { if (p.y > 1.49f) { F k = kopfSdf(p); d = d > 1e8 ? k : smin(d, k, .016f); } }
  return d; }

// ── Kleidung ──
static inline F grat(V3 p) { F n = noi(p); return 1 - 2 * std::fabs(n); } // Faltenrücken
static const F HF[14] = {.030f, .052f, .078f, .098f, .108f, .109f, .107f, .1050f, .1030f, .1020f, .1010f, .1000f, .1000f, .100f}; // hängender Stoff vorn
static const F HB[14] = {.076f, .094f, .110f, .121f, .1230f, .1190f, .1130f, .1090f, .1090f, .1130f, .1180f, .1240f, .1250f, .125f};
static const F HW[14] = {.128f, .150f, .168f, .178f, .178f, .173f, .168f, .1650f, .1650f, .1680f, .1730f, .1780f, .1780f, .178f};
static F hemd(V3 p, F *rand = 0) { // Abstand; rand > 0 heißt außerhalb des Stoffs
  V3 a = v(std::fabs(p.x), p.y, p.z), q = toArm(a); F y = cl(p.y, .80f, 1.50f), W = cr(HW, y), A = cr(HF, y) + L.fett * .022f * G(y - 1.08f, .1f), B = cr(HB, y); W += (L.mus - 1) * .02f + L.fett * .006f; F zc = (A - B) * .5f, D = (A + B) * .5f, z = p.z - zc, r = std::pow(std::pow(std::fabs(a.x) / W, 2.3f) + std::pow(std::fabs(z) / D, 2.3f), 1 / 2.3f), l = std::sqrt(a.x * a.x + z * z); F hu = r < 1e-3f ? -.1f : l * (1 - 1 / r) * .92f; hu = smax(hu, p.y - 1.455f + a.x * .12f, .05f);
  F dk = .4f + .6f * L.mus, d = smin(hu, ell(a, v(.088f, 1.3750f, .052f), v(.098f, .078f, .0590f * dk)), .035f); // weicher Körper darunter: nur was den Stoff wirklich trägt
  d = smin(d, bez(a, v(.045f, 1.4500f, -.034f), v(.115f, 1.4540f, -.028f), v(.190f, 1.4320f, -.012f), .0495f, .0515f, .060f * dk), .03f); d = smin(d, ell(a, v(.105f, 1.365f, -.075f), v(.090f, .085f, .050f * dk)), .04f); d = smin(d, sph(a, v(.208f, 1.412f, -.008f), .0585f * dk), .03f);
  F ae = rc(v(q.x + .004f, q.y, q.z), v(-.008f, -.02f, 0), v(-.006f, -.24f, -.002f), .0625f + (L.mus - 1) * .02f, .0605f + (L.mus - 1) * .03f); d = smin(d, ae, .028f); { F k = a.x < .36f ? rumpfSdf(p, 0) - .0055f : 1e9f; if (q.y < .04f) k = std::min(k, armSdf(q, 0) - .0060f); d = smin(d, k, .012f); } // nichts vom Körper sticht durch
  // Falten: hängend vom Brustkorb, Zug zur Achsel, Stauchung in der Taille, Ärmel quer
  F f = 0, ru = ss(.24f, .16f, a.x); f += .0036f * grat(v(p.x * 17 + 3, p.y * 3.2f, p.z * 13)) * ss(1.33f, 1.15f, p.y) * ru; V3 ac = v(a.x - .165f, p.y - 1.345f, p.z * .6f); F al = len(ac), aw = std::atan2(ac.y, -ac.x); f += .0030f * grat(v(aw * 2.1f + (p.x > 0 ? 7 : 0), al * 9, p.z * 9 + 5)) * G(al - .085f, .038f) * ss(.03f, .07f, al) * ru; f += .0040f * grat(v(p.x * 5 + 11, p.y * 24 + p.x * 9 * (p.z > 0 ? 1 : -1), p.z * 6)) * G(p.y - 1.02f, .065f) * ru; f += .0030f * grat(v(q.x * 9 + (p.x > 0 ? 4 : 0), q.y * 26 + q.x * 14, q.z * 10)) * ss(-.02f, -.09f, q.y) * ss(.16f, .22f, a.x);
  d -= f; F ne = p.y < 1.36f ? -.2f : (1 - std::sqrt(p.x * p.x / (.088f * .088f) + (p.z + .006f) * (p.z + .006f) / (.066f * .066f))) * .075f;
  F ra = std::max(std::max(.925f - .012f * p.z / .1f - p.y, a.x > .2f ? -.205f - q.y : -.2f), ne); if (rand) *rand = ra;
  d += .0045f * ss(-.0045f, .0005f, ra); d -= .0009f * G(ra + .019f, .0012f) * (ne < -.1f) + .0012f * ss(-.020f, -.018f, ra) * (ne > -.03f) * (ra == ne); return d; }
static F jeans(V3 p, F *rand = 0) {
  V3 a = v(std::fabs(p.x), p.y, p.z); F x = a.x, y = p.y, z = p.z, sd = p.x > 0 ? 1 : 0;
  F hu = umriss(p, .0095f + L.fett * .002f); { V3 e = v(std::sqrt(x * x + 4e-6f), y, z); hu = smin(hu, ell(e, v(.076f, .895f, -.070f), v(.088f, .093f, .074f)), .03f); } hu = smax(hu, .845f - y, .03f); F dm = (L.mus - 1) * .03f;
  F t = cl((.93f - y) / .86f), lr = y > .505f ? mix(.0660f, .0880f + dm, ss(.505f, .86f, y)) : mix(.0665f, .0655f, ss(.505f, .12f, y)); F cx = .0940f + .003f * ss(.6f, .3f, y), cz = y > .505f ? mix(.004f, -.004f, ss(.505f, .85f, y)) : mix(.004f, -.010f, ss(.505f, .30f, y)); F ox = x - cx, oz = z - cz; (void)t; F ho = oz > 0 ? 1.f : .94f; F lg = std::sqrt(ox * ox * 1.06f + oz * oz * ho) - lr - .006f * G(y - .345f, .07f) * ss(0.f, -.03f, oz) - .004f * G(y - .505f, .035f) * ss(0.f, .03f, oz); lg = std::max(lg, y - .95f); lg = smax(lg, .055f - y, .004f);
  F d = smin(hu, lg, .030f); F f = 0; F lw = ss(.93f, .84f, y); // Falten: Knie, Schritt, Saum
  f += .0052f * grat(v(p.x * 9 + 2, y * 25 + ox * 14, z * 12)) * G(y - .485f, .070f) * mix(1.f, .55f, ss(-.02f, .04f, oz)); f += .0050f * grat(v(p.x * 11 + 9, y * 34 + oz * 11 + ox * 8, z * 9)) * ss(.30f, .10f, y); V3 sc = v(x, y - .850f, z * .5f); F sl = len(sc), sw = std::atan2(sc.y, sc.x); f += .0042f * grat(v(sw * 2.6f + sd * 5, sl * 9, (z > 0 ? 3.f : 8.f))) * G(sl - .080f, .042f) * ss(.02f, .06f, sl); f += .0022f * grat(v(p.x * 14, y * 4, z * 13 + sd * 3)) * lw * ss(.45f, .6f, y);
  d -= f * ss(.99f, .95f, y); d -= .0010f * G(std::fabs(oz + .004f), .0022f) * ss(.96f, .93f, y) * (std::fabs(ox) > .04f); // Naht
  F an = std::atan2(z, x); (void)an; if (y > .86f && y < 1.0f) { F tk = z > 0 ? std::max(0.f, bez(v(x, y, 0), v(.066f, .975f, 0), v(.082f, .925f, 0), v(.135f, .915f, 0), 0, 0, 0)) : 1; d += .0020f * G(tk, .0022f); if (z < -.02f) { V3 b = v(x - .072f, y - .900f, 0); F e = std::max(std::fabs(b.x) - .036f, std::max(b.y - .040f, -b.y - .042f + std::fabs(b.x) * .3f)); d -= .0018f * ss(.0010f, -.0008f, e); } if (z > .03f) d -= .0016f * ss(.016f, .014f, std::fabs(p.x - .007f)) * ss(.885f, .90f, y); }
  if (y > .955f) d = mix(d, hu, ss(.955f, .975f, y)); F bu = ss(.978f, .9795f, y) * ss(1.0165f, 1.015f, y); d -= .0020f * bu; F gu = ss(.9835f, .9845f, y) * ss(1.0105f, 1.0095f, y); d -= .0026f * gu; // Bund, Gürtel
  if (z > .05f) { F bx = std::max(std::fabs(p.x) - .0205f, std::fabs(y - .997f) - .0165f), bi = std::max(std::fabs(p.x) - .0150f, std::fabs(y - .997f) - .0110f); d -= .0030f * ss(.0008f, -.0008f, bx) * (1 - .75f * ss(.0006f, -.0006f, bi)); }
  F ra = std::max(y - 1.0170f, .066f - y); if (rand) *rand = ra; d += .004f * ss(-.0035f, .0005f, ra); return d; }
static F schuh(V3 p0, F *rand = 0) { V3 p = v(std::fabs(p0.x) - .097f, p0.y, p0.z); { F c = std::cos(.10f), s = std::sin(.10f); F z = p.z + .04f; p = v(p.x * c - z * s, p.y, p.x * s + z * c - .04f); } F x = p.x, y = p.y, z = p.z;
  F wz = z < .03f ? mix(.0315f, .0375f, ss(-.06f, .03f, z)) : mix(.0375f, .0455f, ss(.03f, .10f, z)); F so; { F cz = cl(z, -.042f, .128f); V3 e = v(x - .004f * ss(.02f, .12f, z), 0, z - cz); F l = std::sqrt(e.x * e.x + e.z * e.z) - wz - .002f; F top = .0265f + .007f * ss(.09f, .17f, z) + .004f * ss(-.03f, -.08f, z); F yb = .004f * ss(.12f, .175f, z) * 2.f; so = smax(l, std::max(y - top, yb - y), .006f); so += .0009f * G(y - top + .0065f, .0009f); so += .0011f * (std::fabs(std::sin(z * 420)) > .6f) * ss(.008f, .003f, y); }
  F o = ell(p, v(0, .046f, -.040f), v(.0345f, .050f, .0430f)); o = smin(o, ell(p, v(0, .052f, .030f), v(.0375f, .046f, .0800f)), .02f); o = smin(o, ell(p, v(.004f, .034f, .1100f), v(.0440f, .0330f, .0600f)), .02f); o = smin(o, rc(p, v(0, .055f, -.018f), v(0, .104f, -.022f), .0400f, .0385f), .018f); o = smax(o, y - (.106f - .35f * std::max(0.f, z + .02f) + .010f * ss(-.03f, -.06f, z)), .004f); o = smax(o, .012f - y, .004f);
  { F k = ss(.035f, .040f, z) * ss(.11f, .10f, z); F m = std::fabs(x) - .0145f; o += .0022f * k * G(m, .0016f) * (y > .05f); for (int i = 0; i < 5; i++) { F zz = .040f + i * .0145f, yy = .0965f - .37f * (zz - .04f); o = smin(o, rc(p, v(-.0190f, yy - .008f, zz), v(.0190f, yy - .008f, zz + (i % 2 ? .003f : -.003f)), .0021f, .0021f) , .0012f); } }
  o += .0012f * G(z - .112f + x * x * 9, .0011f) * (y > .03f); o -= .0010f * ss(.0008f, -.0008f, std::max(std::fabs(z + .0f - (y - .05f) * .4f) - .009f, std::fabs(y - .055f) - .022f)) * (std::fabs(x) > .02f); F d = smin(so, o, .0022f); if (rand) *rand = -1; return d; }
