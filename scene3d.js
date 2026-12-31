// ============================================================
// ESCENA 3D: camara, mar, clima, fauna y gestos
// El terreno se construye en terrain.js y los animales en animals3d.js.
// Se comunica con script.js solo mediante window.Chile3D y callbacks.
// ============================================================

import * as THREE from 'three';
import { buildTerrain } from './terrain.js?v=1798720549';
import { createAnimal, preloadAnimal } from './animals3d.js?v=1798720549';

const MAX_ANIMALS = 3;
const CAM_EL = 0.76;                          // inclinacion base
const EL_MIN = 0.48, EL_MAX = 1.25;
const AZ_LIMIT = 0.92;                        // nunca da vuelta el mapa
const FOV = 35;

const { clamp, lerp } = THREE.MathUtils;
const coarse = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Clima y color del mar por region (mismo orden que R en data.js)
const WEATHER_BY_REGION = [
    'sand', 'sand', 'sand', 'sand', 'sand', 'leaves', 'leaves', 'leaves', 'leaves', 'leaves',
    'rain', 'rain', 'rain', 'rain', 'snow', 'snow',
];
const WEATHER = {
    sand: { n: 110, size: 3.6, vel: [0.16, 0.01, 0.03], sway: 0.012, colors: ['#ffdf9f', '#eab974'], opacity: 0.5 },
    leaves: { n: 70, size: 5.5, vel: [0.05, -0.05, 0.02], sway: 0.03, colors: ['#f5a73b', '#e9652b', '#b9c25a'], opacity: 0.95 },
    rain: { n: 240, vel: [0.05, -1.1, 0], streak: 0.055, colors: ['#d6eef2'], opacity: 0.42 },
    snow: { n: 200, size: 4.2, vel: [0.03, -0.10, 0.01], sway: 0.025, colors: ['#ffffff'], opacity: 0.95 },
};
const SEA = [ // region, profundo, costa
    [0, '#0f5058', '#4fb7ac'], [6, '#0f4957', '#45a5ab'], [11, '#114350', '#4c9ea8'], [15, '#1b4a5c', '#8cc7d2'],
];

const S = {
    ready: false, paused: false, index: -1, regions: [], terrain: null, objs: [], cb: {},
    cam: { target: new THREE.Vector3(), dist: 900, az: 0, el: CAM_EL, zoom: 1 },
    goal: { target: new THREE.Vector3(), dist: 900, az: 0, el: CAM_EL, zoom: 1 },
    fauna: null, faunaCache: new Map(), weather: {}, moving: 0,
};

// ============================================================
// INICIO
// ============================================================
async function setup({ canvas, regions, start = 0, callbacks = {} }) {
    S.canvas = canvas; S.box = canvas.parentElement; S.regions = regions; S.cb = callbacks;

    const res = await fetch('chile.svg');
    if (!res.ok) throw new Error('No se pudo cargar chile.svg');
    S.terrain = buildTerrain(await res.text(), regions);

    S.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    S.dpr = Math.min(devicePixelRatio || 1, coarse ? 1.75 : 2);
    S.renderer.setPixelRatio(S.dpr);
    S.scene = new THREE.Scene();
    S.camera = new THREE.PerspectiveCamera(FOV, 1, 4, 4000);

    // solo iluminan a los animales: el terreno trae su luz horneada
    S.scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8c78, 2.2));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.0);
    sun.position.set(-6, 9, 6);
    S.scene.add(sun);

    addMap();
    addSea();
    for (const k in WEATHER) S.weather[k] = makeWeather(WEATHER[k]);

    // vista inicial: Chile completo
    const b = S.terrain.bounds;
    S.goal.target.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    resize();
    S.goal.dist = fitDistance(b.maxX - b.minX, b.maxZ - b.minZ, 1.04);
    S.cam.target.copy(S.goal.target);
    S.cam.dist = S.goal.dist;

    // Compila todos los shaders (mapa, mar, clima y primer animal) sin
    // bloquear la pagina; evita tirones la primera vez que aparece cada uno.
    const first = buildFauna(start);
    S.faunaCache.set(start, first);
    S.renderer.debug.checkShaderErrors = location.hostname === 'localhost';
    await S.renderer.compileAsync(S.scene, S.camera);
    first.group.visible = false;

    setupGestures();
    new ResizeObserver(resize).observe(S.box);
    S.ready = true;
    S.clock = new THREE.Clock();
    S.renderer.setAnimationLoop(tick);
    S.box.classList.add('ready');
    callbacks.onReady?.({ minimap: S.terrain.minimap, bounds: b });
}

