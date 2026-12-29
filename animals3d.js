// ============================================================
// FAUNA 3D DE CHILE - modelado procedural con Three.js (r170)
// Conceptos de modelado, texturizado y animacion aplicados:
//  - Formas primarias / secundarias / terciarias: masas corporales
//    (torax, grupa, cuello), volumenes secundarios (musculos, mejillas,
//    hombros) y detalles (mechones, plumas, pezunas, garras, ojos).
//  - Silueta legible por especie y contrapeso visual: dorso oscuro /
//    vientre claro, calcetines, mascaras, parches y puntas de cola.
//  - Perfiles "lofted" con secciones elipticas y superelipses (e),
//    con UVs reales, tapas, gradiente de color por vertice (vertex
//    colors) y costuras de normales suavizadas. Se evita el aspecto
//    "salchicha" con estrechamientos (tuck), pecho y grupa marcados.
//  - Texturas procedurales (CanvasTexture): pelaje, plumaje escamado,
//    piel y queratina (pico/asta/pezuna) usadas como color + bump map.
//  - Materiales PBR: MeshPhysicalMaterial con "sheen" (terciopelo)
//    para piel y plumas, y clearcoat para picos, pezunas y ojos.
//  - Anatomia especifica: orejas de hoja/redondas con interior, astas
//    bifurcadas (huemul) o puyas (pudu), pezunas hendidas o patas con
//    almohadillas y garras, colas en cadena, alas con primarias
//    separadas y coberteras blancas (condor), picos de flamenco y
//    patrones de cada pinguino.
//  - Animacion: squash & stretch sutil, anticipacion y follow-through
//    / overlapping action (orejas, cola, plumas, patas con fases
//    desfasadas), respiracion, parpadeo, escaneo de cabeza con pausas
//    suaves y aleteo con retraso en las puntas.
//  - Rendimiento: geometrias y materiales compartidos en cache y
//    piezas repetidas fusionadas (plumas, mechones) en un solo mesh.
// ============================================================

import * as THREE from 'three';

// ------------------------------------------------------------
// Utilidades matematicas y de color
// ------------------------------------------------------------
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
};
const ease = (t) => t * t * (3 - 2 * t);

function makeRng(seed = 1) {
    let s = (seed >>> 0) || 1;
    return () => {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const C = (c) => (c && c.isColor ? c.clone() : new THREE.Color(c));
const shade = (color, factor) => C(color).multiplyScalar(factor);
const mixCol = (a, b, t) => C(a).lerp(C(b), clamp(t));

const shadowOn = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    return mesh;
};

// ------------------------------------------------------------
// Texturas procedurales (CanvasTexture) cacheadas
// ------------------------------------------------------------
const TEX = {};
function canvasTex(key, size, draw, srgb = true) {
    if (TEX[key]) return TEX[key];
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const ctx = cv.getContext('2d');
    draw(ctx, size);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    TEX[key] = tex;
    return tex;
}

// pequenas funciones para dibujar patrones sin costuras (tileables)
function tileWrap(ctx, S, fn) {
    for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
            ctx.save();
            ctx.translate(ox * S, oy * S);
            fn(ctx);
            ctx.restore();
        }
    }
}

function furTex() {
    return canvasTex('fur', 256, (ctx, S) => {
        const rnd = makeRng(11);
        ctx.fillStyle = '#e9e4dc';
        ctx.fillRect(0, 0, S, S);
        // vetas suaves de fondo
        for (let i = 0; i < 26; i++) {
            const x = rnd() * S, w = 4 + rnd() * 12, a = rnd() * 0.05;
            ctx.fillStyle = rnd() < 0.5 ? `rgba(90,70,50,${a})` : `rgba(255,252,244,${a})`;
            ctx.fillRect(x, 0, w, S);
        }
        // pelos: trazos cortos y curvos, casi verticales
        for (let i = 0; i < 620; i++) {
            const x = rnd() * S, y = rnd() * S;
            const len = 10 + rnd() * 18;
            const bend = (rnd() - 0.5) * 7;
            const light = rnd() < 0.45;
            const a = light ? 0.10 + rnd() * 0.16 : 0.07 + rnd() * 0.14;
            ctx.strokeStyle = light ? `rgba(255,250,240,${a})` : `rgba(55,42,30,${a})`;
            ctx.lineWidth = 0.8 + rnd() * 1.1;
            ctx.lineCap = 'round';
            tileWrap(ctx, S, (c) => {
                c.beginPath();
                c.moveTo(x, y);
                c.quadraticCurveTo(x + bend * 0.4, y + len * 0.5, x + bend, y + len);
                c.stroke();
            });
        }
    });
}

function featherTex() {
    return canvasTex('feather', 256, (ctx, S) => {
        const rnd = makeRng(23);
        ctx.fillStyle = '#e8e4dd';
        ctx.fillRect(0, 0, S, S);
        // escamas de pluma: filas de "U" superpuestas
        const stepX = 16, stepY = 11;
        for (let row = -1; row < S / stepY + 2; row++) {
            const y = row * stepY;
            const off = (row % 2) * stepX * 0.5;
            for (let col = -1; col < S / stepX + 2; col++) {
                const x = col * stepX + off;
                const l = rnd();
                const strokeA = 0.16 + l * 0.12;
                tileWrap(ctx, S, (c) => {
                    // cuerpo de la escama
                    c.beginPath();
                    c.ellipse(x, y, stepX * 0.52, stepY * 0.86, 0, 0, Math.PI);
                    c.fillStyle = l < 0.5 ? 'rgba(255,252,246,0.10)' : 'rgba(40,40,48,0.05)';
                    c.fill();
                    c.strokeStyle = `rgba(35,35,42,${strokeA})`;
                    c.lineWidth = 1.1;
                    c.stroke();
                    // raquis / brillo central
                    c.beginPath();
                    c.moveTo(x, y - stepY * 0.1);
                    c.lineTo(x, y + stepY * 0.75);
                    c.strokeStyle = 'rgba(255,252,246,0.16)';
                    c.lineWidth = 0.9;
                    c.stroke();
                });
            }
        }
    });
}

function hornTex() {
    return canvasTex('horn', 128, (ctx, S) => {
        const rnd = makeRng(37);
        ctx.fillStyle = '#e6dfd2';
        ctx.fillRect(0, 0, S, S);
        // estrías longitudinales de queratina
        for (let i = 0; i < 70; i++) {
            const x = rnd() * S;
            const w = 0.6 + rnd() * 1.6;
            const a = 0.05 + rnd() * 0.14;
            ctx.fillStyle = rnd() < 0.55 ? `rgba(50,38,26,${a})` : `rgba(255,250,240,${a})`;
            for (let k = 0; k < 2; k++) {
                const yy = rnd() * S, hh = 14 + rnd() * 44;
                ctx.fillRect(x + (rnd() - 0.5) * 2, yy, w, hh);
            }
        }
        // anillos tenues
        for (let i = 0; i < 7; i++) {
            const y = rnd() * S;
            ctx.strokeStyle = `rgba(45,34,24,${0.05 + rnd() * 0.06})`;
            ctx.lineWidth = 1 + rnd();
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(S * 0.3, y + 3, S * 0.6, y - 3, S, y);
            ctx.stroke();
        }
    });
}

function skinTex() {
    return canvasTex('skin', 128, (ctx, S) => {
        const rnd = makeRng(41);
        ctx.fillStyle = '#ece4de';
        ctx.fillRect(0, 0, S, S);
        // piel arrugada: puntos y pliegues
        for (let i = 0; i < 520; i++) {
            const x = rnd() * S, y = rnd() * S, r = 0.7 + rnd() * 2.0;
            ctx.fillStyle = `rgba(70,45,40,${0.05 + rnd() * 0.12})`;
            for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
                ctx.beginPath();
                ctx.arc(x + ox * S, y + oy * S, r, 0, TAU);
                ctx.fill();
            }
        }
        for (let i = 0; i < 16; i++) {
            const y = rnd() * S;
            ctx.strokeStyle = `rgba(60,35,30,${0.08 + rnd() * 0.1})`;
            ctx.lineWidth = 0.8 + rnd() * 1.2;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(S * 0.3, y + (rnd() - 0.5) * 10, S * 0.7, y + (rnd() - 0.5) * 10, S, y);
            ctx.stroke();
        }
    });
}

// ------------------------------------------------------------
// Materiales PBR cacheados
// ------------------------------------------------------------
const MATS = {};
const WHITE = 0xffffff;

function furMat(color = WHITE, o = {}) {
    const key = `fur|${color}|${o.vc ? 1 : 0}|${o.sheen ?? 0.55}|${o.bump ?? 0.05}|${o.rough ?? 0.88}`;
    if (MATS[key]) return MATS[key];
    const tex = furTex();
    const c = C(color);
    const m = new THREE.MeshPhysicalMaterial({
        color: c,
        map: tex,
        bumpMap: tex,
        bumpScale: o.bump ?? 0.05,
        roughness: o.rough ?? 0.88,
        metalness: 0,
        sheen: o.sheen ?? 0.55,
        sheenRoughness: 0.82,
        sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.5),
        vertexColors: !!o.vc,
    });
    MATS[key] = m;
    return m;
}

function featherMat(color = WHITE, o = {}) {
    const key = `ftr|${color}|${o.vc ? 1 : 0}|${o.sheen ?? 0.4}|${o.rough ?? 0.68}`;
    if (MATS[key]) return MATS[key];
    const tex = featherTex();
    const c = C(color);
    const m = new THREE.MeshPhysicalMaterial({
        color: c,
        map: tex,
        bumpMap: tex,
        bumpScale: o.bump ?? 0.035,
        roughness: o.rough ?? 0.68,
        metalness: 0,
        sheen: o.sheen ?? 0.4,
        sheenRoughness: 0.65,
        sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.55),
        clearcoat: 0.06,
        clearcoatRoughness: 0.7,
        vertexColors: !!o.vc,
    });
    MATS[key] = m;
    return m;
}

function hornMat(color = 0xd9c8a8, o = {}) {
    const key = `horn|${color}|${o.vc ? 1 : 0}|${o.rough ?? 0.42}|${o.cc ?? 0.45}`;
    if (MATS[key]) return MATS[key];
    const tex = hornTex();
    const c = C(color);
    const m = new THREE.MeshPhysicalMaterial({
        color: c,
        map: tex,
        bumpMap: tex,
        bumpScale: o.bump ?? 0.06,
        roughness: o.rough ?? 0.42,
        metalness: 0,
        clearcoat: o.cc ?? 0.45,
        clearcoatRoughness: 0.5,
        sheen: 0.15,
        sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.4),
        vertexColors: !!o.vc,
    });
    MATS[key] = m;
    return m;
}

function skinMat(color = 0xd9c8a8, o = {}) {
    const key = `skin|${color}|${o.vc ? 1 : 0}|${o.rough ?? 0.62}|${o.cc ?? 0.12}`;
    if (MATS[key]) return MATS[key];
    const tex = skinTex();
    const c = C(color);
    const m = new THREE.MeshPhysicalMaterial({
        color: c,
        map: tex,
        bumpMap: tex,
        bumpScale: o.bump ?? 0.04,
        roughness: o.rough ?? 0.62,
        metalness: 0,
        clearcoat: o.cc ?? 0.12,
        clearcoatRoughness: 0.6,
        sheen: o.sheen ?? 0.25,
        sheenRoughness: 0.7,
        sheenColor: c.clone().lerp(new THREE.Color(0xffffff), 0.4),
        vertexColors: !!o.vc,
    });
    MATS[key] = m;
    return m;
}

function plainMat(color, o = {}) {
    const key = `plain|${color}|${o.rough ?? 0.7}|${o.metal ?? 0}|${o.emissive ?? 0}|${o.ei ?? 0}|${o.cc ?? 0}`;
    if (MATS[key]) return MATS[key];
    const m = new THREE.MeshPhysicalMaterial({
        color,
        roughness: o.rough ?? 0.7,
        metalness: o.metal ?? 0,
        clearcoat: o.cc ?? 0,
        clearcoatRoughness: 0.3,
        emissive: o.emissive ?? 0x000000,
        emissiveIntensity: o.ei ?? 0,
    });
    MATS[key] = m;
    return m;
}

const eyeDarkMat = () => plainMat(0x0b0908, { rough: 0.08, cc: 1 });
const eyeIrisMat = (iris) => {
    const key = `iris|${iris}`;
    if (MATS[key]) return MATS[key];
    MATS[key] = new THREE.MeshPhysicalMaterial({
        color: iris, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04,
        emissive: iris, emissiveIntensity: 0.08,
    });
    return MATS[key];
};
const pupilMat = () => plainMat(0x030303, { rough: 0.05, cc: 1 });
const glintMat = () => plainMat(0xffffff, { rough: 0.1, emissive: 0xffffff, ei: 0.65 });
const clawMat = () => hornMat(0x2a221c, { rough: 0.35, bump: 0.03 });
// ------------------------------------------------------------
// Geometria: loft por secciones (elipticas / superelipticas)
// axis 'z': secciones {z, rx, ry, x?, y?, e?, color?}
// axis 'y': secciones {y, rx, rz, x?, z?, e?, color?}
// axis 'x': secciones {x, ry, rz, y?, z?, e?, color?}
// Devuelve BufferGeometry con position, normal, uv y color.
// ------------------------------------------------------------
function loftGeo(axis, sections, opt = {}) {
    const radial = opt.radial || 12;
    const cols = radial + 1;
    const secs = sections;
    const pos = [], uv = [], col = [];
    const seam = [];
    const baseCol = C(opt.base ?? 0xffffff);
    const topCol = opt.top != null ? C(opt.top) : baseCol.clone();
    const bellyCol = opt.belly != null ? C(opt.belly) : baseCol.clone();
    const secCols = secs.map((s) => (s.color != null ? C(s.color) : null));
    const uRep = opt.uRepeat ?? 2;
    const vScale = opt.vScale ?? 0.45;
    const topStart = opt.topStart ?? 0.1;
    const topAmt = opt.topAmt ?? 0.7;
    const bellyAmt = opt.bellyAmt ?? 1;
    const tmp = new THREE.Color();
    const ctr = (s) => new THREE.Vector3(s.x || 0, s.y || 0, s.z || 0);
    let prevC = null, cum = 0;

    const colorAt = (k, a, vTop, s, j) => {
        if (opt.colorFn) {
            const r = opt.colorFn(k, a, vTop, s, j);
            return r && r.isColor ? r : tmp.copy(r ?? baseCol);
        }
        tmp.copy(secCols[k] || baseCol);
        if (vTop > 0) {
            tmp.lerp(topCol, smooth(topStart, 0.95, vTop) * topAmt);
        } else {
            tmp.lerp(bellyCol, Math.pow(smooth(0.05, 0.95, -vTop), 0.85) * bellyAmt);
        }
        return tmp;
    };

    for (let k = 0; k < secs.length; k++) {
        const s = secs[k];
        const center = ctr(s);
        if (prevC) cum += center.distanceTo(prevC);
        prevC = center;
        const ex = s.e ?? opt.e ?? 2;
        const pw = 2 / ex;
        for (let j = 0; j <= radial; j++) {
            const a = (j / radial) * TAU;
            const ca = Math.cos(a), sa = Math.sin(a);
            const cx = Math.sign(ca) * Math.pow(Math.abs(ca), pw);
            const sy = Math.sign(sa) * Math.pow(Math.abs(sa), pw);
            let x, y, z, vTop;
            if (axis === 'z') {
                x = (s.x || 0) + s.rx * cx;
                y = (s.y || 0) + (s.ry ?? s.rx) * sy;
                z = s.z;
                vTop = sy;
            } else if (axis === 'y') {
                x = (s.x || 0) + s.rx * cx;
                z = (s.z || 0) + (s.rz ?? s.rx) * sy;
                y = s.y;
                vTop = -sy;
            } else {
                y = (s.y || 0) + (s.ry ?? s.rx) * cx;
                z = (s.z || 0) + (s.rz ?? s.rx) * sy;
                x = s.x;
                vTop = cx;
            }
            pos.push(x, y, z);
            uv.push((j / radial) * uRep, cum * vScale);
            const c = colorAt(k, a, vTop, s, j);
            col.push(c.r, c.g, c.b);
        }
        seam.push(k * cols);
    }

    const idx = [];
    for (let k = 0; k < secs.length - 1; k++) {
        for (let j = 0; j < radial; j++) {
            const a = k * cols + j, b = a + 1, c = a + cols, d = c + 1;
            if (axis === 'y') idx.push(a, c, b, b, c, d);
            else idx.push(a, b, c, b, d, c);
        }
    }

    // tapas (abanico desde el centro de la seccion extrema)
    const addCap = (k, isEnd) => {
        const s = secs[k];
        const cx = s.x || 0, cy = s.y || 0, cz = s.z || 0;
        const ci = pos.length / 3;
        pos.push(cx, cy, cz);
        uv.push(0.5, cum * vScale * (isEnd ? 1.02 : 0.98));
        const cc = opt.capColor != null ? C(opt.capColor) : (secCols[k] || baseCol);
        col.push(cc.r, cc.g, cc.b);
        const ring = k * cols;
        for (let j = 0; j < radial; j++) {
            const r0 = ring + j, r1 = ring + j + 1;
            const flip = (axis === 'y') !== isEnd;
            if (flip) idx.push(ci, r0, r1); else idx.push(ci, r1, r0);
        }
    };
    if (opt.capStart !== false) addCap(0, false);
    if (opt.capEnd !== false) addCap(secs.length - 1, true);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // promediar normales en la costura UV para evitar una arista visible
    const nrm = g.attributes.normal;
    for (const a0 of seam) {
        const a = a0 * 3, b = (a0 + radial) * 3;
        let nx = nrm.array[a] + nrm.array[b];
        let ny = nrm.array[a + 1] + nrm.array[b + 1];
        let nz = nrm.array[a + 2] + nrm.array[b + 2];
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        nrm.array[a] = nrm.array[b] = nx;
        nrm.array[a + 1] = nrm.array[b + 1] = ny;
        nrm.array[a + 2] = nrm.array[b + 2] = nz;
    }
    nrm.needsUpdate = true;
    return g;
}

function loft(axis, sections, material, radial = 12, opt = {}) {
    const g = loftGeo(axis, sections, { ...opt, radial });
    return shadowOn(new THREE.Mesh(g, material));
}

