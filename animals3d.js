// ============================================================
// FAUNA 3D DE CHILE - figuras procedurales
//
// Cada especie se describe con pocas "masas" (capsulas y elipsoides) que
// se funden en un campo de distancia (SDF) con union suave. Ese campo se
// convierte en UNA malla continua (surface nets) con colores por vertice
// y pesos de esqueleto: sin uniones visibles y con una sola draw call por
// animal.
//
// Convencion: frente = +Z, arriba = +Y, pies en y = 0.
// API: createAnimal(kind) -> { group, height, animate(t, moving, speed, action) }
// ============================================================

import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rgb = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

// ============================================================
// MODELADOR
// ============================================================
class Model {
    constructor(cell = 0.19) {
        this.cell = cell;
        this.bones = [];
        this.prims = [];
        this.decals = [];
        this.extras = [];
        this.painter = null;
        this.bone('root', null, [0, 0, 0]);
    }

    /** Hueso con pivote absoluto. Los terminados en "L" crean su espejo "R". */
    bone(name, parent, p) {
        const add = (n, pa, q) => this.bones.push({ name: n, parent: pa ? this.bones.findIndex(b => b.name === pa) : -1, p: q });
        add(name, parent, p);
        if (name.endsWith('L')) {
            const pr = parent && parent.endsWith('L') ? parent.slice(0, -1) + 'R' : parent;
            add(name.slice(0, -1) + 'R', pr, [-p[0], p[1], p[2]]);
        }
        return this;
    }
    idx(name) { return this.bones.findIndex(b => b.name === name); }

    _push(list, item, bone) {
        list.push({ ...item, bone: this.idx(bone) });
        if (bone.endsWith('L') || item.mirror) {
            const flip = q => q && [-q[0], q[1], q[2]];
            const twin = bone.endsWith('L') ? bone.slice(0, -1) + 'R' : bone;
            list.push({
                ...item, a: flip(item.a), b: flip(item.b), c: flip(item.c),
                rot: item.rot && [item.rot[0], -item.rot[1], -item.rot[2]], bone: this.idx(twin),
            });
        }
    }
    /** Capsula conica de a (radio ra) a b (radio rb). */
    cap(bone, a, b, ra, rb, color, o = {}) {
        this._push(this.prims, { type: 0, a, b, ra, rb, col: rgb(color), k: o.k ?? 0.35, mirror: o.mirror }, bone);
        return this;
    }
    /** Elipsoide centrado en c con radios r y rotacion Euler opcional. */
    ell(bone, c, r, color, o = {}) {
        this._push(this.prims, { type: 1, c, r, rot: o.rot, col: rgb(color), k: o.k ?? 0.35, mirror: o.mirror }, bone);
        return this;
    }
    /** Mancha de color (no cambia la forma). */
    decal(c, r, color, o = {}) {
        this._push(this.decals, { c, r, rot: o.rot, col: rgb(color), soft: o.soft ?? 0.35, mirror: o.mirror }, 'root');
        return this;
    }
    paint(fn) { this.painter = fn; return this; }

    /** Pieza rigida adicional (ojos, picos, astas, plumas). */
    geo(bone, geometry, color) {
        this.extras.push({ g: geometry, col: rgb(color), bone: this.idx(bone) });
        if (bone.endsWith('L')) {
            const g = geometry.clone().scale(-1, 1, 1);
            flipWinding(g);
            this.extras.push({ g, col: rgb(color), bone: this.idx(bone.slice(0, -1) + 'R') });
        }
        return this;
    }
    eyes(bone, [x, y, z], r, color = '#140d0a', out = 0.62) {
        for (const s of [1, -1]) {
            this.geo(bone, ball(r, [s * x, y, z], 10, 8), color);
            this.geo(bone, ball(r * 0.32, [s * (x + r * out), y + r * 0.45, z + r * 0.62], 6, 5), '#ffffff');
        }
        return this;
    }

