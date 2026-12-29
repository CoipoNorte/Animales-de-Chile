// ============================================================
// MAPA 3D DE CHILE - Three.js
// - Chile modelado en 3D (SVG extruido con relieve andino)
// - Luces, sombras, oclusion de contacto y clima por region
// - Fauna 3D con esqueleto que deambula sobre la region activa
// ============================================================

import * as THREE from 'three';
import { SVGLoader } from './vendor/SVGLoader.js';
import { createAnimal } from './animals3d.js?v=__V__';

const CX = 306.26825;
const CZ = 354.361025;

// Fauna 3D por region: UNA especie por zona (mismo orden que R en data.js)
// Cada zona tiene su animal propio y se muestran como maximo 3 ejemplares.
const FAUNA_3D = [
    'vicuna',           // XV  Arica y Parinacota
    'guanaco',          // I   Tarapacá
    'flamenco-andino',  // II  Antofagasta
    'zorro-gris',       // III Atacama (Zorro Chilla)
    'pinguino',         // IV  Coquimbo (Pingüino de Humboldt)
    'gato-colocolo',    // V   Valparaíso
    'zorro',            // RM  Metropolitana (Zorro Culpeo)
    'puma',             // VI  O'Higgins
    'quique',           // VII Maule
    'huemul',           // XVI Ñuble
    'coipo',            // VIII Biobío
    'guina',            // IX  La Araucanía (Güiña)
    'zorro-darwin',     // XIV Los Ríos
    'pudu',             // X   Los Lagos
    'condor',           // XI  Aysén
    'pinguino-rey',     // XII Magallanes
];

// Cuantos ejemplares de la especie de la zona se ven a la vez (tope: 3)
const MAX_ANIMALS = 3;

// Ajuste por especie: escala base en el mapa y velocidad de caminata (unid./s)
const FAUNA_TWEAK = {
    vicuna: { scale: 1.5, speed: 4.8 },
    guanaco: { scale: 1.6, speed: 4.5 },
    'flamenco-andino': { scale: 1.45, speed: 2.1 },
    'zorro-gris': { scale: 1.5, speed: 4.2 },
    pinguino: { scale: 1.35, speed: 1.6 },
    'gato-colocolo': { scale: 1.4, speed: 3.6 },
    zorro: { scale: 1.6, speed: 4.4 },
    puma: { scale: 1.65, speed: 4.8 },
    quique: { scale: 1.35, speed: 4.0 },
    huemul: { scale: 1.5, speed: 3.9 },
    coipo: { scale: 1.35, speed: 2.6 },
    guina: { scale: 1.3, speed: 4.2 },
    'zorro-darwin': { scale: 1.45, speed: 3.8 },
    pudu: { scale: 1.45, speed: 3.4 },
    condor: { scale: 1.5, speed: 5.0 },
    'pinguino-rey': { scale: 1.45, speed: 1.7 },
};

const WEATHER_BY_REGION = [
    'sand', 'sand', 'sand', 'sand', 'sand',
    'leaves', 'leaves', 'leaves', 'leaves', 'leaves',
    'rain', 'rain', 'rain', 'rain', 'snow', 'snow',
];

const ALT_MAX = [26, 24, 24, 25, 22, 24, 26, 24, 21, 20, 18, 18, 16, 16, 15, 13];

const WEATHER = {
    sand: {
        kind: 'points', count: 850, size: 1.6, tint: 0xf0d29c, opacity: 0.8, height: 62,
        vel: { x: [14, 26], y: [-0.6, 1.6], z: [-2.5, 2.5] }, sway: 0.8, bob: 0.5
    },
    leaves: {
        kind: 'points', count: 300, size: 2.7, opacity: 0.95, height: 46,
        colors: [0x8fae4a, 0xc98b3a, 0xd8b24c, 0x6f9440, 0xb76a35],
        vel: { x: [4, 9], y: [-2.4, -6.2], z: [-2.4, 2.4] }, sway: 1.7, bob: 0.6
    },
    rain: {
        kind: 'lines', count: 720, opacity: 0.55, tint: 0xa9d7ff, height: 115,
        vel: { x: [4, 8], y: [-62, -92], z: [0, 0] }, streak: 5
    },
    snow: {
        kind: 'points', count: 750, size: 1.9, tint: 0xffffff, opacity: 0.95, height: 80,
        vel: { x: [0.6, 2.4], y: [-3.6, -8.5], z: [-1.5, 1.5] }, sway: 2.2, bob: 0.8
    },
};

const LIGHTS = {
    none: { sky: 0xb6d6ef, ground: 0x223742, dir: 0xfff4e2, hemi: 1.28, sun: 2.6 },
    sand: { sky: 0xffd8a1, ground: 0x3a2a1a, dir: 0xffd7a0, hemi: 1.3, sun: 2.8 },
    leaves: { sky: 0xd6e9f2, ground: 0x2a3a26, dir: 0xfff0d2, hemi: 1.32, sun: 2.65 },
    rain: { sky: 0xa9c3d6, ground: 0x1c2a33, dir: 0xd3e4f2, hemi: 1.18, sun: 2.1 },
    snow: { sky: 0xd9ebff, ground: 0x30424f, dir: 0xe8f2ff, hemi: 1.42, sun: 2.55 },
};

