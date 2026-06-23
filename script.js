// ============================================================
// MAPA INTERACTIVO DE CHILE - Logica principal
// ============================================================

// --- Variables globales ---
let svgDoc = null;
let svgPaths = [];
let curIdx = -1;

// --- Elementos del DOM ---
const svgObj = document.getElementById('svgObj');
const mapArea = document.querySelector('.map-area');
const listItems = document.querySelectorAll('#rl li');
const tt = document.getElementById('tt');
const ttN = document.getElementById('ttN');
const ttC = document.getElementById('ttC');

// --- Deteccion de capacidad hover ---
const canHover = matchMedia('(hover:hover) and (pointer:fine)').matches;

// ============================================================
// TOOLTIP
// ============================================================

function hideTooltip() {
    tt.classList.remove('show');
    tt.style.left = '-9999px';
    tt.style.top = '-9999px';
}

// ============================================================
// CARGA DEL SVG Y CONFIGURACION DE REGIONES
// ============================================================

svgObj.addEventListener('load', function() {
    svgDoc = svgObj.contentDocument;
    svgPaths = Array.from(svgDoc.querySelectorAll('path[id]'));

    // Aplicar colores y estilos iniciales
    svgPaths.forEach(p => {
        const c = COLORS[p.id];
        if (!c) return;
        p.style.cssText = 'fill:' + c + ';stroke:rgba(255,255,255,.12);stroke-width:.5;cursor:pointer;transition:all .5s';
    });

    // Configurar interacciones por region
    svgPaths.forEach(p => {
        const r = R.find(x => x.id === p.id);
        if (!r) return;

        // Eventos de hover (solo en desktop)
        if (canHover) {
            p.addEventListener('mouseenter', () => {
                ttN.textContent = r.name;
                ttC.textContent = r.clim;
                tt.classList.add('show');
                p.style.filter = 'brightness(1.4) saturate(1.4) drop-shadow(0 0 10px rgba(255,255,255,.25))';
                p.style.stroke = 'rgba(255,255,255,.8)';
                p.style.strokeWidth = '1.5';
                p.style.opacity = '1';
            });

            p.addEventListener('mousemove', e => {
                const b = tt.getBoundingClientRect();
                let x = e.clientX - b.width / 2;
                let y = e.clientY - b.height - 12;
                if (x < 5) x = 5;
                if (x + b.width > innerWidth - 5) x = innerWidth - b.width - 5;
                if (y < 5) y = e.clientY + 18;
                tt.style.left = x + 'px';
                tt.style.top = y + 'px';
            });

            p.addEventListener('mouseleave', () => {
                hideTooltip();
                applyFocus(curIdx);
            });
        }

        // Click para navegar a la region
        p.addEventListener('click', () => {
            hideTooltip();
            const i = R.findIndex(x => x.id === p.id);
            if (i >= 0) scrollToRegion(i);
        });
    });

    onScroll();
});

// ============================================================
// ENFOQUE Y NAVEGACION DE REGIONES
// ============================================================

function applyFocus(idx) {
    if (!svgDoc || idx < 0) return;
    const id = R[idx].id;

    svgPaths.forEach(p => {
        if (p.id === id) {
            p.style.opacity = '1';
            p.style.filter = 'brightness(1.3) saturate(1.3) drop-shadow(0 0 6px rgba(255,255,255,.15))';
            p.style.stroke = 'rgba(255,255,255,.6)';
            p.style.strokeWidth = '1.2';
        } else {
            p.style.opacity = '.2';
            p.style.filter = 'saturate(.3)';
            p.style.stroke = 'rgba(255,255,255,.08)';
            p.style.strokeWidth = '.3';
        }
    });
}

