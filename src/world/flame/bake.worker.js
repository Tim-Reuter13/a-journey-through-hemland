// Bakes the fire loops away from the main thread, one kind after another (the small ones first).
import { FLAME_KINDS, bakeFlame } from './fluid.js';
self.onmessage = () => { for (const [name, kind] of Object.entries(FLAME_KINDS)) { const data = bakeFlame(kind); self.postMessage({ name, data }, [data.buffer]); } self.postMessage({ done: true }); };