// Geometria fusionada a partir de varias geometrias (las no indexadas se
// convierten y se completan los atributos que falten).
function mergeGeos(geos) {
    const pos = [], nrm = [], uv = [], col = [];
    for (const src of geos) {
        if (!src) continue;
        const g = src.index ? src.toNonIndexed() : src;
        const p = g.attributes.position;
        const n = g.attributes.normal;
        const u = g.attributes.uv;
        const c = g.attributes.color;
        for (let i = 0; i < p.count; i++) {
            pos.push(p.getX(i), p.getY(i), p.getZ(i));
            if (n) nrm.push(n.getX(i), n.getY(i), n.getZ(i));
            else nrm.push(0, 1, 0);
            if (u) uv.push(u.getX(i), u.getY(i));
            else uv.push(0, 0);
            if (c) col.push(c.getX(i), c.getY(i), c.getZ(i));
            else col.push(1, 1, 1);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
}

function mergedMesh(geos, material) {
    return shadowOn(new THREE.Mesh(mergeGeos(geos), material));
}

// Aplica posicion / rotacion Euler / escala a una geometria (para fusionar)
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
function geoAt(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    _e.set(rx, ry, rz, 'XYZ');
    _q.setFromEuler(_e);
    _v.set(x, y, z);
    _s.set(sx, sy, sz);
    _m4.compose(_v, _q, _s);
    geo.applyMatrix4(_m4);
    return geo;
}

// Orienta el eje +Z local de una geometria hacia "dir" y la traslada a "from"
const Z_AXIS = new THREE.Vector3(0, 0, 1);
function geoAim(geo, from, dir, roll = 0) {
    _q.setFromUnitVectors(Z_AXIS, _v.copy(dir).normalize());
    if (roll) _q.multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, roll));
    _m4.compose(from, _q, _s.set(1, 1, 1));
    geo.applyMatrix4(_m4);
    return geo;
}

// Esferas cacheadas
const GEO = {};
function sphereGeo(r, w = 14, h = 10) {
    const key = `s|${r.toFixed(3)}|${w}|${h}`;
    if (!GEO[key]) GEO[key] = new THREE.SphereGeometry(r, w, h);
    return GEO[key];
}
function ball(r, material, sx = 1, sy = 1, sz = 1, w = 14, h = 10) {
    const m = shadowOn(new THREE.Mesh(sphereGeo(r, w, h), material));
    m.scale.set(sx, sy, sz);
    return m;
}

