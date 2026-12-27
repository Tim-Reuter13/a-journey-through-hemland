// Rechenkern in WebAssembly (werk/kern/kern.c) für Stoff, Haare und Mimik. Felder, die er braucht, liegen in seinem Speicher.
// Geht das auf einem Gerät nicht, rechnen kleidung.js, hair.js und koerper.js wie bisher in JavaScript.
let mem = null, frei = 0; export let kern = null;
export async function ladeKern(url) { try { const m = new WebAssembly.Memory({ initial: 512 }), r = await WebAssembly.instantiate(await (await fetch(url)).arrayBuffer(), { env: { memory: m } }); mem = m; frei = (r.instance.exports.__heap_base.value + 15) & ~15; kern = r.instance.exports; } catch (e) { console.warn('Ohne WebAssembly-Kern, etwas langsamer:', e); } }
export function feld(T, n) { const b = n * T.BYTES_PER_ELEMENT; if (!kern || frei + b > mem.buffer.byteLength) return new T(n); const a = new T(mem.buffer, frei, n); frei = (frei + b + 15) & ~15; return a; }
export const drin = (...L) => !!kern && L.every(a => a.buffer === mem.buffer);
export const zeiger = a => a.byteOffset;