function focusRegion(idx) {
    if (idx === curIdx || !svgDoc) return;
    curIdx = idx;

    const r = R[idx];
    const path = svgDoc.getElementById(r.id);
    if (!path) return;

    // Calcular zoom y posicion
    const bb = path.getBBox();
    const cx = bb.x + bb.width / 2;
    const cy = bb.y + bb.height / 2;
    const a = bb.width * bb.height;
    let z = a < 100 ? 9 : a < 400 ? 6 : a < 1500 ? 4 : a < 4000 ? 3 : a < 10000 ? 2 : 1.3;

    const vw = mapArea.clientWidth;
    const vh = mapArea.clientHeight;
    const px = cx * (612 / 612.5365);
    const py = cy * (709 / 708.72205);

    svgObj.style.transform = 'translate(' + (vw/2 - px*z) + 'px,' + (vh/2 - py*z) + 'px) scale(' + z + ')';

    // Aplicar enfoque visual
    applyFocus(idx);

    // Actualizar sidebar
    listItems.forEach(li => li.classList.remove('active'));
    const al = document.querySelector('[data-r="' + r.id + '"]');
    if (al) {
        al.classList.add('active');
        al.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    // Actualizar tarjeta de informacion
    document.getElementById('icN').textContent = r.num;
    document.getElementById('icNm').innerHTML = '<span class="idot" style="background:' + r.col + '"></span>' + r.name;
    document.getElementById('icCl').textContent = r.clim;
    document.getElementById('icDs').textContent = r.desc;
    document.getElementById('ic').classList.add('show');
    document.getElementById('animalDetail').classList.remove('show');

    hideTooltip();
    spawnAnimals(r, vw, vh);
    updateMobileNav();
}

function scrollToRegion(idx) {
    idx = Math.max(0, Math.min(idx, R.length - 1));
    const ms = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: ((idx + .5) / R.length) * ms, behavior: 'smooth' });
}

// ============================================================
// SCROLL Y BARRA DE PROGRESO
// ============================================================

function onScroll() {
    const s = scrollY;
    const ms = document.documentElement.scrollHeight - innerHeight;
    const p = Math.min(Math.max(s / ms, 0), 1);

    document.getElementById('pf').style.height = (p * 100) + '%';
    document.getElementById('sh').classList.toggle('gone', p > .01);
    focusRegion(Math.min(Math.floor(p * R.length), R.length - 1));
}

let ticking = false;
addEventListener('scroll', () => {
    if (!ticking) {
        requestAnimationFrame(() => {
            onScroll();
            ticking = false;
        });
        ticking = true;
    }
});

// Navegacion con scroll del mouse (throttled)
let lastWheel = 0;
addEventListener('wheel', e => {
    e.preventDefault();
    const n = Date.now();
    if (n - lastWheel < 350) return;
    lastWheel = n;
    const i = curIdx >= 0 ? curIdx : 0;
    scrollToRegion(i + (e.deltaY > 0 ? 1 : -1));
}, { passive: false });

// Navegacion con teclado
addEventListener('keydown', e => {
    const i = curIdx >= 0 ? curIdx : 0;
    let h = true;
    switch (e.key) {
        case 'ArrowDown': case 'ArrowRight': case 'PageDown': case ' ': scrollToRegion(i + 1); break;
        case 'ArrowUp': case 'ArrowLeft': case 'PageUp': scrollToRegion(i - 1); break;
        case 'Home': scrollToRegion(0); break;
        case 'End': scrollToRegion(R.length - 1); break;
        default: h = false;
    }
    if (h) e.preventDefault();
});

// Navegacion tactil (swipe)
let touchY = 0, touchDone = false;
addEventListener('touchstart', e => {
    touchY = e.touches[0].clientY;
    touchDone = false;
    hideTooltip();
}, { passive: true });

addEventListener('touchmove', e => {
    hideTooltip();
    if (touchDone) return;
    const d = touchY - e.touches[0].clientY;
    if (Math.abs(d) > 40) {
        touchDone = true;
        scrollToRegion((curIdx >= 0 ? curIdx : 0) + (d > 0 ? 1 : -1));
    }
}, { passive: true });

addEventListener('touchend', () => { touchDone = false; });

// Click en items del sidebar
listItems.forEach(li => {
    li.addEventListener('click', () => {
        const i = R.findIndex(x => x.id === li.dataset.r);
        if (i >= 0) scrollToRegion(i);
    });
});

// ============================================================
// ANIMALES - CARRUSEL Y DETALLE
// ============================================================

