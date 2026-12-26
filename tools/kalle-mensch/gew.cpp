#define main alt_main
#include "/home/claude/skulptur/bau.cpp"
#undef main
// Punkte rein (float32 x,y,z + teil), Gewichte (NB), Muskeltreffer (M_N), Nagel raus
int main(int c, char **a) { look(0); FILE *f = fopen(a[1], "rb"); std::vector<float> d; float b[4]; while (fread(b, 4, 4, f) == 4) d.insert(d.end(), b, b + 4); fclose(f); int n = d.size() / 4; std::vector<float> o(n * (NB + M_N + 1)); par(n, [&](int i) { V3 p = v(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); int t = d[i * 4 + 3]; Gw g = gewicht(p, t); float *q = &o[i * (NB + M_N + 1)]; for (int k = 0; k < NB; k++) q[k] = g.w[k]; if (t == 0) { Feld F0 = [](V3 p, F *) { return koerper(p, 0, 0, 7); }; V3 s = p; for (int j = 0; j < 10; j++) { F d = F0(s, 0); V3 gr = grad(F0, s, .0008f); F l = dot(gr, gr); if (l > .1f) s = s - gr * cl(d / std::max(l, .6f), -.004f, .004f) * .8f; } Hit h; memset(&h, 0, sizeof h); koerper(s, &h, 0, 7); for (int k = 0; k < M_N; k++) q[NB + k] = h.w[k]; } });
  f = fopen(a[2], "wb"); fwrite(o.data(), 4, o.size(), f); fclose(f); printf("%d %d %d\n", n, NB, M_N); }