const BLOB_RADIUS = {
    vicuna: 4.4, guanaco: 4.6, puma: 3.4, huemul: 2.9, pudu: 2.1,
    zorro: 2.2, 'zorro-gris': 2.2, 'zorro-darwin': 2.1, pinguino: 2.2,
    'pinguino-rey': 2.2, 'pinguino-magallanes': 2.2, flamenco: 2.2,
    'flamenco-andino': 2.2, quique: 2.2, coipo: 2.6, guina: 2.1,
    'gato-colocolo': 2.4,
};

// Camara orbital: vista 3/4 desde el sur, con rotacion manual limitada
const CAM_BASE_EL = 0.86;                     // ~49 grados sobre la horizontal
const CAM_EL_MIN = 0.52, CAM_EL_MAX = 1.30;   // nunca de canto ni cenital
const CAM_AZ_LIMIT = 0.92;                    // +/-52 grados: nunca voltea el mapa

const state = {
    renderer: null, scene: null, camera: null, canvas: null, container: null,
    regions: [], regionObjs: [], pickMeshes: [], mapRoot: null,
    whole: { center: new THREE.Vector3(0, 6, 0), span: 700 },
    activeIndex: -1,
    callbacks: {},
    hemi: null, sun: null, sunTarget: new THREE.Vector3(),
    cam: {
        target: new THREE.Vector3(0, 6, 0), dist: 1300,
        goalTarget: new THREE.Vector3(0, 6, 0), goalDist: 1300,
        az: 0, el: CAM_BASE_EL, goalAz: 0, goalEl: CAM_BASE_EL,
    },
    dragging: false, suppressClick: 0,
    shadowHalf: 430, shadowGoal: 430,
    pointer: new THREE.Vector2(0, 0),
    raycaster: new THREE.Raycaster(),
    groundRay: new THREE.Raycaster(),
    down: new THREE.Vector3(0, -1, 0),
    hoverIndex: -1,
    weatherCur: null, weatherOld: null,
    weatherType: 'none',
    regionAnimals: {},
    activeAnimals: null,
    blobTex: null, textures: {},
    clock: null, running: false,
    light: { sky: new THREE.Color(LIGHTS.none.sky), ground: new THREE.Color(LIGHTS.none.ground), dir: new THREE.Color(LIGHTS.none.dir), hemi: 1.12, sun: 2.3 },
};

