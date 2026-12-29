// ============================================================
// FAUNA 3D DE CHILE - modelos procedurales con Three.js
// Cada animal tiene malla (geometrias), esqueleto (Bone /
// SkinnedMesh) y una animacion de caminar, aletear o nadar.
// ============================================================

import * as THREE from 'three';

const mat = (color, roughness = 0.85) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });

const shadowOn = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    return mesh;
};

function sphere(r, m, sx = 1, sy = 1, sz = 1, seg = 12) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 2)), m);
    mesh.scale.set(sx, sy, sz);
    return shadowOn(mesh);
}

function capsuleZ(r, len, m, radial = 10) {
    const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len), 4, radial);
    g.rotateX(Math.PI / 2);
    return shadowOn(new THREE.Mesh(g, m));
}

function capsuleY(r, len, m, radial = 10) {
    const g = new THREE.CapsuleGeometry(r, Math.max(0.01, len), 4, radial);
    return shadowOn(new THREE.Mesh(g, m));
}

function cone(r, h, m, radial = 10) {
    return shadowOn(new THREE.Mesh(new THREE.ConeGeometry(r, h, radial), m));
}

function box(w, h, d, m) {
    return shadowOn(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m));
}

function addEyes(parent, x, y, z, r = 0.11, m = mat(0x0a0a0a, 0.4)) {
    for (const s of [-1, 1]) {
        const eye = sphere(r, m, 1, 1, 1, 8);
        eye.position.set(s * x, y, z);
        parent.add(eye);
    }
}

