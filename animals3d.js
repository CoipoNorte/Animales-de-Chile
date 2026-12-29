// ============================================================
// FAUNA 3D DE CHILE - modelado procedural con Three.js
// Conceptos aplicados:
//  - Lectura de silueta: proporciones y pose reconocibles por especie
//  - Formas primarias / secundarias / terciarias: masas corporales,
//    volumen de caja toracica, grupa, cuello y extremidades articuladas
//  - Perfiles "lofted" (secciones elipticas variables) en vez de
//    capsulas uniformes -> cuerpos con tuck de cintura, pecho y grupa
//  - Anatomia especifica: orejas, hocico, astas, cola, patas/pezunas
//  - Contrapeso visual: vientre claro, calcetines, puntas de cola,
//    parches de cara, melena y superposicion de capas de plumas
//  - Articulacion real: cadera/rodilla y cuello/cabeza animados
// ============================================================

import * as THREE from 'three';

const mat = (color, roughness = 0.85, extra = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02, ...extra });

const shadowOn = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    return mesh;
};

const tone = (color, factor) => new THREE.Color(color).multiplyScalar(factor);

// ------------------------------------------------------------
// Geometria: loft por secciones elipticas a lo largo de un eje
// sections: [{ z, rx, ry, x?, y? }] / [{ y, rx, rz, x?, z? }] / [{ x, ry, rz, y?, z? }]
// ------------------------------------------------------------
function loft(axis, sections, material, radial = 12) {
    const rings = [];
    const verts = [];
    for (const s of sections) {
        const ring = [];
        for (let j = 0; j < radial; j++) {
            const a = (j / radial) * Math.PI * 2;
            const c = Math.cos(a), sn = Math.sin(a);
            let x, y, z;
            if (axis === 'z') {
                x = (s.x || 0) + s.rx * c;
                y = (s.y || 0) + (s.ry ?? s.rx) * sn;
                z = s.z;
            } else if (axis === 'y') {
                x = (s.x || 0) + s.rx * c;
                z = (s.z || 0) + (s.rz ?? s.rx) * sn;
                y = s.y;
            } else {
                y = (s.y || 0) + (s.ry ?? s.rx) * c;
                z = (s.z || 0) + (s.rz ?? s.rx) * sn;
                x = s.x;
            }
            ring.push(verts.length / 3);
            verts.push(x, y, z);
        }
        rings.push(ring);
    }

    const faces = [];
    for (let k = 0; k < sections.length - 1; k++) {
        for (let j = 0; j < radial; j++) {
            const j2 = (j + 1) % radial;
            const a = rings[k][j], b = rings[k][j2];
            const c = rings[k + 1][j], d = rings[k + 1][j2];
            if (axis === 'y') faces.push(a, c, b, b, c, d);
            else faces.push(a, b, c, b, d, c);
        }
    }

    const centerOf = (s) => {
        if (axis === 'z') return [s.x || 0, s.y || 0, s.z];
        if (axis === 'y') return [s.x || 0, s.y, s.z || 0];
        return [s.x, s.y || 0, s.z || 0];
    };
    const c0 = verts.length / 3;
    verts.push(...centerOf(sections[0]));
    const c1 = verts.length / 3;
    verts.push(...centerOf(sections[sections.length - 1]));
    const r0 = rings[0], rN = rings[rings.length - 1];
    for (let j = 0; j < radial; j++) {
        const j2 = (j + 1) % radial;
        if (axis === 'y') {
            faces.push(c0, r0[j], r0[j2]);
            faces.push(c1, rN[j2], rN[j]);
        } else {
            faces.push(c0, r0[j2], r0[j]);
            faces.push(c1, rN[j], rN[j2]);
        }
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(faces);
    g.computeVertexNormals();
    return shadowOn(new THREE.Mesh(g, material));
}

function sphere(r, m, sx = 1, sy = 1, sz = 1, seg = 14) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.75))), m);
    mesh.scale.set(sx, sy, sz);
    return shadowOn(mesh);
}

function cone(r, h, m, radial = 10) {
    return shadowOn(new THREE.Mesh(new THREE.ConeGeometry(r, h, radial), m));
}

function addEyes(parent, x, y, z, r = 0.11) {
    const eyeMat = mat(0x07090c, 0.18);
    const shineMat = mat(0xffffff, 0.1, { emissive: 0xffffff, emissiveIntensity: 0.35 });
    for (const s of [-1, 1]) {
        const eye = sphere(r, eyeMat, 1, 1, 1, 10);
        eye.position.set(s * x, y, z);
        parent.add(eye);
        const shine = sphere(r * 0.32, shineMat, 1, 1, 1, 6);
        shine.position.set(s * x + s * r * 0.22, y + r * 0.38, z + r * 0.72);
        parent.add(shine);
    }
}

// Oreja tipo hoja (aplanada) con interior claro
function leafEar(headR, earW, earLen, matOuter, matInner, s, tilt = 0.28, back = -0.18) {
    const g = new THREE.Group();
    const outer = cone(headR * earW, earLen, matOuter, 8);
    outer.scale.z = 0.42;
    outer.position.y = earLen * 0.5;
    g.add(outer);
    const inner = cone(headR * earW * 0.62, earLen * 0.72, matInner, 8);
    inner.scale.z = 0.18;
    inner.position.set(0, earLen * 0.42, headR * earW * 0.28);
    g.add(inner);
    g.rotation.z = -s * tilt;
    g.rotation.x = back;
    return g;
}

function roundEar(headR, size, matOuter, matInner, s) {
    const g = new THREE.Group();
    const outer = sphere(headR * size, matOuter, 1, 1, 0.42, 10);
    g.add(outer);
    const inner = sphere(headR * size * 0.62, matInner, 1, 1, 0.22, 8);
    inner.position.set(0, 0, headR * size * 0.32);
    g.add(inner);
    g.rotation.z = -s * 0.35;
    g.rotation.x = -0.12;
    return g;
}

// Pluma alargada: ancho variable y espesor fino
function featherGeo(len, width, thick, m) {
    return loft('z', [
        { z: 0, rx: width * 0.35, ry: thick },
        { z: len * 0.35, rx: width, ry: thick },
        { z: len * 0.8, rx: width * 0.8, ry: thick * 0.85 },
        { z: len, rx: width * 0.12, ry: thick * 0.35 },
    ], m, 6);
}

