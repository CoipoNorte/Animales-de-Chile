// ============================================================
// INTERFAZ: ficha de region, tarjetas, dialogos y navegacion.
// Usa R (data.js) y window.Chile3D (scene3d.js). La interfaz funciona
// aunque el mapa 3D no cargue.
// ============================================================

const $ = id => document.getElementById(id);
let current = -1;

// ------------------------------------------------------------
// Navegacion entre regiones
// ------------------------------------------------------------
function goTo(idx) {
    idx = Math.max(0, Math.min(idx, R.length - 1));
    if (idx === current) return;
    const first = current < 0;
    current = idx;
    const r = R[idx];

    document.documentElement.style.setProperty('--region', r.col);
    $('regionName').textContent = r.name;
    $('regionMeta').textContent = (r.num === 'RM' ? 'Santiago' : 'Región ' + r.num) + ' · ' + r.clim;
    $('regionDesc').textContent = r.desc;
    $('btnPrev').disabled = idx === 0;
    $('btnNext').disabled = idx === R.length - 1;
    renderCards(r);

    $('regionList').querySelector('[aria-current]')?.removeAttribute('aria-current');
    $('regionList').children[idx].firstElementChild.setAttribute('aria-current', 'true');
    markMinimap();
    if (!first) $('hint').classList.add('gone');
    history.replaceState(null, '', '#' + r.id);
    window.Chile3D?.setActiveRegion(idx);
}
const step = d => goTo(current + d);

$('btnPrev').addEventListener('click', () => step(-1));
$('btnNext').addEventListener('click', () => step(1));

// Rueda / trackpad: un gesto = una region (la inercia no encadena saltos)
let wheelSum = 0, wheelLock = 0, wheelLast = 0;
$('stage').addEventListener('wheel', e => {
    e.preventDefault();
    const now = performance.now();
    if (now - wheelLast > 180) wheelSum = 0;
    wheelLast = now;
    if (now < wheelLock) {
        if (Math.abs(e.deltaY) < 50) wheelLock = Math.max(wheelLock, now + 160);   // inercia del trackpad
        return;
    }
    wheelSum += e.deltaMode ? e.deltaY * 30 : e.deltaY;
    if (Math.abs(wheelSum) > 40) {
        step(Math.sign(wheelSum));
        wheelSum = 0;
        wheelLock = now + 480;
    }
}, { passive: false });

addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const jump = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key]
        ?? (e.key === ' ' && e.target === document.body ? 1 : 0);
    if (jump) step(jump);
    else if (e.key === 'Home') goTo(0);
    else if (e.key === 'End') goTo(R.length - 1);
    else return;
    e.preventDefault();
});

// ------------------------------------------------------------
// Tarjetas de animales
// ------------------------------------------------------------
function photo(img, a) {
    img.classList.remove('missing');
    img.onerror = () => img.classList.add('missing');
    img.alt = a.nombre;
    img.src = a.img;
}

function renderCards(r) {
    const ul = $('cards');
    // primero la especie que esta caminando en el mapa
    const star = r.modelo.nombre;
    const list = [...r.animales].sort((a, b) => (b.nombre === star) - (a.nombre === star));
    ul.replaceChildren(...list.map((a, i) => {
        const li = document.createElement('li'), b = document.createElement('button'), img = new Image(250, 188), name = document.createElement('span');
        b.className = 'card';
        img.loading = i < 4 ? 'eager' : 'lazy';
        img.decoding = 'async';
        photo(img, a);
        img.alt = '';
        name.textContent = a.nombre;
        b.append(img, name);
        if (a.nombre === star) {
            const tag = document.createElement('em');
            tag.textContent = 'En el mapa';
            b.append(tag);
        }
        b.addEventListener('click', () => openAnimal(a));
        li.append(b);
        return li;
    }));
    ul.scrollTo({ left: 0, top: 0 });
}

function openAnimal(a) {
    photo($('animalImg'), a);
    $('animalName').textContent = a.nombre;
    $('animalDesc').textContent = a.desc;
    const others = R.map((r, i) => i).filter(i => i !== current && R[i].animales.some(x => x.nombre === a.nombre));
    $('animalAlso').parentElement.hidden = !others.length;
    $('animalAlso').replaceChildren(...others.map(i => {
        const b = document.createElement('button');
        b.textContent = R[i].name;
        b.addEventListener('click', () => { $('animalDialog').close(); goTo(i); });
        return b;
    }));
    open($('animalDialog'));
}