function addMap() {
    const n = new THREE.Shape(S.terrain.neighbor.map(p => new THREE.Vector2(p[0], -p[1])));
    const g = new THREE.ShapeGeometry(n).rotateX(-Math.PI / 2);
    S.land = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#6d8468' }));
    S.land.position.y = 0.3;
    S.scene.add(S.land);

    S.terrain.regions.forEach((r, i) => {
        const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
        const mesh = new THREE.Mesh(r.geo, mat);
        const line = new THREE.LineSegments(r.lineGeo, new THREE.LineBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0.25 }));
        mesh.add(line);
        S.scene.add(mesh);
        S.objs[i] = { mesh, mat, line, glow: 0.5 };
    });
}

function seaColor(idx, which) {
    let i = 0;
    while (i < SEA.length - 2 && idx > SEA[i + 1][0]) i++;
    const a = SEA[i], b = SEA[i + 1];
    return new THREE.Color(a[which]).lerp(new THREE.Color(b[which]), clamp((idx - a[0]) / (b[0] - a[0]), 0, 1));
}

function addSea() {
    const c = S.terrain.coast;
    S.sea = {
        t: { value: 0 }, coast: { value: c.tex }, area: { value: new THREE.Vector4(c.x0, c.z0, c.sx, c.sz) },
        deep: { value: seaColor(0, 1) }, shallow: { value: seaColor(0, 2) },
    };
    const mat = new THREE.ShaderMaterial({
        uniforms: S.sea,
        vertexShader: `varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position,1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
            uniform float t; uniform sampler2D coast; uniform vec4 area; uniform vec3 deep, shallow; varying vec2 p;
            void main(){
                vec2 uv = (p - area.xy) / area.zw;
                float c = texture2D(coast, clamp(uv, 0., 1.)).r;
                vec2 e = smoothstep(vec2(0.), vec2(.06), uv) * smoothstep(vec2(0.), vec2(.06), 1. - uv);
                c *= e.x * e.y;
                float wob = sin(p.x * .55 + t * .5) * sin(p.y * .47 - t * .4);
                vec3 col = mix(deep, shallow, smoothstep(.0, .62, c) * .85);
                float d = c + wob * .025;                       // lineas de espuma que laten
                float w1 = .42 + sin(t * .7) * .025, w2 = .25 + sin(t * .7 - 1.2) * .025;
                col += (1. - smoothstep(.0, .022, abs(d - w1))) * .16;
                col += (1. - smoothstep(.0, .014, abs(d - w2))) * .08;
                gl_FragColor = vec4(col, 1.);
                #include <colorspace_fragment>
            }`,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), mat);
    sea.position.y = -1.0;
    S.scene.add(sea);
}

// ============================================================
// CLIMA: particulas animadas en la GPU
// ============================================================
function makeWeather(cfg) {
    const rain = !!cfg.streak, per = rain ? 2 : 1, n = cfg.n * per;
    const base = new Float32Array(n * 3), extra = new Float32Array(n * 2), color = new Float32Array(n * 3);
    for (let i = 0; i < cfg.n; i++) {
        const b = [Math.random(), Math.random(), Math.random()], ph = Math.random(), c = new THREE.Color(cfg.colors[i % cfg.colors.length]);
        for (let k = 0; k < per; k++) {
            const j = i * per + k;
            base.set(b, j * 3); extra.set([ph, k], j * 2); color.set([c.r, c.g, c.b], j * 3);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(base, 3));
    g.setAttribute('extra', new THREE.BufferAttribute(extra, 2));
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const u = {
        t: { value: 0 }, center: { value: new THREE.Vector3() }, span: { value: 100 }, alpha: { value: 0 },
        vel: { value: new THREE.Vector3(...cfg.vel) }, sway: { value: cfg.sway || 0 }, size: { value: cfg.size || 1 }, streak: { value: cfg.streak || 0 },
    };
    const mat = new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false,
        vertexShader: `
            uniform float t, span, sway, size, streak; uniform vec3 center, vel; attribute vec2 extra; attribute vec3 color;
            varying vec3 vC; varying float vR;
            void main(){
                float s = .7 + extra.x * .6;
                vec3 q = fract(position + vel * t * s);
                q.x += sin(t * 1.3 + extra.x * 40.) * sway; q.z += cos(t * 1.1 + extra.x * 30.) * sway;
                q.y += extra.y * streak; q.x -= extra.y * streak * .05;
                vec3 w = center + (q - vec3(.5, .02, .5)) * span * vec3(1., .5, 1.);
                vC = color; vR = t * 2. + extra.x * 6.3;
                gl_PointSize = size * s;
                gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
            }`,
        fragmentShader: `
            uniform float alpha; varying vec3 vC; varying float vR;
            void main(){
                float a = alpha;
                ${rain ? '' : `vec2 q = gl_PointCoord - .5;
                ${cfg.size > 5 ? 'q = mat2(cos(vR), -sin(vR), sin(vR), cos(vR)) * q; q.y *= 2.2;' : ''}
                a *= 1. - smoothstep(.3, .5, length(q));`}
                gl_FragColor = vec4(vC, a);
                #include <colorspace_fragment>
            }`,
    });
    const obj = rain ? new THREE.LineSegments(g, mat) : new THREE.Points(g, mat);
    obj.frustumCulled = false;
    obj.visible = false;
    obj.renderOrder = 10;
    S.scene.add(obj);
    return { obj, u, cfg };
}