let carouselAnimals = [];
let carouselPage = 0;
const CAROUSEL_SIZE = 3;

function spawnAnimals(r, vw, vh) {
    const c = document.getElementById('animalsContainer');
    c.innerHTML = '';
    if (!r.animales || !r.animales.length) return;

    carouselAnimals = r.animales;
    carouselPage = 0;

    // Crear contenedor del carrusel
    const wrap = document.createElement('div');
    wrap.className = 'animal-carousel';
    wrap.style.right = (isMobile() ? 12 : 20) + 'px';

    // Flecha superior
    const btnUp = document.createElement('button');
    btnUp.className = 'carousel-arrow carousel-arrow-up';
    btnUp.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 5l-7 8h14z" fill="currentColor"/></svg>';
    btnUp.addEventListener('click', e => {
        e.stopPropagation();
        carouselNav(-1);
    });

    // Contenedor de cards
    const cards = document.createElement('div');
    cards.className = 'carousel-cards';
    cards.id = 'carouselCards';

    // Flecha inferior
    const btnDown = document.createElement('button');
    btnDown.className = 'carousel-arrow carousel-arrow-down';
    btnDown.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 19l-7-8h14z" fill="currentColor"/></svg>';
    btnDown.addEventListener('click', e => {
        e.stopPropagation();
        carouselNav(1);
    });

    // Indicador de página
    const indicator = document.createElement('div');
    indicator.className = 'carousel-indicator';
    indicator.id = 'carouselIndicator';

    wrap.appendChild(btnUp);
    wrap.appendChild(cards);
    wrap.appendChild(btnDown);
    wrap.appendChild(indicator);
    c.appendChild(wrap);

    renderCarousel();
    setTimeout(() => wrap.classList.add('show'), 100);
}

function renderCarousel() {
    const cards = document.getElementById('carouselCards');
    const indicator = document.getElementById('carouselIndicator');
    if (!cards) return;

    cards.innerHTML = '';
    const start = carouselPage * CAROUSEL_SIZE;
    const slice = carouselAnimals.slice(start, start + CAROUSEL_SIZE);
    const totalPages = Math.ceil(carouselAnimals.length / CAROUSEL_SIZE);

    // Actualizar visibilidad de flechas
    const wrap = cards.closest('.animal-carousel');
    if (wrap) {
        const btnUp = wrap.querySelector('.carousel-arrow-up');
        const btnDown = wrap.querySelector('.carousel-arrow-down');
        if (btnUp) btnUp.style.opacity = carouselPage > 0 ? '1' : '.2';
        if (btnDown) btnDown.style.opacity = carouselPage < totalPages - 1 ? '1' : '.2';
    }

    // Renderizar cards visibles
    slice.forEach((a, i) => {
        const b = document.createElement('div');
        b.className = 'animal-bubble';
        b.innerHTML = '<img src="' + a.img + '" alt="' + a.nombre + '" onerror="this.style.background=\'rgba(126,200,227,.1)\'"><div class="ab-name">' + a.nombre + '</div>';
        b.addEventListener('click', e => {
            e.stopPropagation();
            hideTooltip();
            showAnimalDetail(a, b);
        });
        cards.appendChild(b);
        setTimeout(() => b.classList.add('show'), 150 + i * 120);
    });

    // Actualizar indicador
    if (indicator) {
        indicator.innerHTML = '';
        for (let i = 0; i < totalPages; i++) {
            const dot = document.createElement('span');
            dot.className = 'carousel-dot' + (i === carouselPage ? ' active' : '');
            dot.addEventListener('click', e => {
                e.stopPropagation();
                carouselPage = i;
                renderCarousel();
            });
            indicator.appendChild(dot);
        }
    }
}

function carouselNav(dir) {
    const totalPages = Math.ceil(carouselAnimals.length / CAROUSEL_SIZE);
    const next = carouselPage + dir;
    if (next < 0 || next >= totalPages) return;
    carouselPage = next;
    renderCarousel();
}