// ============================================================
// CUADRUPEDOS: vicuna/guanaco, puma, huemul/pudu, zorro
// ============================================================
function createQuadruped(o) {
    const group = new THREE.Group();
    const L = o.bodyLen;
    const R = o.bodyR;
    const bodyH = o.bodyH || 1;
    const legLen = o.legLen;
    const legR = o.legR;

    const bodyMat = mat(o.bodyColor);
    const bellyMat = mat(o.bellyColor || tone(o.bodyColor, 1.35));
    const darkMat = mat(o.darkColor || tone(o.bodyColor, 0.58));
    const hoofMat = mat(o.hoofColor || 0x2a211a, 0.7);
    const noseMat = mat(0x151214, 0.35);
    const sockMat = mat(o.legSockColor || o.hoofColor || o.bodyColor, 0.82);

    const bodyY = legLen + legR * 0.55 + R * 0.25 * bodyH;
    const rig = new THREE.Group();
    rig.position.y = bodyY;
    group.add(rig);

    // ---------- torso: perfil loft con pecho, cintura y grupa ----------
    const torso = loft('z', [
        { z: -L * 0.54, y: -R * 0.02 * bodyH, rx: R * 0.30, ry: R * 0.38 * bodyH },
        { z: -L * 0.46, y: -R * 0.02 * bodyH, rx: R * 0.68, ry: R * 0.78 * bodyH },
        { z: -L * 0.28, y: -R * 0.05 * bodyH, rx: R * 0.90, ry: R * 0.98 * bodyH },
        { z: -L * 0.06, y: -R * 0.13 * bodyH, rx: R * 0.78, ry: R * 0.82 * bodyH },
        { z:  L * 0.12, y: -R * 0.05 * bodyH, rx: R * 0.86, ry: R * 0.96 * bodyH },
        { z:  L * 0.30, y:  R * 0.03 * bodyH, rx: R * 0.99, ry: R * 1.07 * bodyH },
        { z:  L * 0.44, y: -R * 0.01 * bodyH, rx: R * 0.80, ry: R * 0.94 * bodyH },
        { z:  L * 0.53, y: -R * 0.09 * bodyH, rx: R * 0.42, ry: R * 0.54 * bodyH },
    ], bodyMat, 16);
    rig.add(torso);

    // vientre claro (contracoloreado)
    const belly = loft('z', [
        { z: -L * 0.34, y: -R * 0.42 * bodyH, rx: R * 0.42, ry: R * 0.32 * bodyH },
        { z: -L * 0.12, y: -R * 0.52 * bodyH, rx: R * 0.62, ry: R * 0.36 * bodyH },
        { z:  L * 0.12, y: -R * 0.56 * bodyH, rx: R * 0.73, ry: R * 0.40 * bodyH },
        { z:  L * 0.34, y: -R * 0.46 * bodyH, rx: R * 0.62, ry: R * 0.36 * bodyH },
        { z:  L * 0.45, y: -R * 0.30 * bodyH, rx: R * 0.34, ry: R * 0.22 * bodyH },
    ], bellyMat, 14);
    rig.add(belly);

    // ---------- cuello ----------
    const neckBone = new THREE.Group();
    neckBone.position.set(0, R * 0.30 * bodyH, L * 0.41);
    neckBone.rotation.x = -o.neckAngle;
    rig.add(neckBone);

    const nR = o.neckR, nL = o.neckLen;
    const neck = loft('z', [
        { z: -nR * 0.25, rx: nR * 1.35, ry: nR * 1.45 },
        { z: nL * 0.22, rx: nR * 1.05, ry: nR * 1.12 },
        { z: nL * 0.55, rx: nR * 0.82, ry: nR * 0.86 },
        { z: nL * 0.88, rx: nR * 0.76, ry: nR * 0.78 },
        { z: nL, rx: nR * 0.66, ry: nR * 0.68 },
    ], bodyMat, 12);
    neckBone.add(neck);

    // melena / crin corta en el cuello
    if (o.mane) {
        const mane = loft('z', [
            { z: nL * 0.06, rx: nR * 0.26, ry: nR * 0.34, y: nR * 1.02 },
            { z: nL * 0.42, rx: nR * 0.22, ry: nR * 0.30, y: nR * 0.78 },
            { z: nL * 0.82, rx: nR * 0.14, ry: nR * 0.20, y: nR * 0.52 },
        ], mat(o.maneColor || o.bodyColor, 0.9), 8);
        neckBone.add(mane);
    }

    // ---------- cabeza ----------
    const headBone = new THREE.Group();
    headBone.position.set(0, 0, nL);
    headBone.rotation.x = o.headTilt ?? (o.neckAngle * 0.82);
    neckBone.add(headBone);

    const hR = o.headR;
    const skull = sphere(hR, bodyMat, 0.94, 0.92, 1.02, 16);
    skull.position.set(0, 0, hR * 0.10);
    headBone.add(skull);

    // hocico loft
    const snL = o.snoutLen ?? hR * 0.9;
    const snZ = hR * 0.55;
    const snMat = o.snoutColor ? mat(o.snoutColor) : bodyMat;
    const snout = loft('z', [
        { z: snZ, rx: hR * (o.snoutW ?? 0.58), ry: hR * 0.50, y: -hR * 0.10 },
        { z: snZ + snL * 0.45, rx: hR * (o.snoutW ?? 0.58) * 0.78, ry: hR * 0.38, y: -hR * 0.17 },
        { z: snZ + snL * 0.82, rx: hR * (o.snoutW ?? 0.58) * 0.54, ry: hR * 0.27, y: -hR * 0.21 },
        { z: snZ + snL, rx: hR * (o.snoutW ?? 0.58) * 0.34, ry: hR * 0.20, y: -hR * 0.23 },
    ], snMat, 12);
    headBone.add(snout);
    const nose = sphere(hR * 0.19, noseMat, 1, 0.82, 0.85, 10);
    nose.position.set(0, -hR * 0.23, snZ + snL + hR * 0.08);
    headBone.add(nose);

    // mandibula ligera
    const jaw = sphere(hR * 0.30, bellyMat, 0.9, 0.55, 0.85, 10);
    jaw.position.set(0, -hR * 0.42, hR * 0.90 + snL * 0.30);
    headBone.add(jaw);

    addEyes(headBone, hR * 0.60, hR * 0.20, hR * 0.58, Math.max(0.065, hR * 0.12));

    // orejas
    const earW = o.earW ?? 0.30;
    const earLen = o.earLen ?? hR * 1.0;
    const earTilt = o.earTilt ?? 0.26;
    for (const s of [-1, 1]) {
        let ear;
        if (o.earType === 'round') {
            ear = roundEar(hR, earW * 1.25, bodyMat, bellyMat, s);
            ear.position.set(s * hR * 0.56, hR * 0.72, -hR * 0.02);
        } else {
            ear = leafEar(hR, earW, earLen, o.earColor ? mat(o.earColor) : bodyMat, bellyMat, s, earTilt, o.earBack ?? -0.18);
            ear.position.set(s * hR * 0.52, hR * 0.70, -hR * 0.04);
        }
        headBone.add(ear);
    }

    // astas (huemul / pudu): arco con punta y garceta
    if (o.antlers) {
        const aMat = mat(o.antlerColor || 0x6d5a44, 0.78);
        for (const s of [-1, 1]) {
            const a = new THREE.Group();
            a.position.set(s * hR * 0.30, hR * 0.86, -hR * 0.10);
            a.rotation.z = -s * 0.26;
            a.rotation.x = -0.42;
            const beam = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, o.antlers, 8), aMat));
            beam.position.y = o.antlers / 2;
            a.add(beam);
            const tine = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.085, o.antlers * 0.52, 6), aMat));
            tine.position.set(s * 0.18, o.antlers * 0.56, 0.03);
            tine.rotation.z = -s * 0.75;
            a.add(tine);
            const tip = cone(0.05, o.antlers * 0.28, aMat, 6);
            tip.position.y = o.antlers * 1.02;
            a.add(tip);
            headBone.add(a);
        }
    }

    // parche de pecho (camélidos)
    if (o.chestPatch) {
        const patch = sphere(R * 0.58, bellyMat, 0.9, 1.05, 0.72, 12);
        patch.position.set(0, -R * 0.22 * bodyH, L * 0.40);
        rig.add(patch);
    }

    // ---------- patas articuladas ----------
    const legs = [];
    const upperLen = legLen * 0.56;
    const lowerLen = legLen * 0.44;
    const legDefs = [
        { x: -R * 0.55, z:  L * 0.30, hind: false, phase: 0 },
        { x:  R * 0.55, z:  L * 0.30, hind: false, phase: Math.PI },
        { x: -R * 0.56, z: -L * 0.32, hind: true,  phase: Math.PI },
        { x:  R * 0.56, z: -L * 0.32, hind: true,  phase: 0 },
    ];
    const paw = o.pawType === 'paw';
    for (const def of legDefs) {
        const hip = new THREE.Group();
        hip.position.set(def.x, -R * 0.22 * bodyH, def.z);
        rig.add(hip);

        const thick = def.hind ? (o.haunch ?? 1.25) : 1.0;
        const upper = loft('y', [
            { y: -upperLen, rx: legR * 0.56, rz: legR * 0.62 },
            { y: -upperLen * 0.62, rx: legR * 0.78 * thick, rz: legR * 0.86 * thick },
            { y: -upperLen * 0.24, rx: legR * 1.18 * thick, rz: legR * 1.22 * thick },
            { y: 0, rx: legR * 1.02 * thick, rz: legR * 1.05 * thick },
        ], bodyMat, 10);
        hip.add(upper);

        const knee = new THREE.Group();
        knee.position.y = -upperLen;
        hip.add(knee);

        const joint = sphere(legR * 0.68, bodyMat, 1, 0.9, 1.05, 10);
        knee.add(joint);

        const lowerMat = o.legSockColor ? sockMat : bodyMat;
        const lower = loft('y', [
            { y: -lowerLen, rx: legR * 0.38, rz: legR * 0.42 },
            { y: -lowerLen * 0.55, rx: legR * 0.46, rz: legR * 0.52 },
            { y: -lowerLen * 0.12, rx: legR * 0.62, rz: legR * 0.68 },
            { y: 0, rx: legR * 0.58, rz: legR * 0.62 },
        ], lowerMat, 10);
        knee.add(lower);

        if (paw) {
            const pawMesh = loft('y', [
                { y: -legR * 0.58, rx: legR * 0.82, rz: legR * 1.0, z: legR * 0.34 },
                { y: -legR * 0.28, rx: legR * 1.02, rz: legR * 1.22, z: legR * 0.30 },
                { y: 0, rx: legR * 0.72, rz: legR * 0.72, z: legR * 0.08 },
            ], lowerMat, 10);
            pawMesh.position.y = -lowerLen;
            knee.add(pawMesh);
            for (const t of [-1, 1]) {
                const toe = sphere(legR * 0.34, lowerMat, 1, 0.72, 1.15, 8);
                toe.position.set(t * legR * 0.36, -lowerLen - legR * 0.40, legR * 1.14);
                knee.add(toe);
            }
        } else {
            const hoof = loft('y', [
                { y: -legR * 1.18, rx: legR * 0.62, rz: legR * 0.88, z: legR * 0.22 },
                { y: -legR * 0.72, rx: legR * 0.50, rz: legR * 0.62, z: legR * 0.10 },
                { y: 0, rx: legR * 0.44, rz: legR * 0.48, z: 0 },
            ], hoofMat, 8);
            hoof.position.y = -lowerLen;
            knee.add(hoof);
        }

        const baseHip = def.hind ? 0.12 : -0.02;
        const baseKnee = def.hind ? -0.18 : 0.04;
        hip.rotation.x = baseHip;
        knee.rotation.x = baseKnee;
        legs.push({ hip, knee, baseHip, baseKnee, hind: def.hind, phase: def.phase });
    }

    // ---------- cola ----------
    const tailBone = new THREE.Group();
    tailBone.position.set(0, R * 0.26 * bodyH, -L * 0.47);
    tailBone.rotation.x = o.tailDroop ?? -0.3;
    rig.add(tailBone);

    const tailType = o.tailType || (o.tailBushy ? 'bushy' : (o.tailLen > R * 3 ? 'long' : 'short'));
    if (tailType === 'bushy') {
        const tL = o.tailLen, Rt = o.tailR * 1.9;
        const tipLen = tL * 0.30;
        const main = loft('z', [
            { z: -tL + tipLen, rx: Rt * 0.95, ry: Rt * 0.92, y: 0.10 * Rt },
            { z: -tL * 0.48, rx: Rt * 1.18, ry: Rt * 1.10, y: 0.22 * Rt },
            { z: -tL * 0.16, rx: Rt * 0.76, ry: Rt * 0.72, y: 0.08 * Rt },
            { z: 0, rx: Rt * 0.42, ry: Rt * 0.44, y: 0 },
        ], bodyMat, 12);
        tailBone.add(main);
        const tipMat = mat(o.tailTipColor || 0xf2ece0, 0.9);
        const tip = loft('z', [
            { z: -tL, rx: Rt * 0.30, ry: Rt * 0.30, y: 0.28 * Rt },
            { z: -tL + tipLen * 0.55, rx: Rt * 0.82, ry: Rt * 0.80, y: 0.16 * Rt },
            { z: -tL + tipLen * 1.06, rx: Rt * 0.98, ry: Rt * 0.95, y: 0.10 * Rt },
        ], tipMat, 12);
        tailBone.add(tip);
    } else if (tailType === 'long') {
        const tL = o.tailLen, tR = o.tailR;
        const tail = loft('z', [
            { z: -tL, rx: tR * 0.50, ry: tR * 0.50, y: R * 0.42 },
            { z: -tL * 0.72, rx: tR * 0.82, ry: tR * 0.82, y: R * 0.05 },
            { z: -tL * 0.38, rx: tR * 0.92, ry: tR * 0.92, y: -R * 0.24 },
            { z: -tL * 0.08, rx: tR * 1.05, ry: tR * 1.05, y: -R * 0.05 },
            { z: 0, rx: tR * 0.86, ry: tR * 0.86, y: 0 },
        ], o.tailTipColor ? bodyMat : bodyMat, 10);
        tailBone.add(tail);
        if (o.tailTipColor) {
            const tMat = mat(o.tailTipColor, 0.88);
            const tip = sphere(tR * 1.15, tMat, 1, 1, 1.5, 10);
            tip.position.set(0, R * 0.42, -tL);
            tailBone.add(tip);
        }
    } else {
        const tail = loft('z', [
            { z: -o.tailLen, rx: o.tailR * 0.32, ry: o.tailR * 0.32 },
            { z: -o.tailLen * 0.55, rx: o.tailR * 0.85, ry: o.tailR * 0.85 },
            { z: 0, rx: o.tailR * 1.0, ry: o.tailR * 1.0 },
        ], bodyMat, 8);
        tailBone.add(tail);
    }

    const baseNeck = neckBone.rotation.x;
    const baseHead = headBone.rotation.x;
    const tailBaseX = tailBone.rotation.x;

    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 6.2 * speed + (o.phase || 0);
            const amp = moving ? (o.gaitAmp ?? 0.46) : 0.012;
            for (const leg of legs) {
                const sw = Math.sin(ph + leg.phase);
                const lift = Math.max(0, Math.cos(ph + leg.phase + 0.35));
                leg.hip.rotation.x = leg.baseHip + sw * amp;
                leg.knee.rotation.x = leg.baseKnee - lift * amp * (leg.hind ? 1.25 : 0.95);
            }
            rig.position.y = bodyY + (moving ? Math.abs(Math.sin(ph)) * 0.11 : Math.sin(t * 1.25) * 0.022);
            rig.rotation.x = moving ? Math.sin(ph * 2) * 0.022 : 0;
            rig.rotation.z = moving ? Math.sin(ph) * 0.015 : 0;
            neckBone.rotation.x = baseNeck + Math.sin(ph * 2 + 0.8) * (moving ? 0.045 : 0.02) + (moving ? 0 : Math.sin(t * 1.1) * 0.015);
            headBone.rotation.x = baseHead + Math.sin(ph * 2 + 1.8) * (moving ? 0.035 : 0.025);
            headBone.rotation.y = Math.sin(t * (moving ? 1.1 : 0.55) + 0.6) * (moving ? 0.06 : 0.18);
            tailBone.rotation.y = Math.sin(t * 1.8 + ph * 0.35) * (o.tailWag ?? 0.22);
            tailBone.rotation.x = tailBaseX + Math.sin(t * 1.2 + 0.4) * 0.05;
        }
    };
}