// Torso con skinning real: la malla se deforma entre el hueso
// de la cadera (rootBone) y el del pecho (spineBone).
function skinnedTorso(len, r, m, rootBone, spineBone) {
    const g = new THREE.CapsuleGeometry(r, len, 4, 10);
    g.rotateX(Math.PI / 2);
    const pos = g.attributes.position;
    const si = [];
    const sw = [];
    const half = len * 0.38;
    for (let i = 0; i < pos.count; i++) {
        const t = THREE.MathUtils.smoothstep(pos.getZ(i), -half, half);
        si.push(0, 1, 0, 0);
        sw.push(1 - t, t, 0, 0);
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const mesh = new THREE.SkinnedMesh(g, m);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    mesh.add(rootBone);
    mesh.bind(new THREE.Skeleton([rootBone, spineBone]));
    return mesh;
}

// ============================================================
// CUADRUPEDOS: vicuna/guanaco, puma, huemul/pudu, zorro
// ============================================================
function createQuadruped(o) {
    const group = new THREE.Group();
    const bodyMat = mat(o.bodyColor);
    const bellyMat = mat(o.bellyColor || o.bodyColor);
    const hoofMat = mat(o.hoofColor || 0x2a211a);
    const noseMat = mat(0x161212, 0.4);

    const bodyY = o.legLen + o.legR * 1.2 + o.bodyR * 0.3;
    const rig = new THREE.Group();
    rig.position.y = bodyY;
    group.add(rig);

    // --- esqueleto ---
    const rootBone = new THREE.Bone();          // cadera
    const spineBone = new THREE.Bone();         // pecho
    spineBone.position.z = o.bodyLen * 0.28;
    rootBone.add(spineBone);
    const neckBone = new THREE.Bone();
    neckBone.position.set(0, o.bodyR * 0.35, o.bodyLen * 0.42);
    spineBone.add(neckBone);
    const headBone = new THREE.Bone();
    headBone.position.set(0, 0, o.neckLen);
    neckBone.add(headBone);

    // --- malla del torso (SkinnedMesh) ---
    const torso = skinnedTorso(o.bodyLen * 0.62, o.bodyR, bodyMat, rootBone, spineBone);
    torso.scale.set(0.92, o.bodyH || 0.95, 1);
    rig.add(torso);

    // vientre claro
    const belly = sphere(o.bodyR * 0.82, bellyMat, 0.82, 0.55, o.bodyLen / (o.bodyR * 2) * 0.6, 10);
    belly.position.set(0, -o.bodyR * 0.38, 0.1);
    rig.add(belly);

    // cuello
    neckBone.rotation.x = -o.neckAngle;
    const neck = capsuleZ(o.neckR, o.neckLen * 0.85, bodyMat);
    neck.position.z = o.neckLen * 0.5;
    neckBone.add(neck);

    // cabeza
    headBone.rotation.x = o.neckAngle * 0.82;
    const headR = o.headR;
    const head = sphere(headR, bodyMat, 1, 0.95, 1.1);
    headBone.add(head);
    const snout = capsuleZ(headR * 0.48, o.snoutLen || headR * 0.7, bellyMat);
    snout.position.set(0, -headR * 0.18, headR * 0.95);
    headBone.add(snout);
    const nose = sphere(headR * 0.2, noseMat, 1, 0.8, 0.8, 8);
    nose.position.set(0, -headR * 0.14, headR * 1.5 + (o.snoutLen || 0));
    headBone.add(nose);

    // orejas
    for (const s of [-1, 1]) {
        const ear = cone(headR * (o.earW || 0.28), o.earLen || headR * 0.9, bodyMat, 8);
        ear.position.set(s * headR * 0.6, headR * (0.82 + (o.earLen || 0) * 0.35), -headR * 0.1);
        ear.rotation.z = -s * (o.earTilt || 0.25);
        ear.rotation.x = -0.1;
        headBone.add(ear);
    }
    addEyes(headBone, headR * 0.62, headR * 0.22, headR * 0.55, Math.max(0.07, headR * 0.11));

    // astas (huemul / pudo)
    if (o.antlers) {
        for (const s of [-1, 1]) {
            const a = new THREE.Group();
            a.position.set(s * headR * 0.38, headR * 0.85, -headR * 0.05);
            a.rotation.z = -s * 0.28;
            a.rotation.x = -0.35;
            const beam = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, o.antlers, 6), hoofMat));
            beam.position.y = o.antlers / 2;
            a.add(beam);
            const tine = shadowOn(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, o.antlers * 0.5, 6), hoofMat));
            tine.position.set(s * 0.22, o.antlers * 0.58, 0.05);
            tine.rotation.z = -s * 0.7;
            a.add(tine);
            headBone.add(a);
        }
    }

    // melena / cuello claro (vicuna, guanaco)
    if (o.chestPatch) {
        const patch = sphere(o.bodyR * 0.55, bellyMat, 0.9, 1.0, 0.8, 10);
        patch.position.set(0, -o.bodyR * 0.15, o.bodyLen * 0.38);
        rig.add(patch);
    }

    // --- patas (bones hijos de la cadera) ---
    const legs = [];
    const legPos = [
        [-o.bodyR * 0.62, -o.bodyLen * 0.32],
        [o.bodyR * 0.62, -o.bodyLen * 0.32],
        [-o.bodyR * 0.6, o.bodyLen * 0.3],
        [o.bodyR * 0.6, o.bodyLen * 0.3],
    ];
    legPos.forEach(([x, z]) => {
        const hip = new THREE.Bone();
        hip.position.set(x, -o.bodyR * 0.3, z);
        rootBone.add(hip);
        const leg = capsuleY(o.legR, o.legLen, bodyMat, 8);
        leg.position.y = -o.legLen / 2 - o.legR * 0.2;
        hip.add(leg);
        const foot = sphere(o.legR * 1.25, hoofMat, 1, 0.72, 1.3, 8);
        foot.position.set(0, -o.legLen - o.legR * 0.2, o.legR * 0.35);
        hip.add(foot);
        legs.push(hip);
    });

    // --- cola ---
    const tailBone = new THREE.Bone();
    tailBone.position.set(0, o.bodyR * 0.3, -o.bodyLen * 0.46);
    rootBone.add(tailBone);
    tailBone.rotation.x = o.tailDroop ?? -0.25;
    const tail = capsuleZ(o.tailR, o.tailLen, bodyMat, 8);
    tail.position.z = -o.tailLen * 0.5;
    tailBone.add(tail);
    if (o.tailBushy) {
        const tuft = sphere(o.tailR * 1.9, bodyMat, 0.9, 0.9, 1.7, 8);
        tuft.position.z = -o.tailLen;
        tailBone.add(tuft);
    }

    const neckBase = neckBone.rotation.x;
    const headBase = headBone.rotation.x;

    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 6.2 * speed + (o.phase || 0);
            const amp = moving ? 0.52 : 0.015;
            // galope diagonal: 0 con 3, 1 con 2
            for (let i = 0; i < legs.length; i++) {
                const pair = (i === 0 || i === 3) ? 0 : Math.PI;
                legs[i].rotation.x = Math.sin(ph + pair) * amp;
            }
            rig.position.y = bodyY + (moving ? Math.abs(Math.sin(ph)) * 0.13 : Math.sin(t * 1.3) * 0.025);
            rootBone.rotation.x = moving ? Math.sin(ph * 2) * 0.025 : 0;
            neckBone.rotation.x = neckBase + Math.sin(ph * 2 + 0.8) * (moving ? 0.05 : 0.02);
            headBone.rotation.x = headBase + Math.sin(ph * 2 + 1.8) * (moving ? 0.04 : 0.03);
            headBone.rotation.y = Math.sin(t * (moving ? 1.1 : 0.5) + 0.6) * (moving ? 0.08 : 0.22);
            tailBone.rotation.y = Math.sin(t * 1.7 + ph * 0.35) * (o.tailWag ?? 0.25);
        }
    };
}