// Tubo a lo largo de una curva (asta, pico, bigote, rama)
function tubeGeo(points, r0, r1, opt = {}) {
    const seg = opt.seg ?? 20;
    const radial = opt.radial ?? 7;
    const curve = new THREE.CatmullRomCurve3(points.map((p) => p.clone ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
    const frames = curve.computeFrenetFrames(seg, false);
    const cols = radial + 1;
    const pos = [], uv = [];
    for (let i = 0; i <= seg; i++) {
        const t = i / seg;
        const P = curve.getPointAt(t);
        const N = frames.normals[i], B = frames.binormals[i];
        const r = opt.bulge
            ? lerp(r0, r1, t) * (1 + opt.bulge * Math.sin(Math.PI * t))
            : lerp(r0, r1, t);
        for (let j = 0; j <= radial; j++) {
            const a = (j / radial) * TAU;
            const cx = Math.cos(a) * r, cy = Math.sin(a) * r;
            pos.push(P.x + N.x * cx + B.x * cy, P.y + N.y * cx + B.y * cy, P.z + N.z * cx + B.z * cy);
            uv.push(j / radial, t * 2);
        }
    }
    const idx = [];
    for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
        const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
        idx.push(a, b, c, b, d, c);
    }
    const p0 = curve.getPointAt(0), p1 = curve.getPointAt(1);
    const c0 = pos.length / 3; pos.push(p0.x, p0.y, p0.z); uv.push(0.5, 0);
    const c1 = pos.length / 3; pos.push(p1.x, p1.y, p1.z); uv.push(0.5, 2);
    const last = seg * cols;
    for (let j = 0; j < radial; j++) {
        idx.push(c0, j + 1, j);
        idx.push(c1, last + j, last + j + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
}

// Hoja / mechon / pluma: nace en el origen y crece hacia +Z con curvatura en Y
function bladeGeo(len, width, thick, curve = 0, color = 0xffffff, opt = {}) {
    const wf = opt.wf ?? 0.85;
    const sections = [
        { z: -len * 0.04, y: 0, rx: width * 0.26, ry: thick },
        { z: len * 0.22, y: curve * 0.10, rx: width * wf, ry: thick },
        { z: len * 0.55, y: curve * 0.40, rx: width, ry: thick * 0.82 },
        { z: len * 0.82, y: curve * 0.78, rx: width * 0.62, ry: thick * 0.58 },
        { z: len, y: curve, rx: width * 0.07, ry: thick * 0.22 },
    ];
    return loftGeo('z', sections, {
        radial: opt.radial ?? 6, colors: true, base: color, uRepeat: 1, vScale: 1.2,
        e: opt.e ?? 2,
    });
}

// Mecha de pelaje (mas estrecha y con punta)
function tuftGeo(len, width, thick, curve = 0, color = 0xffffff) {
    return bladeGeo(len, width, thick, curve, color, { wf: 0.72, radial: 5 });
}

// Pluma timonera / remera: ancha, con raquis implicito y punta redondeada
function featherGeo(len, width, thick = 0.035, curve = -0.12, color = 0xffffff, opt = {}) {
    const wf = opt.wf ?? 0.72;
    const sections = [
        { z: 0, y: 0, rx: width * 0.28, ry: thick },
        { z: len * 0.16, y: curve * len * 0.06, rx: width * wf, ry: thick },
        { z: len * 0.45, y: curve * len * 0.22, rx: width, ry: thick * 0.95 },
        { z: len * 0.76, y: curve * len * 0.55, rx: width * 0.86, ry: thick * 0.72 },
        { z: len * 0.94, y: curve * len * 0.88, rx: width * 0.48, ry: thick * 0.45 },
        { z: len, y: curve * len, rx: width * 0.06, ry: thick * 0.22 },
    ];
    return loftGeo('z', sections, {
        radial: opt.radial ?? 6, colors: true, base: color, uRepeat: 1, vScale: 0.9, e: 2.2,
    });
}

// Ojo con parpado/esclerotica oscura, iris opcional y brillo especular
function makeEye(r, irisColor, lidColor, off = 0) {
    const g = new THREE.Group();
    const lid = ball(r * 1.16, furMat(lidColor ?? 0x2a2018, { sheen: 0.2 }), 1, 1, 0.80, 12, 8);
    lid.position.z = -r * 0.34;
    g.add(lid);
    const eye = ball(r, irisColor != null ? eyeIrisMat(irisColor) : eyeDarkMat(), 1, 1, 0.92, 16, 12);
    g.add(eye);
    if (irisColor != null) {
        const pupil = ball(r * 0.52, pupilMat(), 1, 1, 0.42, 12, 8);
        pupil.position.z = r * 0.82;
        g.add(pupil);
    }
    const gl = ball(r * (irisColor != null ? 0.17 : 0.22), glintMat(), 1, 1, 0.5, 8, 6);
    gl.position.set(r * 0.32, r * 0.36, r * 0.90);
    g.add(gl);
    g.userData = { baseY: 1, off, r };
    return g;
}

// Parpadeo: 0 abierto, 1 cerrado. Cada ojo tiene su propio desfase.
function blinkVal(t, off = 0) {
    const ph = (t * 0.27 + off) % 1;
    const d = 0.052;
    if (ph < d) return Math.pow(Math.sin((Math.PI * ph) / d), 0.7);
    // segundo parpadeo ocasional
    const ph2 = (t * 0.27 + off + 0.085) % 1;
    if (ph2 < d * 0.8 && off > 0.3) return Math.pow(Math.sin((Math.PI * ph2) / (d * 0.8)), 0.8) * 0.9;
    return 0;
}
function setBlink(eye, t) {
    const b = blinkVal(t, eye.userData.off);
    eye.scale.y = 1 - 0.9 * b;
}

// Oreja de hoja (cervidos, camélidos, zorros): grupo articulado
function makeLeafEar(len, w, outerMat, innerMat, opt = {}) {
    const grp = new THREE.Group();
    const thick = w * 0.30;
    const outer = loft('y', [
        { y: -len * 0.06, rx: w * 0.40, rz: thick * 0.90, z: 0 },
        { y: len * 0.28, rx: w * 0.92, rz: thick, z: -w * 0.04 },
        { y: len * 0.62, rx: w * 0.82, rz: thick * 0.82, z: -w * 0.10 },
        { y: len * 0.88, rx: w * 0.44, rz: thick * 0.55, z: -w * 0.16 },
        { y: len, rx: w * 0.06, rz: thick * 0.22, z: -w * 0.2 },
    ], outerMat, 9, { colors: true, base: opt.outer ?? 0xffffff, top: opt.outerTop ?? opt.outer ?? 0xffffff, topAmt: 0.3, bellyAmt: 0, uRepeat: 1, e: 2.1 });
    grp.add(outer);
    // interior de la oreja (cara frontal, +Z)
    const inner = loft('y', [
        { y: len * 0.10, rx: w * 0.42, rz: thick * 0.35, z: thick * 0.55 },
        { y: len * 0.36, rx: w * 0.62, rz: thick * 0.38, z: thick * 0.45 },
        { y: len * 0.68, rx: w * 0.46, rz: thick * 0.32, z: thick * 0.15 },
        { y: len * 0.86, rx: w * 0.12, rz: thick * 0.20, z: -thick * 0.25 },
    ], innerMat, 8, { colors: true, base: 0xffffff, uRepeat: 1 });
    // el color real lo aporta el material (no vertexColors)
    grp.add(inner);
    return grp;
}

// Oreja redonda (felinos, zorros): dos discos concavos
function makeRoundEar(size, outerMat, innerMat) {
    const grp = new THREE.Group();
    const outer = ball(size, outerMat, 0.95, 1.0, 0.42, 14, 10);
    outer.position.set(0, size * 0.55, 0);
    grp.add(outer);
    const inner = ball(size * 0.66, innerMat, 0.82, 0.86, 0.30, 12, 8);
    inner.position.set(0, size * 0.58, size * 0.28);
    grp.add(inner);
    return grp;
}

// Pinna (oreja) triangular de zorro
function makeFoxEar(len, w, outerMat, innerMat) {
    const grp = new THREE.Group();
    const outer = loft('y', [
        { y: -len * 0.05, rx: w * 0.62, rz: w * 0.28, z: 0 },
        { y: len * 0.30, rx: w * 0.95, rz: w * 0.28, z: -w * 0.06 },
        { y: len * 0.72, rx: w * 0.55, rz: w * 0.18, z: -w * 0.12 },
        { y: len, rx: w * 0.05, rz: w * 0.06, z: -w * 0.16 },
    ], outerMat, 8, { uRepeat: 1 });
    grp.add(outer);
    const inner = loft('y', [
        { y: len * 0.08, rx: w * 0.42, rz: w * 0.10, z: w * 0.16 },
        { y: len * 0.36, rx: w * 0.62, rz: w * 0.10, z: w * 0.12 },
        { y: len * 0.70, rx: w * 0.30, rz: w * 0.07, z: w * 0.03 },
        { y: len * 0.86, rx: w * 0.06, rz: w * 0.04, z: -w * 0.04 },
    ], innerMat, 8, { uRepeat: 1 });
    grp.add(inner);
    return grp;
}
// ------------------------------------------------------------
// Cola articulada en cadena (seguimiento con retardo / follow-through)
// cfg: { len, r, type:'camelid'|'puma'|'fox'|'deer', droop, curl, tipColor }
// ------------------------------------------------------------
function buildTail(parent, pos, cfg, baseColor, furTone = 0.92) {
    const type = cfg.type || 'puma';
    const len = cfg.len ?? 2.4;
    const r = cfg.r ?? 0.35;
    const droop = cfg.droop ?? -0.4;
    const curl = cfg.curl ?? 0.15;
    const tipColor = cfg.tipColor;
    const n = type === 'fox' || type === 'puma' ? 4 : (type === 'camelid' ? 3 : 2);
    const profMap = {
        camelid: [0.95, 0.80, 0.62, 0.34, 0.22],
        puma: [0.95, 0.88, 0.78, 0.66, 0.46],
        fox: [0.50, 0.92, 1.08, 0.90, 0.38],
        deer: [0.90, 0.78, 0.42, 0.3],
    };
    const lenMap = {
        camelid: [0.34, 0.36, 0.30],
        puma: [0.22, 0.26, 0.27, 0.25],
        fox: [0.20, 0.26, 0.29, 0.25],
        deer: [0.55, 0.45],
    };
    const prof = profMap[type];
    const lw = type === 'deer' ? [0.55, 0.45] : lenMap[type];
    const mat = furMat(0xffffff, { vc: true, sheen: 0.75, rough: 0.9 });
    const root = new THREE.Group();
    root.position.copy(pos);
    parent.add(root);
    const segs = [];
    let cur = root;
    for (let i = 0; i < n; i++) {
        const grp = new THREE.Group();
        if (i > 0) grp.position.z = -len * lw[i - 1];
        const segLen = len * lw[i];
        const r0 = r * prof[i], r1 = r * prof[i + 1];
        const cA = C(baseColor);
        let cEnd = cA.clone();
        if (tipColor != null) {
            if (i === n - 1) cEnd = C(tipColor);
            else if (type === 'fox' && i === n - 2) cEnd = mixCol(baseColor, tipColor, 0.45);
        }
        const geo = loftGeo('z', [
            { z: 0.06, rx: r0, ry: r0 * 0.95, color: cA },
            { z: -segLen * 0.45, rx: lerp(r0, r1, 0.40), ry: lerp(r0, r1, 0.40) * 0.95, color: cA.clone().lerp(cEnd, 0.35) },
            { z: -segLen, rx: r1, ry: r1 * 0.95, color: cEnd },
        ], { radial: 10, vScale: 0.6, e: 2.1 });
        const mesh = shadowOn(new THREE.Mesh(geo, mat));
        grp.add(mesh);
        const bx = i === 0 ? droop * 0.58 : (droop * 0.16 + (i === n - 1 ? curl : 0));
        grp.rotation.x = bx;
        cur.add(grp);
        segs.push({ grp, bx, by: 0 });
        cur = grp;
    }
    // penacho de mechones en la punta (camélidos y zorro)
    if (type === 'camelid' || type === 'fox') {
        const last = segs[n - 1];
        const segLen = len * lw[n - 1];
        const rr = r * prof[n] * 1.15;
        const rnd = makeRng(type === 'fox' ? 71 : 53);
        const geos = [];
        const tCol = tipColor ?? baseColor;
        const cnt = type === 'fox' ? 12 : 9;
        for (let k = 0; k < cnt; k++) {
            const a = (k / cnt) * TAU + rnd() * 0.4;
            const rad = rr * (0.45 + rnd() * 0.25);
            const from = new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, -segLen * (0.5 + rnd() * 0.35));
            const dir = new THREE.Vector3(Math.cos(a) * 0.28, Math.sin(a) * 0.28, -1).normalize();
            const tl = rr * (1.6 + rnd() * 0.9);
            const col = mixCol(baseColor, tCol, 0.55 + rnd() * 0.45);
            geos.push(geoAim(tuftGeo(tl, rr * (0.34 + rnd() * 0.1), rr * 0.24, 0, col), from, dir));
        }
        const tuft = mergedMesh(geos, mat);
        last.grp.add(tuft);
    }
    return { root, segs, n, type };
}

// ============================================================
// CUADRUPEDOS: vicuna, guanaco, puma, huemul, pudu, zorros
// ============================================================
function createQuadruped(o) {
    const group = new THREE.Group();
    const L = o.bodyLen;
    const R = o.bodyR;
    const bodyH = o.bodyH ?? 1;
    const legLen = o.legLen;
    const legR = o.legR;
    const rnd = makeRng(o.seed ?? 7);

    const bodyColor = o.bodyColor;
    const topColor = o.topColor ?? shade(bodyColor, 0.93);
    const bellyColor = o.bellyColor ?? mixCol(bodyColor, 0xf6ead6, 0.55);
    const faceColor = o.faceColor ?? o.muzzleColor ?? mixCol(bellyColor, 0xf7efe2, 0.3);
    const legColor = o.legColor ?? bodyColor;
    const sockColor = o.sockColor ?? o.legSockColor;
    const hoofColor = o.hoofColor ?? 0x2c231c;

    const furVC = furMat(0xffffff, { vc: true });
    const eyeLidColor = o.maskColor ?? (o.roundEar || o.foxEar ? topColor : shade(topColor, 0.8));

    const bodyY = legLen * 0.94 + legR * 0.9 + R * 0.16 * bodyH;
    const rig = new THREE.Group();
    rig.position.y = bodyY;
    group.add(rig);

    const torsoGrp = new THREE.Group();
    rig.add(torsoGrp);

    // ---------- torso: loft con pecho, cintura, grupa y tuck ----------
    const torso = loft('z', [
        { z: -L * 0.53, y: R * 0.03 * bodyH, rx: R * 0.36, ry: R * 0.64 * bodyH },
        { z: -L * 0.46, y: R * 0.04 * bodyH, rx: R * 0.74, ry: R * 0.92 * bodyH },
        { z: -L * 0.34, y: R * 0.02 * bodyH, rx: R * 0.93, ry: R * 0.99 * bodyH },
        { z: -L * 0.16, y: -R * 0.02 * bodyH, rx: R * 0.94, ry: R * 0.95 * bodyH },
        { z: L * 0.02, y: -R * 0.035 * bodyH, rx: R * 0.98, ry: R * 0.92 * bodyH },
        { z: L * 0.20, y: R * 0.0, rx: R * (o.chest ?? 1.05), ry: R * 1.0 * bodyH },
        { z: L * 0.36, y: R * 0.03 * bodyH, rx: R * 0.92, ry: R * 0.97 * bodyH },
        { z: L * 0.48, y: R * 0.0, rx: R * 0.66, ry: R * 0.78 * bodyH },
        { z: L * 0.54, y: R * 0.02 * bodyH, rx: R * 0.32, ry: R * 0.46 * bodyH },
    ], furVC, 18, {
        colors: true, base: bodyColor, top: topColor, belly: bellyColor,
        topStart: 0.1, topAmt: o.topAmt ?? 0.72, bellyAmt: o.bellyAmt ?? 1,
        e: 2.25,
    });
    torsoGrp.add(torso);

    // masa muscular de hombros y grupa (formas secundarias)
    const muscleCol = o.muscleColor ?? mixCol(topColor, bodyColor, 0.5);
    const muscleMat = furMat(muscleCol);
    const haunchK = o.haunch ?? 1.0;
    for (const s of [-1, 1]) {
        const sh = ball(R * 0.54, muscleMat, 0.74, 1.08 * bodyH, 1.22, 16, 12);
        sh.position.set(s * R * 0.80, R * 0.02, L * 0.315);
        torsoGrp.add(sh);
        const hq = ball(R * 0.60, muscleMat, 0.72, 1.12 * bodyH * haunchK, 1.24, 16, 12);
        hq.position.set(s * R * 0.68, R * 0.04 * bodyH, -L * 0.335);
        torsoGrp.add(hq);
    }

    // parche de pecho claro (contrapeso)
    if (o.chestPatch) {
        const bib = ball(R * 0.72, furMat(o.chestColor ?? bellyColor), 0.78, 0.92, 0.52, 16, 12);
        bib.position.set(0, -R * 0.16 * bodyH, L * 0.49);
        torsoGrp.add(bib);
    }
    // parche claro de grupa (ciervos)
    if (o.rumpColor) {
        const rump = ball(R * 0.62, furMat(o.rumpColor), 0.86, 0.88, 0.34, 16, 12);
        rump.position.set(0, R * 0.16 * bodyH, -L * 0.535);
        torsoGrp.add(rump);
    }
    // linea dorsal mas oscura (ciervos / camélidos)
    if (o.stripeColor) {
        const stripe = loft('z', [
            { z: -L * 0.47, y: R * 0.93 * bodyH, rx: R * 0.055, ry: R * 0.05 },
            { z: -L * 0.33, y: R * 0.99 * bodyH, rx: R * 0.075, ry: R * 0.055 },
            { z: -L * 0.12, y: R * 0.94 * bodyH, rx: R * 0.08, ry: R * 0.05 },
            { z: L * 0.06, y: R * 0.92 * bodyH, rx: R * 0.08, ry: R * 0.05 },
            { z: L * 0.26, y: R * 0.99 * bodyH, rx: R * 0.075, ry: R * 0.05 },
            { z: L * 0.40, y: R * 0.92 * bodyH, rx: R * 0.055, ry: R * 0.045 },
        ], furMat(o.stripeColor), 8);
        torsoGrp.add(stripe);
    }

    // ---------- cuello ----------
    const nR = o.neckR, nL = o.neckLen;
    const neckAng = o.neckAngle;
    const neckBone = new THREE.Group();
    neckBone.position.set(0, R * 0.28 * bodyH, L * 0.40);
    neckBone.rotation.x = -neckAng;
    torsoGrp.add(neckBone);

    const neckCol = o.neckColor ?? bodyColor;
    const throatCol = o.throatColor ?? mixCol(bellyColor, faceColor, 0.35);
    const neckSecs = [
        { z: -nR * 0.9, rx: nR * 1.42, ry: nR * 1.52, y: -nR * 0.08 },
        { z: nL * 0.10, rx: nR * 1.16, ry: nR * 1.24, y: 0 },
        { z: nL * 0.34, rx: nR * 0.94, ry: nR * 1.02, y: 0 },
        { z: nL * 0.60, rx: nR * 0.82, ry: nR * 0.90, y: 0 },
        { z: nL * 0.86, rx: nR * 0.78, ry: nR * 0.84, y: 0 },
        { z: nL, rx: nR * 0.84, ry: nR * 0.88, y: 0 },
    ];
    const neck = loft('z', neckSecs, furVC, 16, {
        colors: true, base: neckCol, top: o.neckTopColor ?? topColor, belly: throatCol,
        topAmt: 0.65, bellyAmt: 0.95, e: 2.1,
    });
    neckBone.add(neck);

    // melena / mechones del cuello (camélidos) y ruff corto
    if (o.mane) {
        const geos = [];
        const mc = o.maneColor ?? mixCol(topColor, bodyColor, 0.4);
        const rows = 9;
        for (let i = 0; i < rows; i++) {
            const tz = (i + 0.5) / rows;
            const z = lerp(nR * 0.15, nL * 0.94, tz);
            const rr = lerp(nR * 1.18, nR * 0.84, Math.min(1, tz * 1.25));
            const span = o.maneSpan ?? 1.45;
            const cnt = 6;
            for (let k = 0; k < cnt; k++) {
                const a = Math.PI / 2 + ((k / (cnt - 1)) - 0.5) * 2 * span;
                const from = new THREE.Vector3(Math.cos(a) * rr * 0.86, Math.sin(a) * rr * 0.86, z);
                const dir = new THREE.Vector3(Math.cos(a) * 0.55 + (rnd() - 0.5) * 0.15, Math.sin(a) * 0.55 - 0.18, -1).normalize();
                const tl = nR * (1.7 + rnd() * 0.9) * (1.0 - tz * 0.22);
                const topness = clamp((Math.sin(a) - 0.1) / 0.9);
                const col = mixCol(mixCol(bodyColor, bellyColor, 0.25 * (1 - topness)), mc, 0.45 + 0.55 * topness);
                geos.push(geoAim(tuftGeo(tl, nR * (0.32 + rnd() * 0.12), nR * 0.20, 0, col), from, dir));
            }
        }
        // penacho sobre la testuz / base del cuello
        for (let k = 0; k < 7; k++) {
            const a = (k / 6 - 0.5) * 2.2;
            const from = new THREE.Vector3(Math.sin(a) * nR * 0.7, Math.cos(a) * nR * 0.7 + nR * 0.25, nR * 0.3);
            const dir = new THREE.Vector3(Math.sin(a) * 0.35, Math.cos(a) * 0.45, -1).normalize();
            geos.push(geoAim(tuftGeo(nR * (2.2 + rnd() * 0.6), nR * 0.42, nR * 0.26, 0, mc), from, dir));
        }
        neckBone.add(mergedMesh(geos, furVC));
    } else if (o.ruff) {
        // ruff corto en la garganta / mejillas (felinos)
        const geos = [];
        const rc = o.ruffColor ?? faceColor;
        for (let k = 0; k < 12; k++) {
            const a = Math.PI * (0.18 + 0.64 * (k / 11));
            const from = new THREE.Vector3(Math.cos(a) * nR * 0.72, -Math.abs(Math.sin(a)) * nR * 0.62, nL * (0.35 + 0.25 * rnd()));
            const dir = new THREE.Vector3(Math.cos(a) * 0.35, -Math.sin(a) * 0.5, -0.8).normalize();
            geos.push(geoAim(tuftGeo(nR * (0.9 + rnd() * 0.5), nR * 0.26, nR * 0.18, 0, rc), from, dir));
        }
        neckBone.add(mergedMesh(geos, furVC));
    }

    // ---------- cabeza ----------
    const H = o.headR;
    const snL = o.snoutLen;
    const snW = o.snoutW;
    const headBone = new THREE.Group();
    headBone.position.set(0, 0, nL);
    const headBaseX = neckAng * (o.headLevel ?? 0.88) + (o.headDown ?? 0.08);
    const headBaseY = 0;
    headBone.rotation.x = headBaseX;
    neckBone.add(headBone);

    const skullCol = o.headColor ?? bodyColor;
    const skullTop = o.headTopColor ?? topColor;
    const skull = loft('z', [
        { z: -H * 0.98, rx: H * 0.34, ry: H * 0.40, y: H * 0.00 },
        { z: -H * 0.74, rx: H * 0.72, ry: H * 0.76, y: H * 0.05 },
        { z: -H * 0.36, rx: H * 0.92, ry: H * 0.92, y: H * 0.07 },
        { z: 0, rx: H * 0.95, ry: H * 0.90, y: H * 0.06 },
        { z: H * 0.30, rx: H * 0.86, ry: H * 0.80, y: H * 0.03 },
        { z: snL * 0.62, rx: snW * 0.46, ry: H * 0.52, y: H * 0.0 },
        { z: snL * 0.9, rx: snW * 0.42, ry: H * 0.42, y: -H * 0.05 },
        { z: snL, rx: snW * 0.38, ry: H * 0.34, y: -H * 0.09 },
    ], furVC, 16, {
        colorFn: (k, a, v, s) => {
            let c = mixCol(skullCol, skullTop, smooth(0.12, 0.9, v) * 0.62);
            c.lerp(faceColor, Math.pow(smooth(0.02, 0.95, -v), 1.15) * (o.faceAmt ?? 0.82));
            if (s.z > snL * 0.42) c.lerp(faceColor, smooth(snL * 0.42, snL * 0.95, s.z) * 0.8);
            return c;
        },
        e: 2.15,
    });
    headBone.add(skull);

    // mandibula / menton
    const chin = ball(H * 0.34, furMat(faceColor), snW / (H * 0.68), 0.62, 0.95, 12, 8);
    chin.position.set(0, -H * 0.30, snL * 0.62);
    headBone.add(chin);

    // nariz y fosas nasales
    const noseCol = o.noseColor ?? 0x1b1416;
    const nose = ball(H * 0.22, skinMat(noseCol, { rough: 0.38, cc: 0.55 }), (snW * 0.82) / (H * 0.44), 0.86, 0.72, 14, 10);
    nose.position.set(0, -H * 0.10, snL + H * 0.02);
    headBone.add(nose);
    for (const s of [-1, 1]) {
        const nostril = ball(H * 0.06, plainMat(0x070505, { rough: 0.3, cc: 0.4 }), 1.25, 0.8, 0.7, 8, 6);
        nostril.position.set(s * snW * 0.20, -H * 0.075, snL + H * 0.17);
        headBone.add(nostril);
    }

    // bigotes (vibrisas) claros
    if (o.whiskers !== false) {
        const wgeos = [];
        for (const s of [-1, 1]) {
            for (let k = 0; k < 3; k++) {
                const p0 = new THREE.Vector3(s * snW * 0.34, -H * 0.16 - k * H * 0.035, snL * 0.78);
                const p1 = p0.clone().add(new THREE.Vector3(s * H * (0.95 + k * 0.15), H * (0.18 - k * 0.24), H * 0.12));
                const p2 = p1.clone().add(new THREE.Vector3(s * H * 0.40, -H * (0.07 + k * 0.09), -H * 0.05));
                wgeos.push(tubeGeo([p0, p1, p2], H * 0.013, H * 0.004, { seg: 6, radial: 4 }));
            }
        }
        const wh = mergedMesh(wgeos, plainMat(0xf2ebde, { rough: 0.5 }));
        headBone.add(wh);
    }

    // ojos con iris y parpado
    const eyes = [];
    const eyeR = H * (o.eyeScale ?? 0.155);
    for (const s of [-1, 1]) {
        const eye = makeEye(eyeR, o.eyeIris ?? null, o.maskColor ?? eyeLidColor, 0.25 + (s > 0 ? 0.22 : 0.02));
        eye.position.set(s * H * 0.67, H * 0.28, H * 0.18);
        eye.rotation.y = s * 0.72;
        eye.rotation.x = -0.06;
        headBone.add(eye);
        eyes.push(eye);
        // ceja / cresta orbital
        const brow = ball(H * 0.22, furMat(o.eyeBrow ?? topColor), 1.05, 0.42, 0.92, 10, 6);
        brow.position.set(s * H * 0.60, H * 0.45, H * 0.14);
        brow.rotation.z = -s * 0.25;
        headBone.add(brow);
    }

    // parches de mascara / mejilla opcionales
    if (o.cheekPatch) {
        for (const s of [-1, 1]) {
            const ch = ball(H * 0.34, furMat(o.cheekPatch), 0.55, 0.72, 0.95, 12, 8);
            ch.position.set(s * H * 0.64, H * 0.02, H * 0.34);
            headBone.add(ch);
        }
    }

    // ---------- orejas articuladas ----------
    const ears = [];
    const earType = o.roundEar ? 'round' : (o.foxEar ? 'fox' : 'leaf');
    const earOuterCol = o.earOuter ?? topColor;
    const earInnerCol = o.earInner ?? 0xd8a88e;
    for (const s of [-1, 1]) {
        let ear;
        const eLen = o.earLen, eW = o.earW ?? o.earLen * 0.42;
        if (earType === 'round') {
            ear = makeRoundEar(eLen, furMat(earOuterCol), furMat(earInnerCol, { sheen: 0.25 }));
            ear.position.set(s * H * 0.60, H * 0.64, -H * 0.12);
            ear.rotation.set(-0.12, s * 0.30, -s * 0.42);
        } else if (earType === 'fox') {
            ear = makeFoxEar(eLen, eW, furMat(earOuterCol, { sheen: 0.7 }), furMat(earInnerCol, { sheen: 0.25 }));
            ear.position.set(s * H * 0.58, H * 0.62, -H * 0.10);
            ear.rotation.set(-0.06, s * 0.32, -s * 0.16);
        } else {
            ear = makeLeafEar(eLen, eW, furMat(earOuterCol, { sheen: 0.7 }), furMat(earInnerCol, { sheen: 0.25 }));
            ear.position.set(s * H * 0.54, H * 0.66, -H * 0.14);
            ear.rotation.set(o.earBack ?? -0.12, s * 0.34, -s * (o.earTilt ?? 0.38));
        }
        // mechon claro dentro de la oreja
        if (earType === 'leaf') {
            const fl = tuftGeo(eLen * 0.52, eW * 0.26, eW * 0.10, 0, o.earTuft ?? mixCol(earInnerCol, 0xf6e8d8, 0.5));
            fl.applyMatrix4(new THREE.Matrix4().makeTranslation(0, eLen * 0.10, eW * 0.28));
            const fm = shadowOn(new THREE.Mesh(fl, furMat(0xffffff, { vc: true })));
            ear.add(fm);
        }
        ear.userData = { baseX: ear.rotation.x, baseY: ear.rotation.y, baseZ: ear.rotation.z, side: s, off: rnd() * 6 };
        headBone.add(ear);
        ears.push(ear);
    }

    // ---------- astas (huemul) o puyas (pudu) ----------
    let antlers = null;
    if (o.antlers) {
        const h = o.antlers;
        const type = o.antlerType ?? 'huemul';
        const parts = [];
        for (const s of [-1, 1]) {
            const base = new THREE.Vector3(s * H * 0.36, H * 0.76, -H * 0.12);
            if (type === 'pudu') {
                parts.push(geoAt(tubeGeo([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(s * 0.06 * h, 0.42 * h, -0.10 * h),
                    new THREE.Vector3(s * 0.10 * h, 0.84 * h, -0.24 * h),
                    new THREE.Vector3(s * 0.05 * h, h, -0.18 * h),
                ], 0.075 * h + 0.02, 0.014, { seg: 10, radial: 6 }), base.x, base.y, base.z));
                parts.push(geoAt(tubeGeo([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(s * 0.10 * h, 0.16 * h, 0.18 * h),
                    new THREE.Vector3(s * 0.05 * h, 0.30 * h, 0.24 * h),
                ], 0.05 * h + 0.012, 0.010, { seg: 6, radial: 5 }), base.x, base.y + 0.34 * h, base.z - 0.08 * h));
            } else {
                // huemul: haz principal curvado hacia atras + bifurcacion frontal
                parts.push(geoAt(tubeGeo([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(s * 0.10 * h, 0.20 * h, -0.06 * h),
                    new THREE.Vector3(s * 0.18 * h, 0.48 * h, -0.15 * h),
                    new THREE.Vector3(s * 0.17 * h, 0.76 * h, -0.20 * h),
                    new THREE.Vector3(s * 0.09 * h, h, -0.12 * h),
                ], 0.095 + 0.012 * h, 0.020, { seg: 16, radial: 7, bulge: 0.10 }), base.x, base.y, base.z));
                parts.push(geoAt(tubeGeo([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(s * 0.11 * h, 0.10 * h, 0.10 * h),
                    new THREE.Vector3(s * 0.20 * h, 0.28 * h, 0.22 * h),
                    new THREE.Vector3(s * 0.18 * h, 0.50 * h, 0.26 * h),
                ], 0.065 + 0.008 * h, 0.016, { seg: 12, radial: 6 }), base.x + s * 0.16 * h, base.y + 0.35 * h, base.z - 0.13 * h));
                parts.push(geoAt(tubeGeo([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(s * 0.05 * h, 0.08 * h, 0.10 * h),
                    new THREE.Vector3(s * 0.06 * h, 0.18 * h, 0.18 * h),
                ], 0.05, 0.012, { seg: 6, radial: 5 }), base.x + s * 0.10 * h, base.y + 0.16 * h, base.z - 0.04 * h));
            }
        }
        antlers = mergedMesh(parts, hornMat(o.antlerColor ?? 0x8a7458, { rough: 0.55, cc: 0.25 }));
        headBone.add(antlers);
        for (const s of [-1, 1]) {
            const burr = ball(H * 0.15, hornMat(o.antlerColor ?? 0x8a7458), 1.1, 0.7, 1.1, 10, 6);
            burr.position.set(s * H * 0.36, H * 0.77, -H * 0.12);
            headBone.add(burr);
        }
    }

    // ---------- patas articuladas (cadera - rodilla - pie) ----------
    const legs = [];
    const legMat = furVC;
    const hipY = -R * 0.12 * bodyH;
    const upperLen = legLen * (o.upperRatio ?? 0.46);
    const lowerLen = legLen - upperLen;
    const legDefs = [
        { side: -1, front: true, phase: 0 },
        { side: 1, front: true, phase: Math.PI },
        { side: -1, front: false, phase: Math.PI },
        { side: 1, front: false, phase: 0 },
    ];
    for (const def of legDefs) {
        const lr = legR * (def.front ? 0.95 : 1.06) * (def.front ? 1 : (o.haunchLeg ?? 1.04));
        const hip = new THREE.Group();
        hip.position.set(def.side * R * (def.front ? 0.57 : 0.60) * (o.stanceWidth ?? 1), hipY, def.front ? L * 0.335 : -L * 0.355);
        rig.add(hip);
        const baseHip = def.front ? -0.035 : 0.17;
        const baseKnee = def.front ? 0.075 : -0.27;
        const uCol = o.legTopColor ?? legColor;
        const lCol = sockColor ?? legColor;
        const uMid = mixCol(uCol, lCol, 0.35);

        // muslo / brazo
        const upperGeo = loftGeo('y', [
            { y: lr * 0.55, rx: lr * 1.55, rz: lr * 1.72, color: uCol },
            { y: -upperLen * 0.22, rx: lr * 1.36, rz: lr * 1.48, color: uCol },
            { y: -upperLen * 0.68, rx: lr * 1.06, rz: lr * 1.16, color: uMid },
            { y: -upperLen, rx: lr * 0.92, rz: lr * 0.98, color: uMid },
        ], { radial: 10, colors: true, base: uCol, uRepeat: 1, vScale: 0.8, e: 2.1 });
        hip.add(shadowOn(new THREE.Mesh(upperGeo, legMat)));
        hip.rotation.x = baseHip;

        const knee = new THREE.Group();
        knee.position.y = -upperLen;
        knee.rotation.x = baseKnee;
        hip.add(knee);
        // rotula / nudillo
        const joint = ball(lr * 1.02, furMat(uMid), 1, 1.05, 1.02, 10, 8);
        knee.add(joint);

        // antebrazo / pierna inferior con calcetin opcional
        const lowSecs = sockColor ? [
            { y: lr * 0.35, rx: lr * 1.00, rz: lr * 1.00, color: uMid },
            { y: -lowerLen * 0.28, rx: lr * 0.82, rz: lr * 0.84, color: mixCol(uMid, lCol, 0.55) },
            { y: -lowerLen * 0.58, rx: lr * 0.66, rz: lr * 0.68, color: lCol },
            { y: -lowerLen * 0.9, rx: lr * 0.56, rz: lr * 0.60, color: lCol },
            { y: -lowerLen, rx: lr * 0.68, rz: lr * 0.72, color: lCol },
        ] : [
            { y: lr * 0.35, rx: lr * 1.00, rz: lr * 1.00, color: uMid },
            { y: -lowerLen * 0.28, rx: lr * 0.82, rz: lr * 0.84, color: mixCol(uMid, lCol, 0.5) },
            { y: -lowerLen * 0.64, rx: lr * 0.64, rz: lr * 0.66, color: lCol },
            { y: -lowerLen * 0.9, rx: lr * 0.57, rz: lr * 0.60, color: lCol },
            { y: -lowerLen, rx: lr * 0.68, rz: lr * 0.72, color: lCol },
        ];
        const lowerGeo = loftGeo('y', lowSecs, { radial: 10, colors: true, base: lCol, uRepeat: 1, vScale: 0.8, e: 2.1 });
        knee.add(shadowOn(new THREE.Mesh(lowerGeo, legMat)));

        // pie: pezuna hendida o pata con almohadillas y garras
        const foot = new THREE.Group();
        foot.position.y = -lowerLen;
        knee.add(foot);
        if (o.paw) {
            const pawMat = furMat(sockColor ?? legColor);
            const paw = ball(lr * 1.04, pawMat, 1.14, 0.62, 1.30, 12, 8);
            paw.position.set(0, -lr * 0.16, lr * 0.48);
            foot.add(paw);
            for (let tt = 0; tt < 4; tt++) {
                const tx = (tt - 1.5) * lr * 0.50;
                const toe = ball(lr * 0.40, pawMat, 1.0, 0.82, 1.14, 10, 7);
                toe.position.set(tx, -lr * 0.30, lr * 1.18);
                foot.add(toe);
                const claw = ball(lr * 0.155, clawMat(), 0.72, 0.80, 1.65, 8, 6);
                claw.position.set(tx, -lr * 0.44, lr * 1.62);
                foot.add(claw);
            }
        } else {
            const hm = hornMat(hoofColor, { rough: 0.4 });
            for (const ts of [-1, 1]) {
                const toe = loft('z', [
                    { z: -lr * 0.62, y: -lr * 0.42, rx: lr * 0.35, ry: lr * 0.40 },
                    { z: -lr * 0.10, y: -lr * 0.48, rx: lr * 0.48, ry: lr * 0.58 },
                    { z: lr * 0.55, y: -lr * 0.56, rx: lr * 0.42, ry: lr * 0.50 },
                    { z: lr * 1.00, y: -lr * 0.68, rx: lr * 0.27, ry: lr * 0.30 },
                ], hm, 8, { e: 2.4 });
                toe.position.x = ts * lr * 0.46;
                foot.add(toe);
            }
            const heel = ball(lr * 0.44, furMat(lCol), 0.95, 0.72, 0.82, 8, 6);
            heel.position.set(0, -lr * 0.22, -lr * 0.16);
            foot.add(heel);
        }

        legs.push({ hip, knee, foot, baseHip, baseKnee, phase: def.phase, front: def.front, side: def.side });
    }

    // ---------- cola ----------
    const tailCfg = o.tail ?? {
        len: o.tailLen ?? 2.2,
        r: o.tailR ?? R * 0.28,
        type: o.tailType ?? 'deer',
        droop: o.tailDroop ?? -0.35,
        curl: o.tailCurl ?? 0.12,
        tipColor: o.tailTipColor,
    };
    const tail = buildTail(
        rig,
        new THREE.Vector3(0, R * (o.tailY ?? 0.36) * bodyH, -L * 0.505),
        tailCfg,
        o.tailColor ?? bodyColor,
    );
    const tailSway = o.tailSway ?? 0.20;

    // ---------- animacion ----------
    const gaitAmp = o.gaitAmp ?? 0.46;
    return {
        group,
        animate(t, moving, speed = 1, action = 0) {
            const ph = t * 6.1 * speed;
            const act = clamp(action);
            // accion caracteristica (action_1): baja el cuello y olfatea / pasta /
            // escarba con leves cabeceos, sin mover las patas.
            const forage = act * (0.95 + Math.sin(t * 1.35) * 0.06);
            const nibble = act * Math.sin(t * 6.4) * 0.055;
            for (const leg of legs) {
                if (moving) {
                    const sw = Math.sin(ph + leg.phase);
                    const lift = Math.max(0, -Math.cos(ph + leg.phase));
                    leg.hip.rotation.x = leg.baseHip + sw * gaitAmp;
                    leg.knee.rotation.x = leg.baseKnee + lift * gaitAmp * (leg.front ? 0.95 : 1.25);
                } else {
                    leg.hip.rotation.x = leg.baseHip + Math.sin(t * 1.1 + leg.phase) * 0.008;
                    leg.knee.rotation.x = leg.baseKnee + (leg.front ? act * 0.16 : 0);
                }
                leg.foot.rotation.x = -(leg.hip.rotation.x + leg.knee.rotation.x) * 0.68;
            }

            // respiracion (squash & stretch muy sutil en el tronco)
            const breath = Math.sin(t * 1.9) * 0.012;
            torsoGrp.scale.set(1 + breath * 0.35, 1 + breath, 1 + breath * 0.25);

            // rebote y balanceo del cuerpo
            rig.position.y = bodyY + (moving
                ? Math.abs(Math.sin(ph)) * 0.13 + 0.02
                : Math.sin(t * 1.25) * 0.022) - act * R * 0.22;
            rig.rotation.x = moving ? Math.sin(ph * 2) * 0.022 : act * 0.05;
            rig.rotation.z = moving ? Math.sin(ph) * 0.030 : Math.sin(t * 0.7) * 0.008;
            rig.rotation.y = moving ? Math.sin(ph) * 0.022 : 0;

            // cuello y cabeza: compensacion, escaneo con pausas suaves
            neckBone.rotation.x = -neckAng + forage
                + (moving ? Math.sin(ph * 2 + 0.7) * 0.042 : Math.sin(t * 1.05) * 0.022 + Math.sin(t * 0.43) * 0.012);
            neckBone.rotation.y = moving ? Math.sin(ph + 0.4) * 0.022
                : (1 - act) * Math.sin(t * 0.42) * 0.05 + act * Math.sin(t * 1.1) * 0.12;
            headBone.rotation.x = headBaseX + forage * 0.55 + nibble
                + (moving ? Math.sin(ph * 2 + 1.5) * 0.032 : (1 - act) * Math.sin(t * 1.15 + 0.4) * 0.026);
            const scan = moving
                ? Math.sin(t * 0.9 + 1.0) * 0.055
                : (1 - act) * (Math.sin(t * 0.55) * 0.19 + Math.sin(t * 0.23 + 1.3) * 0.06);
            headBone.rotation.y = scan + headBaseY + act * Math.sin(t * 2.3) * 0.10;
            headBone.rotation.z = moving ? Math.sin(ph) * 0.012 : Math.sin(t * 0.4 + 0.5) * 0.02;

            // orejas: twitch ocasional con un lado a la vez
            for (const ear of ears) {
                const u = ear.userData;
                const tw1 = Math.pow(Math.max(0, Math.sin(t * 2.7 + u.off * 1.7)), 14);
                const tw2 = Math.pow(Math.max(0, Math.sin(t * 1.9 + u.off * 2.3 + 1.2)), 18);
                ear.rotation.z = u.baseZ - u.side * (tw1 * 0.25 + tw2 * 0.12) + Math.sin(t * 1.3 + u.off) * 0.014;
                ear.rotation.x = u.baseX + Math.sin(t * 1.1 + u.off) * 0.02 - (tw1 + tw2) * 0.10;
            }

            // parpadeo
            for (const eye of eyes) setBlink(eye, t);

            // cola en cadena: el movimiento nace en la raiz y llega tarde a la punta
            for (let i = 0; i < tail.segs.length; i++) {
                const s = tail.segs[i];
                const k = tail.segs.length > 1 ? i / (tail.segs.length - 1) : 1;
                const env = 0.35 + 0.65 * k;
                s.grp.rotation.y = Math.sin(t * 1.9 - i * 0.72) * tailSway * env
                    + (moving ? Math.sin(ph - i * 0.65) * 0.13 * env : 0);
                s.grp.rotation.x = s.bx
                    + Math.sin(t * 1.35 - i * 0.55 + 0.4) * 0.055 * env
                    + (moving ? Math.sin(ph * 2 - i * 0.6) * 0.045 : 0);
                s.grp.rotation.z = Math.sin(t * 1.1 - i * 0.5) * 0.05 * env;
            }
            if (antlers) antlers.rotation.z = Math.sin(t * 0.9) * 0.004;
        },
    };
}
// ============================================================
// CONDOR ANDINO: planeo con alas anchas, coberteras blancas,
// gorguera esponjosa, cabeza calva y pico ganchudo
// ============================================================
function createCondor() {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    const featherVC = featherMat(0xffffff, { vc: true, sheen: 0.55, rough: 0.66 });
    const skinVC = skinMat(0xffffff, { vc: true, rough: 0.68, cc: 0.08 });
    const BLACK = 0x1c1b21, DARK = 0x121116, TOP = 0x343038, WHITE = 0xf2eee3, CREAM = 0xe6e0d2;
    const rnd = makeRng(97);

    // ---------- cuerpo ----------
    const bodySecs = [
        { z: -2.40, y: 0.04, rx: 0.28, ry: 0.26 },
        { z: -2.00, y: 0.06, rx: 0.58, ry: 0.52 },
        { z: -1.30, y: 0.08, rx: 0.88, ry: 0.78 },
        { z: -0.42, y: 0.10, rx: 1.02, ry: 0.90 },
        { z: 0.42, y: 0.12, rx: 1.07, ry: 0.95 },
        { z: 1.12, y: 0.18, rx: 0.94, ry: 0.86 },
        { z: 1.64, y: 0.25, rx: 0.68, ry: 0.64 },
        { z: 1.98, y: 0.33, rx: 0.42, ry: 0.42 },
    ];
    const body = loft('z', bodySecs, featherVC, 18, {
        colors: true, base: BLACK, top: TOP, belly: DARK, topAmt: 0.85, bellyAmt: 0.8, e: 2.25,
    });
    rig.add(body);

    // plumas del manto (capas superpuestas sobre dorso y flancos)
    const mantleGeos = [];
    const bodyR = (z) => {
        if (z <= bodySecs[0].z) return bodySecs[0];
        for (let i = 0; i < bodySecs.length - 1; i++) {
            const a = bodySecs[i], b = bodySecs[i + 1];
            if (z <= b.z) {
                const t = (z - a.z) / (b.z - a.z);
                return { y: lerp(a.y, b.y, t), rx: lerp(a.rx, b.rx, t), ry: lerp(a.ry, b.ry, t) };
            }
        }
        return bodySecs[bodySecs.length - 1];
    };
    for (let row = 0; row < 6; row++) {
        const z = lerp(-2.0, 1.3, row / 5);
        const sec = bodyR(z);
        const cnt = 9;
        for (let k = 0; k < cnt; k++) {
            const a = Math.PI * (0.08 + 0.84 * (k / (cnt - 1)));
            // a: 0..PI recorre de un flanco al otro pasando por el dorso
            const ang = Math.PI * 0.5 + (k / (cnt - 1) - 0.5) * Math.PI * 1.45;
            const nx = Math.cos(ang), ny = Math.sin(ang);
            const from = new THREE.Vector3(nx * sec.rx * 0.86, sec.y + ny * sec.ry * 0.86, z);
            const dir = new THREE.Vector3(nx * 0.20, ny * 0.20 - 0.04, -1).normalize();
            const len = 0.92 + rnd() * 0.35;
            const col = mixCol(0x17161b, 0x38343b, 0.25 + rnd() * 0.55 + (ny > 0 ? 0.1 : -0.15));
            mantleGeos.push(geoAim(featherGeo(len, 0.25 + rnd() * 0.05, 0.055, -0.06, col), from, dir));
            void a;
        }
    }
    rig.add(mergedMesh(mantleGeos, featherVC));

    // ---------- gorguera blanca (cuello) ----------
    const ruffMat = featherMat(WHITE, { sheen: 0.65, rough: 0.75 });
    const ruff = shadowOn(new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.30, 12, 24), ruffMat));
    ruff.position.set(0, 0.42, 1.66);
    ruff.scale.set(1.0, 1.06, 0.82);
    ruff.rotation.x = 0.10;
    rig.add(ruff);
    const ruffGeos = [];
    for (let k = 0; k < 26; k++) {
        const a = (k / 26) * TAU + rnd() * 0.12;
        const rr = 0.72 + rnd() * 0.08;
        const from = new THREE.Vector3(Math.cos(a) * rr, 0.44 + Math.sin(a) * rr * 1.06, 1.64 - Math.sin(a) * 0.12 + (rnd() - 0.5) * 0.12);
        const dir = new THREE.Vector3(Math.cos(a) * 0.58, Math.sin(a) * 0.58 - 0.16, -1).normalize();
        const col = mixCol(WHITE, CREAM, rnd() * 0.8);
        ruffGeos.push(geoAim(tuftGeo(1.05 + rnd() * 0.55, 0.22 + rnd() * 0.06, 0.13, 0, col), from, dir));
    }
    // pecho blanco
    for (let k = 0; k < 10; k++) {
        const x = (rnd() - 0.5) * 1.25;
        const from = new THREE.Vector3(x, 0.06 + rnd() * 0.34, 1.86 + rnd() * 0.10);
        const dir = new THREE.Vector3(x * 0.25, -0.22, -1).normalize();
        ruffGeos.push(geoAim(tuftGeo(0.72 + rnd() * 0.3, 0.20, 0.12, 0, mixCol(WHITE, CREAM, rnd() * 0.7)), from, dir));
    }
    rig.add(mergedMesh(ruffGeos, featherVC));

    // ---------- cuello calvo y cabeza ----------
    const neckGrp = new THREE.Group();
    neckGrp.position.set(0, 0.40, 1.72);
    rig.add(neckGrp);
    const neck = loft('z', [
        { z: -0.55, y: -0.02, rx: 0.50, ry: 0.46 },
        { z: -0.15, y: 0.03, rx: 0.39, ry: 0.37 },
        { z: 0.28, y: 0.12, rx: 0.33, ry: 0.32 },
        { z: 0.72, y: 0.27, rx: 0.30, ry: 0.30 },
        { z: 1.08, y: 0.42, rx: 0.32, ry: 0.33 },
        { z: 1.36, y: 0.54, rx: 0.36, ry: 0.38 },
    ], skinVC, 14, {
        colors: true, base: 0xa9574d, top: 0x7c3734, belly: 0xc47366,
        topAmt: 0.7, bellyAmt: 0.8, vScale: 1.1, e: 2.05,
    });
    neckGrp.add(neck);
    // anillos de piel arrugada
    for (let i = 0; i < 4; i++) {
        const t = (i + 0.6) / 4.4;
        const ring = shadowOn(new THREE.Mesh(new THREE.TorusGeometry(lerp(0.36, 0.30, t), 0.035, 6, 16), skinMat(0x8d433c, { rough: 0.7 })));
        ring.position.set(0, lerp(0.02, 0.42, t), lerp(-0.05, 1.08, t));
        ring.rotation.x = -0.28;
        neckGrp.add(ring);
    }

    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.56, 1.42);
    headGrp.rotation.x = 0.10;
    neckGrp.add(headGrp);
    const headSkin = skinMat(0x9c4c44, { rough: 0.62, cc: 0.22 });
    const headSkinDark = skinMat(0x7d3a36, { rough: 0.66, cc: 0.18 });
    const combMat = skinMat(0xc9483f, { rough: 0.5, cc: 0.35, sheen: 0.35 });
    const skull = ball(0.34, headSkin, 0.95, 0.92, 1.12, 16, 12);
    skull.position.set(0, 0.02, 0.10);
    headGrp.add(skull);
    // cresta carnosa y carunculas
    const comb = ball(0.24, combMat, 0.44, 0.95, 0.92, 12, 9);
    comb.position.set(0, 0.36, -0.02);
    headGrp.add(comb);
    const comb2 = ball(0.15, combMat, 0.50, 0.85, 0.9, 10, 8);
    comb2.position.set(0, 0.30, 0.22);
    headGrp.add(comb2);
    const wattle = ball(0.20, combMat, 0.52, 1.12, 0.72, 12, 8);
    wattle.position.set(0, -0.30, 0.16);
    headGrp.add(wattle);
    // cejas y mejillas
    for (const s of [-1, 1]) {
        const brow = ball(0.17, headSkinDark, 1.05, 0.45, 0.95, 10, 6);
        brow.position.set(s * 0.24, 0.20, 0.22);
        brow.rotation.z = -s * 0.28;
        headGrp.add(brow);
        const cheek = ball(0.23, headSkin, 0.62, 0.74, 0.92, 10, 8);
        cheek.position.set(s * 0.22, -0.10, 0.20);
        headGrp.add(cheek);
    }

    // pico ganchudo (mandibula superior)
    const beakVC = hornMat(0xffffff, { vc: true, rough: 0.36, cc: 0.55, bump: 0.05 });
    const upperBeak = loft('z', [
        { z: 0.18, y: 0.02, rx: 0.23, ry: 0.21, color: 0xcdb98f },
        { z: 0.46, y: 0.06, rx: 0.21, ry: 0.18, color: 0xe8d6ad },
        { z: 0.74, y: 0.03, rx: 0.17, ry: 0.15, color: 0xead9b3 },
        { z: 0.94, y: -0.05, rx: 0.12, ry: 0.12, color: 0xdcc79b },
        { z: 1.07, y: -0.19, rx: 0.07, ry: 0.085, color: 0x6b5942 },
        { z: 1.08, y: -0.34, rx: 0.025, ry: 0.04, color: 0x2e2620 },
    ], beakVC, 12, { e: 2.35, vScale: 1.0 });
    headGrp.add(upperBeak);
    const lowerBeak = loft('z', [
        { z: 0.18, y: -0.15, rx: 0.18, ry: 0.10, color: 0xc8b389 },
        { z: 0.48, y: -0.13, rx: 0.16, ry: 0.085, color: 0xdcc8a0 },
        { z: 0.74, y: -0.10, rx: 0.11, ry: 0.06, color: 0xcbb58a },
        { z: 0.90, y: -0.07, rx: 0.035, ry: 0.03, color: 0x4a3c2f },
    ], beakVC, 10, { e: 2.2, vScale: 1.0 });
    headGrp.add(lowerBeak);
    const cere = ball(0.17, skinMat(0xb26a5e, { rough: 0.55 }), 1.0, 0.72, 0.8, 10, 7);
    cere.position.set(0, 0.10, 0.33);
    headGrp.add(cere);
    // ojos
    const cEyes = [];
    for (const s of [-1, 1]) {
        const eye = makeEye(0.058, null, 0x6f332f, 0.12 + (s > 0 ? 0.2 : 0));
        eye.position.set(s * 0.29, 0.10, 0.31);
        eye.rotation.y = s * 0.66;
        headGrp.add(eye);
        cEyes.push(eye);
    }

    // ---------- alas ----------
    // Se construye el ala derecha (+X) y se espeja con scale.x = side dentro
    // de un pivote en el hombro; asi ambas comparten geometria y animacion.
    const wings = [];
    const buildWing = (side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.64, 0.17, 0.38);
        rig.add(pivot);
        const mir = new THREE.Group();
        mir.scale.x = side;
        pivot.add(mir);

        // brazo interno (humero + cubito)
        const innerGeo = loftGeo('x', [
            { x: -0.12, y: 0.0, z: 0.04, ry: 0.34, rz: 1.02, e: 2.4 },
            { x: 0.45, y: 0.02, z: 0.00, ry: 0.31, rz: 1.30, e: 2.5 },
            { x: 1.25, y: 0.05, z: -0.16, ry: 0.25, rz: 1.42, e: 2.6 },
            { x: 1.85, y: 0.06, z: -0.34, ry: 0.21, rz: 1.26, e: 2.6 },
            { x: 2.26, y: 0.05, z: -0.48, ry: 0.18, rz: 1.02, e: 2.5 },
        ], { radial: 14, colors: true, base: 0x1b1a20, top: 0x322e36, belly: 0x111015, topAmt: 0.8, bellyAmt: 0.6, e: 2.5, vScale: 0.5 });
        mir.add(shadowOn(new THREE.Mesh(innerGeo, featherVC)));

        // mano / ala externa (pivote en la muneca para el retardo del aleteo)
        const outer = new THREE.Group();
        outer.position.set(2.20, 0.05, -0.46);
        mir.add(outer);
        const outerGeo = loftGeo('x', [
            { x: -0.10, y: 0.0, z: 0.02, ry: 0.18, rz: 1.00, e: 2.5 },
            { x: 0.55, y: 0.02, z: -0.10, ry: 0.15, rz: 0.90, e: 2.5 },
            { x: 1.25, y: 0.02, z: -0.28, ry: 0.12, rz: 0.70, e: 2.5 },
            { x: 1.80, y: 0.0, z: -0.46, ry: 0.09, rz: 0.48, e: 2.5 },
            { x: 2.18, y: 0.0, z: -0.62, ry: 0.05, rz: 0.26, e: 2.4 },
        ], { radial: 12, colors: true, base: 0x19181e, top: 0x2c2932, belly: 0x100f14, topAmt: 0.75, bellyAmt: 0.6, e: 2.5, vScale: 0.5 });
        outer.add(shadowOn(new THREE.Mesh(outerGeo, featherVC)));

        // ---- plumas del ala interna ----
        const innerF = [];
        // secundarias oscuras (borde de fuga)
        const nSec = 10;
        for (let i = 0; i < nSec; i++) {
            const t = i / (nSec - 1);
            const xR = 0.42 + t * 1.62;
            const zR = -0.86 - t * 0.10;
            const yR = 0.02 - (i % 2) * 0.035;
            const len = 1.52 + 0.34 * Math.sin(Math.PI * (0.15 + 0.75 * t)) + rnd() * 0.08;
            const dir = new THREE.Vector3(0.22 + 0.46 * t, -0.025, -1).normalize();
            const col = mixCol(0x111015, 0x28242c, rnd() * 0.55);
            innerF.push(geoAim(featherGeo(len, 0.31, 0.05, -0.055, col), new THREE.Vector3(xR, yR, zR), dir));
        }
        // coberteras blancas superiores e inferiores (banda blanca del condor andino)
        const nCov = 8;
        for (let i = 0; i < nCov; i++) {
            const t = i / (nCov - 1);
            const xR = 0.26 + t * 1.72;
            // fila grande (coberteras mayores) sobre y bajo el ala
            const gLen = 0.95 + 0.14 * Math.sin(i * 0.75 + 0.4);
            const gDir = new THREE.Vector3(0.93, 0.015, -0.34 - 0.03 * t).normalize();
            const gCol = mixCol(WHITE, CREAM, rnd() * 0.65);
            innerF.push(geoAim(featherGeo(gLen, 0.30, 0.042, -0.045, gCol), new THREE.Vector3(xR, 0.19, 0.42 - t * 0.12), gDir));
            innerF.push(geoAim(featherGeo(gLen * 0.96, 0.29, 0.042, 0.05, mixCol(0xe6e0d4, CREAM, rnd() * 0.5)), new THREE.Vector3(xR, -0.16, 0.40 - t * 0.12), gDir));
            // fila mediana mas corta y clara
            innerF.push(geoAim(featherGeo(0.66, 0.25, 0.04, -0.04, mixCol(WHITE, 0xf7f4ec, rnd() * 0.6)), new THREE.Vector3(xR + 0.05, 0.215, 0.66 - t * 0.11), new THREE.Vector3(0.95, 0.01, -0.28).normalize()));
            innerF.push(geoAim(featherGeo(0.62, 0.24, 0.04, 0.04, mixCol(0xe9e3d7, CREAM, rnd() * 0.5)), new THREE.Vector3(xR + 0.05, -0.185, 0.63 - t * 0.10), new THREE.Vector3(0.95, -0.02, -0.26).normalize()));
            // coberteras marginales oscuras del borde de ataque
            if (i < 7) {
                const mLen = 0.62 + rnd() * 0.16;
                innerF.push(geoAim(featherGeo(mLen, 0.19, 0.04, -0.03, mixCol(0x1c1b21, 0x33303a, rnd() * 0.7)), new THREE.Vector3(xR + 0.04, 0.24, 0.84 - t * 0.14), new THREE.Vector3(0.96, 0.02, -0.24).normalize()));
            }
        }
        mir.add(mergedMesh(innerF, featherVC));

        // ---- plumas de la mano ----
        const outerF = [];
        // primarias en abanico (dedos separados)
        const nPri = 8;
        for (let i = 0; i < nPri; i++) {
            const t = i / (nPri - 1);
            const xR = 0.22 + t * 1.62;
            const zR = -0.30 - t * 0.44 + ((i % 2) ? 0.025 : -0.01);
            const yR = -0.02 - (i % 2) * 0.018;
            const alpha = lerp(0.96, 0.30, Math.pow(t, 0.85));
            const len = 1.42 + 0.95 * Math.pow(t, 0.8) + 0.10 * Math.sin(i * 1.4);
            const dir = new THREE.Vector3(Math.cos(alpha), -0.035, -Math.sin(alpha)).normalize();
            const col = mixCol(0x0f0f14, 0x211e26, rnd() * 0.6);
            outerF.push(geoAim(featherGeo(len, 0.29 + 0.03 * (1 - t), 0.048, -0.07, col), new THREE.Vector3(xR, yR, zR), dir));
        }
        // coberteras blancas de la base de la mano
        for (let i = 0; i < 4; i++) {
            const t = i / 3;
            const xR = 0.10 + t * 0.95;
            const zR = 0.30 - t * 0.18;
            outerF.push(geoAim(featherGeo(0.86 - t * 0.08, 0.27, 0.04, -0.04, mixCol(WHITE, CREAM, rnd() * 0.6)), new THREE.Vector3(xR, 0.155, zR), new THREE.Vector3(0.93, 0.01, -0.35).normalize()));
            outerF.push(geoAim(featherGeo(0.84 - t * 0.08, 0.26, 0.04, 0.04, mixCol(0xe4ded2, CREAM, rnd() * 0.5)), new THREE.Vector3(xR, -0.13, zR), new THREE.Vector3(0.93, -0.02, -0.33).normalize()));
        }
        // coberteras oscuras del borde de ataque de la mano
        for (let i = 0; i < 4; i++) {
            const t = i / 3;
            outerF.push(geoAim(featherGeo(0.58 + rnd() * 0.12, 0.18, 0.036, -0.03, mixCol(0x1a191f, 0x2f2c35, rnd() * 0.7)), new THREE.Vector3(0.12 + t * 0.95, 0.185, 0.62 - t * 0.26), new THREE.Vector3(0.95, 0.02, -0.30).normalize()));
        }
        outer.add(mergedMesh(outerF, featherVC));

        return { pivot, outer, side };
    };
    wings.push(buildWing(-1), buildWing(1));

    // ---------- cola en abanico ----------
    const tail = new THREE.Group();
    tail.position.set(0, 0.08, -2.10);
    rig.add(tail);
    const tailGeos = [];
    for (let i = -5; i <= 5; i++) {
        const k = Math.abs(i);
        const a = i * 0.085;
        const dir = new THREE.Vector3(Math.sin(a), -0.05, -Math.cos(a)).normalize();
        const len = 2.05 - k * 0.045 + (k % 2) * 0.04;
        const col = mixCol(0x111015, 0x232029, rnd() * 0.6);
        const from = new THREE.Vector3(Math.sin(a) * 0.20, -k * 0.012, -0.12 + k * 0.03);
        tailGeos.push(geoAim(featherGeo(len, 0.31, 0.048, -0.05, col), from, dir));
    }
    tail.add(mergedMesh(tailGeos, featherVC));

    // ---------- patas recogidas bajo el cuerpo ----------
    const tuck = new THREE.Group();
    rig.add(tuck);
    const legSkinGeos = [], clawGeos = [];
    for (const s of [-1, 1]) {
        const thigh = ball(0.30, featherMat(0x1a191f, { sheen: 0.5 }), 0.74, 0.72, 1.18, 12, 8);
        thigh.position.set(s * 0.36, -0.46, -0.74);
        thigh.rotation.x = -0.3;
        tuck.add(thigh);
        legSkinGeos.push(tubeGeo([
            new THREE.Vector3(s * 0.36, -0.52, -0.82),
            new THREE.Vector3(s * 0.37, -0.70, -1.05),
            new THREE.Vector3(s * 0.36, -0.76, -1.30),
        ], 0.11, 0.075, { seg: 8, radial: 6 }));
        for (let k = -1; k <= 1; k++) {
            clawGeos.push(tubeGeo([
                new THREE.Vector3(s * 0.36 + k * 0.06, -0.78, -1.30),
                new THREE.Vector3(s * 0.36 + k * 0.16, -0.86, -1.48),
                new THREE.Vector3(s * 0.36 + k * 0.20, -0.90 - Math.abs(k) * 0.03, -1.62 + Math.abs(k) * 0.06),
            ], 0.052, 0.018, { seg: 6, radial: 5 }));
        }
    }
    tuck.add(mergedMesh(legSkinGeos, skinMat(0x6a5849, { rough: 0.7 })));
    tuck.add(mergedMesh(clawGeos, hornMat(0x2b2520, { rough: 0.4 })));

    // ---------- animacion: planeo termico + rafagas de aleteo ----------
    return {
        group,
        animate(t) {
            const gate = smooth(0.2, 0.75, 0.5 + 0.5 * Math.sin(t * 0.31 + 0.4));
            const w = t * 2.55;
            const sweep = Math.sin(w - 0.2) * 0.085 * gate;
            for (const wing of wings) {
                const s = wing.side;
                const raiseIn = 0.10 + Math.sin(w) * 0.40 * gate + Math.sin(t * 0.72) * 0.035;
                const raiseOut = 0.10 + Math.sin(w - 0.62) * 0.52 * gate + Math.sin(t * 0.72 - 0.45) * 0.045;
                wing.pivot.rotation.z = s * raiseIn;
                wing.pivot.rotation.y = s * (0.035 + sweep);
                wing.pivot.rotation.x = -0.03 + Math.cos(w) * 0.055 * gate;
                wing.outer.rotation.z = raiseOut;
                wing.outer.rotation.y = 0.03 + Math.sin(w - 0.75) * 0.10 * gate;
                wing.outer.rotation.x = -0.02 + Math.cos(w - 0.5) * 0.05 * gate;
            }
            // cuerpo: cabeceo, banqueo y sustentacion
            rig.position.y = Math.sin(t * 0.88) * 0.22 + Math.sin(w - 0.35) * 0.07 * gate;
            rig.rotation.z = Math.sin(t * 0.62 + 0.4) * 0.11;
            rig.rotation.x = -0.02 + Math.sin(t * 0.8 + 0.7) * 0.045 + Math.cos(w - 0.3) * 0.028 * gate;
            rig.rotation.y = Math.sin(t * 0.43) * 0.035;
            // cuello y cabeza estabilizados (mirada curiosa)
            neckGrp.rotation.z = -rig.rotation.z * 0.55 + Math.sin(t * 0.57 + 0.3) * 0.04;
            neckGrp.rotation.x = 0.22 - rig.rotation.x * 0.55 + Math.sin(t * 1.05 + 0.5) * 0.04;
            neckGrp.rotation.y = Math.sin(t * 0.51 + 0.9) * 0.16;
            headGrp.rotation.x = 0.10 + Math.sin(t * 0.9 + 0.4) * 0.05;
            headGrp.rotation.y = Math.sin(t * 0.51 + 0.2) * 0.10;
            headGrp.rotation.z = Math.sin(t * 0.8) * 0.04;
            // cola timonera
            tail.rotation.x = -0.03 + Math.sin(t * 1.15 + 0.4) * 0.055 + Math.cos(w - 0.4) * 0.03 * gate;
            tail.rotation.z = -rig.rotation.z * 0.85 + Math.sin(t * 0.95) * 0.05;
            tail.rotation.y = Math.sin(t * 0.7 + 0.5) * 0.04;
            tuck.rotation.x = Math.sin(t * 1.2) * 0.025;
            for (const eye of cEyes) setBlink(eye, t);
        },
    };
}