// ============================================================
// CONDOR ANDINO - gran envergadura, collar blanco y cabeza calva
// ============================================================
function createCondor() {
    const group = new THREE.Group();
    const black = mat(0x1b1a1d, 0.82);
    const dark = mat(0x0e0e11, 0.78);
    const white = mat(0xf2efe6, 0.9);
    const skin = mat(0xc9765f, 0.8);
    const beakMat = mat(0xe8d8b2, 0.55);
    const eyeMat = mat(0x080808, 0.2);

    const rig = new THREE.Group();
    group.add(rig);

    // cuerpo loft: pecho robusto y cola afinada
    const body = loft('z', [
        { z: -1.85, rx: 0.42, ry: 0.36, y: 0.02 },
        { z: -1.35, rx: 0.72, ry: 0.62, y: 0.04 },
        { z: -0.65, rx: 0.92, ry: 0.80, y: 0.06 },
        { z:  0.10, rx: 1.02, ry: 0.86, y: 0.10 },
        { z:  0.85, rx: 0.98, ry: 0.82, y: 0.16 },
        { z:  1.35, rx: 0.78, ry: 0.66, y: 0.22 },
        { z:  1.65, rx: 0.46, ry: 0.42, y: 0.28 },
    ], black, 16);
    rig.add(body);

    // collar / gorguera blanca
    const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.32, 10, 20), white);
    ruff.castShadow = true;
    ruff.rotation.x = Math.PI / 2 - 0.35;
    ruff.position.set(0, 0.44, 1.52);
    rig.add(ruff);
    const bib = sphere(0.62, white, 0.95, 0.72, 0.72, 12);
    bib.position.set(0, -0.05, 1.56);
    rig.add(bib);

    // cuello calvo arrugado
    const neck = loft('z', [
        { z: 0, rx: 0.40, ry: 0.40 },
        { z: 0.34, rx: 0.30, ry: 0.30, y: 0.05 },
        { z: 0.64, rx: 0.27, ry: 0.27, y: 0.12 },
        { z: 0.86, rx: 0.30, ry: 0.30, y: 0.18 },
    ], skin, 12);
    neck.position.set(0, 0.42, 1.58);
    neck.rotation.x = -0.28;
    rig.add(neck);
    for (const k of [-1, 1]) {
        const wrinkle = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 6, 14), mat(0xa85f4d, 0.85));
        wrinkle.castShadow = true;
        wrinkle.position.set(0, 0.50 + 0.03 * k, 1.88 + 0.17 * k);
        wrinkle.rotation.x = -0.28 + Math.PI / 2;
        rig.add(wrinkle);
    }

    // cabeza y pico ganchudo
    const head = new THREE.Group();
    head.position.set(0, 0.67, 2.46);
    rig.add(head);
    const skull = sphere(0.37, skin, 0.92, 0.92, 1.05, 14);
    head.add(skull);
    const brow = sphere(0.20, mat(0x9c5444, 0.85), 1.15, 0.45, 0.8, 8);
    brow.position.set(0, 0.12, 0.22);
    head.add(brow);
    const beak = loft('z', [
        { z: 0.22, rx: 0.20, ry: 0.22, y: -0.02 },
        { z: 0.52, rx: 0.15, ry: 0.16, y: -0.08 },
        { z: 0.78, rx: 0.08, ry: 0.09, y: -0.20 },
        { z: 0.84, rx: 0.025, ry: 0.03, y: -0.31 },
    ], beakMat, 10);
    head.add(beak);
    for (const s of [-1, 1]) {
        const eye = sphere(0.06, eyeMat, 1, 1, 1, 8);
        eye.position.set(s * 0.24, 0.08, 0.30);
        head.add(eye);
    }

    // alas con huesos, coberteras y primarias en abanico
    function makeWing(side) {
        const w = new THREE.Group();
        w.position.set(side * 0.72, 0.24, 0.28);
        const span = 6.6;
        const xs = [];
        const t = [0, 0.16, 0.38, 0.62, 0.84, 1.0];
        for (const p of t) xs.push(side * span * p);
        if (side < 0) xs.reverse();
        const profile = {
            0:    { ry: 0.34, rz: 1.05, z:  0.10 },
            0.16: { ry: 0.30, rz: 1.42, z: -0.05 },
            0.38: { ry: 0.23, rz: 1.32, z: -0.22 },
            0.62: { ry: 0.17, rz: 1.02, z: -0.40 },
            0.84: { ry: 0.12, rz: 0.66, z: -0.58 },
            1.0:  { ry: 0.07, rz: 0.28, z: -0.76 },
        };
        const sections = xs.map((x, i) => {
            const p = profile[t[i]];
            return { x, ry: p.ry, rz: p.rz, z: p.z };
        });
        const arm = loft('x', sections, dark, 10);
        w.add(arm);

        // coberteras blancas/negras cerca del cuerpo
        const cover = loft('x', [
            { x: side * 0.05, ry: 0.20, rz: 0.92, z: 0.16 },
            { x: side * 0.55, ry: 0.18, rz: 1.12, z: 0.02 },
            { x: side * 1.05, ry: 0.14, rz: 0.88, z: -0.10 },
        ].sort((a, b) => a.x - b.x), black, 8);
        w.add(cover);

        // primarias largas "dedos" en el borde posterior
        for (let i = 0; i < 7; i++) {
            const len = 2.9 - i * 0.30 + (i % 2) * 0.12;
            const f = featherGeo(len, 0.30, 0.045, i % 2 ? black : dark);
            f.position.set(side * span * (0.34 + i * 0.092), -0.02 - i * 0.008, -0.42 - i * 0.03);
            f.rotation.y = side * (Math.PI - 0.34 - i * 0.125);
            f.rotation.x = 0.06;
            w.add(f);
        }
        // coberteras secundarias
        for (let i = 0; i < 4; i++) {
            const f = featherGeo(1.75 - i * 0.1, 0.36, 0.05, black);
            f.position.set(side * span * (0.12 + i * 0.075), 0.02, -0.62);
            f.rotation.y = side * (Math.PI - 0.12 - i * 0.06);
            w.add(f);
        }
        rig.add(w);
        return w;
    }
    const wingL = makeWing(-1);
    const wingR = makeWing(1);

    // cola en abanico
    for (let i = -3; i <= 3; i++) {
        const f = featherGeo(2.2 - Math.abs(i) * 0.16, 0.30, 0.05, dark);
        f.position.set(i * 0.26, 0.05, -1.70);
        f.rotation.y = Math.PI + i * 0.16;
        f.rotation.x = -0.10;
        rig.add(f);
    }

    return {
        group,
        animate(t) {
            const glide = 0.5 + 0.5 * Math.sin(t * 0.42);
            const flap = (Math.sin(t * 2.4) * 0.34 + 0.10) * (0.30 + glide * 0.70);
            wingR.rotation.z = flap;
            wingL.rotation.z = -flap;
            wingR.rotation.x = wingL.rotation.x = Math.sin(t * 1.3) * 0.07;
            wingR.rotation.y = 0.05 * flap;
            wingL.rotation.y = -0.05 * flap;
            rig.rotation.x = Math.sin(t * 1.1) * 0.045;
            rig.rotation.z = Math.sin(t * 0.8) * 0.07;
            rig.position.y = Math.sin(t * 1.6) * 0.22;
            head.rotation.y = Math.sin(t * 0.9) * 0.12;
            head.rotation.x = Math.sin(t * 1.2 + 0.7) * 0.05;
        }
    };
}

