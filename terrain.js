// ============================================================
// RELIEVE DE CHILE
// Convierte chile.svg en un terreno 3D: cordillera, volcanes, lagos,
// biomas y vegetacion. La luz y las sombras del terreno se calculan UNA
// vez y quedan horneadas en los colores de vertice, asi el telefono no
// paga sombras en tiempo real.
//
// Ejes: +X este, +Z sur, +Y arriba. 1 unidad = 1 unidad del SVG (~6 km).
// ============================================================

import * as THREE from 'three';

const CX = 306.26825;
const CZ = 354.361025;
const WALL_BOTTOM = -1.6;

// ------------------------------------------------------------
// Proyeccion: el SVG es Mercator (ver mapsvg:geoViewBox)
// ------------------------------------------------------------
const PX_PER_RAD = 612.5365 / ((109.449403 - 66.416233) * Math.PI / 180);
const merc = lat => Math.asinh(Math.tan(lat * Math.PI / 180));
const MERC_TOP = merc(-17.500036);

export function lonLatToXZ(lon, lat) {
    return [
        (lon + 109.449403) * Math.PI / 180 * PX_PER_RAD - CX,
        (MERC_TOP - merc(lat)) * PX_PER_RAD - CZ,
    ];
}
const zToLat = z => Math.atan(Math.sinh(MERC_TOP - (z + CZ) / PX_PER_RAD)) * 180 / Math.PI;

// ------------------------------------------------------------
// Utilidades
// ------------------------------------------------------------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function hash(ix, iz) {
    let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    let fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fz = fz * fz * (3 - 2 * fz);
    return mix(
        mix(hash(ix, iz), hash(ix + 1, iz), fx),
        mix(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
}
const ridge = (x, z) => 1 - Math.abs(noise(x, z) * 2 - 1);

function rng(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), s | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ------------------------------------------------------------
// Lectura del SVG (solo usa m/l/h/v/z, no hace falta SVGLoader)
// ------------------------------------------------------------
function parsePath(d) {
    const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
    const rings = [];
    let ring = null, cmd = '', x = 0, y = 0, sx = 0, sy = 0, i = 0;
    while (i < tok.length) {
        if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
        const rel = cmd === cmd.toLowerCase();
        switch (cmd.toLowerCase()) {
            case 'z':
                x = sx; y = sy; ring = null;
                continue;
            case 'h': x = (rel ? x : 0) + +tok[i++]; break;
            case 'v': y = (rel ? y : 0) + +tok[i++]; break;
            case 'm': case 'l':
                x = (rel ? x : 0) + +tok[i++];
                y = (rel ? y : 0) + +tok[i++];
                break;
            default: throw new Error('Comando SVG no soportado: ' + cmd);
        }
        if (cmd === 'm' || cmd === 'M') {
            ring = []; rings.push(ring);
            sx = x; sy = y;
            cmd = rel ? 'l' : 'L';
        } else if (!ring) {
            ring = [[x, y]]; rings.push(ring);
        }
        ring.push([x, y]);
    }
    return rings;
}

const signedArea = r => {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
    return a / 2;
};

function inRing(r, x, z) {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const a = r[i], b = r[j];
        if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
}

export function parseRegions(svg) {
    const out = new Map();
    for (const tag of svg.match(/<path[^>]*>/g) || []) {
        const id = /\sid="([^"]+)"/.exec(tag)?.[1];
        const d = /\sd="([^"]+)"/.exec(tag)?.[1];
        if (!id || !d) continue;
        const rings = [];
        for (const raw of parsePath(d)) {
            const r = [];
            for (const p of raw) {
                const q = [p[0] - CX, p[1] - CZ], l = r[r.length - 1];
                if (!l || Math.hypot(l[0] - q[0], l[1] - q[1]) > 0.02) r.push(q);
            }
            while (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.02) r.pop();
            if (r.length < 3) continue;
            const a = signedArea(r);
            if (Math.abs(a) < 0.12) continue;        // islotes invisibles
            if (a < 0) r.reverse();
            rings.push(r);
        }
        out.set(id, rings);
    }
    return out;
}