    // --- campo de distancia ---------------------------------
    compile() {
        for (const p of [...this.prims, ...this.decals]) {
            if (p.rot) p.m = new THREE.Matrix3().setFromMatrix4(
                new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...p.rot)).transpose()).elements;
        }
        for (const p of this.prims) if (p.type === 0) {
            p.il = 1 / ((p.b[0] - p.a[0]) ** 2 + (p.b[1] - p.a[1]) ** 2 + (p.b[2] - p.a[2]) ** 2);
        }
        this.w = new Float32Array(this.prims.length);
    }
    // Nota: Math.sqrt en vez de Math.hypot; aqui es ~5x mas rapido y este
    // codigo corre millones de veces por especie.
    static distTo(p, x, y, z) {
        if (p.type !== 0) return Model.ellDist(p, x, y, z);
        const a = p.a, bx = p.b[0] - a[0], by = p.b[1] - a[1], bz = p.b[2] - a[2];
        let px = x - a[0], py = y - a[1], pz = z - a[2];
        let h = (px * bx + py * by + pz * bz) * p.il;
        h = h < 0 ? 0 : h > 1 ? 1 : h;
        px -= bx * h; py -= by * h; pz -= bz * h;
        return Math.sqrt(px * px + py * py + pz * pz) - (p.ra + (p.rb - p.ra) * h);
    }
    static ellDist(p, x, y, z) {
        let dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
        const m = p.m, r = p.r;
        if (m) {
            const ax = m[0] * dx + m[3] * dy + m[6] * dz, ay = m[1] * dx + m[4] * dy + m[7] * dz;
            dz = m[2] * dx + m[5] * dy + m[8] * dz; dx = ax; dy = ay;
        }
        dx /= r[0]; dy /= r[1]; dz /= r[2];
        const k0 = Math.sqrt(dx * dx + dy * dy + dz * dz);
        dx /= r[0]; dy /= r[1]; dz /= r[2];
        const k1 = Math.sqrt(dx * dx + dy * dy + dz * dz);
        return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
    }
    dist(x, y, z) {
        let d = 1e9;
        const P = this.prims;
        for (let i = 0; i < P.length; i++) {
            const k = P[i].k, e = Model.distTo(P[i], x, y, z), h = k - Math.abs(d - e);
            if (e < d) d = e;
            if (h > 0) d -= h * h / k * 0.25;       // union suave
        }
        return d;
    }

    // --- malla (naive surface nets) ---------------------------
    build() {
        this.compile();
        const s = this.cell, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (const p of this.prims) {
            const pts = p.type === 0 ? [[p.a, p.ra], [p.b, p.rb]] : [[p.c, Math.max(...p.r)]];
            for (const [q, r] of pts) for (let i = 0; i < 3; i++) {
                lo[i] = Math.min(lo[i], q[i] - r); hi[i] = Math.max(hi[i], q[i] + r);
            }
        }
        const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 5);
        const o = lo.map(v => v - 2 * s);
        const [nx, ny, nz] = n, sy = nx, sz = nx * ny;
        const F = new Float32Array(nx * ny * nz).fill(1);
        // por bloques: se descarta el espacio lejos de la superficie
        const B = 4, br = s * B * 0.87;
        for (let kz = 0; kz < nz; kz += B) for (let ky = 0; ky < ny; ky += B) for (let kx = 0; kx < nx; kx += B) {
            const m = (B - 1) / 2;
            const c = this.dist(o[0] + (kx + m) * s, o[1] + (ky + m) * s, o[2] + (kz + m) * s);
            const far = Math.abs(c) > br * 1.9;
            for (let z = kz; z < Math.min(kz + B, nz); z++) for (let y = ky; y < Math.min(ky + B, ny); y++) for (let x = kx; x < Math.min(kx + B, nx); x++) {
                F[x + y * sy + z * sz] = far ? c : this.dist(o[0] + x * s, o[1] + y * s, o[2] + z * s);
            }
        }
        const id = new Int32Array(F.length).fill(-1), pos = [], index = [];
        const corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
        const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
        for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
            const i = x + y * sy + z * sz;
            let mask = 0;
            for (let c = 0; c < 8; c++) if (F[i + corner[c]] < 0) mask |= 1 << c;
            if (mask === 0 || mask === 255) continue;
            let px = 0, py = 0, pz = 0, m = 0;
            for (const [a, b] of E) {
                if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
                const fa = F[i + corner[a]], t = fa / (fa - F[i + corner[b]]);
                px += mix(a & 1, b & 1, t); py += mix((a >> 1) & 1, (b >> 1) & 1, t); pz += mix(a >> 2, b >> 2, t); m++;
            }
            id[i] = pos.length / 3;
            pos.push(o[0] + (x + px / m) * s, o[1] + (y + py / m) * s, o[2] + (z + pz / m) * s);
        }
        const quad = (a, b, c, d, flip) => {
            if (a < 0 || b < 0 || c < 0 || d < 0) return;
            if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d);
        };
        for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
            const i = x + y * sy + z * sz, f = F[i] < 0;
            if (f !== F[i + 1] < 0) quad(id[i - sy - sz], id[i - sz], id[i], id[i - sy], !f);
            if (f !== F[i + sy] < 0) quad(id[i - 1 - sz], id[i - 1], id[i], id[i - sz], !f);
            if (f !== F[i + sz] < 0) quad(id[i - 1 - sy], id[i - sy], id[i], id[i - 1], !f);
        }
        return this.finish(pos, index);
    }

    finish(pos, index) {
        const nrm = [], clr = [], si = [], sw = [], e = this.cell * 0.5, P = this.prims;
        const wb = new Float32Array(this.bones.length);
        for (let v = 0; v < pos.length; v += 3) {
            const x = pos[v], y = pos[v + 1], z = pos[v + 2];
            // normal = gradiente del campo
            const a = this.dist(x + e, y - e, z - e), b = this.dist(x - e, y - e, z + e);
            const c = this.dist(x - e, y + e, z - e), d = this.dist(x + e, y + e, z + e);
            let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d;
            const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
            gx /= l; gy /= l; gz /= l;
            nrm.push(gx, gy, gz);

            let near = 1e9;
            for (let i = 0; i < P.length; i++) near = Math.min(near, this.w[i] = Model.distTo(P[i], x, y, z));
            wb.fill(0);
            let cr = 0, cg = 0, cb = 0, sum = 0;
            for (let i = 0; i < P.length; i++) {
                const q = this.w[i] - near;
                const wc = Math.exp(-q * 14);
                cr += P[i].col[0] * wc; cg += P[i].col[1] * wc; cb += P[i].col[2] * wc; sum += wc;
                wb[P[i].bone] = Math.max(wb[P[i].bone], Math.exp(-q * 5.5));
            }
            let color = [cr / sum, cg / sum, cb / sum];
            if (this.painter) color = this.painter(x, y, z, color, gy) || color;
            for (const q of this.decals) {
                const dd = Model.ellDist(q, x, y, z);
                if (dd < q.soft) color = mix3(color, q.col, 1 - smooth(-q.soft, q.soft, dd));
            }
            // oclusion simple: la panza y la entrepierna reciben menos luz
            const ao = mix(0.80, 1, smooth(-1, 0.25, gy));
            clr.push(color[0] * ao, color[1] * ao, color[2] * ao);

            const top = [...wb.keys()].sort((i, j) => wb[j] - wb[i]).slice(0, 4);
            const ws = top.map(i => wb[i] < 0.04 ? 0 : wb[i]), t = ws.reduce((m, n) => m + n, 0);
            for (let i = 0; i < 4; i++) { si.push(top[i] ?? 0); sw.push((ws[i] ?? 0) / t); }
        }
        for (const x of this.extras) {
            const g = x.g, base = pos.length / 3, p = g.attributes.position, m = g.attributes.normal, vc = g.attributes.color;
            for (let i = 0; i < p.count; i++) {
                pos.push(p.getX(i), p.getY(i), p.getZ(i));
                nrm.push(m.getX(i), m.getY(i), m.getZ(i));
                if (vc) clr.push(vc.getX(i), vc.getY(i), vc.getZ(i)); else clr.push(...x.col);
                si.push(x.bone, 0, 0, 0); sw.push(1, 0, 0, 0);
            }
            if (g.index) for (const i of g.index.array) index.push(base + i);
            else for (let i = 0; i < p.count; i++) index.push(base + i);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3));
        geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4));
        geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        geo.setIndex(index);
        geo.computeBoundingBox();
        return geo;
    }
}

function flipWinding(g) {
    const ix = g.index;
    if (!ix) throw new Error('geometria sin indice');
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
    // scale(-1) ya transforma normales con la matriz normal, solo cambia el orden
}

// --- piezas rigidas -------------------------------------------
const ball = (r, p, w = 8, h = 6, s = [1, 1, 1]) => new THREE.SphereGeometry(r, w, h).scale(...s).translate(...p);

/** Tubo que sigue puntos con radio variable (patas de ave, astas, picos). */
function tube(points, radii, sides = 6) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    const n = Math.max(2, points.length * 3), g = new THREE.TubeGeometry(curve, n, 1, sides, false);
    const p = g.attributes.position, c = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
        curve.getPointAt(i / n, c);
        const f = i / n * (radii.length - 1), k = Math.min(radii.length - 2, f | 0), r = mix(radii[k], radii[k + 1], f - k);
        for (let j = 0; j <= sides; j++) {
            const q = i * (sides + 1) + j;
            p.setXYZ(q, c.x + (p.getX(q) - c.x) * r, c.y + (p.getY(q) - c.y) * r, c.z + (p.getZ(q) - c.z) * r);
        }
    }
    return g;
}

/** Pluma plana de a hacia b, ancho w, casi horizontal. */
function feather(a, b, w, thick = 0.07) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length();
    const g = new THREE.SphereGeometry(1, 8, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { // punta redondeada, base angosta
        const t = p.getZ(i) * 0.5 + 0.5;
        p.setX(i, p.getX(i) * mix(0.75, 1.1, t));
    }
    g.scale(w, thick, len / 2);
    d.normalize();
    const x = new THREE.Vector3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(x, y, d));
    const c = A.addScaledVector(d, len / 2);
    return g.translate(c.x, c.y, c.z);
}