function updateWeather(dt, t) {
    const now = calm.matches ? null : WEATHER_BY_REGION[S.index];
    for (const k in S.weather) {
        const w = S.weather[k], a = w.u.alpha;
        a.value = clamp(a.value + (k === now ? dt : -dt * 2.5) * w.cfg.opacity, 0, w.cfg.opacity);
        w.obj.visible = a.value > 0;
        if (!w.obj.visible) continue;
        w.u.t.value = t;
        if (k === now) {
            w.u.center.value.copy(S.cam.target);
            w.u.span.value = S.goal.dist * 0.95;
        }
        w.u.size.value = (w.cfg.size || 1) * S.dpr;
    }
}

// ============================================================
// FAUNA
// ============================================================
let blobTex = null;
function makeShadow(radius) {
    if (!blobTex) {
        const c = document.createElement('canvas');
        c.width = c.height = 64;
        const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(10,25,30,.62)'); g.addColorStop(0.5, 'rgba(10,25,30,.36)'); g.addColorStop(1, 'rgba(10,25,30,0)');
        x.fillStyle = g; x.fillRect(0, 0, 64, 64);
        blobTex = new THREE.CanvasTexture(c);
        blobTex.colorSpace = THREE.SRGBColorSpace;
    }
    // malla que se "derrama" sobre el relieve (ver drape)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2, 7, 7).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.frustumCulled = false;
    return m;
}
function drape(m, x, z) {
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, S.terrain.heightAt(p.getX(i) + x, p.getZ(i) + z) + 0.12);
    p.needsUpdate = true;
    m.position.set(x, 0, z);
}
const footing = (x, z, r) => { // apoyo: algo mas alto que el promedio, evita patas enterradas
    const h = S.terrain.heightAt;
    const a = h(x, z), b = h(x + r, z), c = h(x - r, z), d = h(x, z + r), e = h(x, z - r);
    return Math.max(a, (a + b + c + d + e) / 5) * 0.6 + Math.max(a, b, c, d, e) * 0.4;
};

/** Punto al azar dentro de la region, lejos de "avoid" y del borde. */
function groundPoint(r, avoid, gap, edge) {
    let best = null, score = -Infinity;
    for (let i = 0; i < 60; i++) {
        const x = lerp(r.box.min.x, r.box.max.x, 0.06 + Math.random() * 0.88);
        const z = lerp(r.box.min.z, r.box.max.z, 0.06 + Math.random() * 0.88);
        if (!r.contains(x, z)) continue;
        let s = 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (r.contains(x + dx * edge, z + dz * edge)) s += 1;
        for (const q of avoid) s -= Math.max(0, gap - Math.hypot(x - q.x, z - q.z)) / gap * 6;
        s -= S.terrain.heightAt(x, z) * 0.35;           // prefiere valles a cumbres
        s -= Math.hypot(x - r.center.x, z - r.center.z) / (r.box.max.z - r.box.min.z) * 2;
        if (s > score) { score = s; best = new THREE.Vector3(x, 0, z); }
        if (s > 3.2) break;
    }
    return best || r.center.clone();
}