// ------------------------------------------------------------
// Geografia: hitos reales [lon, lat, ...]
// ------------------------------------------------------------
const VOLCANOES = [ // lon, lat, altura extra, radio
    [-69.32, -18.20, 2.6, 2.0], [-68.83, -19.15, 1.9, 1.8], [-68.2, -21.3, 1.8, 1.8],
    [-67.95, -22.83, 2.6, 2.0], [-68.53, -24.72, 2.6, 2.2], [-68.6, -27.11, 3.0, 2.6],
    [-69.85, -33.36, 2.4, 2.0], [-69.95, -34.16, 2.2, 1.9], [-70.75, -35.58, 2.2, 1.9],
    [-71.38, -36.86, 2.4, 1.9], [-71.35, -37.41, 2.3, 1.8], [-71.73, -38.69, 2.7, 2.0],
    [-71.93, -39.42, 2.9, 2.0], [-72.49, -41.10, 3.1, 2.0], [-72.79, -43.18, 2.6, 1.9],
    [-72.97, -45.90, 2.2, 2.2], [-73.05, -50.95, 3.0, 2.2], [-70.6, -54.6, 2.0, 2.6],
];
const LAKES = [ // lon, lat, rx, rz, tipo
    [-72.80, -41.14, 1.7, 1.7, 'lago'], [-72.40, -40.22, 1.5, 0.9, 'lago'],
    [-72.10, -39.26, 1.1, 0.7, 'lago'], [-72.55, -46.45, 2.6, 0.9, 'lago'],
    [-72.60, -48.90, 1.6, 0.9, 'lago'], [-71.23, -37.32, 0.8, 0.9, 'lago'],
    [-69.18, -18.22, 0.8, 0.6, 'lago'],
    [-68.25, -23.50, 2.2, 3.6, 'salar'], [-69.05, -18.85, 1.0, 0.7, 'salar'],
    [-68.65, -20.95, 0.9, 1.3, 'salar'], [-69.05, -26.90, 1.0, 1.2, 'salar'],
];
// Silueta gruesa del resto del Cono Sur (se cierra con la frontera este)
const NEIGHBOR = [
    [-70.38, -18.33], [-71.4, -17.65], [-74, -15.9], [-76.3, -13.8], [-78, -10], [-79, -6],
    [-48, -6], [-48, -25], [-48.6, -28], [-52, -33], [-54.9, -34.9], [-58.3, -34.3], [-57, -36.4],
    [-58, -38.2], [-62, -39], [-65, -41], [-63.8, -42.5], [-65.3, -44.6], [-67.5, -46],
    [-65.8, -47.6], [-68.9, -50.5], [-68.4, -52.4], [-68.1, -53.2], [-65.3, -54.7], [-68.5, -54.85],
];

// ------------------------------------------------------------
// Paleta por bioma (sRGB -> lineal via THREE.Color)
// ------------------------------------------------------------
const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// lat, costa, valle, cordillera
const BIOMES = [
    [-17.5, col('#d9b27c'), col('#e6b571'), col('#b9764a')],
    [-23.0, col('#d8a970'), col('#e9ae66'), col('#b4663f')],
    [-27.5, col('#d3ab74'), col('#dca763'), col('#a9694a')],
    [-31.0, col('#b7a565'), col('#c4aa62'), col('#9c7453')],
    [-34.0, col('#8d9f54'), col('#b0ba62'), col('#8b7a5c')],
    [-37.0, col('#5f9150'), col('#93b457'), col('#6c7f58')],
    [-40.0, col('#3f8250'), col('#6da554'), col('#4a7a55')],
    [-44.0, col('#37795a'), col('#4a8d5d'), col('#4f7d68')],
    [-49.0, col('#3f7d6c'), col('#5c9274'), col('#6d8f86')],
    [-52.5, col('#6f9273'), col('#a5a46b'), col('#7d9a94')],
    [-56.0, col('#6d9488'), col('#87a184'), col('#8aa5a4')],
];
const SNOW = col('#e6edee'), SALT = col('#f4ece0'), WATER = col('#3fa6b5'), WATER_COLD = col('#58b9c4');