// ============================================================
// CONDOR ANDINO - planea con las alas extendidas
// ============================================================
function createCondor() {
    const group = new THREE.Group();
    const black = mat(0x1b1a1c, 0.8);
    const dark = mat(0x101012, 0.75);
    const white = mat(0xf3f1ea, 0.9);
    const skin = mat(0xcf7b63, 0.8);
    const beakMat = mat(0xe8d9b5, 0.6);

    const rig = new THREE.Group();
    group.add(rig);

    const body = sphere(0.85, black, 1.05, 0.78, 2.1, 14);
    rig.add(body);
    const chest = sphere(0.7, white, 0.95, 0.6, 1.0, 10);
    chest.position.set(0, -0.15, 1.25);
    rig.add(chest);

    // cuello y cabeza
    const neck = capsuleZ(0.42, 0.9, white, 10);
    neck.position.set(0, 0.35, 1.95);
    rig.add(neck);
    const ruff = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.28, 8, 16), white);
    ruff.castShadow = true;
    ruff.position.set(0, 0.42, 1.9);
    rig.add(ruff);
    const head = sphere(0.42, skin, 0.9, 0.95, 1.1, 12);
    head.position.set(0, 0.62, 2.75);
    rig.add(head);
    const beak = cone(0.24, 0.9, beakMat, 8);
    beak.rotation.x = Math.PI / 2 + 0.25;
    beak.position.set(0, 0.5, 3.3);
    rig.add(beak);
    addEyes(rig, 0.24, 0.72, 3.08, 0.07);

    // alas con huesos
    function wing(side) {
        const w = new THREE.Group();
        w.position.set(side * 0.75, 0.25, 0.35);
        const arm = box(3.9, 0.16, 1.7, black);
        arm.position.set(side * 2.0, 0, 0.15);
        w.add(arm);
        const cover = box(2.2, 0.13, 2.3, dark);
        cover.position.set(side * 1.2, 0.02, -0.35);
        w.add(cover);
        // primarias (dedos del ala)
        for (let i = 0; i < 6; i++) {
            const f = box(0.5, 0.08, 3.3, black);
            f.position.set(side * (3.1 + i * 0.36), 0.0, -1.25 - i * 0.16);
            f.rotation.y = side * (0.08 + i * 0.07);
            w.add(f);
        }
        rig.add(w);
        return w;
    }
    const wingL = wing(-1);
    const wingR = wing(1);

    // cola en abanico
    for (let i = -2; i <= 2; i++) {
        const f = box(0.5, 0.08, 2.1, dark);
        f.position.set(i * 0.38, 0.05, -2.35);
        f.rotation.y = i * 0.14;
        rig.add(f);
    }

    return {
        group,
        animate(t, moving) {
            const glide = 0.5 + 0.5 * Math.sin(t * 0.42);
            const flap = (Math.sin(t * 2.6) * 0.32 + 0.12) * (0.35 + glide * 0.65);
            wingR.rotation.z = flap;
            wingL.rotation.z = -flap;
            wingR.rotation.x = wingL.rotation.x = Math.sin(t * 1.3) * 0.08;
            rig.rotation.x = Math.sin(t * 1.1) * 0.05;
            rig.rotation.z = Math.sin(t * 0.8) * 0.08;
            rig.position.y = Math.sin(t * 1.6) * 0.2;
        }
    };
}