// ============================================================
// CUADRUPEDOS
// ============================================================
function quadruped(o) {
    const m = new Model(o.cell);
    const { H, F, B, lx } = o;                         // alto del lomo, pecho, grupa, apertura
    const [chestR, midR, hipR] = o.r, lr = o.legR;
    const C = o.col, sock = o.sock ?? C, footC = o.foot ?? sock;
    const N0 = [0, H + chestR * 0.30, F + chestR * 0.25];
    const N1 = [0, H + o.neck[0], F + o.neck[1]];
    const HC = [0, N1[1] + o.headR * 0.25, N1[2] + o.headR * 0.35];
    const kneeY = H * 0.47, ankY = lr * 1.25;

    m.bone('body', 'root', [0, H, 0]);
    m.bone('neck', 'body', N0).bone('head', 'neck', N1);
    m.bone('fuL', 'body', [lx, H - 0.1, F]).bone('flL', 'fuL', [lx, kneeY, F]);
    m.bone('huL', 'body', [lx, H - 0.1, -B]).bone('hlL', 'huL', [lx, kneeY, -B - lr * 0.9]);

    // tronco
    m.cap('body', [0, H, F], [0, H + o.arch, 0], chestR, midR, C, { k: 0.5 });
    m.cap('body', [0, H + o.arch, 0], [0, H + (o.hipUp ?? 0), -B], midR, hipR, C, { k: 0.5 });
    // patas delanteras y traseras (muslo, corvejon, pie)
    m.cap('fuL', [lx * 0.9, H - 0.15, F], [lx, kneeY, F + 0.05], lr * 1.75, lr * 1.08, C, { k: 0.4 });
    m.cap('flL', [lx, kneeY, F + 0.05], [lx, ankY, F], lr * 1.05, lr * 0.92, sock, { k: 0.12 });
    m.ell('flL', [lx, lr * 0.75, F + lr * 0.45], [lr * 1.12, lr * 0.78, lr * (o.paw ? 1.6 : 1.3)], footC, { k: 0.12 });
    m.cap('huL', [lx * 0.85, H - 0.05, -B + 0.1], [lx, kneeY, -B - lr * 0.9], lr * 2.35, lr * 1.12, C, { k: 0.4 });
    m.cap('hlL', [lx, kneeY, -B - lr * 0.9], [lx, ankY, -B - lr * 0.2], lr * 1.05, lr * 0.92, sock, { k: 0.12 });
    m.ell('hlL', [lx, lr * 0.75, -B + lr * 0.25], [lr * 1.12, lr * 0.78, lr * (o.paw ? 1.6 : 1.3)], footC, { k: 0.12 });
    // cuello y cabeza
    m.cap('neck', N0, N1, o.neckR[0], o.neckR[1], o.neckCol ?? C, { k: 0.45 });
    const hr = o.headR, hs = o.headS ?? [1, 0.95, 1.05];
    m.ell('head', HC, hs.map(v => v * hr), o.headCol ?? C, { k: 0.3 });
    const [sl, sr, sd] = o.snout;                      // largo, radio, caida
    const S0 = [0, HC[1] - hr * 0.22, HC[2] + hr * 0.45], S1 = [0, HC[1] - sd, HC[2] + hr * 0.75 + sl];
    m.cap('head', S0, S1, sr * 1.25, sr, o.snoutCol ?? o.headCol ?? C, { k: 0.22 });
    m.geo('head', ball(sr * 0.48, [0, S1[1] + sr * 0.42, S1[2] + sr * 0.80], 8, 6, [1.15, 0.8, 0.8]), o.nose ?? '#1c1512');

    // orejas
    const e = o.ear, ec = [e.x, HC[1] + hr * 0.62 + e.len * 0.62, HC[2] + (e.z ?? -0.15) * hr];
    m.bone('earL', 'head', [e.x, HC[1] + hr * 0.6, ec[2]]);
    const er = [e.back ?? -0.12, 0, -(e.tilt ?? 0.3)];
    ec[0] += Math.sin(e.tilt ?? 0.3) * e.len * 0.6;
    m.ell('earL', ec, [e.w, e.len, 0.21], e.col ?? C, { rot: er, k: 0.12 });
    m.decal([ec[0] * 1.0, ec[1] - 0.03, ec[2] + 0.20], [e.w * 0.62, e.len * 0.74, 0.12], e.inner ?? '#e9c9ab', { rot: er, soft: 0.05, mirror: true });

    // ojos
    const ey = o.eye ?? {};
    const ex = hr * hs[0] * (ey.x ?? 0.68), eyy = HC[1] + hr * (ey.y ?? 0.16), ez = HC[2] + hr * hs[2] * (ey.z ?? 0.66);
    if (ey.ring) m.decal([ex, eyy, ez], [ey.r * 1.9, ey.r * 1.7, ey.r * 1.9], ey.ring, { soft: 0.08, mirror: true });
    m.eyes('head', [ex, eyy, ez], ey.r ?? 0.17, ey.col);

    // cola en dos tramos
    const T = o.tail, t0 = [0, H + hipR * (T.up ?? 0.35), -B - hipR * 0.75];
    const t1 = [0, t0[1] + T.a[0], t0[2] - T.a[1]], t2 = [0, t1[1] + T.b[0], t1[2] - T.b[1]];
    m.bone('tail', 'body', t0).bone('tail2', 'tail', t1);
    m.cap('tail', t0, t1, T.r[0], T.r[1], T.col ?? C, { k: 0.25 });
    m.cap('tail2', t1, t2, T.r[1], T.r[2], T.tip ?? T.col ?? C, { k: 0.15 });

    o.more?.(m, { HC, hr, N0, N1, S0, S1, t0, t1, t2 });
    if (o.paint) m.paint(o.paint);
    // panza clara
    if (o.belly) m.decal([0, H - midR * 0.95, 0], [midR * 0.8, midR * 0.62, (F + B) * 0.62], o.belly, { soft: 0.28 });
    if (o.chest) m.decal([0, N0[1] - chestR * 0.35, F + chestR * 0.95], [chestR * 0.62, chestR * 1.0, 0.55], o.chest, { soft: 0.28 });
    if (o.muzzle) m.decal([0, S1[1] - sr * 0.45, S1[2]], [sr * 1.5, sr * 0.95, sl * 0.8 + sr], o.muzzle, { soft: 0.12 });
    if (o.cheek) m.decal([hr * 0.72, HC[1] - hr * 0.42, HC[2] + hr * 0.38], [hr * 0.42, hr * 0.42, hr * 0.5], o.cheek, { soft: 0.12, mirror: true });
    return { geo: m.build(), bones: m.bones, rig: 'quad', gait: o.gait ?? 0.5, freq: o.freq ?? 7, graze: o.graze ?? 0.6 };
}

// manchas organicas repetibles para felinos
const spot = (x, y, z, f, seed = 0) => {
    const u = x * f, v = y * f + seed, w = z * f;
    return Math.sin(u * 1.9 + Math.sin(w * 1.3)) * Math.sin(v * 2.1 + Math.cos(w * 1.1)) * Math.sin(w * 2.3 + Math.sin(v * 1.7));
};