function biome(lat, t, n) {
    let i = 0;
    while (i < BIOMES.length - 2 && lat < BIOMES[i + 1][0]) i++;
    const a = BIOMES[i], b = BIOMES[i + 1];
    const f = clamp((lat + n * 0.9 - a[0]) / (b[0] - a[0]));
    const coast = mix3(a[1], b[1], f), valley = mix3(a[2], b[2], f), andes = mix3(a[3], b[3], f);
    const tt = t + n * 0.10;
    return mix3(mix3(coast, valley, smooth(0.18, 0.42, tt)), andes, smooth(0.52, 0.78, tt));
}
const snowline = lat => {
    const s = -lat;
    if (s < 27) return 6.4;
    if (s < 34) return mix(6.4, 5.3, (s - 27) / 7);
    if (s < 42) return mix(5.3, 4.2, (s - 34) / 8);
    return mix(4.2, 3.0, clamp((s - 42) / 8));
};

// ============================================================
// CONSTRUCCION
// ============================================================
export function buildTerrain(svgText, regions) {
    const byId = parseRegions(svgText);
    const rings = regions.map(r => byId.get(r.id) || []);

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const rr of rings) for (const r of rr) for (const p of r) {
        minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
        minZ = Math.min(minZ, p[1]); maxZ = Math.max(maxZ, p[1]);
    }

    // --- 1. limites oeste/este por fila, suavizados -----------
    const gx0 = Math.floor(minX) - 3, gz0 = Math.floor(minZ) - 3;
    const GW = Math.ceil(maxX) + 4 - gx0, GH = Math.ceil(maxZ) + 4 - gz0;
    const west = new Float32Array(GH).fill(Infinity), east = new Float32Array(GH).fill(-Infinity);
    for (const rr of rings) for (const r of rr) {
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
            const a = r[j], b = r[i];
            const n = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) * 2));
            for (let k = 0; k <= n; k++) {
                const x = mix(a[0], b[0], k / n), iz = Math.round(mix(a[1], b[1], k / n) - gz0);
                if (iz < 0 || iz >= GH) continue;
                west[iz] = Math.min(west[iz], x);
                east[iz] = Math.max(east[iz], x);
            }
        }
    }
    const fillEdge = a => {
        for (let i = 1; i < GH; i++) if (!isFinite(a[i])) a[i] = a[i - 1];
        for (let i = GH - 2; i >= 0; i--) if (!isFinite(a[i])) a[i] = a[i + 1];
        const o = new Float32Array(GH);
        for (let i = 0; i < GH; i++) {
            let s = 0, n = 0;
            for (let k = -5; k <= 5; k++) if (a[i + k] !== undefined) { s += a[i + k]; n++; }
            o[i] = s / n;
        }
        return o;
    };
    const wS = fillEdge(west), eS = fillEdge(east);

    const volc = VOLCANOES.map(v => [...lonLatToXZ(v[0], v[1]), v[2], v[3]]);
    const lakes = LAKES.map(l => [...lonLatToXZ(l[0], l[1]), l[2], l[3], l[4]]);
    const lakeAt = (x, z) => {
        let best = null, bd = 1.7;
        for (const l of lakes) {
            const u = (x - l[0]) / l[2], v = (z - l[1]) / l[3];
            if (u > 1.7 || u < -1.7 || v > 1.7 || v < -1.7) continue;
            const d = Math.sqrt(u * u + v * v);
            if (d < bd) { bd = d; best = l; }
        }
        return best ? { d: bd, kind: best[4] } : null;
    };

    // --- 2. campo de alturas ----------------------------------
    const crossT = (x, iz) => clamp((x - wS[iz]) / Math.max(eS[iz] - wS[iz], 6), -0.1, 1.1);
    function rawHeight(x, z, iz) {
        const lat = zToLat(z), s = -lat, t = crossT(x, iz);
        const patag = smooth(41.5, 45.5, s);       // al sur el valle se hunde en fiordos
        const pampa = smooth(51.4, 52.6, s) * smooth(0.45, 0.65, t);
        const n1 = noise(x * 0.16 + 9, z * 0.16), r1 = ridge(x * 0.24, z * 0.20 + 31), r2 = ridge(x * 0.55 + 7, z * 0.5);
        const andesH = s < 27 ? 4.0 : s < 34 ? mix(4.0, 5.6, (s - 27) / 7) : mix(5.6, 3.4, clamp((s - 34) / 8));
        const andes = smooth(0.48, 0.88, t) * andesH * (0.42 + 0.42 * r1 + 0.22 * r2);
        const coastal = Math.exp(-(((t - 0.2) / 0.11) ** 2)) * (s < 26 ? 1.9 : 1.35) * (0.45 + 0.8 * n1);
        const north = (0.75 * smooth(0.25, 0.5, t) + 0.35 * n1) * (1 - patag);
        const fjord = (0.5 + 2.4 * r1 * n1 * 1.5 + 0.8 * r2) * mix(0.55, 1.15, smooth(0.1, 0.7, t));
        let h = 0.55 + mix(andes + coastal + north, fjord, patag) * (1 - 0.72 * pampa);
        for (const v of volc) {
            const dx = x - v[0], dz = z - v[1];
            if (dx > 3 || dx < -3 || dz > 3 || dz < -3) continue;
            const d = Math.sqrt(dx * dx + dz * dz) / v[3];
            if (d < 1) h += v[2] * (Math.max(0, 1 - d) ** 1.25) * 1.25;
        }
        const lk = lakeAt(x, z);
        if (lk) h = mix(lk.kind === 'salar' ? 1.5 : 0.75, h, smooth(0.95, 1.65, lk.d));
        return h;
    }
    const H = new Float32Array(GW * GH).fill(0.55);
    for (let iz = 0; iz < GH; iz++) {
        const a = Math.max(0, Math.floor(west[iz] - gx0) - 3), b = Math.min(GW - 1, Math.ceil(east[iz] - gx0) + 3);
        for (let ix = a; ix <= b; ix++) H[iz * GW + ix] = rawHeight(ix + gx0, iz + gz0, iz);
    }
    function heightAt(x, z) {
        const fx = clamp(x - gx0, 0, GW - 1.001), fz = clamp(z - gz0, 0, GH - 1.001);
        const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz, k = iz * GW + ix;
        return mix(mix(H[k], H[k + 1], u), mix(H[k + GW], H[k + GW + 1], u), v);
    }

    // --- 3. luz horneada: sol del noroeste + sombra + oclusion --
    const SUN = [-0.62, 0.66, -0.12];
    { const l = Math.hypot(...SUN); SUN.forEach((v, i) => { SUN[i] = v / l; }); }
    const AMB = [0.50, 0.56, 0.66], SUNC = [0.86, 0.80, 0.68];
    const light = (nx, ny, nz, occ, sh) => {
        const d = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) * sh;
        const a = (0.72 + 0.28 * ny) * occ;
        return [AMB[0] * a + SUNC[0] * d, AMB[1] * a + SUNC[1] * d, AMB[2] * a + SUNC[2] * d];
    };
    function shadowAt(x, y, z) {
        let sh = 1;
        for (let s = 1; s <= 7; s++) {
            const q = s * 0.95;
            const over = heightAt(x + SUN[0] * q, z + SUN[2] * q) - (y + 0.12 + SUN[1] * q);
            if (over > 0) sh = Math.min(sh, 1 - clamp(over * 1.6) * 0.62);
        }
        return sh;
    }
    function shadeTop(x, y, z, tint) {
        const e = 0.6;
        const dx = heightAt(x + e, z) - heightAt(x - e, z), dz = heightAt(x, z + e) - heightAt(x, z - e);
        let nx = -dx / (2 * e), nz = -dz / (2 * e);
        const l = Math.sqrt(nx * nx + 1 + nz * nz), ny = 1 / l;
        nx /= l; nz /= l;
        const mean = (heightAt(x + 2, z) + heightAt(x - 2, z) + heightAt(x, z + 2) + heightAt(x, z - 2)) / 4;
        const occ = clamp(1 + (y - mean) * 0.16, 0.72, 1.12);
        const lat = zToLat(z), iz = clamp(Math.round(z - gz0), 0, GH - 1), n = noise(x * 0.35, z * 0.35) - 0.5;
        let c = mix3(biome(lat, crossT(x, iz), n), tint, 0.10);
        const g = 1 + (noise(x * 1.3 + 50, z * 1.3) - 0.5) * 0.16;
        c = [c[0] * g, c[1] * g, c[2] * g];
        const sl = snowline(lat);
        c = mix3(c, SNOW, smooth(sl - 0.45, sl + 0.5, y + n * 1.4) * 0.95);
        const lk = lakeAt(x, z);
        let sh = shadowAt(x, y, z);
        if (lk) {
            const w = 1 - smooth(0.85, 1.1, lk.d);
            c = mix3(c, lk.kind === 'salar' ? SALT : (lat < -45 ? WATER_COLD : WATER), w);
            sh = mix(sh, 1, w);
        }
        const L = light(nx, ny, nz, occ, sh);
        return [c[0] * L[0], c[1] * L[1], c[2] * L[2]];
    }

    // --- 4. mallas por region ---------------------------------
    const out = regions.map((reg, idx) => buildRegion(rings[idx], col(reg.col), idx));

    function buildRegion(rr, tint, idx) {
        const pos = [], clr = [], index = [], lines = [], seen = new Map();
        const vert = (x, z) => {
            const key = Math.round(x * 500) * 1e6 + Math.round(z * 500);
            let i = seen.get(key);
            if (i === undefined) {
                i = pos.length / 3;
                seen.set(key, i);
                const y = heightAt(x, z);
                pos.push(x, y, z);
                clr.push(...shadeTop(x, y, z, tint));
            }
            return i;
        };
        const raw = (x, y, z, c) => { pos.push(x, y, z); clr.push(c[0], c[1], c[2]); return pos.length / 3 - 1; };

        let area = 0, bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity, mainRing = null, mainA = 0;
        const boxes = [];
        for (const r of rr) {
            const a = signedArea(r);
            area += a;
            if (a > mainA) { mainA = a; mainRing = r; }
            let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
            for (const p of r) {
                x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
                z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]);
            }
            boxes.push([x0, x1, z0, z1]);
            bx0 = Math.min(bx0, x0); bx1 = Math.max(bx1, x1);
            bz0 = Math.min(bz0, z0); bz1 = Math.max(bz1, z1);

            // tapa: el poligono se corta en celdas de 1 unidad, asi el
            // relieve tiene vertices interiores y los bordes quedan exactos
            let rest = r;
            for (let cx = Math.floor(x0); cx < x1 && rest.length > 2; cx++) {
                let strip = clip(rest, 0, cx + 1, false);
                rest = clip(rest, 0, cx + 1, true);
                if (strip.length < 3) continue;
                let s0 = Infinity, s1 = -Infinity;
                for (const p of strip) { s0 = Math.min(s0, p[1]); s1 = Math.max(s1, p[1]); }
                for (let cz = Math.floor(s0); cz < s1 && strip.length > 2; cz++) {
                    const cell = clean(clip(strip, 1, cz + 1, false));
                    strip = clip(strip, 1, cz + 1, true);
                    if (cell.length < 3 || Math.abs(signedArea(cell)) < 1e-4) continue;
                    const v = cell.map(p => vert(p[0], p[1]));
                    if (cell.length === 4 && signedArea(cell) > 0.999) {
                        index.push(v[0], v[2], v[1], v[0], v[3], v[2]);
                    } else {
                        const tri = THREE.ShapeUtils.triangulateShape(cell.map(p => new THREE.Vector2(p[0], p[1])), []);
                        for (const t of tri) index.push(v[t[0]], v[t[2]], v[t[1]]);
                    }
                }
            }

            // acantilado y contorno
            for (let i = 0; i < r.length; i++) {
                const p = r[i], q = r[(i + 1) % r.length];
                const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1;
                const L = light(dz / l, 0, -dx / l, 1.15, 0.8);
                const yp = heightAt(p[0], p[1]), yq = heightAt(q[0], q[1]);
                const lat = zToLat(p[1]), base = mix3(biome(lat, 0.8, 0), tint, 0.25);
                const hi = [base[0] * L[0], base[1] * L[1], base[2] * L[2]];
                const lo = [hi[0] * 0.55, hi[1] * 0.6, hi[2] * 0.68];
                const a1 = raw(p[0], yp, p[1], hi), b1 = raw(q[0], yq, q[1], hi);
                const c1 = raw(q[0], WALL_BOTTOM, q[1], lo), d1 = raw(p[0], WALL_BOTTOM, p[1], lo);
                index.push(a1, b1, c1, a1, c1, d1);
                lines.push(p[0], yp + 0.07, p[1], q[0], yq + 0.07, q[1]);
            }
        }

        const contains = (x, z) => rr.some((r, i) => {
            const b = boxes[i];
            return x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && inRing(r, x, z);
        });
        if (mainRing) addVegetation(raw, index, { idx, area, bx0, bx1, bz0, bz1, contains });

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
        geo.setIndex(index);
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));

        // encuadre: solo cuerpos de tierra relevantes
        const box = new THREE.Box3(new THREE.Vector3(bx0, 0, bz0), new THREE.Vector3(bx1, 6, bz1));
        return { geo, lineGeo, box, area, contains, center: box.getCenter(new THREE.Vector3()).setY(1), rings: rr };
    }

    // --- 5. vegetacion segun latitud, fundida en la malla ------
    function addVegetation(raw, index, reg) {
        const rand = rng(977 + reg.idx * 131);
        const want = Math.min(170, Math.round(reg.area * 0.17));
        let made = 0;
        for (let tries = want * 7; tries > 0 && made < want; tries--) {
            const x = mix(reg.bx0, reg.bx1, rand()), z = mix(reg.bz0, reg.bz1, rand());
            if (!reg.contains(x, z)) continue;
            const s = -zToLat(z), y = heightAt(x, z), t = crossT(x, clamp(Math.round(z - gz0), 0, GH - 1));
            if (y > snowline(-s) - 0.6 || y > 4.2) continue;
            const lk = lakeAt(x, z);
            if (lk && lk.d < 1.2) continue;
            const slope = Math.abs(heightAt(x + 0.7, z) - heightAt(x - 0.7, z)) + Math.abs(heightAt(x, z + 0.7) - heightAt(x, z - 0.7));
            if (slope > 1.8) continue;
            if (s < 30 && rand() > (s < 27 ? 0.16 : 0.34)) { made += 0.5; continue; }
            if (s > 51.5 && t > 0.5 && rand() > 0.12) continue;
            const k = 0.75 + rand() * 0.6;
            if (s < 30.5) cactus(x, y, z, k);
            else if (s > 36.8 && s < 40.2 && t > 0.5) araucaria(x, y, z, k);
            else if (s > 41) cone(x, y, z, k, rand() < 0.5 ? '#2f6b52' : '#3b7a58');
            else roundTree(x, y, z, k, s < 34 ? '#7d9445' : rand() < 0.5 ? '#3f7d43' : '#569147');
            made++;
        }

        // cono/tronco de n lados con luz por cara
        function frustum(x, y0, z, r0, y1, r1, hex, n = 5) {
            const c = col(hex), a0 = rand() * 6.28;
            for (let i = 0; i < n; i++) {
                const a = a0 + i / n * Math.PI * 2, b = a0 + (i + 1) / n * Math.PI * 2, m = (a + b) / 2;
                const sl = Math.atan2(r0 - r1, y1 - y0);
                const L = light(Math.cos(m) * Math.cos(sl), Math.sin(sl), Math.sin(m) * Math.cos(sl), 1, 1);
                const f = [c[0] * L[0], c[1] * L[1], c[2] * L[2]];
                const A = raw(x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0, f), B = raw(x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0, f);
                const D = raw(x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1, f);
                index.push(A, D, B);
                if (r1 > 0.01) index.push(A, raw(x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1, f), D);
            }
        }
        function cone(x, y, z, k, hex) {
            frustum(x, y + 0.15 * k, z, 0.42 * k, y + 0.95 * k, 0, hex);
            frustum(x, y + 0.6 * k, z, 0.3 * k, y + 1.4 * k, 0, hex);
        }
        function roundTree(x, y, z, k, hex) {
            frustum(x, y + 0.1 * k, z, 0.26 * k, y + 0.42 * k, 0.44 * k, hex);
            frustum(x, y + 0.42 * k, z, 0.44 * k, y + 0.95 * k, 0, hex);
        }
        function cactus(x, y, z, k) {
            frustum(x, y, z, 0.13 * k, y + 1.0 * k, 0.1 * k, '#6f8d4e');
            frustum(x, y + 1.0 * k, z, 0.1 * k, y + 1.1 * k, 0, '#86a35e');
        }
        function araucaria(x, y, z, k) {
            frustum(x, y, z, 0.09 * k, y + 1.1 * k, 0.06 * k, '#7c6149', 4);
            frustum(x, y + 1.45 * k, z, 0.55 * k, y + 1.0 * k, 0.1 * k, '#2c6a49', 6);
            frustum(x, y + 1.45 * k, z, 0.55 * k, y + 1.65 * k, 0, '#3f8057', 6);
        }
    }

    // --- 6. paises vecinos (silueta tenue) y mascara del mar ---
    const rough = new THREE.CatmullRomCurve3(NEIGHBOR.map(p => { const q = lonLatToXZ(p[0], p[1]); return new THREE.Vector3(q[0], 0, q[1]); }), false, 'centripetal');
    const neighbor = rough.getPoints(NEIGHBOR.length * 14).map((p, i, all) => {
        const k = i === 0 || i === all.length - 1 ? 0 : 1;      // costa irregular, extremos fijos
        return [p.x + (noise(p.x * 0.12, p.z * 0.12) - 0.5) * 9 * k, p.z + (noise(p.x * 0.12 + 40, p.z * 0.12) - 0.5) * 9 * k];
    });
    const startZ = neighbor[0][1], endZ = neighbor[neighbor.length - 1][1];
    for (let z = Math.floor(endZ); z > startZ; z -= 2) {
        const iz = clamp(Math.round(z - gz0), 0, GH - 1);
        // el minimo local evita que el vecino asome por delante de Chile
        let e = Infinity;
        for (let k = -3; k <= 3; k++) e = Math.min(e, east[clamp(iz + k, 0, GH - 1)]);
        neighbor.push([e - 1.5, z]);
    }

    return {
        regions: out, heightAt, neighbor,
        bounds: { minX, maxX, minZ, maxZ },
        coast: coastField([...rings.flat(), neighbor], minX, maxX, minZ, maxZ),
        minimap: rings.map(rr => rr.filter(r => signedArea(r) > 5).map(simplify)),
    };
}