// ============================================================
// TEXTURAS GENERADAS (particulas y sombra de contacto)
// ============================================================
function canvasTexture(draw, w = 64, h = 64) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    draw(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function getTextures() {
    if (state.textures.dot) return state.textures;
    state.textures.dot = canvasTexture((ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.45, 'rgba(255,255,255,.75)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    });
    state.textures.leaf = canvasTexture((ctx, w, h) => {
        ctx.translate(w / 2, h / 2);
        ctx.rotate(-0.6);
        ctx.fillStyle = 'rgba(255,255,255,.96)';
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.bezierCurveTo(-10, -15, 10, -14, 22, 0);
        ctx.bezierCurveTo(10, 14, -10, 15, -24, 0);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(20, 0);
        ctx.stroke();
    });
    state.textures.blobTex = canvasTexture((ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
        g.addColorStop(0, 'rgba(255,255,255,.72)');
        g.addColorStop(0.55, 'rgba(255,255,255,.28)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
    });
    return state.textures;
}

// ============================================================
// INICIO
// ============================================================
async function setup(opts) {
    state.canvas = opts.canvas;
    state.container = opts.canvas.parentElement;
    state.regions = opts.regions;
    state.callbacks = opts.callbacks || {};

    const renderer = new THREE.WebGLRenderer({ canvas: state.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    state.renderer = renderer;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a1a2e, 0.00027);
    state.scene = scene;

    const camera = new THREE.PerspectiveCamera(35, 1, 1, 5000);
    state.camera = camera;

    // --- luces ---
    const hemi = new THREE.HemisphereLight(LIGHTS.none.sky, LIGHTS.none.ground, LIGHTS.none.hemi);
    scene.add(hemi);
    state.hemi = hemi;

    const sun = new THREE.DirectionalLight(LIGHTS.none.dir, LIGHTS.none.sun);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.35;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 1500;
    sun.shadow.camera.left = -430;
    sun.shadow.camera.right = 430;
    sun.shadow.camera.top = 430;
    sun.shadow.camera.bottom = -430;
    scene.add(sun);
    scene.add(sun.target);
    state.sun = sun;

    getTextures();

    await buildMap();
    setupEvents();
    resize();

    state.clock = new THREE.Clock();
    state.running = true;
    renderer.setAnimationLoop(tick);

    state.container.classList.add('ready');
    state.callbacks.onReady?.();
    window.dispatchEvent(new CustomEvent('chile3d:ready'));
}

// ============================================================
// MODELADO 3D DE CHILE
// ============================================================
async function buildMap() {
    const res = await fetch('chile.svg');
    if (!res.ok) throw new Error('No se pudo cargar chile.svg');
    const svgText = await res.text();
    const data = new SVGLoader().parse(svgText);

    const shapesById = new Map();
    for (const path of data.paths) {
        const id = path.userData?.node?.id || '';
        if (!shapesById.has(id)) shapesById.set(id, []);
        const shapes = SVGLoader.createShapes(path);
        for (const s of shapes) shapesById.get(id).push(s);
    }

    const mapRoot = new THREE.Group();
    state.scene.add(mapRoot);
    state.mapRoot = mapRoot;
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x08131f, transparent: true, opacity: 0.3 });

    // 1) geometrias base y limites de todo el mapa
    const staged = [];
    let gMinX = Infinity, gMaxX = -Infinity;

    state.regions.forEach((reg, idx) => {
        const shapes = shapesById.get(reg.id) || [];
        if (!shapes.length) {
            staged.push(null);
            return;
        }
        const geos = [];
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

        for (const shape of shapes) {
            const g = new THREE.ExtrudeGeometry(shape, {
                depth: 2, steps: 1, curveSegments: 2, bevelEnabled: false,
            });
            g.rotateX(-Math.PI / 2);
            g.translate(-CX, 0, CZ);
            // Convencion estandar: este = +X, norte = -Z, arriba = +Y.
            // El SVG tiene y hacia el sur, asi que negamos Z y corregimos winding.
            g.scale(1, 1, -1);
            const p = g.attributes.position;
            for (let i = 0; i < p.count; i += 3) {
                const x1 = p.getX(i + 1), y1 = p.getY(i + 1), z1 = p.getZ(i + 1);
                p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
                p.setXYZ(i + 2, x1, y1, z1);
            }
            g.computeBoundingBox();
            minX = Math.min(minX, g.boundingBox.min.x);
            maxX = Math.max(maxX, g.boundingBox.max.x);
            minZ = Math.min(minZ, g.boundingBox.min.z);
            maxZ = Math.max(maxZ, g.boundingBox.max.z);
            geos.push(g);
        }
        gMinX = Math.min(gMinX, minX);
        gMaxX = Math.max(gMaxX, maxX);
        staged.push({ reg, idx, geos, minX, maxX, minZ, maxZ });
    });

    const gSpanX = Math.max(gMaxX - gMinX, 1);
    const wholeBox = new THREE.Box3();

    // 2) relieve andino continuo (funcion global de x,z) y colores
    for (const item of staged) {
        if (!item) continue;
        const { reg, idx, geos, minX, maxX, minZ, maxZ } = item;
        const baseColor = new THREE.Color(reg.col);
        const mat = new THREE.MeshStandardMaterial({
            vertexColors: true, roughness: 0.82, metalness: 0.05,
            emissive: baseColor.clone(), emissiveIntensity: 0,
        });
        const meshes = [];

        for (const g of geos) {
            const pos = g.attributes.position;
            const colors = new Float32Array(pos.count * 3);

            for (let i = 0; i < pos.count; i++) {
                const x = pos.getX(i);
                const y = pos.getY(i);
                const z = pos.getZ(i);
                const isTop = y > 2.5;
                let shade;
                if (isTop) {
                    // el este (cordillera) es +X
                    const t = THREE.MathUtils.clamp((x - gMinX) / gSpanX, 0, 1);
                    // mapa estilizado plano: sin relieve alto para evitar escalones entre regiones
                    shade = 0.7 + 0.42 * t + Math.sin(x * 0.21 + z * 0.13) * 0.035;
                } else {
                    shade = y > 1.2 ? 0.52 : 0.3;
                }
                colors[i * 3] = baseColor.r * shade;
                colors[i * 3 + 1] = baseColor.g * shade;
                colors[i * 3 + 2] = baseColor.b * shade;
            }
            g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            g.computeVertexNormals();

            const mesh = new THREE.Mesh(g, mat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.regionIndex = idx;
            mapRoot.add(mesh);
            meshes.push(mesh);
            state.pickMeshes.push(mesh);

            const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 42), edgeMat);
            mesh.add(edges);
        }

        const bbox = new THREE.Box3(
            new THREE.Vector3(minX, 0, minZ),
            new THREE.Vector3(maxX, 32, maxZ)
        );
        wholeBox.union(bbox);

        state.regionObjs[idx] = {
            meshes, mat, bbox,
            center: new THREE.Vector3((minX + maxX) / 2, 7, (minZ + maxZ) / 2),
            span: Math.max(maxX - minX, maxZ - minZ),
            highlight: 0,
        };
    }

    if (!wholeBox.isEmpty()) {
        const c = wholeBox.getCenter(new THREE.Vector3());
        const size = wholeBox.getSize(new THREE.Vector3());
        state.whole.center.set(c.x, 6, c.z);
        state.whole.span = Math.max(size.x, size.z);
    }

    state.cam.target.copy(state.whole.center);
    state.cam.goalTarget.copy(state.whole.center);
    state.cam.dist = state.whole.span * 1.05;
    state.cam.goalDist = state.cam.dist;
    const ce0 = Math.cos(state.cam.el);
    state.camera.position.copy(state.whole.center).add(new THREE.Vector3(0, Math.sin(state.cam.el), ce0).multiplyScalar(state.cam.dist));
    state.camera.lookAt(state.cam.target);
}

// ============================================================
// CLIMA: ARENA, HOJAS, LLUVIA Y NIEVE
// ============================================================
function createWeatherField(type, region) {
    const cfg = WEATHER[type];
    const tex = getTextures();
    const cx = region.center.x;
    const cz = region.center.z;
    const cy = region.center.y;
    const halfX = THREE.MathUtils.clamp(region.span * 0.9, 65, 180);
    const halfZ = THREE.MathUtils.clamp(region.span * 0.9, 65, 180);
    const yLo = cy - 10;
    const yHi = cy + cfg.height;
    const count = cfg.count;
    const phase = new Float32Array(count);
    const vel = new Float32Array(count * 3);
    const rnd = (a, b) => a + Math.random() * (b - a);
    const v = cfg.vel;

    for (let i = 0; i < count; i++) {
        phase[i] = Math.random() * Math.PI * 2;
        vel[i * 3] = rnd(v.x[0], v.x[1]);
        vel[i * 3 + 1] = rnd(v.y[0], v.y[1]);
        vel[i * 3 + 2] = rnd(v.z[0], v.z[1]);
    }

    let material, object, positions, update;

    if (cfg.kind === 'lines') {
        positions = new Float32Array(count * 6);
        for (let i = 0; i < count; i++) {
            const x = cx + rnd(-halfX, halfX);
            const y = rnd(yLo, yHi);
            const z = cz + rnd(-halfZ, halfZ);
            positions[i * 6] = x;
            positions[i * 6 + 1] = y;
            positions[i * 6 + 2] = z;
            positions[i * 6 + 3] = x;
            positions[i * 6 + 4] = y - cfg.streak;
            positions[i * 6 + 5] = z;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        material = new THREE.LineBasicMaterial({ color: cfg.tint, transparent: true, opacity: 0, depthWrite: false });
        object = new THREE.LineSegments(geo, material);
        object.frustumCulled = false;
        object.renderOrder = 10;

        update = (dt, t) => {
            for (let i = 0; i < count; i++) {
                const k = i * 6;
                let x = positions[k] + vel[i * 3] * dt;
                let y = positions[k + 1] + vel[i * 3 + 1] * dt;
                let z = positions[k + 2] + vel[i * 3 + 2] * dt;
                if (y < yLo) y += yHi - yLo;
                if (x > cx + halfX) x -= halfX * 2;
                else if (x < cx - halfX) x += halfX * 2;
                positions[k] = x;
                positions[k + 1] = y;
                positions[k + 2] = z;
                positions[k + 3] = x - vel[i * 3] * 0.06;
                positions[k + 4] = y - cfg.streak;
                positions[k + 5] = z;
            }
            geo.attributes.position.needsUpdate = true;
        };
    } else {
        positions = new Float32Array(count * 3);
        const colors = cfg.colors ? new Float32Array(count * 3) : null;
        const palette = cfg.colors ? cfg.colors.map(c => new THREE.Color(c)) : null;

        for (let i = 0; i < count; i++) {
            positions[i * 3] = cx + rnd(-halfX, halfX);
            positions[i * 3 + 1] = rnd(yLo, yHi);
            positions[i * 3 + 2] = cz + rnd(-halfZ, halfZ);
            if (palette) {
                const c = palette[Math.floor(Math.random() * palette.length)];
                colors[i * 3] = c.r;
                colors[i * 3 + 1] = c.g;
                colors[i * 3 + 2] = c.b;
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        material = new THREE.PointsMaterial({
            map: type === 'leaves' ? tex.leaf : tex.dot,
            size: cfg.size,
            sizeAttenuation: true,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            alphaTest: 0.02,
            vertexColors: !!cfg.colors,
            color: cfg.tint ?? 0xffffff,
        });
        object = new THREE.Points(geo, material);
        object.frustumCulled = false;
        object.renderOrder = 10;

        update = (dt, t) => {
            const sway = cfg.sway || 0;
            const bob = cfg.bob || 0;
            for (let i = 0; i < count; i++) {
                const k = i * 3;
                const ph = phase[i];
                const gust = 0.72 + 0.45 * Math.sin(t * 0.9 + ph * 1.7 + positions[k + 2] * 0.03);
                let x = positions[k] + (vel[k] * gust + Math.sin(t * 1.7 + ph) * sway) * dt;
                let y = positions[k + 1] + (vel[k + 1] + Math.sin(t * 2.1 + ph) * bob) * dt;
                let z = positions[k + 2] + (vel[k + 2] + Math.cos(t * 1.3 + ph) * sway) * dt;
                if (y < yLo) y += yHi - yLo;
                else if (y > yHi) y -= yHi - yLo;
                if (x > cx + halfX) x -= halfX * 2;
                else if (x < cx - halfX) x += halfX * 2;
                if (z > cz + halfZ) z -= halfZ * 2;
                else if (z < cz - halfZ) z += halfZ * 2;
                positions[k] = x;
                positions[k + 1] = y;
                positions[k + 2] = z;
            }
            geo.attributes.position.needsUpdate = true;
        };
    }

    state.scene.add(object);
    return {
        object, material, update,
        targetOpacity: cfg.opacity,
        opacity: 0,
        fade: 1, // 1 = entra, -1 = sale
    };
}

function setWeather(idx) {
    const type = idx < 0 ? 'none' : WEATHER_BY_REGION[idx];
    state.weatherType = type;

    if (state.weatherCur) {
        state.weatherCur.fade = -1;
        state.weatherOld = state.weatherCur;
        state.weatherCur = null;
    }

    if (type !== 'none' && state.regionObjs[idx]) {
        const field = createWeatherField(type, state.regionObjs[idx]);
        state.weatherCur = field;
    }

    // luces segun clima
    const preset = LIGHTS[type] || LIGHTS.none;
    state.light.sky.set(preset.sky);
    state.light.ground.set(preset.ground);
    state.light.dir.set(preset.dir);
    state.light.hemi = preset.hemi;
    state.light.sun = preset.sun;
}

// ============================================================
// FAUNA 3D SOBRE CADA REGION
// ============================================================
function makeBlobShadow(kind) {
    const r = BLOB_RADIUS[kind] || 3;
    const mat = new THREE.MeshBasicMaterial({
        map: getTextures().blobTex, transparent: true, depthWrite: false,
        color: 0x000000, opacity: 0.5,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.14;
    mesh.renderOrder = 2;
    return mesh;
}

function groundAt(idx, x, z) {
    const ro = state.regionObjs[idx];
    if (!ro) return null;
    state.groundRay.set(new THREE.Vector3(x, 180, z), state.down);
    const hits = state.groundRay.intersectObjects(ro.meshes, false);
    return hits.length ? hits[0].point : null;
}

// Punto caminable al azar dentro de la region. Si se pasa "avoid", busca
// un punto alejado de esas posiciones para que los ejemplares no se amontonen.
function randomGroundPoint(idx, avoid = null, minDist = 0) {
    const ro = state.regionObjs[idx];
    if (!ro) return new THREE.Vector3();
    const b = ro.bbox;
    const w = b.max.x - b.min.x;
    const d = b.max.z - b.min.z;
    let best = null, bestD = -1;
    for (let i = 0; i < 24; i++) {
        const x = b.min.x + (0.12 + Math.random() * 0.76) * w;
        const z = b.min.z + (0.12 + Math.random() * 0.76) * d;
        const p = groundAt(idx, x, z);
        if (!p) continue;
        if (!avoid || !avoid.length) return p.clone();
        let md = Infinity;
        for (const q of avoid) md = Math.min(md, Math.hypot(p.x - q.x, p.z - q.z));
        if (md >= minDist) return p.clone();
        if (md > bestD) { bestD = md; best = p; }
    }
    return (best || ro.center).clone();
}

function buildRegionAnimals(idx) {
    const kind = FAUNA_3D[idx];
    const ro = state.regionObjs[idx];
    if (!ro || !kind) return null;

    const tweak = FAUNA_TWEAK[kind] || { scale: 1.5, speed: 4.0 };
    const group = new THREE.Group();
    group.visible = false;
    state.scene.add(group);
    const list = [];
    const placed = [];
    const spread = THREE.MathUtils.clamp(ro.span * 0.22, 10, 34);

    // Un solo animal por zona: se muestran 3 ejemplares de esa especie.
    for (let i = 0; i < MAX_ANIMALS; i++) {
        const obj = createAnimal(kind);
        const scale = tweak.scale * (0.9 + Math.random() * 0.2);
        obj.group.scale.setScalar(0.001);
        group.add(obj.group);

        const a = {
            obj, kind, scale, spawn: 0,
            phase: Math.random() * 10,
            speed: tweak.speed * (0.9 + Math.random() * 0.25),
            angle: Math.random() * Math.PI * 2,
            pos: new THREE.Vector3(),
            target: new THREE.Vector3(),
            timer: 8 + Math.random() * 4,
            groundAcc: 0,
            moving: false,
            flying: kind === 'condor',
            // maquina de estados: walk -> idle -> action_1 (opcional) -> walk
            state: 'walk',
            wait: 0,
            actionAt: -1,
            actionT: 0,
            actionW: 0,
        };

        if (a.flying) {
            a.center = ro.center.clone();
            a.alt = 24 + i * 7 + Math.random() * 6;
            a.center.y += a.alt;
            a.radius = THREE.MathUtils.clamp(ro.span * 0.32, 16, 75) * (0.7 + i * 0.16 + Math.random() * 0.25);
            a.ang = Math.random() * Math.PI * 2;
            a.angSpeed = (0.22 + Math.random() * 0.15) * (i % 2 === 0 ? 1 : -1);
            a.pos.copy(a.center);
        } else {
            obj.group.add(makeBlobShadow(kind));
            const p = randomGroundPoint(idx, placed, spread);
            placed.push(p);
            a.pos.copy(p);
            a.target.copy(p);
            a.angle = Math.random() * Math.PI * 2;
        }
        list.push(a);
    }

    state.regionAnimals[idx] = { group, list };
    return state.regionAnimals[idx];
}

function updateAnimals(idx, dt, t) {
    const ra = state.activeAnimals;
    if (!ra) return;
    const ro = state.regionObjs[idx];

    for (const a of ra.list) {
        if (a.spawn < 1) {
            a.spawn = Math.min(1, a.spawn + dt * 1.6);
        }
        const k = a.spawn;
        const ease = k * k * (3 - 2 * k);
        a.obj.group.scale.setScalar(a.scale * Math.max(0.001, ease));

        if (a.flying) {
            a.ang += a.angSpeed * dt;
            const x = a.center.x + Math.cos(a.ang) * a.radius;
            const z = a.center.z + Math.sin(a.ang) * a.radius;
            a.center.y = ro.center.y + a.alt;
            const y = a.center.y + Math.sin(t * 0.8 + a.phase) * 2.4;
            a.pos.set(x, y, z);
            const dir = a.angSpeed > 0 ? 1 : -1;
            a.obj.group.position.copy(a.pos);
            a.obj.group.rotation.y = Math.atan2(-Math.sin(a.ang) * dir, Math.cos(a.ang) * dir);
            a.obj.group.rotation.z = dir * 0.16;
            a.obj.animate(t + a.phase, true);
            continue;
        }

        const others = ra.list.filter(o => o !== a && !o.flying).map(o => o.pos);
        let moving = false;

        if (a.state === 'walk') {
            a.timer -= dt;
            const tdx = a.target.x - a.pos.x;
            const tdz = a.target.z - a.pos.z;
            const td = Math.hypot(tdx, tdz);
            if (td > 0.6 && a.timer > 0) {
                const step = Math.min(td, a.speed * dt);
                a.pos.x += (tdx / td) * step;
                a.pos.z += (tdz / td) * step;
                const want = Math.atan2(tdx, tdz);
                let diff = want - a.angle;
                diff = Math.atan2(Math.sin(diff), Math.cos(diff));
                a.angle += diff * Math.min(1, dt * 5);
                moving = true;
            } else {
                // llego al destino: descansa en IDLE y quiza ejecuta action_1
                a.state = 'idle';
                a.wait = 4 + Math.random() * 6;
                a.actionAt = Math.random() < 0.6 ? a.wait * (0.2 + Math.random() * 0.45) : -1;
                a.actionW = 0;
                a.actionT = 0;
            }
            a.actionW = Math.max(0, a.actionW - dt / 0.5);
        } else {
            // IDLE con accion caracteristica opcional (pastar / olfatear / picotear)
            a.wait -= dt;
            if (a.actionT > 0) {
                a.actionT -= dt;
                a.actionW = Math.min(1, a.actionW + dt / 0.5);
            } else {
                a.actionW = Math.max(0, a.actionW - dt / 0.5);
                if (a.actionAt >= 0 && a.wait <= a.actionAt) {
                    a.actionT = 2.4;
                    a.actionAt = -1;
                    a.wait += 2.6;
                }
            }
            if (a.wait <= 0 && a.actionW <= 0.01) {
                a.target.copy(randomGroundPoint(idx, others, 12));
                a.timer = 9 + Math.random() * 4;
                a.state = 'walk';
            }
        }
        a.moving = moving;

        // altura del terreno (consulta periodica)
        a.groundAcc -= dt;
        if (a.groundAcc <= 0) {
            a.groundAcc = 0.12;
            const hit = groundAt(idx, a.pos.x, a.pos.z);
            if (hit) a.pos.y = hit.y;
        }

        a.obj.group.position.copy(a.pos);
        a.obj.group.rotation.y = a.angle;
        a.obj.animate(t + a.phase, moving, 1, a.actionW);
    }
}

function setActiveAnimals(idx) {
    if (state.activeAnimals) {
        state.activeAnimals.group.visible = false;
        state.activeAnimals = null;
    }
    if (idx < 0 || !state.regionObjs[idx]) return;

    let ra = state.regionAnimals[idx];
    if (!ra) ra = buildRegionAnimals(idx);
    if (!ra) return;

    ra.list.forEach(a => {
        a.spawn = 0;
        if (a.flying) {
            a.center.y = state.regionObjs[idx].center.y + a.alt;
        } else {
            a.state = 'walk';
            a.actionW = 0;
            a.actionT = 0;
            a.actionAt = -1;
            a.timer = 8 + Math.random() * 4;
        }
    });
    ra.group.visible = true;
    state.activeAnimals = ra;
}

// ============================================================
// ENFOQUE DE REGION Y CAMARA
// ============================================================
function setActiveRegion(idx) {
    if (idx === state.activeIndex) return;
    const valid = idx >= 0 && idx < state.regions.length && state.regionObjs[idx];
    if (!valid) return;
    state.activeIndex = idx;
    const ro = state.regionObjs[idx];

    // camara: encuadre segun tamano de la region
    state.cam.goalTarget.set(ro.center.x, 7, ro.center.z);
    state.cam.goalDist = THREE.MathUtils.clamp(ro.span * 1.85 + 140, 175, 1150);
    state.shadowGoal = THREE.MathUtils.clamp(ro.span * 0.95 + 45, 120, 430);

    // resaltado
    state.regionObjs.forEach((r, i) => {
        if (r) r.highlightGoal = i === idx ? 1 : 0;
    });

    setWeather(idx);
    setActiveAnimals(idx);
}

// ============================================================
// EVENTOS (hover y click sobre regiones)
// ============================================================
function updatePointer(e) {
    const rect = state.canvas.getBoundingClientRect();
    state.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    state.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

function pickRegion() {
    state.raycaster.setFromCamera(state.pointer, state.camera);
    const hits = state.raycaster.intersectObjects(state.pickMeshes, false);
    if (!hits.length) return -1;
    const idx = hits[0].object.userData.regionIndex;
    return typeof idx === 'number' ? idx : -1;
}

function setupEvents() {
    const canvas = state.canvas;
    let drag = null;

    const endOrbit = () => {
        state.dragging = false;
        window.__chile3dOrbit = false;
        document.body.classList.remove('orbit-drag');
    };

    const onDown = e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (drag) return;
        drag = {
            id: e.pointerId,
            x: e.clientX, y: e.clientY,
            sx: e.clientX, sy: e.clientY,
            mode: e.pointerType === 'mouse' ? 'orbit' : 'pending',
            moved: false,
        };
        try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
    };

    const onMove = e => {
        if (drag && e.pointerId === drag.id) {
            const tx = e.clientX - drag.sx, ty = e.clientY - drag.sy;
            const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
            if (drag.mode === 'pending') {
                if (Math.hypot(tx, ty) < 7) return;
                if (Math.abs(tx) >= Math.abs(ty)) {
                    drag.mode = 'orbit';
                } else {
                    drag.mode = 'nav'; // swipe vertical: cambia de region (script.js)
                    return;
                }
            }
            if (drag.mode === 'orbit') {
                if (!drag.moved) {
                    if (Math.hypot(tx, ty) < 4) return;
                    drag.moved = true;
                    state.dragging = true;
                    window.__chile3dOrbit = true;
                    document.body.classList.add('orbit-drag');
                }
                drag.x = e.clientX; drag.y = e.clientY;
                state.cam.goalAz = THREE.MathUtils.clamp(
                    state.cam.goalAz - dx * 0.0075, -CAM_AZ_LIMIT, CAM_AZ_LIMIT);
                state.cam.goalEl = THREE.MathUtils.clamp(
                    state.cam.goalEl - dy * 0.0060, CAM_EL_MIN, CAM_EL_MAX);
                return;
            }
            if (drag.mode === 'nav') return;
        }
        if (e.pointerType && e.pointerType !== 'mouse') return;
        if (state.dragging) return;
        updatePointer(e);
        const idx = pickRegion();
        state.hoverIndex = idx;
        canvas.style.cursor = idx >= 0 ? 'pointer' : 'grab';
        if (idx >= 0) state.callbacks.onHover?.(idx, e.clientX, e.clientY);
        else state.callbacks.onHover?.(-1);
    };

    const onUp = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const wasOrbit = drag.mode === 'orbit' && drag.moved;
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) { /* noop */ }
        drag = null;
        endOrbit();
        canvas.style.cursor = state.hoverIndex >= 0 ? 'pointer' : 'grab';
        if (wasOrbit) state.suppressClick = performance.now() + 280;
    };

    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('lostpointercapture', onUp);

    canvas.addEventListener('pointerleave', () => {
        if (drag) return;
        state.hoverIndex = -1;
        canvas.style.cursor = 'grab';
        state.callbacks.onHover?.(-1);
    });

    canvas.addEventListener('click', e => {
        if (performance.now() < state.suppressClick) return;
        updatePointer(e);
        const idx = pickRegion();
        if (idx >= 0) state.callbacks.onSelect?.(idx);
    });

    const resizeObs = () => resize();
    if (window.ResizeObserver) {
        new ResizeObserver(resizeObs).observe(state.container);
    } else {
        window.addEventListener('resize', resizeObs);
    }
}

function resize() {
    if (!state.renderer || !state.container) return;
    const w = state.container.clientWidth || window.innerWidth;
    const h = state.container.clientHeight || window.innerHeight;
    state.renderer.setSize(w, h, false);
    state.camera.aspect = w / h;
    state.camera.fov = (w / h) < 0.8 ? 42 : 35;
    state.camera.updateProjectionMatrix();
}

// ============================================================
// BUCLE DE RENDER
// ============================================================
const SUN_DIR = new THREE.Vector3(0.5, 1.0, 0.42).normalize();
const tmpDir = new THREE.Vector3();
const tmpDesired = new THREE.Vector3();
const tmpCam = new THREE.Vector3();

function tick() {
    if (!state.running) return;
    const dt = Math.min(state.clock.getDelta(), 0.05);
    const t = state.clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 3.2);
    const kf = 1 - Math.exp(-dt * 5.0);

    // camara orbital (azimut/elevacion con limites)
    state.cam.target.lerp(state.cam.goalTarget, k);
    state.cam.dist += (state.cam.goalDist - state.cam.dist) * k;
    state.cam.az += (state.cam.goalAz - state.cam.az) * kf;
    state.cam.el += (state.cam.goalEl - state.cam.el) * kf;

    const ce = Math.cos(state.cam.el);
    tmpDir.set(Math.sin(state.cam.az) * ce, Math.sin(state.cam.el), Math.cos(state.cam.az) * ce);
    const km = state.cam.dist / 900;
    tmpDesired.copy(state.cam.target).addScaledVector(tmpDir, state.cam.dist);
    tmpDesired.x += state.pointer.x * 26 * km;
    tmpDesired.y += state.pointer.y * 12 * km;
    state.camera.position.lerp(tmpDesired, 1 - Math.exp(-dt * 4.5));
    state.camera.lookAt(state.cam.target);

    // resaltado de region
    state.regionObjs.forEach(r => {
        if (!r) return;
        const goal = r.highlightGoal || 0;
        r.highlight += (goal - r.highlight) * kf;
        r.mat.emissiveIntensity = r.highlight * 0.45;
        const py = r.highlight * 2.0;
        for (const m of r.meshes) m.position.y += (py - m.position.y) * kf;
    });

    // luz y sombra siguen la region activa
    const target = state.cam.target;
    state.sunTarget.lerp(target, k);
    state.shadowHalf += (state.shadowGoal - state.shadowHalf) * k;
    state.sun.position.copy(state.sunTarget).addScaledVector(SUN_DIR, 520);
    state.sun.target.position.copy(state.sunTarget);
    state.sun.target.updateMatrixWorld();
    const sc = state.sun.shadow.camera;
    if (Math.abs(sc.right - state.shadowHalf) > 0.5) {
        sc.left = -state.shadowHalf;
        sc.right = state.shadowHalf;
        sc.top = state.shadowHalf;
        sc.bottom = -state.shadowHalf;
        sc.updateProjectionMatrix();
    }

    // luces: transicion suave entre climas
    state.hemi.color.lerp(state.light.sky, k);
    state.hemi.groundColor.lerp(state.light.ground, k);
    state.hemi.intensity += (state.light.hemi - state.hemi.intensity) * k;
    state.sun.color.lerp(state.light.dir, k);
    state.sun.intensity += (state.light.sun - state.sun.intensity) * k;

    // clima
    if (state.weatherCur) {
        state.weatherCur.opacity = Math.min(1, state.weatherCur.opacity + dt * 2.4);
        state.weatherCur.material.opacity = state.weatherCur.opacity * (state.weatherCur.targetOpacity || 1);
        state.weatherCur.update(dt, t);
    }
    if (state.weatherOld) {
        state.weatherOld.opacity = Math.max(0, state.weatherOld.opacity - dt * 2.8);
        state.weatherOld.material.opacity = state.weatherOld.opacity * (state.weatherOld.targetOpacity || 1);
        state.weatherOld.update(dt, t);
        if (state.weatherOld.opacity <= 0.01) {
            state.scene.remove(state.weatherOld.object);
            state.weatherOld.object.geometry.dispose();
            state.weatherOld.material.dispose();
            state.weatherOld = null;
        }
    }

    // fauna
    if (state.activeIndex >= 0) updateAnimals(state.activeIndex, dt, t);

    state.renderer.render(state.scene, state.camera);
}

// ============================================================
// API PUBLICA
// ============================================================
const api = {
    setup(opts) {
        setup(opts).catch(err => {
            console.error('Mapa 3D:', err);
            window.dispatchEvent(new CustomEvent('chile3d:error', { detail: err }));
        });
    },
    setActiveRegion,
    get ready() { return state.running; },
    get state() { return state; },
};

window.Chile3D = api;
window.dispatchEvent(new CustomEvent('chile3d:available'));