const camelid = o => quadruped({
    cell: 0.19, H: 4.3, F: 1.35, B: 1.45, lx: 0.56, arch: 0.12, r: [1.12, 1.0, 1.05], legR: 0.29,
    neck: [3.35, 1.55], neckR: [0.78, 0.44], headR: 0.66, headS: [0.86, 0.9, 1.05], snout: [0.42, 0.33, 0.22],
    ear: { x: 0.34, len: 0.62, w: 0.21, tilt: 0.22, z: -0.25, inner: '#f0d3b8' },
    eye: { r: 0.165, x: 0.66, y: 0.20, z: 0.52 },
    tail: { a: [0.05, 0.42], b: [-0.75, 0.15], r: [0.32, 0.34, 0.2] },
    gait: 0.46, freq: 6.4, graze: 1.75, ...o,
});
const fox = o => quadruped({
    cell: 0.165, H: 2.55, F: 1.25, B: 1.3, lx: 0.44, arch: 0.05, r: [0.84, 0.72, 0.76], legR: 0.235,
    neck: [1.25, 1.0], neckR: [0.68, 0.5], headR: 0.78, headS: [1.06, 0.9, 0.95], snout: [0.62, 0.23, 0.32],
    ear: { x: 0.44, len: 0.60, w: 0.31, tilt: 0.24, z: -0.1, inner: '#f3dcc3' },
    eye: { r: 0.15, x: 0.56, y: 0.10, z: 0.80 }, paw: true,
    tail: { a: [-0.35, 1.2], b: [-0.1, 1.35], r: [0.3, 0.56, 0.2], up: 0.2 },
    gait: 0.58, freq: 8.5, graze: 0.75, ...o,
});
const cat = o => quadruped({
    cell: 0.165, H: 2.4, F: 1.2, B: 1.25, lx: 0.46, arch: 0.0, r: [0.88, 0.8, 0.86], legR: 0.28,
    neck: [0.95, 0.95], neckR: [0.76, 0.62], headR: 0.90, headS: [1.08, 0.94, 0.92], snout: [0.10, 0.33, 0.28],
    ear: { x: 0.50, len: 0.32, w: 0.30, tilt: 0.30, z: -0.05, inner: '#efc9b0' },
    eye: { r: 0.17, x: 0.46, y: 0.14, z: 0.86 }, paw: true,
    tail: { a: [-0.3, 0.95], b: [0.55, 0.95], r: [0.26, 0.24, 0.2], up: 0.3 },
    gait: 0.52, freq: 7.6, graze: 0.55, ...o,
});
const deer = o => quadruped({
    cell: 0.185, H: 3.6, F: 1.4, B: 1.4, lx: 0.56, arch: 0.08, r: [1.12, 1.08, 1.12], legR: 0.29,
    neck: [2.0, 1.15], neckR: [0.86, 0.56], headR: 0.76, headS: [0.92, 0.92, 1.05], snout: [0.55, 0.31, 0.26],
    ear: { x: 0.52, len: 0.68, w: 0.30, tilt: 0.82, z: -0.2, inner: '#eacbb0' },
    eye: { r: 0.165, x: 0.66, y: 0.18, z: 0.58 },
    tail: { a: [-0.1, 0.3], b: [-0.35, 0.1], r: [0.26, 0.24, 0.16], tip: '#f1e2c8' },
    gait: 0.48, freq: 6.6, graze: 1.35, foot: '#33261e', ...o,
});