// ============================================================
// PINGUINOS: Humboldt, Rey y Magallanico
// Cuerpo torpemente erguido, contrapeso blanco/negro con bandas,
// aletas rígidas en dos caras, pico con placas y patas palmeadas.
// ============================================================
function createPenguin(variant = 'humboldt') {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);
    const rnd = makeRng(variant === 'king' ? 131 : variant === 'magellanic' ? 127 : 113);

    const P = variant === 'king'
        ? { back: 0x1d2937, backLt: 0x2c3d50, belly: 0xf6f1e4, accent: 0xf29a2e, accent2: 0xf8bb4a, beakLen: 1.16, beakBase: 0x1a1d25, beakTip: 0x0e1015, foot: 0x25262b, flipperTip: 0x14161c }
        : variant === 'magellanic'
            ? { back: 0x161a21, backLt: 0x262c36, belly: 0xf4f0e6, accent: 0xf1ede2, beakLen: 0.80, beakBase: 0x23252c, beakTip: 0x131418, foot: 0x202126, flipperTip: 0x101318 }
            : { back: 0x171c24, backLt: 0x29313d, belly: 0xf5f1e6, accent: 0xf1ede2, beakLen: 0.94, beakBase: 0xdd7130, beakTip: 0x2a211c, foot: 0xdd8547, flipperTip: 0x101318 };

    const whiteVC = featherMat(0xffffff, { vc: true, sheen: 0.45, rough: 0.7 });
    const whiteMat = featherMat(P.belly, { sheen: 0.45, rough: 0.72 });
    const darkMat = featherMat(P.back, { sheen: 0.5, rough: 0.68 });
    const darkLtMat = featherMat(P.backLt, { sheen: 0.5, rough: 0.68 });

    // ---------- cuerpo: perfil erguido con pecho pronunciado ----------
    const baseProf = [
        [0.22, 0.52, 0.46, 0.04],
        [0.42, 0.72, 0.60, 0.08],
        [0.80, 0.92, 0.78, 0.12],
        [1.20, 1.02, 0.88, 0.14],
        [1.65, 1.07, 0.94, 0.15],
        [2.10, 1.05, 0.93, 0.13],
        [2.50, 0.96, 0.86, 0.09],
        [2.85, 0.82, 0.74, 0.05],
        [3.12, 0.68, 0.62, 0.02],
        [3.32, 0.56, 0.52, 0.02],
        [3.44, 0.50, 0.47, 0.03],
    ];
    const profAt = (y) => {
        if (y <= baseProf[0][0]) return baseProf[0];
        for (let i = 0; i < baseProf.length - 1; i++) {
            const a = baseProf[i], b = baseProf[i + 1];
            if (y <= b[0]) {
                const t = smooth(0, 1, (y - a[0]) / (b[0] - a[0]));
                return [y, lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
            }
        }
        return baseProf[baseProf.length - 1];
    };
    let ys = baseProf.map((p) => p[0]);
    if (variant === 'humboldt') ys.push(2.22, 2.28, 2.56, 2.62);
    else if (variant === 'magellanic') ys.push(2.16, 2.22, 2.50, 2.56, 0.92, 0.98, 1.14, 1.20);
    else ys.push(2.05, 2.35, 2.70, 3.00, 3.16, 3.22);
    ys = Array.from(new Set(ys)).sort((a, b) => a - b);
    const bodySecs = ys.map((y) => {
        const p = profAt(y);
        return { y, rx: p[1], rz: p[2], z: p[3] };
    });

    const bodyColorFn = (k, a, v, s) => {
        const y = s.y;
        const front = Math.sin(a); // +1 = frente (+Z)
        const dark = P.back, white = P.belly;
        let c = mixCol(dark, white, smooth(-0.02, 0.30, front));
        if (variant === 'king') {
            // pecho naranja degradado hacia el blanco del vientre
            const og = smooth(2.10, 2.60, y) * (1 - smooth(2.92, 3.16, y)) * smooth(0.06, 0.46, front);
            c.lerp(C(P.accent), og * 0.96);
            // leve sombra azulada en el dorso
            c.lerp(C(P.backLt), smooth(0.2, 0.9, -front) * 0.35);
            // cuello negro bajo la cabeza
            if (y > 3.14 && front > 0.0) c.lerp(C(P.back), smooth(3.14, 3.22, y) * smooth(0.0, 0.3, front));
        } else if (variant === 'humboldt') {
            const b = smooth(2.22, 2.28, y) * (1 - smooth(2.56, 2.62, y)) * smooth(-0.52, -0.10, front);
            c.lerp(C(dark), b);
        } else {
            const b1 = smooth(2.16, 2.22, y) * (1 - smooth(2.50, 2.56, y)) * smooth(-0.52, -0.10, front);
            const b2 = smooth(0.92, 0.98, y) * (1 - smooth(1.14, 1.20, y)) * smooth(-0.45, -0.04, front);
            c.lerp(C(dark), Math.max(b1, b2));
        }
        return c;
    };
    const body = loft('y', bodySecs, whiteVC, 22, { colorFn: bodyColorFn, e: 2.25, vScale: 0.45 });
    rig.add(body);

    // quilla del pecho / volumen pectoral
    const chest = ball(0.86, variant === 'king' ? featherMat(0xe98a2b, { sheen: 0.45 }) : whiteMat, 0.80, 1.26, 0.62, 18, 14);
    chest.position.set(0, variant === 'king' ? 2.42 : 1.92, 0.56);
    if (variant === 'king') chest.scale.set(0.74, 1.05, 0.40);
    rig.add(chest);
    if (variant === 'king') {
        const chestLow = ball(0.86, whiteMat, 0.82, 1.18, 0.58, 18, 14);
        chestLow.position.set(0, 1.56, 0.58);
        rig.add(chestLow);
    }

    // ---------- cabeza ----------
    const headY = 3.34;
    const head = new THREE.Group();
    head.position.set(0, headY, 0.06);
    rig.add(head);
    const headGeo = loft('y', [
        { y: -0.06, rx: 0.53, rz: 0.49, z: 0.02 },
        { y: 0.20, rx: 0.52, rz: 0.48, z: 0.04 },
        { y: 0.46, rx: 0.56, rz: 0.53, z: 0.06 },
        { y: 0.72, rx: 0.56, rz: 0.54, z: 0.08 },
        { y: 0.95, rx: 0.44, rz: 0.44, z: 0.09 },
        { y: 1.10, rx: 0.25, rz: 0.27, z: 0.10 },
    ], whiteVC, 18, {
        colors: true, base: P.back, top: P.backLt, belly: P.back, topAmt: 0.6, bellyAmt: 0.2, e: 2.2, vScale: 0.8,
    });
    head.add(headGeo);
    // frente/coronilla ligeramente mas clara
    const crown = ball(0.32, darkLtMat, 0.95, 0.55, 1.05, 14, 9);
    crown.position.set(0, 0.92, 0.06);
    head.add(crown);

    // patrones de la cara por especie
    if (variant === 'humboldt') {
        for (const s of [-1, 1]) {
            const cheek = ball(0.31, whiteMat, 0.40, 1.02, 0.74, 12, 9);
            cheek.position.set(s * 0.43, 0.58, 0.25);
            cheek.rotation.y = s * 0.34;
            cheek.rotation.z = -s * 0.16;
            head.add(cheek);
            // linea blanca sobre el ojo hacia la nuca
            const stripe = ball(0.16, whiteMat, 0.42, 0.34, 1.65, 10, 6);
            stripe.position.set(s * 0.44, 0.79, 0.10);
            stripe.rotation.y = s * 0.28;
            head.add(stripe);
        }
        const throat = ball(0.27, whiteMat, 0.92, 0.70, 0.56, 12, 8);
        throat.position.set(0, 0.34, 0.40);
        head.add(throat);
        // barba negra bajo el pico
        const beard = ball(0.22, darkMat, 0.72, 0.62, 0.50, 10, 7);
        beard.position.set(0, 0.20, 0.50);
        head.add(beard);
    } else if (variant === 'magellanic') {
        for (const s of [-1, 1]) {
            const cheek = ball(0.34, whiteMat, 0.38, 1.0, 0.82, 12, 9);
            cheek.position.set(s * 0.42, 0.60, 0.24);
            cheek.rotation.y = s * 0.34;
            head.add(cheek);
        }
        const browBand = ball(0.30, whiteMat, 1.05, 0.28, 0.56, 12, 8);
        browBand.position.set(0, 0.86, 0.34);
        head.add(browBand);
        const chin = ball(0.24, darkMat, 0.78, 0.62, 0.52, 10, 7);
        chin.position.set(0, 0.24, 0.47);
        head.add(chin);
        const throatW = ball(0.26, whiteMat, 0.90, 0.52, 0.50, 12, 8);
        throatW.position.set(0, 0.42, 0.38);
        head.add(throatW);
    } else {
        // rey: parches auriculares naranjas en forma de lagrima
        for (const s of [-1, 1]) {
            const ear1 = ball(0.24, featherMat(0xf39a2a, { sheen: 0.35, rough: 0.6 }), 0.28, 1.12, 0.86, 12, 9);
            ear1.position.set(s * 0.485, 0.60, 0.17);
            ear1.rotation.x = -0.25;
            ear1.rotation.z = s * 0.14;
            head.add(ear1);
            const ear2 = ball(0.17, featherMat(0xf8bb4a, { sheen: 0.35, rough: 0.6 }), 0.30, 1.0, 0.86, 10, 8);
            ear2.position.set(s * 0.50, 0.44, 0.21);
            ear2.rotation.x = -0.3;
            head.add(ear2);
        }
        // garganta dorada
        const throat = ball(0.27, featherMat(0xf5a235, { sheen: 0.4, rough: 0.62 }), 0.92, 0.86, 0.55, 12, 9);
        throat.position.set(0, 0.28, 0.40);
        head.add(throat);
    }

    // ---------- ojos ----------
    const eyes = [];
    for (const s of [-1, 1]) {
        const eye = makeEye(0.082, variant === 'king' ? 0x3d2114 : 0x4a2718, P.back, 0.15 + (s > 0 ? 0.22 : 0));
        eye.position.set(s * 0.47, 0.65, 0.33);
        eye.rotation.y = s * 0.52;
        eye.rotation.x = -0.05;
        head.add(eye);
        eyes.push(eye);
        // parpado claro alrededor del ojo
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 6, 16), variant === 'king' ? darkLtMat : darkMat);
        ring.position.set(s * 0.50, 0.65, 0.31);
        ring.rotation.y = s * 0.52;
        head.add(ring);
    }

    // ---------- pico ----------
    const beak = new THREE.Group();
    beak.position.set(0, 0.56, 0.50);
    beak.rotation.x = 0.08;
    head.add(beak);
    const bkL = P.beakLen;
    const bkVC = hornMat(0xffffff, { vc: true, rough: 0.36, cc: 0.5, bump: 0.045 });
    const up0 = variant === 'king' ? 0x1c1f27 : variant === 'magellanic' ? 0x23252c : 0xe27a34;
    const up1 = variant === 'king' ? 0x232733 : variant === 'magellanic' ? 0x2a2c34 : 0xea873d;
    const upTip = variant === 'king' ? 0x0d0f14 : variant === 'magellanic' ? 0x101216 : 0x2b211c;
    const upper = loft('z', [
        { z: 0, y: 0.02, rx: 0.24, ry: 0.20, color: up0 },
        { z: bkL * 0.32, y: 0.045, rx: 0.21, ry: 0.17, color: up1 },
        { z: bkL * 0.66, y: 0.035, rx: 0.17, ry: 0.135, color: up1 },
        { z: bkL * 0.90, y: -0.02, rx: 0.105, ry: 0.09, color: upTip },
        { z: bkL, y: -0.12, rx: 0.035, ry: 0.045, color: upTip },
    ], bkVC, 12, { e: 2.3, vScale: 1.0 });
    beak.add(upper);
    const low0 = variant === 'king' ? 0xf08a2e : variant === 'magellanic' ? 0x1e2026 : 0xd66f2d;
    const low1 = variant === 'king' ? 0xf7a23c : variant === 'magellanic' ? 0x24262c : 0xca6428;
    const lowTip = variant === 'king' ? 0x2a211b : variant === 'magellanic' ? 0x101216 : 0x2b211c;
    const lower = loft('z', [
        { z: 0.02, y: -0.14, rx: 0.20, ry: 0.105, color: low0 },
        { z: bkL * 0.42, y: -0.135, rx: 0.165, ry: 0.085, color: low1 },
        { z: bkL * 0.74, y: -0.085, rx: 0.095, ry: 0.055, color: low1 },
        { z: bkL * 0.84, y: -0.05, rx: 0.028, ry: 0.028, color: lowTip },
    ], bkVC, 10, { e: 2.2, vScale: 1.0 });
    beak.add(lower);
    // linea de la boca
    const gape = ball(0.10, plainMat(0x1b1618, { rough: 0.5 }), 1.55, 0.20, bkL * 2.6, 10, 6);
    gape.position.set(0, -0.055, bkL * 0.36);
    beak.add(gape);
    if (variant === 'king') {
        // placas laterales anaranjadas del pico del pinguino rey
        for (const s of [-1, 1]) {
            const plate = ball(0.20, hornMat(0xf2994a, { rough: 0.4, cc: 0.45, bump: 0.02 }), 0.34, 0.72, 2.15, 12, 8);
            plate.position.set(s * 0.155, 0.0, bkL * 0.42);
            plate.rotation.x = 0.05;
            beak.add(plate);
        }
    } else if (variant === 'humboldt') {
        // base rosada del pico
        const base = ball(0.20, hornMat(0xd96b62, { rough: 0.5, cc: 0.3, bump: 0.02 }), 0.92, 0.9, 0.55, 10, 8);
        base.position.set(0, 0.02, 0.02);
        beak.add(base);
    }

    // ---------- aletas / flippers ----------
    const flippers = [];
    const flipVC = featherMat(0xffffff, { vc: true, sheen: 0.55, rough: 0.64 });
    const edgeCol = variant === 'king' ? 0xcfd5dc : variant === 'magellanic' ? 0x343943 : 0xd6d3cb;
    const edgeMat = featherMat(edgeCol, { sheen: 0.35, rough: 0.66 });
    for (const s of [-1, 1]) {
        const fl = new THREE.Group();
        fl.position.set(s * 0.99, 2.56, 0.03);
        rig.add(fl);
        const fgeo = loftGeo('y', [
            { y: 0.14, x: s * 0.0, z: 0.05, rx: 0.15, rz: 0.35 },
            { y: -0.30, x: s * 0.10, z: 0.0, rx: 0.14, rz: 0.44 },
            { y: -0.80, x: s * 0.22, z: -0.07, rx: 0.11, rz: 0.38 },
            { y: -1.26, x: s * 0.31, z: -0.13, rx: 0.075, rz: 0.27 },
            { y: -1.60, x: s * 0.37, z: -0.16, rx: 0.032, rz: 0.115 },
        ], { radial: 12, colors: true, base: P.back, top: P.flipperTip, belly: P.backLt, topAmt: 0.7, bellyAmt: 0.55, e: 2.2, vScale: 0.7, uRepeat: 1 });
        fl.add(shadowOn(new THREE.Mesh(fgeo, flipVC)));
        // borde de fuga claro (linea de plumas marginales)
        const edge = loft('y', [
            { y: 0.02, x: s * 0.02, z: -0.27, rx: 0.038, rz: 0.038 },
            { y: -0.38, x: s * 0.12, z: -0.405, rx: 0.038, rz: 0.038 },
            { y: -0.88, x: s * 0.24, z: -0.405, rx: 0.032, rz: 0.032 },
            { y: -1.32, x: s * 0.32, z: -0.33, rx: 0.022, rz: 0.022 },
            { y: -1.58, x: s * 0.37, z: -0.24, rx: 0.008, rz: 0.010 },
        ], edgeMat, 6, { vScale: 0.7 });
        fl.add(edge);
        // hombro emplumado que tapa la union con el cuerpo
        const shoulder = ball(0.34, darkLtMat, 0.82, 1.10, 0.95, 12, 8);
        shoulder.position.set(s * 0.92, 2.56, 0.03);
        rig.add(shoulder);
        flippers.push({ grp: fl, side: s, baseZ: s * 0.12 });
    }

    // ---------- patas y patas palmeadas ----------
    const feet = [];
    const footMat = plainMat(P.foot, { rough: 0.56, cc: 0.10 });
    for (const s of [-1, 1]) {
        const thigh = ball(0.30, darkMat, 0.86, 1.22, 0.92, 12, 8);
        thigh.position.set(s * 0.35, 0.42, 0.10);
        rig.add(thigh);
        const foot = new THREE.Group();
        foot.position.set(s * 0.35, 0.0, 0.12);
        rig.add(foot);
        // membrana interdigital
        const web = shadowOn(new THREE.Mesh(loftGeo('z', [
            { z: -0.06, rx: 0.13, ry: 0.045, y: 0.07 },
            { z: 0.24, rx: 0.28, ry: 0.040, y: 0.062 },
            { z: 0.56, rx: 0.49, ry: 0.034, y: 0.055 },
            { z: 0.78, rx: 0.40, ry: 0.026, y: 0.050 },
        ], { radial: 8, vScale: 1.0 }), footMat));
        foot.add(web);
        for (const k of [-1, 0, 1]) {
            const a = k * 0.42;
            const tl = 0.74 - Math.abs(k) * 0.07;
            const toe = shadowOn(new THREE.Mesh(sphereGeo(0.5, 10, 7), footMat));
            toe.scale.set(0.21, 0.105, tl);
            toe.position.set(Math.sin(a) * tl * 0.46, 0.10, Math.cos(a) * tl * 0.46);
            toe.rotation.y = a;
            foot.add(toe);
            const claw = shadowOn(new THREE.Mesh(sphereGeo(0.2, 8, 5), clawMat()));
            claw.scale.set(0.34, 0.34, 1.15);
            claw.position.set(Math.sin(a) * tl * 0.93, 0.085, Math.cos(a) * tl * 0.93);
            claw.rotation.y = a;
            foot.add(claw);
        }
        // tobillo emplumado
        const ankle = ball(0.16, darkMat, 0.95, 1.25, 1.0, 10, 7);
        ankle.position.set(0, 0.22, -0.02);
        foot.add(ankle);
        feet.push({ grp: foot, side: s, baseY: 0.0 });
    }

    // ---------- cola rigida ----------
    const tail = new THREE.Group();
    tail.position.set(0, 0.40, -0.46);
    rig.add(tail);
    tail.add(loft('z', [
        { z: 0.10, rx: 0.38, ry: 0.20, y: 0.02 },
        { z: -0.26, rx: 0.33, ry: 0.15, y: -0.04 },
        { z: -0.60, rx: 0.21, ry: 0.09, y: 0.0 },
        { z: -0.80, rx: 0.06, ry: 0.04, y: 0.08 },
    ], darkMat, 10, { vScale: 0.8 }));

    // ---------- animacion: balanceo de pingüino (waddle) ----------
    const headBaseY = head.position.y;
    const chestBaseScale = chest.scale.clone();
    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 5.9 * speed;
            let liftL = 0, liftR = 0;
            if (moving) {
                const w = Math.sin(ph);
                liftL = Math.max(0, w);
                liftR = Math.max(0, -w);
                rig.rotation.z = w * 0.115;
                rig.rotation.y = w * 0.125;
                rig.rotation.x = 0.055 + Math.sin(ph * 2) * 0.032;
                rig.position.y = Math.abs(Math.sin(ph)) * 0.10;
            } else {
                rig.rotation.z = Math.sin(t * 0.9) * 0.038;
                rig.rotation.y = Math.sin(t * 0.6) * 0.055;
                rig.rotation.x = 0.05 + Math.sin(t * 1.1) * 0.012;
                rig.position.y = Math.sin(t * 1.3) * 0.016;
            }
            // respiracion
            const br = Math.sin(t * 1.65) * 0.006;
            rig.scale.set(1 + br * 0.4, 1 + br, 1 + br * 0.4);

            // patas: elevacion alterna al caminar
            feet[0].grp.position.y = feet[0].baseY + liftL * 0.15;
            feet[1].grp.position.y = feet[1].baseY + liftR * 0.15;
            feet[0].grp.rotation.x = -liftL * 0.38 + (moving ? Math.sin(ph) * 0.04 : 0);
            feet[1].grp.rotation.x = -liftR * 0.38 + (moving ? -Math.sin(ph) * 0.04 : 0);
            feet[0].grp.rotation.z = moving ? -liftL * 0.10 : 0;
            feet[1].grp.rotation.z = moving ? liftR * 0.10 : 0;

            // aletas: pequeñas alas que acompañan el balanceo; se estiran al estar quieto
            for (const f of flippers) {
                const s = f.side;
                const off = s > 0 ? 0.4 : 0.0;
                const idleStretch = moving ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.42 + off)), 8) * 0.5;
                const base = 0.125 + idleStretch + Math.sin(t * 1.15 + s * 0.8) * 0.025;
                const gait = moving ? Math.sin(ph + s * 0.55) * 0.10 + Math.sin(ph * 2 + off) * 0.045 : 0;
                f.grp.rotation.z = s * (base + gait);
                f.grp.rotation.x = (moving ? Math.sin(ph + s * 0.8) * 0.05 : Math.sin(t * 1.0 + off) * 0.035) - idleStretch * 0.10;
                f.grp.rotation.y = s * (0.04 + Math.sin(t * 0.8 + off) * 0.03);
            }

            // pecho: respiracion local y ligero contrapeso
            chest.scale.set(chestBaseScale.x, chestBaseScale.y * (1 + br * 1.4), chestBaseScale.z * (1 + br * 0.9));

            // cabeza estabilizada respecto al cuerpo (giroscopio) + escaneo
            head.position.y = headBaseY - rig.position.y * 0.55;
            head.rotation.z = -rig.rotation.z * 0.62 + Math.sin(t * 0.8) * 0.025;
            head.rotation.x = -rig.rotation.x * 0.55 + Math.sin(t * 1.05 + 0.4) * 0.028;
            head.rotation.y = (moving ? Math.sin(t * 0.9 + 0.5) * 0.08 : Math.sin(t * 0.58) * 0.24 + Math.sin(t * 0.24 + 1.1) * 0.07)
                - rig.rotation.y * 0.5;
            // cabeceo curioso ocasional (anticipacion)
            const tilt = Math.pow(Math.max(0, Math.sin(t * 0.47 + 1.1)), 10) * 0.20;
            head.rotation.z += tilt;

            // cola
            tail.rotation.y = (moving ? Math.sin(ph) * 0.16 : Math.sin(t * 1.2) * 0.09);
            tail.rotation.x = -rig.rotation.x * 0.5 + (moving ? Math.sin(ph * 2 + 0.6) * 0.06 : Math.sin(t * 1.4) * 0.025);

            for (const eye of eyes) setBlink(eye, t);
        },
    };
}