// ============================================================
// PINGUINO (Humboldt / rey / magallanico)
// ============================================================
function createPenguin(color = 'humboldt') {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    const black = mat(0x15171b, 0.82);
    const white = mat(0xf4f1e9, 0.9);
    const beakColor = color === 'king' ? 0xe58b2f : (color === 'magellanic' ? 0x2a2a2c : 0xdb7a37);
    const footColor = color === 'king' ? 0x2a2a2c : 0xe08736;
    const beakMat = mat(beakColor, 0.55);
    const footMat = mat(footColor, 0.7);
    const eyeMat = mat(0x07090c, 0.2);

    // cuerpo: torpedo erguido con pecho pronunciado
    const body = loft('y', [
        { y: 0.30, rx: 0.62, rz: 0.52, z: 0.05 },
        { y: 0.62, rx: 0.88, rz: 0.74, z: 0.10 },
        { y: 1.15, rx: 1.02, rz: 0.88, z: 0.14 },
        { y: 1.80, rx: 1.06, rz: 0.92, z: 0.14 },
        { y: 2.45, rx: 0.98, rz: 0.84, z: 0.10 },
        { y: 2.95, rx: 0.82, rz: 0.70, z: 0.04 },
        { y: 3.30, rx: 0.64, rz: 0.56, z: 0.0 },
        { y: 3.48, rx: 0.50, rz: 0.46, z: 0.0 },
    ], black, 16);
    rig.add(body);

    // pecho/vientre blanco en relieve
    const belly = loft('y', [
        { y: 0.32, rx: 0.44, rz: 0.40, z: 0.42 },
        { y: 0.70, rx: 0.66, rz: 0.54, z: 0.40 },
        { y: 1.25, rx: 0.78, rz: 0.60, z: 0.42 },
        { y: 1.85, rx: 0.80, rz: 0.62, z: 0.42 },
        { y: 2.40, rx: 0.74, rz: 0.56, z: 0.38 },
        { y: 2.88, rx: 0.58, rz: 0.44, z: 0.30 },
        { y: 3.14, rx: 0.40, rz: 0.32, z: 0.24 },
    ], white, 14);
    rig.add(belly);

    if (color === 'king') {
        // pecho superior dorado y parches auriculares naranjos
        const gold = mat(0xf0a53a, 0.75);
        const glow = sphere(0.34, gold, 1.5, 0.9, 0.5, 10);
        glow.position.set(0, 3.02, 0.56);
        rig.add(glow);
        for (const s of [-1, 1]) {
            const patch = sphere(0.26, mat(0xf2a537, 0.7), 0.62, 1.35, 0.45, 10);
            patch.position.set(s * 0.66, 4.22, 0.12);
            patch.rotation.z = s * 0.25;
            rig.add(patch);
        }
    }

    // cabeza
    const head = new THREE.Group();
    head.position.set(0, 3.95, 0.06);
    rig.add(head);
    const skull = sphere(0.74, black, 0.92, 0.95, 1.0, 16);
    head.add(skull);

    if (color === 'humboldt') {
        // parche blanco que rodea el ojo y baja a la garganta
        for (const s of [-1, 1]) {
            const patch = sphere(0.30, white, 0.52, 0.95, 0.72, 10);
            patch.position.set(s * 0.47, -0.05, 0.46);
            head.add(patch);
        }
        const chin = sphere(0.34, white, 1.05, 0.55, 0.6, 10);
        chin.position.set(0, -0.36, 0.50);
        head.add(chin);
    } else if (color === 'magellanic') {
        // anillo blanco del cuello y menton blanco
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.14, 8, 20), white);
        band.castShadow = true;
        band.rotation.x = Math.PI / 2;
        band.position.set(0, 3.48, 0.06);
        rig.add(band);
        for (const s of [-1, 1]) {
            const patch = sphere(0.24, white, 0.55, 0.85, 0.65, 10);
            patch.position.set(s * 0.44, 0.02, 0.48);
            head.add(patch);
        }
        const chin = sphere(0.28, white, 0.95, 0.5, 0.55, 8);
        chin.position.set(0, -0.36, 0.46);
        head.add(chin);
    }

    // pico
    const beakLen = color === 'king' ? 0.72 : 0.56;
    const beak = loft('z', [
        { z: 0, rx: 0.20, ry: 0.20, y: -0.02 },
        { z: beakLen * 0.52, rx: 0.15, ry: 0.14, y: -0.05 },
        { z: beakLen, rx: 0.045, ry: 0.055, y: -0.12 },
    ], beakMat, 10);
    beak.position.set(0, -0.08, 0.58);
    head.add(beak);
    for (const s of [-1, 1]) {
        const eye = sphere(0.072, eyeMat, 1, 1, 1, 10);
        eye.position.set(s * 0.34, 0.12, 0.56);
        head.add(eye);
        const shine = sphere(0.024, mat(0xffffff, 0.1), 1, 1, 1, 6);
        shine.position.set(s * 0.36, 0.17, 0.61);
        head.add(shine);
    }

    // aletas / flippers
    const flippers = [];
    for (const s of [-1, 1]) {
        const fg = new THREE.Group();
        fg.position.set(s * 0.90, 2.72, 0.08);
        const flipper = loft('y', [
            { y: -1.55, rx: 0.07, rz: 0.11, x: s * 0.38, z: -0.08 },
            { y: -1.12, rx: 0.14, rz: 0.085, x: s * 0.26, z: -0.03 },
            { y: -0.58, rx: 0.18, rz: 0.10, x: s * 0.10, z: 0.02 },
            { y: 0, rx: 0.15, rz: 0.12, x: 0, z: 0 },
        ], black, 10);
        fg.add(flipper);
        fg.rotation.z = s * 0.12;
        rig.add(fg);
        flippers.push({ g: fg, side: s, baseZ: s * 0.12 });
    }

    // patas palmeadas
    for (const s of [-1, 1]) {
        const foot = loft('y', [
            { y: -0.12, rx: 0.26, rz: 0.44, x: s * 0.36, z: 0.18 },
            { y: -0.02, rx: 0.22, rz: 0.34, x: s * 0.34, z: 0.08 },
            { y: 0.10, rx: 0.15, rz: 0.20, x: s * 0.30, z: 0 },
        ], footMat, 10);
        rig.add(foot);
        for (let i = -1; i <= 1; i++) {
            const toe = sphere(0.085, footMat, 0.75, 0.5, 1.15, 6);
            toe.position.set(s * 0.36 + i * 0.13, -0.05, 0.52);
            rig.add(toe);
        }
    }

    // cola corta
    const tail = cone(0.24, 0.55, black, 8);
    tail.rotation.x = Math.PI / 2 + 0.55;
    tail.position.set(0, 0.52, -0.62);
    rig.add(tail);

    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 4.8 * speed;
            const waddle = moving ? Math.sin(ph) * 0.055 : 0;
            rig.rotation.z = waddle;
            rig.rotation.x = moving ? Math.sin(ph * 2) * 0.025 + 0.05 : 0.03;
            rig.position.y = moving ? Math.abs(Math.sin(ph)) * 0.07 : Math.sin(t * 1.2) * 0.018;
            head.rotation.y = Math.sin(t * (moving ? 0.9 : 0.45)) * (moving ? 0.10 : 0.22);
            head.rotation.x = Math.sin(t * 1.3 + 0.5) * 0.035;
            for (const f of flippers) {
                const spread = moving ? 0.26 + Math.sin(ph + (f.side > 0 ? 0 : Math.PI)) * 0.10 : 0.10;
                f.g.rotation.z = f.baseZ + f.side * spread;
                f.g.rotation.x = Math.sin(ph * 1.0 + 0.4) * (moving ? 0.10 : 0.02);
            }
        }
    };
}