const SPECIES = {
    vicuna: () => camelid({
        col: '#cf9254', headCol: '#d59c60', neckCol: '#d2965a', sock: '#e3bd8b', foot: '#5a4535',
        H: 4.1, neck: [3.25, 1.5], r: [1.02, 0.9, 0.96], belly: '#fbf1dc', chest: '#fffaf0', muzzle: '#f0dcbc',
        more: (m) => { // mechon blanco del pecho, rasgo propio de la vicuna
            m.ell('body', [0, 3.75, 2.25], [0.5, 0.85, 0.34], '#fffaf0', { k: 0.3 });
        },
    }),
    guanaco: () => camelid({
        col: '#b56a35', headCol: '#6f655f', neckCol: '#b8703b', sock: '#dcb48a', foot: '#46362c',
        belly: '#fbeeda', chest: '#f8e8d0', muzzle: '#8d837b', snoutCol: '#5f5651',
        ear: { x: 0.34, len: 0.64, w: 0.21, tilt: 0.22, z: -0.25, col: '#8d7d72', inner: '#d9c3b2' },
    }),
    puma: () => cat({
        col: '#c98f55', H: 3.0, F: 1.75, B: 1.8, lx: 0.58, r: [1.06, 0.92, 1.04], legR: 0.36, cell: 0.185,
        neck: [0.85, 1.2], neckR: [0.92, 0.74], headR: 0.98, headS: [1.04, 0.94, 0.95], snout: [0.16, 0.40, 0.28],
        belly: '#f7e6cc', chest: '#f3dfc3', muzzle: '#fdf4e6', cheek: '#f3dfc3', nose: '#a85e55',
        ear: { x: 0.58, len: 0.32, w: 0.31, tilt: 0.34, z: -0.05, col: '#8b5f3a', inner: '#efcdb2' },
        eye: { r: 0.17, x: 0.45, y: 0.16, z: 0.88, ring: '#f7e6cc' },
        tail: { a: [-0.9, 1.3], b: [0.45, 1.5], r: [0.30, 0.27, 0.27], up: 0.3 }, freq: 6.6, gait: 0.46,
        more: (m, { t2 }) => m.decal([0, t2[1], t2[2]], [0.5, 0.5, 0.45], '#3b2a20', { soft: 0.1 }),
    }),
    huemul: () => deer({
        col: '#8c6340', headCol: '#966c48', sock: '#8a6547', belly: '#d9bf9b', chest: '#a37c57', muzzle: '#d8c0a2',
        eye: { r: 0.165, x: 0.66, y: 0.18, z: 0.58, ring: '#c7a983' },
        more: (m, { HC, hr }) => {
            const y = HC[1] + hr * 0.7, z = HC[2] - 0.05;
            // asta bifurcada en Y
            m.bone('hornL', 'head', [0.3, y, z]);
            m.geo('hornL', tube([[0.28, y - 0.1, z], [0.42, y + 0.6, z - 0.12], [0.62, y + 1.25, z - 0.35], [0.62, y + 1.85, z - 0.35]], [0.13, 0.12, 0.09, 0.03]), '#d8c19a');
            m.geo('hornL', tube([[0.40, y + 0.5, z - 0.1], [0.50, y + 0.95, z + 0.28], [0.52, y + 1.4, z + 0.45]], [0.11, 0.08, 0.03]), '#d8c19a');
        },
    }),
    pudu: () => deer({
        col: '#8f4f2b', headCol: '#a05c34', sock: '#a8683f', belly: '#c58a5c', muzzle: '#d9a679',
        H: 2.35, F: 1.05, B: 1.1, lx: 0.48, r: [0.98, 0.98, 1.06], legR: 0.25, hipUp: 0.14, cell: 0.165,
        neck: [1.15, 0.95], neckR: [0.78, 0.6], headR: 0.80, snout: [0.36, 0.29, 0.26],
        ear: { x: 0.56, len: 0.42, w: 0.30, tilt: 0.72, z: -0.15, inner: '#e8bd9a' },
        eye: { r: 0.19, x: 0.64, y: 0.14, z: 0.62, ring: '#c98a5a' },
        tail: { a: [-0.05, 0.12], b: [-0.15, 0.05], r: [0.2, 0.18, 0.14] }, freq: 8.5, graze: 0.95,
        more: (m, { HC, hr }) => m.geo('head', tube([[0.24, HC[1] + hr * 0.7, HC[2]], [0.27, HC[1] + hr + 0.12, HC[2] - 0.05], [0.29, HC[1] + hr + 0.45, HC[2] - 0.15]], [0.11, 0.09, 0.03]), '#6f5540')
            .geo('head', tube([[-0.24, HC[1] + hr * 0.7, HC[2]], [-0.27, HC[1] + hr + 0.12, HC[2] - 0.05], [-0.29, HC[1] + hr + 0.45, HC[2] - 0.15]], [0.11, 0.09, 0.03]), '#6f5540'),
    }),
    // Culpeo: el mas rojizo, lomo gris y cola con punta negra
    zorro: () => fox({
        col: '#d8692e', headCol: '#dd6d30', sock: '#c9622d', foot: '#8f4722', belly: '#fbe9d2', chest: '#fbe9d2',
        muzzle: '#fff3e2', cheek: '#fff3e2', H: 2.7,
        ear: { x: 0.44, len: 0.62, w: 0.31, tilt: 0.24, z: -0.1, col: '#c0541f', inner: '#f6dcc2' },
        tail: { a: [-0.35, 1.2], b: [-0.1, 1.4], r: [0.3, 0.60, 0.22], up: 0.2, col: '#b8734a' },
        paint: (x, y, z, c, ny) => mix3(c, rgbGrey, smooth(0.35, 0.95, ny) * smooth(2.6, 3.2, y) * smooth(1.6, 0.6, z) * 0.62),
        more: (m, { t2 }) => m.decal([0, t2[1], t2[2]], [0.7, 0.7, 0.62], '#241a17', { soft: 0.12 }),
    }),
    // Chilla: gris, patas acaneladas, menton oscuro
    'zorro-gris': () => fox({
        col: '#a39c90', headCol: '#b09a80', sock: '#c98f59', foot: '#b27a48', belly: '#f6efe2', chest: '#f6efe2',
        muzzle: '#fbf6ec', cheek: '#fbf6ec', H: 2.5,
        ear: { x: 0.46, len: 0.66, w: 0.32, tilt: 0.26, z: -0.1, col: '#c08a5a', inner: '#f4e3cf' },
        tail: { a: [-0.35, 1.2], b: [-0.1, 1.35], r: [0.28, 0.56, 0.2], up: 0.2, col: '#938b80' },
        more: (m, { t2, S1 }) => m.decal([0, t2[1], t2[2]], [0.7, 0.7, 0.55], '#26211f', { soft: 0.12 })
            .decal([0, S1[1] - 0.26, S1[2] - 0.05], [0.16, 0.12, 0.25], '#3a322d', { soft: 0.05 }),
    }),
    // Darwin: compacto, casi negro, patas cortas y rojizo en orejas
    'zorro-darwin': () => fox({
        col: '#4d423c', headCol: '#5a4a40', sock: '#6b4a35', foot: '#4a362b', belly: '#cbb8a0', chest: '#a99680',
        muzzle: '#d9c9b4', cheek: '#b39d86', H: 2.05, legR: 0.24, r: [0.86, 0.78, 0.8],
        ear: { x: 0.46, len: 0.46, w: 0.30, tilt: 0.28, z: -0.1, col: '#8a4f30', inner: '#c9a488' },
        eye: { r: 0.155, x: 0.56, y: 0.10, z: 0.80, ring: '#7d6453' },
        tail: { a: [-0.3, 1.0], b: [-0.1, 1.05], r: [0.3, 0.52, 0.22], up: 0.2, col: '#3a322e' },
    }),
    guina: () => cat({
        col: '#b27a43', headCol: '#ba8249', H: 2.0, legR: 0.26, belly: '#f2dcbc', muzzle: '#fbeedb', cheek: '#f2dcbc', nose: '#a45a50',
        ear: { x: 0.50, len: 0.31, w: 0.30, tilt: 0.30, z: -0.05, col: '#4a3524', inner: '#efcbae' },
        eye: { r: 0.19, x: 0.46, y: 0.14, z: 0.85, ring: '#f2dcbc' },
        tail: { a: [-0.2, 0.9], b: [0.6, 0.9], r: [0.29, 0.28, 0.24], up: 0.3 },
        paint: (x, y, z, c, ny) => {
            if (z < -2.0) return mix3(c, DARK, smooth(-0.1, 0.35, Math.sin(z * 8.5)) * 0.85);            // cola anillada
            const head = z > 1.95 && y > 2.2;
            const s = head ? smooth(0.55, 0.8, Math.sin(x * 11 + 1.57)) * smooth(3.15, 3.5, y)            // rayas de la frente
                : smooth(0.10, 0.28, spot(x, y, z, 3.0, 1)) * smooth(-0.75, -0.2, ny);
            return mix3(c, DARK, s * 0.82);
        },
    }),
    'gato-colocolo': () => cat({
        col: '#bfa27a', headCol: '#c5a77e', belly: '#f6ead3', muzzle: '#fdf5e6', cheek: '#f6ead3', nose: '#b0665b', H: 2.4,
        ear: { x: 0.52, len: 0.38, w: 0.31, tilt: 0.30, z: -0.05, col: '#8a6a4a', inner: '#f1cfb4' },
        eye: { r: 0.18, x: 0.46, y: 0.14, z: 0.86, ring: '#f6ead3' },
        paint: (x, y, z, c, ny) => {
            if (y < 1.75 && z > -2 && z < 1.9) return mix3(c, DARK, smooth(0.15, 0.5, Math.sin(y * 9.5)) * 0.88);  // bandas de las patas
            if (z < -1.95) return mix3(c, RUST, smooth(0, 0.5, Math.sin(z * 7)) * 0.6);
            if (z > 1.95) return mix3(c, RUST, smooth(0.55, 0.85, Math.sin(x * 10 + 1.57)) * smooth(3.5, 3.9, y) * 0.7);
            const s = smooth(0.45, 0.8, Math.sin(z * 3.4 + y * 3.2)) * smooth(-0.5, 0.0, ny);                         // rayas oblicuas
            return mix3(c, RUST, s * 0.62);
        },
    }),
    // Quique: mustelido largo, manto gris, cara y patas negras, banda clara
    quique: () => quadruped({
        cell: 0.16, H: 1.55, F: 1.55, B: 1.6, lx: 0.44, arch: 0.42, r: [0.72, 0.70, 0.76], legR: 0.24, paw: true,
        col: '#2a2422', headCol: '#2a2422', sock: '#231e1c', foot: '#1d1917', snoutCol: '#231e1c',
        neck: [0.72, 1.35], neckR: [0.64, 0.54], headR: 0.68, headS: [1.0, 0.84, 1.0], snout: [0.24, 0.26, 0.18],
        ear: { x: 0.46, len: 0.22, w: 0.24, tilt: 0.45, z: -0.2, col: '#e9dfca', inner: '#6b5a4c' },
        eye: { r: 0.14, x: 0.52, y: 0.12, z: 0.78, col: '#0c0908' },
        tail: { a: [0.05, 0.95], b: [-0.2, 0.95], r: [0.28, 0.36, 0.2], up: 0.2, col: '#a79d8b' },
        gait: 0.62, freq: 10, graze: 0.45,
        paint: (x, y, z, c, ny) => {
            const back = z < 2.95 && y > 1.55 ? smooth(1.45, 1.8, y + ny * 0.15) : 0;
            return mix3(c, MANTLE, back * 0.95);
        },
        more: (m, { HC, hr }) => { // banda crema de la frente al hombro
            m.decal([hr * 0.62, HC[1] + 0.26, HC[2] + 0.22], [0.36, 0.13, 0.55], '#f6efdd', { soft: 0.06, mirror: true });
            m.decal([0, HC[1] + hr * 0.62, HC[2] + 0.42], [0.5, 0.22, 0.17], '#f6efdd', { soft: 0.06 });
        },
    }),
    coipo: () => quadruped({
        cell: 0.17, H: 1.55, F: 0.9, B: 1.05, lx: 0.58, arch: 0.35, r: [1.0, 1.22, 1.28], legR: 0.26, paw: true, hipUp: 0.1,
        col: '#8a5a33', headCol: '#96643a', sock: '#5d3f28', foot: '#4a3324', belly: '#b98b5c',
        neck: [0.55, 1.05], neckR: [0.92, 0.72], headR: 0.82, headS: [0.96, 0.9, 1.05], snout: [0.32, 0.42, 0.24],
        ear: { x: 0.52, len: 0.20, w: 0.22, tilt: 0.5, z: -0.35, col: '#5d3f28', inner: '#c59a72' },
        eye: { r: 0.15, x: 0.70, y: 0.30, z: 0.58 }, muzzle: '#efe3d0', nose: '#2b1f19',
        tail: { a: [-0.75, 1.0], b: [-0.12, 1.5], r: [0.24, 0.16, 0.08], up: -0.1, col: '#5a4334' },
        gait: 0.5, freq: 8, graze: 0.4,
        more: (m, { S1 }) => { // incisivos anaranjados, su sello
            for (const s of [-1, 1]) m.geo('head', new THREE.BoxGeometry(0.13, 0.3, 0.08).translate(s * 0.08, S1[1] - 0.34, S1[2] + 0.34), '#f08a24');
        },
    }),
    huillin: () => quadruped({
        cell: 0.16, H: 1.4, F: 1.6, B: 1.6, lx: 0.48, arch: 0.35, r: [0.80, 0.82, 0.82], legR: 0.25, paw: true,
        col: '#5b3f2d', headCol: '#644733', sock: '#4b3325', foot: '#3b291e', belly: '#c4a583', chest: '#cdb08e', muzzle: '#e0c9aa', cheek: '#cdb08e',
        neck: [0.68, 1.4], neckR: [0.74, 0.66], headR: 0.76, headS: [1.05, 0.8, 1.0], snout: [0.16, 0.36, 0.2],
        ear: { x: 0.54, len: 0.18, w: 0.2, tilt: 0.55, z: -0.3, inner: '#8f6a4d' },
        eye: { r: 0.14, x: 0.55, y: 0.18, z: 0.78 },
        tail: { a: [-0.35, 1.2], b: [-0.35, 1.4], r: [0.46, 0.34, 0.1], up: 0 }, gait: 0.55, freq: 9, graze: 0.4,
    }),
    condor, flamenco: () => flamingo(false), 'flamenco-andino': () => flamingo(true),
    pinguino: () => penguin('humboldt'), 'pinguino-magallanes': () => penguin('magallanes'), 'pinguino-rey': () => penguin('rey'),
};
const DARK = rgb('#2d1f17'), RUST = rgb('#8c5a34'), MANTLE = rgb('#b9ae9a'), rgbGrey = rgb('#75706a');
const ALIAS = { 'pinguino-humboldt': 'pinguino' };