function buildFauna(idx) {
    const r = S.terrain.regions[idx], { kind } = S.regions[idx].modelo;
    const group = new THREE.Group(), list = [];
    const size = regionDistance(idx) * 0.082;           // mismo tamano en pantalla en toda region
    const count = clamp(Math.round(r.area / (size * size * 1.6)), 2, MAX_ANIMALS);
    for (let i = 0; i < count; i++) {
        const o = createAnimal(kind);
        const scale = (o.flying ? size * 0.15 : size * Math.pow(o.height / 6, 0.45) / o.height) * [1, 0.86, 0.74][i];
        const tall = o.height * scale;
        const a = {
            o, scale, tall, spawn: -i * 0.18, phase: i * 7.3 + Math.random() * 5, angle: (Math.random() - 0.5) * 1.6,
            pos: groundPoint(r, list.map(q => q.pos), size * 1.25, size * 0.3), target: new THREE.Vector3(),
            state: 'idle', wait: 1 + Math.random() * 3, act: 0, actT: 0, speed: size * (o.flying ? 0.7 : 0.22),
        };
        a.y = footing(a.pos.x, a.pos.z, tall * 0.15);
        if (o.flying) Object.assign(a, { rad: size * (1.0 + i * 0.7), alt: size * (0.55 + i * 0.22), ang: i * 2.2, dir: i % 2 ? -1 : 1 });
        a.shadow = makeShadow(tall * (o.flying ? 1.1 : 0.55));
        group.add(o.group, a.shadow);
        list.push(a);
    }
    S.scene.add(group);
    return { group, list, r };
}

function updateFauna(dt, t) {
    const f = S.fauna;
    if (!f) return;
    for (const a of f.list) {
        a.spawn = Math.min(1, a.spawn + dt * 2.2);
        const s = clamp(a.spawn, 0, 1), pop = s >= 1 ? 1 : 1 - Math.pow(1 - s, 3) * Math.cos(s * 5);
        const g = a.o.group;
        g.scale.setScalar(Math.max(0.001, a.scale * pop));
        a.shadow.material.opacity = s;

        if (a.o.flying) {
            a.ang += a.dir * a.speed / a.rad * dt;
            const x = f.r.center.x + Math.cos(a.ang) * a.rad, z = f.r.center.z + Math.sin(a.ang) * a.rad;
            a.pos.set(x, 0, z);
            g.position.set(x, 3 + a.alt + Math.sin(t * 0.7 + a.phase) * a.tall * 0.4, z);
            g.rotation.set(0, Math.atan2(-Math.sin(a.ang) * a.dir, Math.cos(a.ang) * a.dir), a.dir * 0.24, 'YXZ');
            a.o.animate(t + a.phase, true);
            drape(a.shadow, x, z);
            continue;
        }

        // estados: descanso (con accion opcional) <-> caminata
        a.wait -= dt;
        if (a.state === 'walk') {
            const dx = a.target.x - a.pos.x, dz = a.target.z - a.pos.z, d = Math.hypot(dx, dz);
            const turn = Math.atan2(dx, dz) - a.angle, diff = Math.atan2(Math.sin(turn), Math.cos(turn));
            a.angle += diff * Math.min(1, dt * 3);
            const st = a.speed * dt * Math.max(0.15, Math.cos(diff));
            const nx = a.pos.x + Math.sin(a.angle) * st, nz = a.pos.z + Math.cos(a.angle) * st;
            if (d < a.tall * 0.15 || a.wait < 0 || !f.r.contains(nx, nz)) {
                a.state = 'idle'; a.wait = 3 + Math.random() * 5; a.actT = Math.random() < 0.7 ? 2.8 : 0;
            } else { a.pos.x = nx; a.pos.z = nz; }
        } else if (a.wait < 0) {
            a.state = 'walk'; a.wait = 9; a.actT = 0;
            a.target.copy(groundPoint(f.r, f.list.filter(q => q !== a).map(q => q.pos), a.tall * 1.4, a.tall * 0.3));
        } else a.actT -= dt;
        a.act = clamp(a.act + (a.state === 'idle' && a.actT > 0 ? dt : -dt) * 1.6, 0, 1);

        a.y += (footing(a.pos.x, a.pos.z, a.tall * 0.15) - a.y) * Math.min(1, dt * 6);
        g.position.set(a.pos.x, a.y, a.pos.z);
        g.rotation.y = a.angle;
        a.o.animate(t + a.phase, a.state === 'walk', 1, a.act);
        drape(a.shadow, a.pos.x, a.pos.z);
    }
}

function showFauna(idx) {
    if (S.fauna) S.fauna.group.visible = false;
    if (!S.faunaCache.has(idx)) S.faunaCache.set(idx, buildFauna(idx));
    S.fauna = S.faunaCache.get(idx);
    S.fauna.group.visible = true;
    S.fauna.list.forEach((a, i) => { a.spawn = -i * 0.18; });
}