// ============================================================
// FLAMENCO (chileno / andino)
// ============================================================
function createFlamenco(andino = false) {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    const feather = mat(andino ? 0xf2a6ad : 0xf6bac6, 0.88);
    const wingMat = mat(andino ? 0xc94d6c : 0xdc6f8c, 0.85);
    const legMat = mat(0xd8a0a4, 0.7);
    const beakMat = mat(0xf1e4d4, 0.55);
    const blackMat = mat(0x17161a, 0.65);
    const eyeMat = mat(0x07090c, 0.2);

    // cuerpo: elipse compacta con cuello emergente adelante
    const body = loft('z', [
        { z: -2.05, rx: 0.40, ry: 0.36, y: 3.28 },
        { z: -1.55, rx: 0.82, ry: 0.78, y: 3.34 },
        { z: -0.85, rx: 1.06, ry: 1.00, y: 3.38 },
        { z: -0.10, rx: 1.10, ry: 1.04, y: 3.40 },
        { z:  0.62, rx: 0.94, ry: 0.94, y: 3.46 },
        { z:  1.12, rx: 0.66, ry: 0.68, y: 3.54 },
        { z:  1.38, rx: 0.36, ry: 0.40, y: 3.62 },
    ], feather, 16);
    rig.add(body);

    // alas plegadas con capa de coberteras
    for (const s of [-1, 1]) {
        const wing = sphere(0.82, wingMat, 0.34, 0.84, 1.36, 12);
        wing.position.set(s * 0.88, 3.50, -0.12);
        wing.rotation.x = 0.10;
        rig.add(wing);
        const covert = sphere(0.55, feather, 0.28, 0.62, 1.15, 10);
        covert.position.set(s * 0.97, 3.62, 0.02);
        rig.add(covert);
    }

    // cola de plumas
    for (const s of [-1, 0, 1]) {
        const f = featherGeo(1.35, 0.26, 0.05, wingMat);
        f.position.set(s * 0.22, 3.34, -1.92);
        f.rotation.y = Math.PI + s * 0.18;
        f.rotation.x = -0.12;
        rig.add(f);
    }

    // cuello en S con tres segmentos articulados
    const neck1 = new THREE.Group();
    neck1.position.set(0, 3.74, 0.94);
    neck1.rotation.x = -0.62;
    rig.add(neck1);
    const neckMesh1 = loft('z', [
        { z: -0.20, rx: 0.33, ry: 0.35 },
        { z: 0.38, rx: 0.25, ry: 0.26 },
        { z: 0.88, rx: 0.21, ry: 0.21 },
    ], feather, 10);
    neck1.add(neckMesh1);

    const neck2 = new THREE.Group();
    neck2.position.set(0, 0, 0.84);
    neck2.rotation.x = 1.02;
    neck1.add(neck2);
    const neckMesh2 = loft('z', [
        { z: -0.16, rx: 0.21, ry: 0.21 },
        { z: 0.42, rx: 0.18, ry: 0.18 },
        { z: 0.92, rx: 0.17, ry: 0.17 },
    ], feather, 10);
    neck2.add(neckMesh2);

    const neck3 = new THREE.Group();
    neck3.position.set(0, 0, 0.88);
    neck3.rotation.x = -0.78;
    neck2.add(neck3);
    const neckMesh3 = loft('z', [
        { z: -0.10, rx: 0.17, ry: 0.17 },
        { z: 0.40, rx: 0.16, ry: 0.16 },
        { z: 0.62, rx: 0.18, ry: 0.18 },
    ], feather, 10);
    neck3.add(neckMesh3);

    // cabeza
    const headBone = new THREE.Group();
    headBone.position.set(0, 0, 0.62);
    headBone.rotation.x = 0.38;
    neck3.add(headBone);
    const head = sphere(0.34, feather, 0.92, 0.92, 1.08, 14);
    head.position.z = 0.10;
    headBone.add(head);
    for (const s of [-1, 1]) {
        const eye = sphere(0.048, eyeMat, 1, 1, 1, 8);
        eye.position.set(s * 0.21, 0.09, 0.28);
        headBone.add(eye);
        const shine = sphere(0.016, mat(0xffffff, 0.1), 1, 1, 1, 6);
        shine.position.set(s * 0.225, 0.115, 0.315);
        headBone.add(shine);
    }

    // pico curvado hacia abajo con punta negra
    const beak = loft('z', [
        { z: 0.26, rx: 0.20, ry: 0.19, y: -0.03 },
        { z: 0.52, rx: 0.17, ry: 0.16, y: -0.05 },
        { z: 0.72, rx: 0.13, ry: 0.11, y: -0.14 },
    ], beakMat, 10);
    headBone.add(beak);
    const beakTip = loft('z', [
        { z: 0.70, rx: 0.135, ry: 0.115, y: -0.13 },
        { z: 0.90, rx: 0.10, ry: 0.075, y: -0.27 },
        { z: 0.98, rx: 0.025, ry: 0.025, y: -0.42 },
    ], blackMat, 10);
    headBone.add(beakTip);

    // patas zancudas con rodilla y pie palmeado
    const legs = [];
    for (const s of [-1, 1]) {
        const hip = new THREE.Group();
        hip.position.set(s * 0.42, 2.98, 0.02);
        rig.add(hip);
        const upperLen = 1.28, lowerLen = 1.20;
        const upper = loft('y', [
            { y: -upperLen, rx: 0.075, rz: 0.08 },
            { y: -upperLen * 0.5, rx: 0.095, rz: 0.10 },
            { y: 0, rx: 0.17, rz: 0.16 },
        ], legMat, 8);
        hip.add(upper);
        const knee = new THREE.Group();
        knee.position.y = -upperLen;
        hip.add(knee);
        const joint = sphere(0.12, legMat, 1, 1.15, 1.1, 8);
        knee.add(joint);
        const lower = loft('y', [
            { y: -lowerLen, rx: 0.06, rz: 0.065 },
            { y: -lowerLen * 0.45, rx: 0.07, rz: 0.075 },
            { y: 0, rx: 0.08, rz: 0.085 },
        ], legMat, 8);
        knee.add(lower);
        const foot = loft('y', [
            { y: -0.10, rx: 0.23, rz: 0.36, z: 0.10 },
            { y: 0.0, rx: 0.15, rz: 0.22, z: 0.04 },
            { y: 0.08, rx: 0.085, rz: 0.09, z: 0 },
        ], legMat, 8);
        foot.position.y = -lowerLen;
        knee.add(foot);
        for (const k of [-1, 0, 1]) {
            const toe = sphere(0.075, legMat, 0.7, 0.45, 1.5, 6);
            toe.position.set(k * 0.14, -lowerLen - 0.06, 0.46 + Math.abs(k) * -0.02);
            knee.add(toe);
        }
        hip.rotation.x = s > 0 ? -0.04 : 0.05;
        knee.rotation.x = s > 0 ? 0.08 : -0.02;
        legs.push({ hip, knee, side: s, baseHip: hip.rotation.x, baseKnee: knee.rotation.x });
    }

    const baseN1 = neck1.rotation.x;
    const baseN2 = neck2.rotation.x;
    const baseN3 = neck3.rotation.x;
    const baseHead = headBone.rotation.x;

    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 3.6 * speed;
            for (let i = 0; i < legs.length; i++) {
                const leg = legs[i];
                const sw = Math.sin(ph + i * Math.PI);
                leg.hip.rotation.x = leg.baseHip + (moving ? sw * 0.22 : 0);
                leg.knee.rotation.x = leg.baseKnee + (moving ? Math.max(0, Math.cos(ph + i * Math.PI)) * 0.38 : 0);
            }
            rig.position.y = moving ? Math.abs(Math.sin(ph)) * 0.06 : Math.sin(t * 1.1) * 0.015;
            const sway = Math.sin(t * 0.9 + 0.3);
            neck1.rotation.x = baseN1 + (moving ? Math.sin(ph * 2) * 0.03 : Math.sin(t * 0.8) * 0.025);
            neck2.rotation.x = baseN2 + (moving ? Math.sin(ph * 2 + 0.6) * 0.05 : Math.sin(t * 0.8 + 0.5) * 0.03);
            neck3.rotation.x = baseN3 + (moving ? Math.sin(ph * 2 + 1.2) * 0.05 : Math.sin(t * 0.8 + 1.0) * 0.03);
            headBone.rotation.x = baseHead + Math.sin(t * 1.2) * 0.05;
            headBone.rotation.y = sway * (moving ? 0.07 : 0.18);
            neck1.rotation.y = sway * 0.06;
        }
    };
}