// ============================================================
// AVES
// ============================================================
function penguin(kind) {
    const king = kind === 'rey', m = new Model(0.125);
    const dark = king ? '#3d4c5c' : '#2b2f36', face = '#1d2026', white = '#fdf9ef';
    const h = king ? 1.16 : 1, Y = y => y * h, w = king ? 0.94 : 1;
    m.bone('body', 'root', [0, 0.6, 0]).bone('neck', 'body', [0, Y(4.1), 0]).bone('head', 'neck', [0, Y(4.7), 0.05]);
    m.bone('wingL', 'body', [1.12 * w, Y(3.75), 0]).bone('footL', 'root', [0.55, 0.5, 0]);
    m.ell('body', [0, Y(2.35), 0], [1.42 * w, Y(1.95), 1.32 * w], dark, { k: 0.5 });
    m.ell('body', [0, Y(3.45), 0.02], [1.08 * w, Y(1.05), 1.0 * w], dark, { k: 0.6 });
    m.cap('body', [0, 1.1, -1.0], [0, 0.42, -1.6], 0.42, 0.16, dark, { k: 0.4 });
    m.cap('neck', [0, Y(4.0), 0], [0, Y(4.75), 0.05], 0.78, 0.7, dark, { k: 0.5 });
    m.ell('head', [0, Y(4.95), 0.12], [0.80, 0.78, 0.86], face, { k: 0.35 });
    m.ell('wingL', [1.42 * w, Y(2.85), -0.05], [0.19, Y(1.25), 0.50], dark, { rot: [0.06, 0, 0.24], k: 0.12 });
    m.ell('footL', [0.56, 0.20, 0.42], [0.42, 0.20, 0.74], king ? '#2c2f36' : '#57504d', { k: 0.1 });
    m.cap('footL', [0.52, 0.28, 0.1], [0.48, Y(0.85), 0], 0.30, 0.42, white, { k: 0.15 });
    // pico
    const by = Y(4.9);
    m.geo('head', tube([[0, by, 0.8], [0, by + 0.02, 1.25], [0, by - (king ? 0.04 : 0.1), king ? 1.95 : 1.62]], [king ? 0.17 : 0.24, king ? 0.12 : 0.17, 0.04], 8), king ? '#22252b' : '#2d2928');
    if (king) m.geo('head', tube([[0, by - 0.13, 0.85], [0, by - 0.11, 1.25], [0, by - 0.09, 1.7]], [0.12, 0.1, 0.03], 6), '#f28a2e');
    m.eyes('head', [0.60, Y(5.08), 0.62], 0.14, '#120d0b');

    const W = rgb(white), K = rgb(face), OR = rgb('#f39a2c'), YL = rgb('#f8c85a'), PINK = rgb('#eba59b');
    m.paint((x, y, z, c) => {
        if (y < 0.42) return c;
        const ax = Math.abs(x), front = z - ax * 0.34;
        if (y < Y(4.18)) { // peto blanco del cuerpo
            const onWing = ax > 1.22 * w && z < 0.55 && y > Y(1.6);
            if (onWing) return c;
            let b = mix3(c, W, smooth(0.10, 0.28, front));
            if (king) {
                b = mix3(b, mix3(YL, OR, smooth(Y(3.55), Y(4.1), y)), smooth(Y(3.0), Y(3.95), y) * smooth(0.2, 0.5, front));
                b = mix3(b, K, smooth(0.16, 0.08, Math.abs(front - 0.18)) * 0.9);
            } else { // herradura negra; el magallanico lleva ademas un collar
                const arch = Math.hypot(ax / 0.98, (y - Y(2.25)) / Y(1.5));
                const band = smooth(0.17, 0.05, Math.abs(arch - 0.98)) * smooth(0.2, 0.4, z) * smooth(Y(1.0), Y(1.4), y);
                b = mix3(b, K, band);
                if (kind === 'magallanes') b = mix3(b, K, smooth(0.17, 0.09, Math.abs(y - Y(4.02))) * smooth(0.1, 0.3, z));
            }
            return b;
        }
        if (king) { // coma naranja del cuello
            const e = Math.hypot((y - Y(4.72)) / 0.52, (z - 0.02) / 0.30);
            return mix3(c, OR, smooth(1.1, 0.8, e) * smooth(0.45, 0.6, ax));
        }
        // ceja blanca que baja hasta la garganta
        const r = Math.hypot(y - Y(4.95), (z - 0.42) * 0.95);
        const stripe = smooth(kind === 'magallanes' ? 0.24 : 0.19, 0.08, Math.abs(r - 0.60)) * smooth(0.28, 0.42, ax) * (z < 0.75 ? 1 : 0);
        let q = mix3(c, W, stripe);
        q = mix3(q, PINK, smooth(0.30, 0.18, Math.hypot(x, y - Y(4.90), z - 0.98)) * 0.9);
        return q;
    });
    return { geo: m.build(), bones: m.bones, rig: 'penguin', freq: 6.5 };
}