// ============================================================
// FLAMENCOS: chileno y andino
// Cuello largo en S (cadena de 3 huesos), pico curvado bicolor,
// alas plegadas en capas (coberteras + primarias negras), patas
// zancudas con articulacion invertida y pies palmeados.
// ============================================================
function createFlamenco(andino = false) {
    const group = new THREE.Group();
    const bodyGrp = new THREE.Group();
    const BASE = 3.12;
    bodyGrp.position.y = BASE;
    group.add(bodyGrp);
    const rnd = makeRng(andino ? 167 : 151);

    const P = andino
        ? {
            base: 0xf0b3c0, top: 0xe89aad, belly: 0xfad7de,
            wing: 0xea8fa5, wingDeep: 0xdb6b8a, primary: 0x151418,
            face: 0xfbe3e8, beakA: 0xf0dfa6, beakB: 0xf6e9bd, beakDark: 0x1b1819,
            leg: 0xe0b13c, joint: 0xdd8d85, foot: 0xdaa93a,
        }
        : {
            base: 0xf4a6b7, top: 0xea849e, belly: 0xfacdd7,
            wing: 0xf090a8, wingDeep: 0xe46d8d, primary: 0x18161b,
            face: 0xfce6ea, beakA: 0xf1e4dc, beakB: 0xf7ece6, beakDark: 0x1a1719,
            leg: 0x8f8b88, joint: 0xd9909a, foot: 0x9b8f8b,
        };

    const fvc = featherMat(0xffffff, { vc: true, sheen: 0.62, rough: 0.7 });
    const bodyMat = fvc;

    // ---------- cuerpo ----------
    const bodySecs = [
        { z: -1.95, y: 0.24, rx: 0.30, ry: 0.28 },
        { z: -1.60, y: 0.12, rx: 0.64, ry: 0.58 },
        { z: -1.00, y: 0.03, rx: 0.94, ry: 0.84 },
        { z: -0.25, y: 0.0, rx: 1.04, ry: 0.94 },
        { z: 0.50, y: 0.04, rx: 1.00, ry: 0.97 },
        { z: 1.10, y: 0.14, rx: 0.82, ry: 0.86 },
        { z: 1.50, y: 0.26, rx: 0.58, ry: 0.62 },
        { z: 1.78, y: 0.40, rx: 0.38, ry: 0.42 },
        { z: 1.90, y: 0.46, rx: 0.26, ry: 0.30 },
    ];
    const body = loft('z', bodySecs, bodyMat, 20, {
        colors: true, base: P.base, top: P.top, belly: P.belly,
        topAmt: 0.65, bellyAmt: 0.9, e: 2.2, vScale: 0.55,
    });
    bodyGrp.add(body);

    // plumon suave sobre dorso y flancos (capas de contorno)
    const fluffGeos = [];
    for (let row = 0; row < 4; row++) {
        const z = lerp(-1.55, 1.15, row / 3);
        // perfil aproximado en z
        let sec = bodySecs[0];
        for (let i = 0; i < bodySecs.length - 1; i++) {
            if (z >= bodySecs[i].z && z <= bodySecs[i + 1].z) {
                const t = (z - bodySecs[i].z) / (bodySecs[i + 1].z - bodySecs[i].z);
                sec = { y: lerp(bodySecs[i].y, bodySecs[i + 1].y, t), rx: lerp(bodySecs[i].rx, bodySecs[i + 1].rx, t), ry: lerp(bodySecs[i].ry, bodySecs[i + 1].ry, t) };
                break;
            }
        }
        for (let k = 0; k < 7; k++) {
            const ang = Math.PI * (0.12 + 0.76 * (k / 6));
            const nx = Math.cos(ang), ny = Math.sin(ang);
            const from = new THREE.Vector3(nx * sec.rx * 0.88, sec.y + ny * sec.ry * 0.88, z);
            const dir = new THREE.Vector3(nx * 0.16, ny * 0.16 - 0.03, -1).normalize();
            const col = mixCol(P.base, ny > 0 ? P.top : P.belly, 0.35 + rnd() * 0.45);
            fluffGeos.push(geoAim(featherGeo(0.72 + rnd() * 0.22, 0.20 + rnd() * 0.05, 0.045, -0.04, col), from, dir));
        }
    }
    bodyGrp.add(mergedMesh(fluffGeos, fvc));

    // ---------- cuello en S (3 huesos) ----------
    const n1 = new THREE.Group();
    n1.position.set(0, 0.46, 1.58);
    n1.rotation.x = -1.05;
    bodyGrp.add(n1);
    const n2 = new THREE.Group();
    n2.position.set(0, 0, 0.95);
    n2.rotation.x = -0.55;
    n1.add(n2);
    const n3 = new THREE.Group();
    n3.position.set(0, 0, 0.92);
    n3.rotation.x = 0.30;
    n2.add(n3);
    const segs = [
        [n1, 0.95, 0.30, 0.225],
        [n2, 0.92, 0.225, 0.185],
        [n3, 0.82, 0.185, 0.215],
    ];
    for (const [grp, len, r0, r1] of segs) {
        const rMid = (r0 + r1) * 0.5;
        const g = loft('z', [
            { z: -0.04, rx: r0 * 1.04, ry: r0 * 1.04, y: 0 },
            { z: len * 0.35, rx: rMid * 0.96, ry: rMid * 0.98, y: 0 },
            { z: len * 0.72, rx: rMid * 0.94, ry: rMid * 0.96, y: 0 },
            { z: len, rx: r1, ry: r1, y: 0 },
        ], bodyMat, 12, {
            colors: true, base: P.base, top: P.top, belly: P.belly,
            topAmt: 0.5, bellyAmt: 0.85, vScale: 0.8, e: 2.05,
        });
        grp.add(g);
    }
    // articulaciones del cuello
    const j1 = ball(0.225, featherMat(P.base, { sheen: 0.6 }), 1, 1, 1, 12, 9);
    j1.position.set(0, 0, 0.95);
    n1.add(j1);
    const j2 = ball(0.19, featherMat(P.base, { sheen: 0.6 }), 1, 1, 1, 12, 9);
    j2.position.set(0, 0, 0.92);
    n2.add(j2);
    // plumas del cuello (cuello esponjoso)
    const neckFluff = [];
    for (let i = 0; i < 12; i++) {
        const t = i / 11;
        const a = rnd() * TAU;
        const z = lerp(0.12, 0.84, t);
        const rr = lerp(0.27, 0.21, t);
        const from = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, z);
        const dir = new THREE.Vector3(Math.cos(a) * 0.28, Math.sin(a) * 0.28 - 0.1, -1).normalize();
        const col = mixCol(P.belly, P.base, rnd());
        neckFluff.push(geoAim(tuftGeo(0.42 + rnd() * 0.22, 0.085, 0.05, 0, col), from, dir));
    }
    n1.add(mergedMesh(neckFluff, fvc));

    // ---------- cabeza ----------
    const headBaseX = 1.24;
    const head = new THREE.Group();
    head.position.set(0, 0, 0.82);
    head.rotation.x = headBaseX;
    n3.add(head);
    const skull = loft('z', [
        { z: -0.28, rx: 0.20, ry: 0.22, y: 0.0 },
        { z: -0.05, rx: 0.28, ry: 0.28, y: 0.02 },
        { z: 0.20, rx: 0.30, ry: 0.285, y: 0.03 },
        { z: 0.42, rx: 0.26, ry: 0.23, y: 0.0 },
        { z: 0.56, rx: 0.16, ry: 0.16, y: -0.03 },
    ], bodyMat, 16, {
        colors: true, base: P.base, top: P.top, belly: P.belly,
        topAmt: 0.6, bellyAmt: 0.75, e: 2.1, vScale: 0.9,
    });
    head.add(skull);
    // cara mas clara
    const face = ball(0.22, featherMat(P.face, { sheen: 0.4 }), 0.88, 0.82, 1.12, 12, 9);
    face.position.set(0, -0.02, 0.28);
    head.add(face);
    // penachito posterior
    const crest = [];
    for (let k = 0; k < 5; k++) {
        const a = (k / 4 - 0.5) * 1.2;
        const from = new THREE.Vector3(Math.sin(a) * 0.14, 0.16 + Math.cos(a) * 0.03, -0.16);
        crest.push(geoAim(tuftGeo(0.32 + rnd() * 0.08, 0.075, 0.045, 0, mixCol(P.base, P.belly, rnd() * 0.5)), from, new THREE.Vector3(Math.sin(a) * 0.4, 0.30, -1).normalize()));
    }
    head.add(mergedMesh(crest, fvc));

    // ojos
    const eyes = [];
    for (const s of [-1, 1]) {
        const eye = makeEye(0.062, 0xf0c75c, P.base, 0.2 + (s > 0 ? 0.25 : 0));
        eye.position.set(s * 0.245, 0.065, 0.31);
        eye.rotation.y = s * 0.58;
        head.add(eye);
        eyes.push(eye);
        const lash = ball(0.085, featherMat(P.top, { sheen: 0.4 }), 1.05, 0.32, 1.0, 10, 6);
        lash.position.set(s * 0.24, 0.135, 0.31);
        lash.rotation.z = -s * 0.22;
        head.add(lash);
    }

    // ---------- pico curvado bicolor ----------
    const beakVC = hornMat(0xffffff, { vc: true, rough: 0.38, cc: 0.45, bump: 0.035 });
    const upperBeak = loft('z', [
        { z: 0.0, y: 0.03, rx: 0.21, ry: 0.19, color: P.beakA },
        { z: 0.26, y: 0.03, rx: 0.19, ry: 0.165, color: P.beakB },
        { z: 0.48, y: -0.01, rx: 0.155, ry: 0.135, color: P.beakB },
        { z: 0.64, y: -0.08, rx: 0.125, ry: 0.112, color: mixCol(P.beakB, P.beakDark, 0.35) },
        { z: 0.77, y: -0.20, rx: 0.09, ry: 0.088, color: P.beakDark },
        { z: 0.86, y: -0.34, rx: 0.052, ry: 0.060, color: P.beakDark },
        { z: 0.88, y: -0.46, rx: 0.020, ry: 0.030, color: P.beakDark },
    ], beakVC, 12, { e: 2.25, vScale: 1.0 });
    upperBeak.position.set(0, -0.02, 0.50);
    head.add(upperBeak);
    const lowerBeak = loft('z', [
        { z: 0.04, y: -0.13, rx: 0.16, ry: 0.075, color: P.beakA },
        { z: 0.30, y: -0.14, rx: 0.145, ry: 0.065, color: P.beakB },
        { z: 0.53, y: -0.175, rx: 0.10, ry: 0.048, color: mixCol(P.beakB, P.beakDark, 0.6) },
        { z: 0.70, y: -0.24, rx: 0.035, ry: 0.026, color: P.beakDark },
    ], beakVC, 10, { e: 2.2, vScale: 1.0 });
    lowerBeak.position.set(0, -0.02, 0.50);
    head.add(lowerBeak);

    // ---------- alas plegadas en capas (coberteras rosas + primarias negras) ----------
    const wings = [];
    for (const s of [-1, 1]) {
        const wg = new THREE.Group();
        bodyGrp.add(wg);
        const geos = [];
        // masa principal del ala plegada pegada al flanco
        geos.push(loftGeo('z', [
            { z: 0.98, x: s * 0.60, y: 0.34, rx: 0.07, ry: 0.27, color: mixCol(P.wing, P.belly, 0.25) },
            { z: 0.72, x: s * 0.83, y: 0.26, rx: 0.13, ry: 0.47, color: P.wing },
            { z: 0.20, x: s * 0.99, y: 0.20, rx: 0.14, ry: 0.58, color: P.wing },
            { z: -0.42, x: s * 0.99, y: 0.14, rx: 0.13, ry: 0.57, color: P.wingDeep },
            { z: -0.98, x: s * 0.90, y: 0.05, rx: 0.10, ry: 0.45, color: P.wingDeep },
            { z: -1.38, x: s * 0.75, y: -0.03, rx: 0.05, ry: 0.28, color: P.primary },
            { z: -1.58, x: s * 0.64, y: -0.08, rx: 0.015, ry: 0.10, color: P.primary },
        ], { radial: 12, colors: true, vScale: 0.7, e: 2.15 }));
        // fila superior de coberteras: plumas rosas imbricadas hacia atras
        for (let i = 0; i < 11; i++) {
            const u = i / 10;
            const z = lerp(0.92, -0.78, u);
            const bx = s * (0.66 + 0.33 * Math.sin(Math.min(1, u * 1.2 + 0.18) * Math.PI * 0.62));
            const by = lerp(0.48, 0.20, u);
            const col = mixCol(P.base, i % 2 ? P.wing : P.wingDeep, 0.35 + 0.4 * u);
            const len = lerp(0.62, 0.88, u) + rnd() * 0.08;
            const from = new THREE.Vector3(bx + s * 0.02, by, z);
            const dir = new THREE.Vector3(s * 0.10, -0.16 - u * 0.14, -1).normalize();
            geos.push(geoAim(featherGeo(len, 0.25, 0.042, -0.10, col), from, dir, s * 0.28));
        }
        // segunda fila: plumas mas oscuras que asoman bajo las coberteras
        for (let i = 0; i < 8; i++) {
            const u = i / 7;
            const z = lerp(0.45, -1.05, u);
            const bx = s * (0.93 + 0.05 * Math.sin(u * Math.PI));
            const by = lerp(0.02, -0.10, u);
            const col = mixCol(P.wingDeep, P.primary, 0.3 + 0.7 * u);
            const len = lerp(0.85, 1.15, u);
            const from = new THREE.Vector3(bx, by, z);
            const dir = new THREE.Vector3(s * 0.06, -0.28 - u * 0.06, -1).normalize();
            geos.push(geoAim(featherGeo(len, 0.21, 0.036, -0.08, col), from, dir, s * 0.16));
        }
        // primarias negras largas en la punta del ala
        for (let i = 0; i < 6; i++) {
            const u = i / 5;
            const from = new THREE.Vector3(s * lerp(0.86, 0.60, u), lerp(0.08, -0.12, u), lerp(-0.72, -1.28, u));
            const len = lerp(0.95, 1.30, u) + rnd() * 0.08;
            const dir = new THREE.Vector3(s * (0.05 - u * 0.10), -0.30 - u * 0.12, -1).normalize();
            geos.push(geoAim(featherGeo(len, 0.20, 0.034, -0.10, mixCol(P.primary, 0x2a2730, u * 0.5)), from, dir, s * 0.12));
        }
        wg.add(mergedMesh(geos, fvc));
        wings.push({ grp: wg, side: s });
    }

    // ---------- cola en abanico ----------
    const tail = new THREE.Group();
    tail.position.set(0, 0.18, -1.86);
    bodyGrp.add(tail);
    const tailGeos = [];
    for (let i = -2; i <= 2; i++) {
        const a = i * 0.24;
        const from = new THREE.Vector3(Math.sin(a) * 0.08, 0, 0);
        const dir = new THREE.Vector3(Math.sin(a) * 0.55, -0.20 - Math.abs(i) * 0.02, -1).normalize();
        const col = i % 2 === 0 ? mixCol(P.base, P.belly, 0.35) : mixCol(P.wingDeep, P.base, 0.4);
        tailGeos.push(geoAim(featherGeo(0.62 + (2 - Math.abs(i)) * 0.07, 0.17, 0.03, -0.10, col), from, dir));
    }
    tail.add(mergedMesh(tailGeos, fvc));

    // ---------- patas zancudas con articulacion invertida y pies palmeados ----------
    const legMat = hornMat(P.leg, { rough: 0.52, cc: 0.28, bump: 0.04 });
    const jointMat = hornMat(P.joint, { rough: 0.5, cc: 0.3, bump: 0.04 });
    const footMat = hornMat(P.foot, { rough: 0.55, cc: 0.24, bump: 0.045 });
    const legs = [];
    const HIP_Y = -0.78;
    const upperLen = 1.08, lowerLen = 1.31;
    const baseHip = 0.30, baseKnee = -0.52;
    for (const s of [-1, 1]) {
        const hip = new THREE.Group();
        hip.position.set(s * 0.42, BASE + HIP_Y, -0.02);
        group.add(hip);
        hip.rotation.x = baseHip;
        // muslo emplumado que tapa la union con el cuerpo
        const thigh = ball(0.26, featherMat(mixCol(P.base, P.belly, 0.3), { sheen: 0.5 }), 0.80, 1.18, 0.85, 12, 8);
        thigh.position.set(0, 0.02, 0);
        hip.add(thigh);
        const upper = loft('y', [
            { y: 0.10, rx: 0.105, rz: 0.105 },
            { y: -upperLen * 0.35, rx: 0.085, rz: 0.09 },
            { y: -upperLen * 0.78, rx: 0.075, rz: 0.08 },
            { y: -upperLen, rx: 0.082, rz: 0.086 },
        ], legMat, 10, { vScale: 1.2 });
        hip.add(upper);
        const knee = new THREE.Group();
        knee.position.y = -upperLen;
        knee.rotation.x = baseKnee;
        hip.add(knee);
        const kn = ball(0.105, jointMat, 1.05, 1.15, 1.05, 10, 7);
        knee.add(kn);
        const lower = loft('y', [
            { y: 0.05, rx: 0.085, rz: 0.088 },
            { y: -lowerLen * 0.4, rx: 0.070, rz: 0.074 },
            { y: -lowerLen * 0.8, rx: 0.062, rz: 0.066 },
            { y: -lowerLen, rx: 0.075, rz: 0.08 },
        ], legMat, 10, { vScale: 1.2 });
        knee.add(lower);
        const foot = new THREE.Group();
        foot.position.y = -lowerLen;
        foot.rotation.x = -(baseHip + baseKnee);
        knee.add(foot);
        const web = shadowOn(new THREE.Mesh(loftGeo('z', [
            { z: -0.05, rx: 0.10, ry: 0.045, y: 0.01 },
            { z: 0.16, rx: 0.22, ry: 0.040, y: 0.02 },
            { z: 0.40, rx: 0.30, ry: 0.032, y: 0.012 },
            { z: 0.56, rx: 0.18, ry: 0.022, y: 0.0 },
        ], { radial: 8, vScale: 1 }), footMat));
        foot.add(web);
        for (const k of [-1, 0, 1]) {
            const a = k * 0.36;
            const tl = 0.62 - Math.abs(k) * 0.07;
            const toe = shadowOn(new THREE.Mesh(sphereGeo(0.5, 10, 7), footMat));
            toe.scale.set(0.13, 0.07, tl);
            toe.position.set(Math.sin(a) * tl * 0.5, 0.035, Math.cos(a) * tl * 0.5);
            toe.rotation.y = a;
            foot.add(toe);
            const claw = shadowOn(new THREE.Mesh(sphereGeo(0.2, 8, 5), hornMat(0x2a221c, { rough: 0.4 })));
            claw.scale.set(0.30, 0.26, 0.95);
            claw.position.set(Math.sin(a) * tl * 0.98, 0.02, Math.cos(a) * tl * 0.98);
            claw.rotation.y = a;
            foot.add(claw);
        }
        const back = ball(0.09, footMat, 0.9, 0.55, 1.2, 8, 5);
        back.position.set(0, 0.025, -0.16);
        foot.add(back);
        legs.push({ hip, knee, foot, side: s, phase: s < 0 ? 0 : Math.PI });
    }

    // ---------- animacion ----------
    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 4.3 * speed;

            // cuerpo: respiracion, rebote y balanceo
            const br = Math.sin(t * 1.25) * 0.012;
            bodyGrp.position.y = BASE + (moving ? Math.abs(Math.sin(ph)) * 0.055 : Math.sin(t * 0.85) * 0.022);
            bodyGrp.rotation.x = moving ? Math.sin(ph * 2) * 0.018 : Math.sin(t * 0.7 + 0.4) * 0.010;
            bodyGrp.rotation.z = moving ? Math.sin(ph) * 0.028 : Math.sin(t * 0.6) * 0.012;
            bodyGrp.rotation.y = moving ? Math.sin(ph) * 0.02 : Math.sin(t * 0.5) * 0.012;
            body.scale.set(1 + br * 0.5, 1 + br, 1 + br * 0.35);

            // patas: zancada lenta con elevacion y compensacion del pie
            for (const L of legs) {
                const ph2 = ph + L.phase;
                let lift = 0;
                if (moving) {
                    const swing = Math.sin(ph2) * 0.30;
                    lift = Math.max(0, -Math.cos(ph2));
                    L.hip.rotation.x = baseHip + swing;
                    L.knee.rotation.x = baseKnee - lift * 0.62;
                } else {
                    const sway = Math.sin(t * 0.85 + L.side * 0.7) * 0.018;
                    lift = Math.max(0, Math.sin(t * 0.85 + L.side * 0.7 + 0.9)) * 0.02;
                    L.hip.rotation.x = baseHip + sway;
                    L.knee.rotation.x = baseKnee - lift * 0.5;
                }
                L.foot.rotation.x = -(L.hip.rotation.x + L.knee.rotation.x) + lift * 0.22;
            }

            // cuello en S y cabeza: ondulacion lenta, escaneo y cabeceo
            n1.rotation.x = -1.05 + Math.sin(t * 0.55) * 0.025 + (moving ? Math.sin(ph * 2) * 0.022 : 0);
            n1.rotation.z = Math.sin(t * 0.42) * 0.045 + (moving ? Math.sin(ph) * 0.03 : 0);
            n2.rotation.x = -0.55 + Math.sin(t * 0.55 + 0.9) * 0.045 + (moving ? Math.sin(ph * 2 + 0.8) * 0.03 : 0);
            n2.rotation.z = Math.sin(t * 0.42 + 0.7) * 0.05;
            n3.rotation.x = 0.30 + Math.sin(t * 0.55 + 1.7) * 0.05;
            n3.rotation.z = -Math.sin(t * 0.42 + 0.4) * 0.04;
            const peck = Math.pow(Math.max(0, Math.sin(t * 0.33 + 0.8)), 8);
            head.rotation.x = headBaseX - Math.sin(t * 0.55 + 0.4) * 0.05
                + (moving ? Math.sin(ph * 2 + 1.2) * 0.03 : 0) + peck * 0.38;
            head.rotation.y = moving
                ? Math.sin(t * 0.9) * 0.05
                : Math.sin(t * 0.48) * 0.22 + Math.sin(t * 0.21 + 1.2) * 0.07;

            // alas plegadas: respiracion y encojido ocasional
            for (const w of wings) {
                const s = w.side;
                const shrug = Math.pow(Math.max(0, Math.sin(t * 0.37 + (s > 0 ? 1.4 : 0))), 10);
                w.grp.rotation.z = s * (0.012 + Math.sin(t * 1.05 + s) * 0.012 + shrug * 0.055);
                w.grp.rotation.x = Math.sin(t * 0.8 + s * 0.5) * 0.008;
                w.grp.rotation.y = s * shrug * 0.035;
                const sc = 1 + Math.sin(t * 1.05 + s * 0.4) * 0.008;
                w.grp.scale.set(sc, sc, sc);
            }

            // cola
            tail.rotation.x = Math.sin(t * 1.1) * 0.04 + (moving ? Math.sin(ph * 2) * 0.03 : 0);
            tail.rotation.y = Math.sin(t * 0.7) * 0.05;

            for (const eye of eyes) setBlink(eye, t);
        },
    };
}