function showAnimalDetail(a, el) {
    const d = document.getElementById('animalDetail');
    const rc = el.getBoundingClientRect();

    document.getElementById('adImg').src = a.img;
    document.getElementById('adName').textContent = a.nombre;
    document.getElementById('adDesc').textContent = a.desc;

    hideTooltip();

    if (isMobile()) {
        d.style.left = '12px';
        d.style.top = 'auto';
        d.style.bottom = '72px';
    } else {
        let l = rc.left - 390;
        let t = rc.top;
        if (l < 290) { l = rc.left; t = rc.bottom + 10; }
        if (t + 320 > innerHeight) t = innerHeight - 340;
        if (t < 10) t = 10;
        if (l < 290) l = 290;
        d.style.left = l + 'px';
        d.style.top = t + 'px';
    }

    d.classList.add('show');
}

// Cerrar detalle de animal
document.getElementById('adClose').addEventListener('click', e => {
    e.stopPropagation();
    document.getElementById('animalDetail').classList.remove('show');
});

document.addEventListener('click', e => {
    if (!e.target.closest('.animal-bubble') && !e.target.closest('.animal-detail')) {
        document.getElementById('animalDetail').classList.remove('show');
    }
});

// ============================================================
// UTILIDADES
// ============================================================

function isMobile() {
    return innerWidth <= 850;
}

// ============================================================
// NAVEGACION MOBILE
// ============================================================

function mobileNavigate(dir) {
    scrollToRegion((curIdx >= 0 ? curIdx : 0) + dir);
}

function updateMobileNav() {
    if (!isMobile()) return;
    const i = curIdx >= 0 ? curIdx : 0;
    const r = R[i];
    if (!r) return;

    const nm = document.getElementById('mobileRegionName');
    const nu = document.getElementById('mobileRegionNum');
    if (nm) nm.textContent = r.name;
    if (nu) nu.textContent = (i + 1) + ' / ' + R.length;

    const bp = document.getElementById('btnPrev');
    const bn = document.getElementById('btnNext');
    if (bp) bp.disabled = i === 0;
    if (bn) bn.disabled = i === R.length - 1;

    const ml = document.querySelectorAll('#rlMobile li');
    ml.forEach(li => li.classList.remove('active'));
    const am = document.querySelector('#rlMobile [data-r="' + r.id + '"]');
    if (am) am.classList.add('active');
}

addEventListener('scroll', () => {
    if (isMobile()) {
        updateMobileNav();
        hideTooltip();
    }
});

addEventListener('resize', () => {
    if (innerWidth <= 850) hideTooltip();
});

// ============================================================
// PANEL DE REGIONES MOBILE
// ============================================================

const mrb = document.getElementById('mobileRegionsBtn');
const mrp = document.getElementById('mobileRegionsPanel');
const pc = document.getElementById('panelClose');

if (mrb) mrb.addEventListener('click', () => {
    hideTooltip();
    mrp.classList.add('open');
});

if (pc) pc.addEventListener('click', () => mrp.classList.remove('open'));

document.querySelectorAll('#rlMobile li').forEach(li => {
    li.addEventListener('click', () => {
        const i = R.findIndex(x => x.id === li.dataset.r);
        if (i >= 0) {
            scrollToRegion(i);
            mrp.classList.remove('open');
        }
    });
});

// ============================================================
// EXPORTACION GLOBAL
// ============================================================

window.mobileNavigate = mobileNavigate;
updateMobileNav();

// ============================================================
// LIGHTBOX LOGO
// ============================================================

const logoLightbox = document.getElementById('logoLightbox');
const logoImg = document.querySelector('.sidebar-logo');
const lightboxClose = document.getElementById('lightboxClose');

if (logoImg) {
    logoImg.addEventListener('click', () => {
        logoLightbox.classList.add('show');
    });
}

if (lightboxClose) {
    lightboxClose.addEventListener('click', () => {
        logoLightbox.classList.remove('show');
    });
}

if (logoLightbox) {
    logoLightbox.addEventListener('click', (e) => {
        if (e.target === logoLightbox) {
            logoLightbox.classList.remove('show');
        }
    });
}

addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && logoLightbox.classList.contains('show')) {
        logoLightbox.classList.remove('show');
    }
});