function flamingo(andino) {
    const m = new Model(0.165);
    const pink = andino ? '#f7b9b4' : '#f58d80', deep = andino ? '#ee6f78' : '#ee5a45', leg = andino ? '#f2c14b' : '#c3b9ab';
    const by = 4.7;
    m.bone('body', 'root', [0, by, 0]);
    m.bone('neck', 'body', [0, by + 0.45, 1.2]).bone('neck2', 'neck', [0, by + 2.0, 1.95]).bone('head', 'neck2', [0, by + 3.45, 1.35]);
    m.bone('luL', 'body', [0.42, by - 0.6, -0.1]).bone('llL', 'luL', [0.42, 2.35, -0.05]);
    m.ell('body', [0, by, 0], [1.02, 1.0, 1.55], pink, { rot: [0.18, 0, 0], k: 0.4 });
    m.cap('body', [0, by + 0.05, -1.0], [0, by - 0.22, -2.1], 0.62, 0.16, andino ? '#26202a' : pink, { k: 0.4 });
    m.ell('body', [0.80, by + 0.16, -0.25], [0.32, 0.72, 1.5], pink, { rot: [0.16, 0, 0], k: 0.2, mirror: true });
    // cuello en S
    m.cap('neck', [0, by + 0.3, 1.1], [0, by + 0.95, 1.95], 0.52, 0.32, pink, { k: 0.3 });
    m.cap('neck', [0, by + 0.95, 1.95], [0, by + 2.0, 1.95], 0.32, 0.28, pink, { k: 0.06 });
    m.cap('neck2', [0, by + 2.0, 1.95], [0, by + 2.8, 1.42], 0.28, 0.27, pink, { k: 0.06 });
    m.cap('neck2', [0, by + 2.8, 1.42], [0, by + 3.55, 1.45], 0.27, 0.28, pink, { k: 0.06 });
    m.ell('head', [0, by + 3.78, 1.72], [0.45, 0.45, 0.60], pink, { k: 0.3 });
    const hy = by + 3.7;
    m.geo('head', tube([[0, hy, 2.05], [0, hy - 0.04, 2.45], [0, hy - 0.22, 2.72]], [0.29, 0.27, 0.23], 8), '#fbeed8');
    m.geo('head', tube([[0, hy - 0.17, 2.66], [0, hy - 0.48, 2.86], [0, hy - 0.86, 2.80]], [0.24, 0.20, 0.05], 8), '#221c20');
    m.eyes('head', [0.36, hy + 0.18, 1.98], 0.11, '#3a1c10');
    // patas finas con rodilla marcada
    const knee = andino ? '#e79a35' : '#e8604f';
    m.geo('luL', tube([[0.42, by - 0.7, -0.1], [0.42, 3.2, -0.08], [0.42, 2.35, -0.05]], [0.2, 0.115, 0.11]), leg);
    m.geo('llL', ball(0.19, [0.42, 2.35, -0.05]), knee);
    m.geo('llL', tube([[0.42, 2.35, -0.05], [0.42, 1.2, -0.02], [0.42, 0.12, 0]], [0.11, 0.095, 0.11]), leg);
    m.geo('llL', ball(0.4, [0.42, 0.08, 0.28], 8, 6, [0.85, 0.2, 1.2]), leg);
    const D = rgb(deep), BL = rgb('#26202a');
    m.paint((x, y, z, c) => {
        if (y > by + 0.9) return mix3(c, D, andino ? smooth(by + 2.6, by + 0.6, y) * 0.45 : 0.15);
        const wing = smooth(0.72, 0.9, Math.abs(x));
        c = mix3(c, D, wing * (0.35 + 0.35 * Math.sin(z * 6 - y * 3)));
        return mix3(c, BL, smooth(-1.05, -1.5, z) * (andino ? 1 : smooth(by + 0.3, by - 0.1, y)));
    });
    return { geo: m.build(), bones: m.bones, rig: 'wader', freq: 4.6 };
}

function condor() {
    const m = new Model(0.17);
    const black = '#23232a', y = 1.4;
    m.bone('body', 'root', [0, y, 0]).bone('head', 'body', [0, y + 0.1, 1.7]);
    m.bone('w1L', 'body', [0.7, y + 0.35, 0.5]).bone('w2L', 'w1L', [3.4, y + 0.55, 0.6]);
    m.cap('body', [0, y, 1.0], [0, y, -1.5], 0.92, 0.55, black, { k: 0.4 });
    m.ell('body', [0, y + 0.08, 1.62], [0.72, 0.68, 0.46], '#fdf8ec', { k: 0.12 });       // gorguera
    m.cap('head', [0, y + 0.1, 1.8], [0, y + 0.14, 2.5], 0.36, 0.34, '#d88474', { k: 0.15 });
    m.ell('head', [0, y + 0.17, 2.72], [0.37, 0.36, 0.46], '#c96f60', { k: 0.2 });
    m.ell('head', [0, y + 0.56, 2.82], [0.11, 0.24, 0.36], '#8e4038', { k: 0.12 });        // cresta
    m.geo('head', tube([[0, y + 0.12, 3.05], [0, y + 0.12, 3.4], [0, y - 0.12, 3.62]], [0.2, 0.17, 0.04], 7), '#f3e6c8');
    m.eyes('head', [0.31, y + 0.28, 2.92], 0.09, '#2b0f0a');
    // brazo del ala
    m.cap('w1L', [0.5, y + 0.3, 0.6], [3.4, y + 0.55, 0.85], 0.40, 0.24, black, { k: 0.3 });
    m.cap('w2L', [3.4, y + 0.55, 0.85], [5.5, y + 0.6, 0.45], 0.24, 0.15, black, { k: 0.15 });
    // remeras secundarias, con la gran placa blanca encima
    for (let i = 0; i < 8; i++) {
        const x = 0.9 + i * 0.36;
        m.geo('w1L', feather([x, y + 0.36 + i * 0.02, 0.75], [x + 0.12, y + 0.28, -1.75 + i * 0.03], 0.32), black);
        m.geo('w1L', feather([x, y + 0.45 + i * 0.02, 0.45], [x + 0.10, y + 0.40, -1.15], 0.27, 0.06), i % 2 ? '#f6f0e2' : '#fffbf0');
    }
    for (let i = 0; i < 5; i++) {
        const x = 3.6 + i * 0.38;
        m.geo('w2L', feather([x, y + 0.55, 0.7], [x + 0.35 + i * 0.12, y + 0.46, -1.65 + i * 0.12], 0.32), black);
    }
    // "dedos": primarias separadas
    for (let i = 0; i < 6; i++) {
        const a = -0.72 + i * 0.27, l = 2.5 - Math.abs(i - 3) * 0.14;
        m.geo('w2L', feather([5.3, y + 0.58, 0.40], [5.3 + Math.cos(a) * l, y + 0.75 + i * 0.03, 0.40 + Math.sin(a) * l], 0.20), i % 2 ? '#2c2c34' : black);
    }
    for (let i = -3; i <= 3; i++) m.geo('body', feather([i * 0.1, y + 0.02, -1.4], [i * 0.36, y, -3.3 + Math.abs(i) * 0.12], 0.3), black);
    return { geo: m.build(), bones: m.bones, rig: 'flyer', freq: 3.2 };
}