// ============================================================
// REGION ACTIVA Y ENCUADRE
// ============================================================
function fitDistance(w, d, margin = 1.3) {
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), asp = S.camera.aspect;
    return Math.max(w * margin / (2 * tan * asp), d * Math.sin(CAM_EL) * margin / (2 * tan));
}
function regionDistance(idx) {
    const b = S.terrain.regions[idx].box;
    return clamp(fitDistance(b.max.x - b.min.x, b.max.z - b.min.z), 70, 420);
}

let pending = 0;
function setActiveRegion(idx) {
    if (!S.ready || idx === S.index || !S.terrain.regions[idx]) return;
    S.index = idx;
    const r = S.terrain.regions[idx];
    S.goal.dist = regionDistance(idx);
    // en vertical se corre un poco a la derecha para despejar el minimapa
    const shift = S.camera.aspect < 1 ? 0.035 : 0;
    S.goal.target.set(r.center.x - S.goal.dist * shift, 1, r.center.z - S.goal.dist * 0.02);
    S.goal.az = 0; S.goal.el = CAM_EL; S.goal.zoom = 1;
    S.seaGoal = { deep: seaColor(idx, 1), shallow: seaColor(idx, 2) };
    S.moving = 1.5;

    // La figura aparece cuando la camara ya va llegando: si se recorren
    // regiones rapido no se construyen modelos que nadie alcanza a ver.
    if (S.fauna) S.fauna.group.visible = false;
    S.fauna = null;
    clearTimeout(pending);
    pending = setTimeout(() => {
        showFauna(idx);
        const next = S.regions[idx + 1];
        if (next) (window.requestIdleCallback ?? (f => setTimeout(f, 600)))(() => preloadAnimal(next.modelo.kind));
    }, 320);
}

// ============================================================
// GESTOS: arrastrar gira, deslizar vertical cambia de region,
// pellizcar acerca, tocar elige animal o region
// ============================================================
function setupGestures() {
    const el = S.canvas, pts = new Map();
    let mode = null, sx = 0, sy = 0, lx = 0, ly = 0, pinch = 0, zoom0 = 1, tapped = false;

    el.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        el.setPointerCapture(e.pointerId);
        if (pts.size === 2) {
            const [a, b] = [...pts.values()];
            pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = S.goal.zoom; mode = 'pinch';
        } else if (pts.size === 1) {
            mode = 'tap'; sx = lx = e.clientX; sy = ly = e.clientY;
        }
    });
    el.addEventListener('pointermove', e => {
        if (!pts.has(e.pointerId)) {
            if (e.pointerType === 'mouse') hover(e);
            return;
        }
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        S.moving = 0.6;
        if (mode === 'pinch' && pts.size === 2) {
            const [a, b] = [...pts.values()];
            S.goal.zoom = clamp(zoom0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch, 0.55, 2.2);
            return;
        }
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (mode === 'tap' && Math.hypot(dx, dy) > 9) {
            mode = e.pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy) ? 'orbit' : 'swipe';
            S.cb.onHover?.(-1);
        }
        if (mode === 'swipe' && Math.abs(dy) > 34) { mode = 'done'; S.cb.onNav?.(dy < 0 ? 1 : -1); }
        if (mode === 'orbit') {
            S.goal.az = clamp(S.goal.az - (e.clientX - lx) * 0.007, -AZ_LIMIT, AZ_LIMIT);
            S.goal.el = clamp(S.goal.el + (e.clientY - ly) * 0.005, EL_MIN, EL_MAX);
        }
        lx = e.clientX; ly = e.clientY;
    });
    const up = e => {
        if (!pts.delete(e.pointerId)) return;
        tapped = mode === 'tap' && e.type === 'pointerup';
        mode = pts.size ? 'done' : null;
    };
    // Se actua en "click", no en pointerup: si el dialogo se abriera antes,
    // el click posterior caeria sobre su fondo y lo cerraria.
    el.addEventListener('click', e => { if (tapped) tap(e); tapped = false; });
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => S.cb.onHover?.(-1));
}

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.4);
function regionAt(e) {
    const b = S.canvas.getBoundingClientRect();
    ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(ndc, S.camera);
    if (!ray.ray.intersectPlane(ground, hit)) return -1;
    return S.terrain.regions.findIndex(r => r.box.min.x <= hit.x && r.box.max.x >= hit.x && r.contains(hit.x, hit.z));
}
function animalAt(e) {
    const b = S.canvas.getBoundingClientRect();
    return !!S.fauna?.list.some(a => {
        hit.copy(a.o.group.position); hit.y += a.tall * 0.5;
        hit.project(S.camera);
        const px = b.height / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * S.cam.dist) * S.cam.zoom * a.tall;
        return Math.hypot((hit.x + 1) / 2 * b.width + b.left - e.clientX, (1 - hit.y) / 2 * b.height + b.top - e.clientY) < Math.max(24, px * 0.65);
    });
}
function tap(e) {
    if (animalAt(e)) return S.cb.onAnimal?.();
    const i = regionAt(e);
    if (i >= 0) S.cb.onSelect?.(i);
}
function hover(e) {
    const animal = animalAt(e), i = animal ? -1 : regionAt(e);
    S.canvas.style.cursor = animal || (i >= 0 && i !== S.index) ? 'pointer' : 'grab';
    S.cb.onHover?.(i === S.index ? -1 : i, e.clientX, e.clientY);
}