// Campo de cercania a la costa: silueta desenfocada -> textura pequena
function coastField(rings, minX, maxX, minZ, maxZ) {
    const pad = 40, step = 1.5;
    const x0 = minX - pad, z0 = minZ - pad, sx = maxX - minX + pad * 2, sz = maxZ - minZ + pad * 2;
    const w = Math.ceil(sx / step), h = Math.ceil(sz / step);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    for (const r of rings) {
        ctx.beginPath();
        r.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo']((p[0] - x0) / step, (p[1] - z0) / step));
        ctx.fill();
    }
    const img = ctx.getImageData(0, 0, w, h).data;
    let a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = img[i * 4 + 3];
    const blur = (src, dst, n, m, sn, sm, r) => {
        for (let j = 0; j < m; j++) {
            let s = 0;
            for (let k = -r; k <= r; k++) s += src[clamp(k, 0, n - 1) * sn + j * sm];
            for (let i = 0; i < n; i++) {
                dst[i * sn + j * sm] = s / (2 * r + 1);
                s += src[Math.min(n - 1, i + r + 1) * sn + j * sm] - src[Math.max(0, i - r) * sn + j * sm];
            }
        }
    };
    for (const r of [3, 3, 2]) { blur(a, b, w, h, 1, w, r); blur(b, a, h, w, w, 1, r); }
    const data = new Uint8Array(w * h);
    for (let i = 0; i < data.length; i++) data[i] = a[i];
    const tex = new THREE.DataTexture(data, w, h, THREE.RedFormat);
    tex.unpackAlignment = 1;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return { tex, x0, z0, sx: w * step, sz: h * step };
}

// Sutherland-Hodgman contra una recta axial
function clip(poly, axis, v, greater) {
    const out = [];
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[j], b = poly[i];
        const ia = greater ? a[axis] >= v : a[axis] <= v, ib = greater ? b[axis] >= v : b[axis] <= v;
        if (ia !== ib) {
            const t = (v - a[axis]) / (b[axis] - a[axis]);
            out.push(axis === 0 ? [v, a[1] + (b[1] - a[1]) * t] : [a[0] + (b[0] - a[0]) * t, v]);
        }
        if (ib) out.push(b);
    }
    return out;
}

// Quita duplicados y colineales (clave para reconocer celdas completas)
function clean(poly) {
    let p = poly.filter((a, i) => {
        const b = poly[(i + 1) % poly.length];
        return Math.abs(a[0] - b[0]) > 1e-6 || Math.abs(a[1] - b[1]) > 1e-6;
    });
    if (p.length > 4 && Math.abs(signedArea(p)) > 0.999) {
        p = p.filter((b, i) => {
            const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length];
            return Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1e-6;
        });
    }
    return p;
}

function simplify(r) {
    const o = [r[0]];
    for (const p of r) {
        const l = o[o.length - 1];
        if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.6) o.push(p);
    }
    return o;
}