// ============================================================
// FABRICA DE FAUNA: createAnimal(kind)
// ============================================================
const SPECIES = {
    vicuna: {
        seed: 11, bodyLen: 7.2, bodyR: 1.08, bodyH: 0.98, legLen: 5.0, legR: 0.22,
        neckLen: 3.2, neckR: 0.36, neckAngle: 1.02, headR: 0.48, headDown: 0.05,
        snoutLen: 0.48, snoutW: 0.40, earLen: 1.05, earW: 0.26, earTilt: 0.42,
        earInner: 0xe0bda2, earOuter: 0xb88452,
        bodyColor: 0xc08a55, topColor: 0xae7846, bellyColor: 0xf2e3c8,
        faceColor: 0xe9d6b8, muzzleColor: 0xe3cdb0, noseColor: 0x5b4638,
        legColor: 0xb78052, sockColor: 0xd9bfa0, hoofColor: 0x5a4632,
        eyeIris: 0x8a5a2b, mane: true, maneColor: 0xb27c49, maneSpan: 1.35,
        chestPatch: true, chestColor: 0xf3e7d2,
        tail: { len: 1.7, r: 0.42, type: 'camelid', droop: -1.05, curl: 0.18, tipColor: 0xe8d8bc },
        tailColor: 0xb98454, gaitAmp: 0.5,
    },
    guanaco: {
        seed: 17, bodyLen: 8.2, bodyR: 1.26, bodyH: 0.98, legLen: 5.6, legR: 0.26,
        neckLen: 3.5, neckR: 0.42, neckAngle: 1.0, headR: 0.55, headDown: 0.05,
        snoutLen: 0.54, snoutW: 0.46, earLen: 1.15, earW: 0.27, earTilt: 0.44,
        earInner: 0xd9b596, earOuter: 0x9a6238,
        bodyColor: 0xa86c43, topColor: 0x955c36, bellyColor: 0xf0e2cc,
        faceColor: 0xd9c3a4, muzzleColor: 0x4a3a30, noseColor: 0x2e2622,
        legColor: 0x9a6239, sockColor: 0xc9ae93, hoofColor: 0x4e3c2e,
        eyeIris: 0x6e4421, eyeBrow: 0x8e5732,
        mane: true, maneColor: 0x8f5a38, maneSpan: 1.4,
        chestPatch: true, chestColor: 0xf2e6d2,
        tail: { len: 1.9, r: 0.46, type: 'camelid', droop: -1.0, curl: 0.2, tipColor: 0xdcc8ac },
        tailColor: 0x9d633b, gaitAmp: 0.48,
    },
    puma: {
        seed: 23, bodyLen: 8.6, bodyR: 1.46, bodyH: 1.0, legLen: 3.9, legR: 0.34,
        neckLen: 1.8, neckR: 0.78, neckAngle: 0.52, headR: 0.78, headDown: 0.06,
        snoutLen: 0.62, snoutW: 0.70, roundEar: true, earLen: 0.46, earW: 0.42,
        earInner: 0xd9b8a4, earOuter: 0x9c7852,
        bodyColor: 0xb99368, topColor: 0xa9825a, bellyColor: 0xe6d6bd,
        faceColor: 0xe9ddcb, muzzleColor: 0xf0e8dc, noseColor: 0x8c5a58,
        legColor: 0xb28c62, sockColor: 0xb08a60, paw: true,
        eyeIris: 0xd9a43a, eyeBrow: 0x8d6b47,
        cheekPatch: 0xece2d2, whiskers: true, ruff: true, ruffColor: 0xe8dcc8,
        tail: { len: 5.2, r: 0.36, type: 'puma', droop: -0.4, curl: 0.3, tipColor: 0x3a2c22 },
        tailColor: 0xb08a60, tailSway: 0.3, gaitAmp: 0.40, stanceWidth: 1.04,
    },
    huemul: {
        seed: 29, bodyLen: 6.4, bodyR: 1.28, bodyH: 0.98, legLen: 3.7, legR: 0.24,
        neckLen: 1.65, neckR: 0.52, neckAngle: 0.62, headR: 0.62, headDown: 0.08,
        snoutLen: 0.62, snoutW: 0.56, earLen: 1.25, earW: 0.40, earTilt: 0.52,
        earInner: 0xd8a88e, earOuter: 0x7a5032, earBack: -0.04,
        bodyColor: 0x8a5d39, topColor: 0x7b5132, bellyColor: 0xd9b88e,
        faceColor: 0xa67e57, muzzleColor: 0xc9a985, noseColor: 0x2f2622,
        legColor: 0x855a37, sockColor: 0xc0a183, hoofColor: 0x2c221b,
        eyeIris: 0x5a3a1e, eyeBrow: 0x6f4a2d,
        rumpColor: 0xe8d2ae, stripeColor: 0x5e3d25,
        antlers: 2.3, antlerType: 'huemul', antlerColor: 0x8a7458,
        tail: { len: 0.85, r: 0.26, type: 'deer', droop: -0.5, curl: 0.15, tipColor: 0xe0c9a6 },
        tailColor: 0xd9b88e, gaitAmp: 0.46,
    },
    pudu: {
        seed: 31, bodyLen: 5.0, bodyR: 1.05, bodyH: 1.0, legLen: 2.1, legR: 0.21,
        neckLen: 1.0, neckR: 0.44, neckAngle: 0.42, headR: 0.56, headDown: 0.10,
        snoutLen: 0.42, snoutW: 0.46, earLen: 0.95, earW: 0.36, earTilt: 0.48,
        earInner: 0xc99880, earOuter: 0x6f4a30, earBack: -0.02,
        bodyColor: 0x7f5535, topColor: 0x714a2e, bellyColor: 0xc9a377,
        faceColor: 0x8f6543, muzzleColor: 0xa8825f, noseColor: 0x2b2320,
        legColor: 0x7a5234, sockColor: 0x9c7755, hoofColor: 0x2a211b,
        eyeIris: 0x4e321a, eyeBrow: 0x60412a,
        rumpColor: 0xdcc09c, stripeColor: 0x54361f,
        antlers: 0.65, antlerType: 'pudu', antlerColor: 0x6f5c46,
        tail: { len: 0.55, r: 0.20, type: 'deer', droop: -0.35, curl: 0.1, tipColor: 0xd6b894 },
        tailColor: 0xb99067, gaitAmp: 0.5,
    },
    zorro: {
        seed: 37, bodyLen: 6.6, bodyR: 0.98, bodyH: 0.92, legLen: 2.9, legR: 0.19,
        neckLen: 1.5, neckR: 0.40, neckAngle: 0.78, headR: 0.48, headDown: 0.04,
        snoutLen: 0.78, snoutW: 0.34, earLen: 0.95, earW: 0.42, foxEar: true,
        earInner: 0x4a3327, earOuter: 0x8a4f2c,
        bodyColor: 0xa96135, topColor: 0x96522c, bellyColor: 0xf0dfc9,
        faceColor: 0xf0dfc9, muzzleColor: 0xf4e7d5, noseColor: 0x1f1a19,
        legColor: 0x8a5634, sockColor: 0x3b2c24,
        eyeIris: 0xc98a2b, eyeBrow: 0x8a4c2a,
        cheekPatch: 0xf0dfc9, whiskers: true,
        tail: { len: 4.6, r: 0.40, type: 'fox', droop: -0.32, curl: 0.24, tipColor: 0x1b1818 },
        tailColor: 0xa96135, tailSway: 0.26, gaitAmp: 0.52,
    },
    'zorro-gris': {
        seed: 41, bodyLen: 6.6, bodyR: 0.98, bodyH: 0.92, legLen: 2.9, legR: 0.19,
        neckLen: 1.5, neckR: 0.40, neckAngle: 0.78, headR: 0.48, headDown: 0.04,
        snoutLen: 0.78, snoutW: 0.34, earLen: 0.95, earW: 0.42, foxEar: true,
        earInner: 0x4a3a30, earOuter: 0xb0764a,
        bodyColor: 0x8c8e8c, topColor: 0x6f7478, bellyColor: 0xf2eadc,
        faceColor: 0xf2eadc, muzzleColor: 0xf4eee2, noseColor: 0x1f1b1a,
        legColor: 0xb0764a, sockColor: 0x4a3a30,
        eyeIris: 0xb47a2a, eyeBrow: 0x7c8084,
        cheekPatch: 0xf2eadc, whiskers: true,
        tail: { len: 4.6, r: 0.40, type: 'fox', droop: -0.32, curl: 0.24, tipColor: 0x1c1a1a },
        tailColor: 0x85888a, tailSway: 0.26, gaitAmp: 0.52,
    },
    'zorro-darwin': {
        // Zorro de Darwin (Lycalopex fulvipes): cánido pequeño, pelaje pardo
        // oscuro casi uniforme y cola tupida con punta negra.
        seed: 43, bodyLen: 6.2, bodyR: 0.94, bodyH: 0.92, legLen: 2.5, legR: 0.18,
        neckLen: 1.35, neckR: 0.38, neckAngle: 0.72, headR: 0.47, headDown: 0.05,
        snoutLen: 0.70, snoutW: 0.33, earLen: 0.88, earW: 0.40, foxEar: true,
        earInner: 0x3a2c22, earOuter: 0x2c231d,
        bodyColor: 0x5b4a3b, topColor: 0x3f342b, bellyColor: 0xbfa98c,
        faceColor: 0xa58c6f, muzzleColor: 0xb39a7d, noseColor: 0x1c1817,
        legColor: 0x4c3d31, sockColor: 0x2c231d,
        eyeIris: 0xb8862b, eyeBrow: 0x3c3129,
        cheekPatch: 0xa58c6f, whiskers: true,
        tail: { len: 4.3, r: 0.37, type: 'fox', droop: -0.30, curl: 0.22, tipColor: 0x151312 },
        tailColor: 0x4a3c31, tailSway: 0.28, gaitAmp: 0.54,
    },
    guina: {
        // Güiña (Leopardus guigna): felino pequeño, cabeza redondeada,
        // patas cortas, cola anillada y pelaje pardo con vientre claro.
        seed: 47, bodyLen: 5.6, bodyR: 1.02, bodyH: 0.95, legLen: 2.4, legR: 0.21,
        neckLen: 1.15, neckR: 0.50, neckAngle: 0.50, headR: 0.60, headDown: 0.06,
        snoutLen: 0.42, snoutW: 0.50, roundEar: true, earLen: 0.38, earW: 0.36,
        earInner: 0xc9a892, earOuter: 0x6a5138,
        bodyColor: 0x8a6a45, topColor: 0x6f5335, bellyColor: 0xd8c3a2,
        faceColor: 0x9c7d57, muzzleColor: 0xd2bd9c, noseColor: 0x5a3f3c,
        legColor: 0x7d5e3d, sockColor: 0x6b4f34, paw: true, hoofColor: 0x2a221c,
        eyeIris: 0xc99a3a, eyeBrow: 0x5f4730,
        cheekPatch: 0xd8c7ab, whiskers: true, ruff: true, ruffColor: 0xd8c3a2,
        tail: { len: 3.2, r: 0.30, type: 'puma', droop: -0.42, curl: 0.32, tipColor: 0x2e241d },
        tailColor: 0x70553a, tailSway: 0.34, gaitAmp: 0.44, stanceWidth: 1.02,
    },
    'gato-colocolo': {
        // Gato colocolo (Leopardus colocolo): felino mediano de pelaje largo,
        // gris-pardo, cabeza ancha, orejas redondeadas y cola gruesa.
        seed: 53, bodyLen: 6.4, bodyR: 1.18, bodyH: 0.98, legLen: 2.9, legR: 0.24,
        neckLen: 1.35, neckR: 0.58, neckAngle: 0.50, headR: 0.64, headDown: 0.06,
        snoutLen: 0.46, snoutW: 0.56, roundEar: true, earLen: 0.42, earW: 0.40,
        earInner: 0xd2b6a0, earOuter: 0x7c6a4c,
        bodyColor: 0x9a8663, topColor: 0x7c6a4c, bellyColor: 0xe0d2b8,
        faceColor: 0xb09a76, muzzleColor: 0xe4d8c2, noseColor: 0x5c4540,
        legColor: 0x8b7858, sockColor: 0x6f5e45, paw: true, hoofColor: 0x2a221c,
        eyeIris: 0xd0a03c, eyeBrow: 0x6e5d44,
        cheekPatch: 0xe0d2b8, whiskers: true, ruff: true, ruffColor: 0xdccfb6,
        stripeColor: 0x5a4a34,
        tail: { len: 3.8, r: 0.34, type: 'puma', droop: -0.40, curl: 0.30, tipColor: 0x3a3026 },
        tailColor: 0x8a7757, tailSway: 0.28, gaitAmp: 0.42, stanceWidth: 1.04,
    },
    quique: {
        // Quique (Galictis cuja): mustélido alargado, patas cortas, dorso
        // gris salpicado, mejillas claras y vientre/patas oscuros.
        seed: 59, bodyLen: 7.4, bodyR: 0.95, bodyH: 0.88, legLen: 1.9, legR: 0.19,
        neckLen: 1.5, neckR: 0.44, neckAngle: 0.40, headR: 0.46, headDown: 0.10,
        snoutLen: 0.46, snoutW: 0.42, roundEar: true, earLen: 0.28, earW: 0.28,
        earInner: 0x6a6054, earOuter: 0x2c2622,
        bodyColor: 0x8d8478, topColor: 0x6f6558, bellyColor: 0x2a2521,
        faceColor: 0x4a423a, muzzleColor: 0x2e2925, noseColor: 0x151312,
        legColor: 0x231f1c, sockColor: 0x1e1b19, paw: true,
        eyeIris: 0x5a3a1e, eyeBrow: 0x6f665b,
        whiskers: true,
        tail: { len: 3.6, r: 0.26, type: 'puma', droop: -0.45, curl: 0.05, tipColor: 0x1e1b19 },
        tailColor: 0x3a342e, tailSway: 0.30, gaitAmp: 0.55, stanceWidth: 0.92,
    },
    coipo: {
        // Coipo (Myocastor coypus): roedor semiacuático robusto, hocico
        // romo, orejas pequeñas y redondas, cola larga y cilíndrica.
        seed: 61, bodyLen: 7.0, bodyR: 1.42, bodyH: 1.0, legLen: 1.8, legR: 0.24,
        neckLen: 1.1, neckR: 0.56, neckAngle: 0.36, headR: 0.62, headDown: 0.12,
        snoutLen: 0.72, snoutW: 0.62, roundEar: true, earLen: 0.25, earW: 0.25,
        earInner: 0x8a6e52, earOuter: 0x64482f,
        bodyColor: 0x7a5a3c, topColor: 0x64482f, bellyColor: 0x9c7d5c,
        faceColor: 0x8a6a48, muzzleColor: 0x6d5239, noseColor: 0x2c2320,
        legColor: 0x5f4630, sockColor: 0x4a3726, hoofColor: 0x3a2a1c,
        eyeIris: 0x3a2a1c, eyeBrow: 0x5c442e,
        whiskers: true,
        tail: { len: 4.2, r: 0.30, type: 'puma', droop: -0.15, curl: 0.05, tipColor: 0x4a3726 },
        tailColor: 0x5c4530, tailSway: 0.22, gaitAmp: 0.42, stanceWidth: 1.0,
    },
    huillin: {
        // Huillín (Lontra provocax): nutria de río esbelta, cuello alargado,
        // cabeza aplanada, orejas muy pequeñas, cola gruesa y pelaje pardo
        // oscuro con garganta más clara.
        seed: 67, bodyLen: 7.8, bodyR: 1.05, bodyH: 0.9, legLen: 1.7, legR: 0.22,
        neckLen: 1.7, neckR: 0.52, neckAngle: 0.26, headR: 0.50, headDown: 0.14,
        snoutLen: 0.46, snoutW: 0.46, roundEar: true, earLen: 0.22, earW: 0.22,
        earInner: 0x7a6450, earOuter: 0x3a2c22,
        bodyColor: 0x4a382b, topColor: 0x3a2c22, bellyColor: 0x8a725a,
        faceColor: 0x5a4535, muzzleColor: 0x8a725a, noseColor: 0x1a1514,
        legColor: 0x3f3026, sockColor: 0x352820, paw: true, hoofColor: 0x2a221c,
        eyeIris: 0x3a2618, eyeBrow: 0x3c2e24,
        cheekPatch: 0x8a725a, whiskers: true,
        tail: { len: 4.8, r: 0.36, type: 'puma', droop: -0.08, curl: 0.02, tipColor: 0x2e231c },
        tailColor: 0x40322a, tailSway: 0.24, gaitAmp: 0.50, stanceWidth: 0.96,
    },
};

export function createAnimal(kind) {
    if (kind === 'condor') return createCondor();
    if (kind === 'pinguino' || kind === 'pinguino-humboldt') return createPenguin('humboldt');
    if (kind === 'pinguino-rey') return createPenguin('king');
    if (kind === 'pinguino-magallanes') return createPenguin('magellanic');
    if (kind === 'flamenco') return createFlamenco(false);
    if (kind === 'flamenco-andino') return createFlamenco(true);
    if (SPECIES[kind]) return createQuadruped(SPECIES[kind]);
    return createQuadruped({
        seed: 5, bodyLen: 7.0, bodyR: 1.3, bodyH: 0.98, legLen: 3.4, legR: 0.26,
        neckLen: 1.8, neckR: 0.5, neckAngle: 0.5,
        headR: 0.6, snoutLen: 0.45, earLen: 0.85,
        bodyColor: 0xa87a4f, bellyColor: 0xe8d5b8,
    });
}