// ============================================================
// BUCLE
// ============================================================
function resize() {
    const w = S.box.clientWidth, h = S.box.clientHeight;
    if (!w || !h) return;
    S.renderer.setSize(w, h, false);
    S.camera.aspect = w / h;
    S.camera.updateProjectionMatrix();
    if (S.index >= 0) S.goal.dist = regionDistance(S.index);
    S.moving = 1;
}

// Si el equipo no sostiene el ritmo, baja la resolucion por pasos
let slow = 0, seen = 0;
function adaptQuality(dt) {
    if (++seen < 30) return;                    // ignora el arranque
    slow = slow * 0.95 + (dt > 0.030 ? 1 : 0) * 0.05;
    if (slow > 0.6 && S.dpr > 1) {
        S.dpr = Math.max(1, S.dpr - 0.25);
        S.renderer.setPixelRatio(S.dpr);
        slow = 0; seen = 0;
    }
}

const dir = new THREE.Vector3();
let lastFrame = 0, skipped = false;
function tick(now) {
    if (S.paused) { S.clock.getDelta(); return; }
    // en tactiles, con la camara quieta, 30 fps bastan y cuidan la bateria
    const idle = coarse && S.moving <= 0;
    if (idle && now - lastFrame < 30) { skipped = true; return; }
    lastFrame = now;
    const raw = S.clock.getDelta(), dt = Math.min(raw, 0.05), t = S.clock.elapsedTime;
    if (!idle && !skipped) adaptQuality(raw);
    skipped = false;
    S.moving -= dt;

    const { cam, goal } = S, k = calm.matches ? 1 : 1 - Math.exp(-dt * 3.4);
    cam.target.lerp(goal.target, k);
    cam.dist = lerp(cam.dist, goal.dist, k);
    for (const p of ['az', 'el', 'zoom']) cam[p] = lerp(cam[p], goal[p], calm.matches ? 1 : 1 - Math.exp(-dt * 7));
    dir.set(Math.sin(cam.az) * Math.cos(cam.el), Math.sin(cam.el), Math.cos(cam.az) * Math.cos(cam.el));
    S.camera.position.copy(cam.target).addScaledVector(dir, cam.dist / cam.zoom);
    S.camera.lookAt(cam.target);

    S.objs.forEach((o, i) => {
        const g = S.index < 0 ? 0.62 : i === S.index ? 1 : 0;
        o.glow = lerp(o.glow, g, 1 - Math.exp(-dt * 5));
        o.mat.color.setRGB(0.60 + o.glow * 0.46, 0.66 + o.glow * 0.39, 0.70 + o.glow * 0.34);
        o.line.material.opacity = 0.16 + o.glow * 0.7;
    });
    S.sea.t.value = calm.matches ? 0 : t;
    if (S.seaGoal) {
        S.sea.deep.value.lerp(S.seaGoal.deep, k);
        S.sea.shallow.value.lerp(S.seaGoal.shallow, k);
    }
    updateWeather(dt, t);
    updateFauna(dt, t);
    S.renderer.render(S.scene, S.camera);
}

// ============================================================
// API PUBLICA (la usa script.js)
// ============================================================
window.Chile3D = {
    setup: opts => setup(opts).catch(err => {
        console.error('Mapa 3D:', err);
        opts.callbacks?.onError?.(err);
    }),
    setActiveRegion,
    setPaused(v) { S.paused = v; },
    state: S,
};
window.dispatchEvent(new CustomEvent('chile3d:available'));