// ============================================================
// Fabrica publica
// ============================================================
export function createAnimal(kind) {
    switch (kind) {
        case 'vicuna':
            return createQuadruped({
                bodyLen: 8.0, bodyR: 1.22, bodyH: 0.98, legLen: 5.5, legR: 0.25,
                neckLen: 3.15, neckR: 0.40, neckAngle: 1.02,
                headR: 0.53, snoutLen: 0.52, snoutW: 0.50,
                earLen: 1.12, earW: 0.24, earTilt: 0.22, earBack: -0.10,
                bodyColor: 0xc6935a, bellyColor: 0xf3e7cf,
                hoofColor: 0x5a4632, chestPatch: true, mane: true, maneColor: 0xb07f4b,
                tailLen: 0.95, tailR: 0.22, tailDroop: -0.42, tailWag: 0.18,
                haunch: 1.18, gaitAmp: 0.44,
            });
        case 'guanaco':
            return createQuadruped({
                bodyLen: 8.5, bodyR: 1.42, bodyH: 1.0, legLen: 6.1, legR: 0.29,
                neckLen: 3.45, neckR: 0.47, neckAngle: 0.98,
                headR: 0.60, snoutLen: 0.56, snoutW: 0.52,
                earLen: 0.98, earW: 0.27, earTilt: 0.24, earBack: -0.16,
                bodyColor: 0x96683e, bellyColor: 0xeadbc0,
                hoofColor: 0x3f3124, chestPatch: true, mane: true, maneColor: 0x845a34,
                tailLen: 1.05, tailR: 0.25, tailDroop: -0.38, tailWag: 0.2,
                haunch: 1.2, gaitAmp: 0.42,
            });
        case 'puma':
            return createQuadruped({
                bodyLen: 7.4, bodyR: 1.66, bodyH: 0.92, legLen: 2.75, legR: 0.37,
                neckLen: 1.45, neckR: 0.68, neckAngle: 0.26,
                headR: 0.82, snoutLen: 0.52, snoutW: 0.66,
                earType: 'round', earW: 0.40, earLen: 0.42,
                bodyColor: 0xb88854, bellyColor: 0xead3b0,
                hoofColor: 0x7d5a38, pawType: 'paw', legSockColor: 0xb88854,
                tailType: 'long', tailLen: 5.2, tailR: 0.23, tailDroop: 0.18, tailWag: 0.32,
                tailTipColor: 0x3d2c1f,
                haunch: 1.32, gaitAmp: 0.5,
            });
        case 'huemul':
            return createQuadruped({
                bodyLen: 6.3, bodyR: 1.34, bodyH: 0.98, legLen: 3.45, legR: 0.25,
                neckLen: 1.65, neckR: 0.50, neckAngle: 0.55,
                headR: 0.62, snoutLen: 0.52, snoutW: 0.54,
                earLen: 1.10, earW: 0.38, earTilt: 0.42, earBack: -0.12,
                bodyColor: 0x86552f, bellyColor: 0xdcbb90,
                hoofColor: 0x2f241a, antlers: 1.9, antlerColor: 0x7a654c,
                tailLen: 0.65, tailR: 0.24, tailDroop: 0.42, tailWag: 0.3,
                haunch: 1.22, gaitAmp: 0.44,
            });
        case 'pudu':
            return createQuadruped({
                bodyLen: 4.7, bodyR: 1.05, bodyH: 0.98, legLen: 2.25, legR: 0.20,
                neckLen: 0.95, neckR: 0.40, neckAngle: 0.32,
                headR: 0.52, snoutLen: 0.36, snoutW: 0.50,
                earLen: 0.78, earW: 0.34, earTilt: 0.40, earBack: -0.14,
                bodyColor: 0x6a452a, bellyColor: 0xc9a57e,
                hoofColor: 0x241c14, antlers: 0.7, antlerColor: 0x6d5a44,
                tailLen: 0.30, tailR: 0.18, tailDroop: 0.35, tailWag: 0.35,
                haunch: 1.2, gaitAmp: 0.48,
            });
        case 'zorro':
        case 'zorro-gris': {
            const gris = kind === 'zorro-gris';
            return createQuadruped({
                bodyLen: 5.5, bodyR: 1.02, bodyH: 0.94, legLen: 2.15, legR: 0.21,
                neckLen: 1.15, neckR: 0.40, neckAngle: 0.34,
                headR: 0.56, snoutLen: 0.78, snoutW: 0.44,
                earLen: 1.0, earW: 0.38, earTilt: 0.20, earBack: -0.08,
                bodyColor: gris ? 0x99938b : 0xbf7c42,
                bellyColor: gris ? 0xe9e4da : 0xf2e4cf,
                darkColor: gris ? 0x6f6a64 : 0x7f4a24,
                hoofColor: 0x2c2219, legSockColor: 0x2f241c, pawType: 'paw',
                tailType: 'bushy', tailLen: 3.0, tailR: 0.36,
                tailDroop: 0.16, tailWag: 0.32,
                tailTipColor: 0xf5f0e6,
                haunch: 1.16, gaitAmp: 0.50,
            });
        }
        case 'condor':
            return createCondor();
        case 'pinguino':
            return createPenguin('humboldt');
        case 'pinguino-rey':
            return createPenguin('king');
        case 'pinguino-magallanes':
            return createPenguin('magellanic');
        case 'flamenco':
            return createFlamenco(false);
        case 'flamenco-andino':
            return createFlamenco(true);
        default:
            return createQuadruped({
                bodyLen: 7.0, bodyR: 1.3, bodyH: 0.98, legLen: 3.4, legR: 0.26,
                neckLen: 1.8, neckR: 0.5, neckAngle: 0.5,
                headR: 0.6, snoutLen: 0.45, earLen: 0.85,
                bodyColor: 0xa87a4f, bellyColor: 0xe8d5b8,
            });
    }
}