// ============================================================
// PINGUINO (de Humboldt / rey / magallanes)
// ============================================================
function createPenguin(color = 'humboldt') {
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    const black = mat(0x17191d, 0.8);
    const white = mat(0xf4f2ec, 0.9);
    const beakColor = color === 'king' ? 0xe08a2e : (color === 'magellanic' ? 0x2b2b2b : 0xd97a3c);
    const footColor = color === 'king' ? 0x2b2b2b : 0xe08a3a;
    const beakMat = mat(beakColor, 0.6);
    const footMat = mat(footColor, 0.7);

    const body = sphere(1.25, black, 0.92, 1.75, 0.9, 14);
    body.position.y = 2.55;
    rig.add(body);
    const belly = sphere(1.05, white, 0.78, 1.5, 0.55, 12);
    belly.position.set(0, 2.45, 0.62);
    rig.add(belly);
    const head = sphere(0.82, black, 1, 0.95, 1, 12);
    head.position.set(0, 4.55, 0.1);
    rig.add(head);
    // parches blancos de la cara
    for (const s of [-1, 1]) {
        const patch = sphere(0.36, white, 0.55, 1.0, 0.7, 8);
        patch.position.set(s * 0.42, 4.5, 0.58);
        rig.add(patch);
    }
    if (color === 'king') {
        for (const s of [-1, 1]) {
            const ear = sphere(0.26, mat(0xf0b23a, 0.7), 0.5, 1.1, 0.9, 8);
            ear.position.set(s * 0.62, 4.82, 0.25);
            rig.add(ear);
        }
    }
    const beak = cone(0.22, 0.95, beakMat, 8);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 4.42, 1.05);
    rig.add(beak);
    addEyes(rig, 0.3, 4.68, 0.72, 0.075);

    // aletas
    const flippers = [];
    for (const s of [-1, 1]) {
        const pivot = new THREE.Bone();
        pivot.position.set(s * 1.05, 3.25, 0.05);
        rig.add(pivot);
        const flip = sphere(0.26, black, 0.55, 1.9, 1.05, 8);
        flip.position.set(s * 0.32, -0.95, 0);
        pivot.add(flip);
        pivot.rotation.z = s * 0.28;
        flippers.push({ pivot, s });
    }
    // patas
    const feet = [];
    for (const s of [-1, 1]) {
        const pivot = new THREE.Group();
        pivot.position.set(s * 0.5, 0.18, 0.15);
        const foot = box(0.62, 0.14, 1.0, footMat);
        foot.position.z = 0.28;
        pivot.add(foot);
        rig.add(pivot);
        feet.push({ pivot, s });
    }

    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 5.2 * speed;
            const w = moving ? 0.13 : 0.015;
            rig.rotation.z = Math.sin(ph) * w;
            rig.position.y = moving ? Math.abs(Math.sin(ph)) * 0.12 : Math.sin(t * 1.4) * 0.03;
            feet.forEach(({ pivot, s }) => {
                pivot.rotation.x = moving ? Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 0.35 : 0;
            });
            flippers.forEach(({ pivot, s }) => {
                pivot.rotation.z = s * (0.28 + Math.sin(t * 2.2 + ph) * (moving ? 0.16 : 0.05));
            });
            head.rotation.y = Math.sin(t * 0.9) * 0.25;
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

    const feather = mat(andino ? 0xf0a3a8 : 0xf4b6c2, 0.88);
    const wingMat = mat(andino ? 0xd95f78 : 0xe98aa0, 0.85);
    const legMat = mat(0xd9a1a6, 0.7);
    const beakMat = mat(0xf3e6d6, 0.6);
    const blackMat = mat(0x1c1b1c, 0.6);

    const body = sphere(1.05, feather, 0.95, 0.9, 1.7, 14);
    body.position.y = 3.35;
    rig.add(body);
    // alas plegadas
    for (const s of [-1, 1]) {
        const wing = sphere(0.85, wingMat, 0.35, 0.8, 1.35, 10);
        wing.position.set(s * 0.88, 3.45, -0.15);
        rig.add(wing);
    }
    // cola
    const tail = cone(0.45, 1.2, wingMat, 8);
    tail.rotation.x = -Math.PI / 2 - 0.35;
    tail.position.set(0, 3.25, -1.85);
    rig.add(tail);

    // cuello en S con dos huesos
    const neck1 = new THREE.Bone();
    neck1.position.set(0, 3.75, 1.25);
    rig.add(neck1);
    neck1.rotation.x = -0.35;
    const neckMesh1 = capsuleZ(0.22, 1.25, feather, 8);
    neckMesh1.position.z = 0.65;
    neck1.add(neckMesh1);

    const neck2 = new THREE.Bone();
    neck2.position.set(0, 0, 1.35);
    neck1.add(neck2);
    neck2.rotation.x = 0.55;
    const neckMesh2 = capsuleZ(0.2, 1.15, feather, 8);
    neckMesh2.position.z = 0.58;
    neck2.add(neckMesh2);

    const headBone = new THREE.Bone();
    headBone.position.set(0, 0, 1.25);
    neck2.add(headBone);
    headBone.rotation.x = -0.25;
    const head = sphere(0.4, feather, 0.95, 0.95, 1.1, 10);
    headBone.add(head);
    const beak = cone(0.2, 1.0, beakMat, 8);
    beak.rotation.x = Math.PI / 2 + 0.45;
    beak.position.set(0, -0.2, 0.85);
    headBone.add(beak);
    const tip = sphere(0.15, blackMat, 0.7, 0.7, 1.4, 8);
    tip.position.set(0, -0.58, 1.45);
    tip.rotation.x = 0.45;
    headBone.add(tip);
    addEyes(headBone, 0.26, 0.12, 0.42, 0.065);

    // patas largas
    const legs = [];
    for (const s of [-1, 1]) {
        const hip = new THREE.Bone();
        hip.position.set(s * 0.42, 2.75, 0);
        rig.add(hip);
        const leg = capsuleY(0.085, 2.0, legMat, 6);
        leg.position.y = -1.05;
        hip.add(leg);
        const knee = sphere(0.13, legMat, 1, 1, 1, 8);
        knee.position.y = -1.0;
        hip.add(knee);
        const foot = box(0.36, 0.09, 0.62, legMat);
        foot.position.set(0, -2.08, 0.18);
        hip.add(foot);
        legs.push(hip);
    }

    return {
        group,
        animate(t, moving, speed = 1) {
            const ph = t * 3.4 * speed;
            rig.position.y = moving ? Math.abs(Math.sin(ph)) * 0.14 : Math.sin(t * 1.2) * 0.04;
            legs.forEach((hip, i) => {
                hip.rotation.x = moving ? Math.sin(ph + i * Math.PI) * 0.32 : 0;
            });
            // cabeceo de alimentacion
            const bob = Math.sin(t * 1.1) * 0.25;
            neck1.rotation.x = -0.35 + bob * 0.25;
            neck2.rotation.x = 0.55 - bob * 0.3;
            headBone.rotation.x = -0.25 + bob * 0.35;
            headBone.rotation.y = Math.sin(t * 0.7 + 1) * 0.3;
            tail.rotation.z = Math.sin(t * 1.5) * 0.12;
        }
    };
}