// ============================================================
// ANIMACION
// ============================================================
const { sin, cos, max, abs } = Math;

const RIGS = {
    quad(b, t, w, act, def) {
        const p = t * def.freq, g = def.gait * w;
        // trote en diagonal: delantera izq. con trasera der.
        const leg = (u, l, ph) => {
            b[u].rotation.x = sin(p + ph) * g;
            b[l].rotation.x = max(0, cos(p + ph)) * g * 1.35;
        };
        leg('fuL', 'flL', 0); leg('huR', 'hlR', 0.35); leg('fuR', 'flR', Math.PI); leg('huL', 'hlL', Math.PI + 0.35);
        b.body.position.y = b.body.rest.y + abs(sin(p)) * 0.13 * w + sin(t * 1.7) * 0.025;
        b.body.rotation.z = sin(p) * 0.025 * w;
        const look = (1 - w) * (1 - act);
        const scan = sin(t * 0.55) * sin(t * 0.23 + 1);
        b.neck.rotation.x = act * def.graze + sin(p * 2) * 0.04 * w + sin(t * 0.9) * 0.03;
        b.neck.rotation.y = scan * 0.35 * look;
        b.head.rotation.x = -act * def.graze * 0.28 + sin(t * 9) * 0.05 * act;
        b.head.rotation.y = scan * 0.45 * look;
        const flick = max(0, sin(t * 1.3) * 12 - 11) * sin(t * 38) * 0.35;
        b.earL.rotation.z = flick; b.earR.rotation.z = flick * 0.4;
        b.tail.rotation.y = sin(t * 2.1) * 0.24 + sin(p) * 0.1 * w;
        b.tail2.rotation.y = sin(t * 2.1 - 0.9) * 0.34;
        b.tail2.rotation.x = sin(t * 1.4) * 0.1;
    },
    penguin(b, t, w, act, def) {
        const p = t * def.freq;
        b.body.rotation.z = sin(p) * 0.13 * w + sin(t * 0.9) * 0.015;     // balanceo tipico
        b.body.rotation.y = sin(p) * 0.10 * w;
        for (const [n, s] of [['footL', 0], ['footR', Math.PI]]) {
            b[n].position.y = b[n].rest.y + max(0, sin(p + s)) * 0.32 * w;
            b[n].position.z = b[n].rest.z + cos(p + s) * 0.30 * w;
        }
        const flap = act * (0.55 + sin(t * 13) * 0.35);
        b.wingL.rotation.z = 0.10 + w * 0.22 + flap + sin(t * 1.4) * 0.03;
        b.wingR.rotation.z = -b.wingL.rotation.z;
        b.neck.rotation.x = -act * 0.22;
        b.head.rotation.x = -act * 0.35 + sin(t * 0.8) * 0.05;            // canto con el pico al cielo
        b.head.rotation.y = sin(t * 0.6) * sin(t * 0.27 + 2) * 0.7 * (1 - act);
    },
    wader(b, t, w, act, def) {
        const p = t * def.freq;
        for (const [s, ph] of [['L', 0], ['R', Math.PI]]) {
            b['lu' + s].rotation.x = sin(p + ph) * 0.40 * w;
            b['ll' + s].rotation.x = max(0, cos(p + ph)) * 0.75 * w;
        }
        b.body.position.y = b.body.rest.y + abs(sin(p)) * 0.08 * w + sin(t * 1.5) * 0.03;
        b.neck.rotation.x = act * 1.75 + sin(p * 2) * 0.05 * w + sin(t * 0.8) * 0.05;
        b.neck2.rotation.x = act * 0.55 + sin(t * 0.8 + 1) * 0.06;
        b.head.rotation.x = act * 0.35 + sin(t * 5) * 0.10 * act;         // filtra el agua
        b.neck2.rotation.y = sin(t * 0.5) * 0.35 * (1 - act);
    },
    flyer(b, t) {
        // planeo largo con aleteos ocasionales
        const burst = smooth(0.55, 0.9, sin(t * 0.5)), f = sin(t * 4.2);
        const up = 0.14 + sin(t * 0.9) * 0.04 + f * 0.42 * burst;
        b.w1L.rotation.z = up; b.w1R.rotation.z = -up;
        const tip = 0.12 + sin(t * 4.2 - 0.9) * 0.5 * burst + sin(t * 1.3) * 0.04;
        b.w2L.rotation.z = tip; b.w2R.rotation.z = -tip;
        b.body.position.y = b.body.rest.y - f * 0.15 * burst;
        b.head.rotation.x = 0.12 + sin(t * 0.7) * 0.10;
        b.head.rotation.y = sin(t * 0.43) * 0.35;
    },
};

// ============================================================
// FABRICA
// ============================================================
const cache = new Map();
let material = null;

function definition(kind) {
    kind = ALIAS[kind] ?? kind;
    if (!SPECIES[kind]) throw new Error('Especie 3D desconocida: ' + kind);
    if (!cache.has(kind)) cache.set(kind, SPECIES[kind]());
    return cache.get(kind);
}

/** Construye la malla por adelantado (util en tiempo muerto). */
export const preloadAnimal = kind => { definition(kind); };
export const KINDS = Object.keys(SPECIES);

export function createAnimal(kind) {
    const def = definition(kind);
    material ??= new THREE.MeshLambertMaterial({ vertexColors: true });
    const bones = {}, list = def.bones.map(d => {
        const b = new THREE.Bone();
        const pa = d.parent >= 0 ? def.bones[d.parent].p : [0, 0, 0];
        b.position.set(d.p[0] - pa[0], d.p[1] - pa[1], d.p[2] - pa[2]);
        b.rest = b.position.clone();
        bones[d.name] = b;
        return b;
    });
    def.bones.forEach((d, i) => { if (d.parent >= 0) list[d.parent].add(list[i]); });

    const mesh = new THREE.SkinnedMesh(def.geo, material);
    mesh.add(list[0]);
    mesh.updateMatrixWorld(true);
    mesh.bind(new THREE.Skeleton(list));
    mesh.frustumCulled = false;
    const group = new THREE.Group();
    group.add(mesh);

    let walk = 0, last = null;
    return {
        group,
        height: def.geo.boundingBox.max.y,
        flying: def.rig === 'flyer',
        animate(t, moving = false, speed = 1, action = 0) {
            const dt = last === null ? 1 : clamp(t - last, 0, 0.1);
            last = t;
            walk += ((moving ? 1 : 0) - walk) * (1 - Math.exp(-dt * 6));
            RIGS[def.rig](bones, t * speed, walk, smooth(0, 1, action), def);
        },
    };
}