// ------------------------------------------------------------
// Dialogos (el 3D se pausa mientras estan abiertos)
// ------------------------------------------------------------
function open(d) {
    d.showModal();
    d.scrollTop = 0;
    window.Chile3D?.setPaused(true);
}
document.querySelectorAll('dialog').forEach(d => {
    d.addEventListener('close', () => window.Chile3D?.setPaused(false));
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
});

$('regionList').append(...R.map((r, i) => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.style.setProperty('--c', r.col);
    const name = document.createElement('strong'), info = document.createElement('span');
    name.textContent = r.name;
    info.textContent = r.clim + ' · ' + r.modelo.nombre;
    b.append(name, info);
    b.addEventListener('click', () => { $('regionsDialog').close(); goTo(i); });
    li.append(b);
    return li;
}));
$('btnRegions').addEventListener('click', () => {
    open($('regionsDialog'));
    $('regionList').children[current]?.scrollIntoView({ block: 'center' });
});
$('btnLogo').addEventListener('click', () => {
    $('posterImg').src = 'img/ui/afiche.webp';      // se descarga solo si se abre
    open($('posterDialog'));
});

// ------------------------------------------------------------
// Minimapa: silueta de Chile que se puede recorrer con el dedo
// ------------------------------------------------------------
let miniPaths = [], miniMid = [];
function buildMinimap({ minimap, bounds: b }) {
    const pad = 6, w = b.maxX - b.minX + pad * 2, h = b.maxZ - b.minZ + pad * 2, NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', [b.minX - pad, b.minZ - pad, w, h].join(' '));
    miniPaths = minimap.map((rings, i) => {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', rings.map(r => 'M' + r.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z').join(''));
        const zs = rings.flat().map(q => q[1]);
        miniMid[i] = ((Math.min(...zs) + Math.max(...zs)) / 2 - b.minZ + pad) / h;
        svg.append(p);
        return p;
    });
    const box = $('minimap');
    box.replaceChildren(svg);
    const pick = e => {
        const rc = svg.getBoundingClientRect(), y = (e.clientY - rc.top) / rc.height;
        let best = 0;
        miniMid.forEach((m, i) => { if (Math.abs(m - y) < Math.abs(miniMid[best] - y)) best = i; });
        goTo(best);
    };
    box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); pick(e); });
    box.addEventListener('pointermove', e => { if (box.hasPointerCapture(e.pointerId)) pick(e); });
    markMinimap();
}
function markMinimap() {
    miniPaths.forEach((p, i) => p.classList.toggle('on', i === current));
    miniPaths[current]?.parentNode.append(miniPaths[current]);   // el trazo activo queda encima
}

// ------------------------------------------------------------
// Conexion con el mapa 3D
// ------------------------------------------------------------
function connect3D() {
    window.Chile3D.setup({
        canvas: $('scene3d'),
        regions: R,
        start: current,
        callbacks: {
            onReady(info) {
                clearTimeout(slowTimer);
                $('loader').classList.add('gone');
                buildMinimap(info);
                window.Chile3D.setActiveRegion(current);
            },
            onError: fail3D,
            onNav: step,
            onSelect: goTo,
            onAnimal() {
                const r = R[current];
                openAnimal(r.animales.find(a => a.nombre === r.modelo.nombre));
            },
            onHover(idx, x, y) {
                const t = $('tooltip');
                t.classList.toggle('show', idx >= 0);
                if (idx < 0) return;
                t.textContent = R[idx].name;
                const b = $('stage').getBoundingClientRect();
                t.style.transform = `translate(${x - b.left}px, ${y - b.top}px) translate(-50%, -150%)`;
            },
        },
    });
}
function fail3D() {
    clearTimeout(slowTimer);
    $('loader').classList.remove('gone');
    $('loaderText').textContent = location.protocol === 'file:'
        ? 'El mapa 3D necesita un servidor local. Mira el README.'
        : 'No se pudo mostrar el mapa 3D en este equipo. Igual puedes recorrer las regiones.';
}
const slowTimer = setTimeout(() => {
    if (location.protocol === 'file:' || !window.Chile3D) fail3D();
}, 12000);

if (window.Chile3D) connect3D();
else addEventListener('chile3d:available', connect3D, { once: true });

goTo(Math.max(0, R.findIndex(r => '#' + r.id === location.hash)));