// ============================================================
// CATALOGO DE ESPECIES EMBLEMATICAS
// ============================================================
export function createAnimal(kind) {
    switch (kind) {
        case 'vicuna':
            return createQuadruped({
                bodyLen: 8, bodyR: 1.25, legLen: 5.6, legR: 0.26,
                neckLen: 3.6, neckR: 0.42, neckAngle: 1.05,
                headR: 0.55, snoutLen: 0.5, earLen: 1.15,
                bodyColor: 0xc79a62, bellyColor: 0xf1e3c6, hoofColor: 0x5a4632,
                chestPatch: true, tailLen: 1.1, tailR: 0.24, tailDroop: -0.4
            });
        case 'guanaco':
            return createQuadruped({
                bodyLen: 8.4, bodyR: 1.45, legLen: 6.2, legR: 0.3,
                neckLen: 3.8, neckR: 0.5, neckAngle: 1.0,
                headR: 0.62, snoutLen: 0.55, earLen: 0.95,
                bodyColor: 0x9a6d42, bellyColor: 0xe9dcc2, hoofColor: 0x3f3124,
                chestPatch: true, tailLen: 1.2, tailR: 0.28, tailDroop: -0.35
            });
        case 'puma':
            return createQuadruped({
                bodyLen: 7.4, bodyR: 1.65, bodyH: 0.92, legLen: 2.7, legR: 0.36,
                neckLen: 1.5, neckR: 0.68, neckAngle: 0.28,
                headR: 0.82, snoutLen: 0.45, earLen: 0.55, earW: 0.34,
                bodyColor: 0xb78a58, bellyColor: 0xe6cfa8, hoofColor: 0x8a633c,
                tailLen: 5.2, tailR: 0.2, tailDroop: -0.5, tailWag: 0.3
            });
        case 'huemul':
            return createQuadruped({
                bodyLen: 6.2, bodyR: 1.35, legLen: 3.4, legR: 0.25,
                neckLen: 1.8, neckR: 0.52, neckAngle: 0.55,
                headR: 0.62, snoutLen: 0.5, earLen: 1.05, earW: 0.34,
                bodyColor: 0x8b5a36, bellyColor: 0xd9b98f, hoofColor: 0x2f241a,
                antlers: 2.0, tailLen: 0.7, tailR: 0.24, tailDroop: 0.45
            });
        case 'pudu':
            return createQuadruped({
                bodyLen: 4.6, bodyR: 1.05, legLen: 2.3, legR: 0.2,
                neckLen: 1.1, neckR: 0.42, neckAngle: 0.35,
                headR: 0.52, snoutLen: 0.35, earLen: 0.75, earW: 0.3,
                bodyColor: 0x6f4a2f, bellyColor: 0xc7a27a, hoofColor: 0x241c14,
                antlers: 0.8, tailLen: 0.35, tailR: 0.2, tailDroop: 0.3
            });
        case 'zorro': {
            const a = createQuadruped({
                bodyLen: 5.6, bodyR: 1.05, legLen: 2.2, legR: 0.22,
                neckLen: 1.25, neckR: 0.42, neckAngle: 0.35,
                headR: 0.58, snoutLen: 0.62, earLen: 0.95, earW: 0.36,
                bodyColor: 0xc07f45, bellyColor: 0xf0e2cc, hoofColor: 0x3a2a1b,
                tailLen: 3.0, tailR: 0.36, tailDroop: -0.1, tailWag: 0.35, tailBushy: true
            });
            return a;
        }
        case 'zorro-gris': {
            const a = createQuadruped({
                bodyLen: 5.4, bodyR: 1.05, legLen: 2.2, legR: 0.22,
                neckLen: 1.25, neckR: 0.42, neckAngle: 0.35,
                headR: 0.58, snoutLen: 0.62, earLen: 0.95, earW: 0.36,
                bodyColor: 0x9b948c, bellyColor: 0xe6e1d8, hoofColor: 0x3a2a1b,
                tailLen: 3.0, tailR: 0.36, tailDroop: -0.1, tailWag: 0.35, tailBushy: true
            });
            return a;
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
                bodyLen: 7, bodyR: 1.3, legLen: 3.4, legR: 0.26,
                neckLen: 1.8, neckR: 0.5, neckAngle: 0.5,
                headR: 0.6, snoutLen: 0.45, earLen: 0.85,
                bodyColor: 0xa87a4f, bellyColor: 0xe8d5b8
            });
    }
}
