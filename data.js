// ============================================================
// DATOS DE REGIONES Y FAUNA DE CHILE
// Fuente de imagenes: Wikimedia Commons (CC/dominio publico)
// ============================================================

const R = [
    // --- XV REGION: ARICA Y PARINACOTA ---------------------
    {
        id: 'CL-AP',
        name: 'Arica y Parinacota',
        num: 'XV',
        clim: 'Desértico costero',
        col: '#C4956A',
        desc: 'Región más septentrional. Altiplano andino, valles y desierto costero.',
        modelo: { kind: 'vicuna', nombre: 'Vicuña' }, // especie 3D (kind de animals3d.js; nombre debe existir en animales)
        animales: [
            { nombre: 'Vicuña', img: 'img/vicuna.jpg', desc: 'Camélido silvestre de fibra finísima que vive sobre los 4.000 metros.' },
            { nombre: 'Flamenco Chileno', img: 'img/flamenco-chileno.jpg', desc: 'Ave rosada que habita lagunas altiplánicas sobre los 3.500 metros.' },
            { nombre: 'Suri', img: 'img/suri.jpg', desc: 'Ñandú petiso, ave corredora del altiplano andino.' },
            { nombre: 'Vizcacha de la Puna', img: 'img/vizcacha-de-la-puna.jpg', desc: 'Roedor social de pelaje denso que vive en colonias sobre zonas rocosas del altiplano.' },
            { nombre: 'Quirquincho de la Puna', img: 'img/quirquincho-de-la-puna.jpg', desc: 'Armadillo adaptado a la altura, con coraza ósea y pelaje rígido que excava buscando insectos.' },
            { nombre: 'Tagua Gigante', img: 'img/tagua-gigante.jpg', desc: 'Gallineta gigante de altiplano con frontal amarillo verdoso, habita lagunas sobre 4.000 m.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Felino solitario que recorre la precordillera y los valles altiplánicos.' },
            { nombre: 'Cóndor Andino', img: 'img/condor-andino.jpg', desc: 'Ave carroñera que aprovecha las corrientes de aire de los cañones andinos.' }
        ]
    },

    // --- I REGION: TARAPACA --------------------------------
    {
        id: 'CL-TA',
        name: 'Tarapacá',
        num: 'I',
        clim: 'Desértico',
        col: '#BF8C5A',
        desc: 'Pampa del Tamarugal, salitreras y geoglifos gigantes en el desierto.',
        modelo: { kind: 'guanaco', nombre: 'Guanaco' },
        animales: [
            { nombre: 'Guanaco', img: 'img/guanaco.jpg', desc: 'Camélido capaz de sobrevivir en el desierto gracias a la camanchaca.' },
            { nombre: 'Gaviota Garuma', img: 'img/gaviota-garuma.jpg', desc: 'Gaviota gris única que nidifica en pleno desierto interior.' },
            { nombre: 'Lobo Marino', img: 'img/lobo-marino.jpg', desc: 'Mamífero marino común en el litoral costero e islotes.' },
            { nombre: 'Cóndor Andino', img: 'img/condor-andino.jpg', desc: 'Ave carroñera de gran envergadura que sobrevuela los valles y la cordillera.' },
            { nombre: 'Taruca', img: 'img/taruca.jpg', desc: 'Cérvido andino de pelaje pardo que habita los pastizales de alta montaña.' },
            { nombre: 'Culebra de Cola Larga', img: 'img/culebra-de-cola-larga.jpg', desc: 'Serpiente endémica de Chile, esbelta y de coloración grisácea que se camufla en el desierto.' },
            { nombre: 'Flamenco Andino', img: 'img/flamenco-andino.jpg', desc: 'Ave rosada que habita salares y lagunas altoandinas de Tarapacá.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Felino esquivo que habita quebradas y laderas precordilleranas.' }
        ]
    },

    // --- II REGION: ANTOFAGASTA ----------------------------
    {
        id: 'CL-AN',
        name: 'Antofagasta',
        num: 'II',
        clim: 'Hiperárido',
        col: '#B8834E',
        desc: 'Corazón del Atacama. Los cielos más limpios del mundo.',
        modelo: { kind: 'flamenco-andino', nombre: 'Flamenco Andino' },
        animales: [
            { nombre: 'Flamenco Andino', img: 'img/flamenco-andino.jpg', desc: 'Ave rosada que nidifica en el Salar de Atacama.' },
            { nombre: 'Vizcacha', img: 'img/vizcacha.jpg', desc: 'Roedor de largas orejas en los roqueríos cordilleranos.' },
            { nombre: 'Gato Andino', img: 'img/gato-andino.jpg', desc: 'Felino esquivo y amenazado de la alta montaña.' },
            { nombre: 'Zorro Chilla', img: 'img/zorro-chilla.jpg', desc: 'Pequeño cánido oportunista que controla poblaciones de roedores en zonas áridas.' },
            { nombre: 'Piquero Peruano', img: 'img/piquero-peruano.jpg', desc: 'Ave marina que se lanza en picada al mar para capturar peces en las costas antofagastinas.' },
            { nombre: 'Chinchilla', img: 'img/chinchilla.jpg', desc: 'Roedor de pelaje denso en peligro crítico de la precordillera.' },
            { nombre: 'Guanaco', img: 'img/guanaco.jpg', desc: 'Camélido silvestre que recorre la alta cordillera y los salares.' },
            { nombre: 'Cóndor Andino', img: 'img/condor-andino.jpg', desc: 'Ave carroñera que planea sobre los Andes de Antofagasta.' }
        ]
    },

    // --- III REGION: ATACAMA -------------------------------
    {
        id: 'CL-AT',
        name: 'Atacama',
        num: 'III',
        clim: 'Árido',
        col: '#A97B4B',
        desc: 'Desierto florido. Valles transversales y costa rica en biodiversidad.',
        modelo: { kind: 'zorro-gris', nombre: 'Zorro Chilla' },
        animales: [
            { nombre: 'Chinchilla', img: 'img/chinchilla.jpg', desc: 'Roedor de pelaje denso en peligro crítico de la precordillera.' },
            { nombre: 'Zorro Chilla', img: 'img/zorro-chilla.jpg', desc: 'Cánido pequeño de las llanuras y matorrales áridos.' },
            { nombre: 'Cóndor', img: 'img/condor.jpg', desc: 'Ave carroñera de gran envergadura en la cordillera.' },
            { nombre: 'Guanaco', img: 'img/guanaco.jpg', desc: 'Camélido silvestre que habita los valles interiores y la precordillera atacameña.' },
            { nombre: 'Culebra de Cola Larga', img: 'img/culebra-de-cola-larga.jpg', desc: 'Reptil endémico de Chile que se camufla entre la vegetación de los valles transversales.' },
            { nombre: 'Zorrito del Desierto', img: 'img/zorrito-del-desierto.jpg', desc: 'Pequeño cánido endémico del norte de Chile, adaptado a los oasis del desierto costero.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Felino que habita los cerros y la precordillera atacameña.' },
            { nombre: 'Lobo Marino', img: 'img/lobo-marino.jpg', desc: 'Mamífero marino que forma colonias en islotes y roqueríos costeros.' }
        ]
    },

    // --- IV REGION: COQUIMBO -------------------------------
    {
        id: 'CL-CO',
        name: 'Coquimbo',
        num: 'IV',
        clim: 'Semiárido',
        col: '#8B7355',
        desc: 'Valle del Elqui, pisco, observatorios y transición climática.',
        modelo: { kind: 'pinguino', nombre: 'Pingüino de Humboldt' },
        animales: [
            { nombre: 'Pingüino de Humboldt', img: 'img/pinguino-de-humboldt.jpg', desc: 'Ave marina de la Reserva Nacional Pingüino de Humboldt.' },
            { nombre: 'Chungungo', img: 'img/chungungo.jpg', desc: 'La nutria marina más pequeña del mundo.' },
            { nombre: 'Pelícano', img: 'img/pelicano.jpg', desc: 'Ave marina de gran pico presente en la costa.' },
            { nombre: 'Iguana Chilena', img: 'img/iguana-chilena.jpg', desc: 'El lagarto más grande de Chile, depredador activo de insectos y pequeños reptiles.' },
            { nombre: 'Pequén', img: 'img/pequen.jpg', desc: 'Pequeño búho diurno que anida en madrigueras subterráneas en el secano costero.' },
            { nombre: 'Vizcacha de Montaña', img: 'img/vizcacha-de-montana.jpg', desc: 'Roedor andino que vive en colonias entre los roqueríos de la cordillera de Coquimbo.' },
            { nombre: 'Zorro Culpeo', img: 'img/zorro-culpeo.jpg', desc: 'Cánido nativo de gran tamaño que habita cerros y valles semiáridos.' },
            { nombre: 'Jote de Cabeza Colorada', img: 'img/jote-de-cabeza-colorada.jpg', desc: 'Ave carroñera de cabeza rojiza que sobrevuela la costa y los valles.' }
        ]
    },

    // --- V REGION: VALPARAISO ------------------------------
    {
        id: 'CL-VS',
        name: 'Valparaíso',
        num: 'V',
        clim: 'Mediterráneo',
        col: '#7A7A42',
        desc: 'Puerto patrimonio UNESCO, cerros coloridos.',
        modelo: { kind: 'gato-colocolo', nombre: 'Gato Colocolo' },
        animales: [
            { nombre: 'Degu', img: 'img/degu.jpg', desc: 'Roedor diurno y sociable del matorral esclerófilo.' },
            { nombre: 'Lobo Marino', img: 'img/lobo-marino.jpg', desc: 'Mamífero marino frecuente en los muelles de Valparaíso.' },
            { nombre: 'Pelícano', img: 'img/pelicano.jpg', desc: 'Ave marina de gran pico presente en los puertos.' },
            { nombre: 'Zorro Chilla', img: 'img/zorro-chilla.jpg', desc: 'Cánido grisáceo y omnívoro que habita en la cordillera de la costa.' },
            { nombre: 'Gato Colocolo', img: 'img/gato-colocolo.jpg', desc: 'Felino silvestre esquivo de pelaje largo que habita quebradas y matorrales densos.' },
            { nombre: 'Rana Chilena', img: 'img/rana-chilena.jpg', desc: 'El anfibio nativo más grande de Chile, habita cuerpos de agua dulce de la zona central.' },
            { nombre: 'Cóndor Andino', img: 'img/condor-andino.jpg', desc: 'Ave carroñera que sobrevuela los cerros y la cordillera de la costa.' },
            { nombre: 'Quique', img: 'img/quique.jpg', desc: 'Mustélido ágil que caza roedores y aves en matorrales y quebradas.' }
        ]
    },

    // --- RM: METROPOLITANA DE SANTIAGO ---------------------
    {
        id: 'CL-RM',
        name: 'Metropolitana',
        num: 'RM',
        clim: 'Mediterráneo',
        col: '#6B8E23',
        desc: 'La capital: 7 millones de personas al pie de la cordillera.',
        modelo: { kind: 'zorro', nombre: 'Zorro Culpeo' },
        animales: [
            { nombre: 'Zorro Culpeo', img: 'img/zorro-culpeo.jpg', desc: 'El cánido nativo más grande de Chile central.' },
            { nombre: 'Águila', img: 'img/aguila.jpg', desc: 'Rapaz que sobrevuela los cerros de la precordillera.' },
            { nombre: 'Tarántula', img: 'img/taranntula.jpg', desc: 'Araña pollito, tarántula nativa de los cerros.' },
            { nombre: 'Cóndor Andino', img: 'img/condor-andino.jpg', desc: 'El ave voladora más grande del hemisferio occidental, habita la alta cordillera.' },
            { nombre: 'Vizcacha de la Sierra', img: 'img/vizcacha-de-la-sierra.jpg', desc: 'Roedor gregario de pelaje tupido que vive en las laderas rocosas de la precordillera.' },
            { nombre: 'Quique', img: 'img/quique.jpg', desc: 'Pequeño mustélido carnívoro y ágil que caza roedores en diversos paisajes.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'El mayor felino de Chile, presente en la cordillera de la Región Metropolitana.' },
            { nombre: 'Chingue', img: 'img/chingue.jpg', desc: 'Zorrillo nativo de franja blanca que se defiende con un olor fuerte.' }
        ]
    },

    // --- VI REGION: O'HIGGINS ------------------------------
    {
        id: 'CL-LI',
        name: 'O\'Higgins',
        num: 'VI',
        clim: 'Mediterráneo',
        col: '#5E8B30',
        desc: 'Corazón agrícola. Viñedos de Colchagua.',
        modelo: { kind: 'puma', nombre: 'Puma' },
        animales: [
            { nombre: 'Loro Tricahue', img: 'img/loro-tricahue.jpg', desc: 'El loro más grande de Chile, habita en colonias.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'El mayor felino de Chile, señor de la cordillera.' },
            { nombre: 'Lagartija', img: 'img/lagartija.jpg', desc: 'Reptil endémico de colores verdes y azules intensos.' },
            { nombre: 'Chingue', img: 'img/chingue.jpg', desc: 'Zorrillo de franja blanca dorsal que usa glándulas de olor defensivo.' },
            { nombre: 'Yaca', img: 'img/yaca.jpg', desc: 'Pequeño marsupial trepador nocturno con cola prensil que almacena grasa.' },
            { nombre: 'Zorro Chilla', img: 'img/zorro-chilla.jpg', desc: 'Pequeño cánido oportunista de pelaje grisáceo presente en campos y viñedos.' },
            { nombre: 'Coipo', img: 'img/coipo.jpg', desc: 'Roedor semiacuático que vive en esteros, tranques y humedales.' },
            { nombre: 'Perdiz Chilena', img: 'img/perdiz-chilena.jpg', desc: 'Ave endémica de Chile que corre por praderas y campos agrícolas.' }
        ]
    },

    // --- VII REGION: MAULE ---------------------------------
    {
        id: 'CL-ML',
        name: 'Maule',
        num: 'VII',
        clim: 'Templado',
        col: '#4F8735',
        desc: 'Gran región vitivinícola y tradición huasa.',
        modelo: { kind: 'quique', nombre: 'Quique' },
        animales: [
            { nombre: 'Quique', img: 'img/quique.jpg', desc: 'Carnívoro alargado emparentado con hurones.' },
            { nombre: 'Lechuza', img: 'img/lechuza.jpg', desc: 'Rapaz nocturna presente en campos y graneros.' },
            { nombre: 'Coipo', img: 'img/coipo.jpg', desc: 'Roedor semiacuático de los ríos y humedales.' },
            { nombre: 'Turca', img: 'img/turca.jpg', desc: 'Ave endémica de Chile que camina con la cola levantada y escarba el suelo.' },
            { nombre: 'Carpintero Pitio', img: 'img/carpintero-pitio.jpg', desc: 'Pájaro carpintero de campos abiertos que nidifica en barrancos.' },
            { nombre: 'Zorro Culpeo', img: 'img/zorro-culpeo.jpg', desc: 'Segundo cánido más grande de Sudamérica, depredador clave de la zona central.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Felino solitario que habita la precordillera y los bosques de la costa maulina.' },
            { nombre: 'Rana Chilena', img: 'img/rana-chilena.jpg', desc: 'Anfibio nativo grande que vive en ríos y esteros de aguas tranquilas.' }
        ]
    },

    // --- XVI REGION: NUBLE ---------------------------------
    {
        id: 'CL-NU',
        name: 'Ñuble',
        num: 'XVI',
        clim: 'Templado',
        col: '#488040',
        desc: 'Región más joven. Termas de Chillán.',
        modelo: { kind: 'huemul', nombre: 'Huemul' },
        animales: [
            { nombre: 'Carpintero Negro', img: 'img/carpintero-negro.jpg', desc: 'Ave imponente de cabeza roja en bosques nativos.' },
            { nombre: 'Gato Colocolo', img: 'img/gato-colocolo.jpg', desc: 'Felino nativo pequeño, difícil de avistar.' },
            { nombre: 'Cóndor', img: 'img/condor.jpg', desc: 'Majestuoso carroñero de las cumbres andinas.' },
            { nombre: 'Huemul', img: 'img/huemul.jpg', desc: 'Ciervo andino en peligro de extinción que encuentra refugio en los bosques de Ñuble.' },
            { nombre: 'Monito del Monte', img: 'img/monito-del-monte.jpg', desc: 'Marsupial considerado fósil viviente que dispersa semillas de plantas nativas.' },
            { nombre: 'Güiña', img: 'img/guina.jpg', desc: 'El felino más pequeño de América, depredador nocturno de bosques y costas.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Felino que habita los bosques y cerros de la precordillera de Ñuble.' },
            { nombre: 'Coipo', img: 'img/coipo.jpg', desc: 'Roedor semiacuático común en ríos y humedales de la región.' }
        ]
    },

    // --- VIII REGION: BIOBIO -------------------------------
    {
        id: 'CL-BI',
        name: 'Biobío',
        num: 'VIII',
        clim: 'Templado',
        col: '#3D7A45',
        desc: 'Zona industrial y forestal. Río Biobío.',
        modelo: { kind: 'coipo', nombre: 'Coipo' },
        animales: [
            { nombre: 'Rana', img: 'img/rana.jpg', desc: 'Anfibios nativos habitan los bosques húmedos del sur.' },
            { nombre: 'Loro Choroy', img: 'img/loro-choroy.jpg', desc: 'Loro endémico que vuela en bandadas ruidosas.' },
            { nombre: 'Zorrillo', img: 'img/zorrillo.jpg', desc: 'Chingue nativo con glándulas de olor defensivo.' },
            { nombre: 'Coipo', img: 'img/coipo.jpg', desc: 'Roedor semiacuático abundante en los humedales y riberas del Biobío.' },
            { nombre: 'Quique', img: 'img/quique.jpg', desc: 'Mustélido feroz y ágil que caza pequeños mamíferos en bosques y campos.' },
            { nombre: 'Carpintero Pitio', img: 'img/carpintero-pitio.jpg', desc: 'Ave carpintera de campos abiertos con canto onomatopéyico característico.' },
            { nombre: 'Güiña', img: 'img/guina.jpg', desc: 'Felino pequeño y esquivo que habita los bosques húmedos del Biobío.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Depredador tope de la cordillera de la costa y de los Andes del Biobío.' }
        ]
    },

    // --- IX REGION: LA ARAUCANIA ---------------------------
    {
        id: 'CL-AR',
        name: 'La Araucanía',
        num: 'IX',
        clim: 'Templado lluvioso',
        col: '#2E7548',
        desc: 'Tierra Mapuche. Volcanes y araucarias.',
        modelo: { kind: 'guina', nombre: 'Güiña' },
        animales: [
            { nombre: 'Güiña', img: 'img/guina.jpg', desc: 'El felino más pequeño de América, gran trepador.' },
            { nombre: 'Carpintero Negro', img: 'img/carpintero-negro.jpg', desc: 'Ave imponente de cabeza roja en bosques de araucarias.' },
            { nombre: 'Bandurria', img: 'img/bandurria.jpg', desc: 'Ave de pico curvo en praderas y humedales.' },
            { nombre: 'Ranita de Darwin', img: 'img/ranita-de-darwin.jpg', desc: 'Anfibio endémico cuyo macho transporta las crías en su saco gular hasta la metamorfosis.' },
            { nombre: 'Tollo', img: 'img/tollo.jpg', desc: 'Pez fósil viviente que habita en ríos y lagos de aguas frías y oxigenadas.' },
            { nombre: 'Pudú', img: 'img/pudu.jpg', desc: 'El ciervo más pequeño del mundo que se desplaza sigiloso entre la vegetación baja.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Felino que habita los bosques y volcanes de La Araucanía.' },
            { nombre: 'Coipo', img: 'img/coipo.jpg', desc: 'Roedor semiacuático presente en ríos, lagos y humedales.' }
        ]
    },

    // --- XIV REGION: LOS RIOS ------------------------------
    {
        id: 'CL-LR',
        name: 'Los Ríos',
        num: 'XIV',
        clim: 'Lluvioso',
        col: '#267050',
        desc: 'Selva valdiviana, bosque templado milenario.',
        modelo: { kind: 'zorro-darwin', nombre: 'Zorro de Darwin' },
        animales: [
            { nombre: 'Monito del Monte', img: 'img/monito-del-monte.jpg', desc: 'Marsupial fósil viviente de la selva valdiviana.' },
            { nombre: 'Nutria', img: 'img/nutria.jpg', desc: 'Huillín, nutria de agua dulce en ríos nativos.' },
            { nombre: 'Martín Pescador', img: 'img/martin-pescador.jpg', desc: 'Ave colorida que pesca en ríos y esteros.' },
            { nombre: 'Zorro de Darwin', img: 'img/zorro-de-darwin.jpg', desc: 'Cánido endémico de pelaje oscuro, uno de los más amenazados del planeta.' },
            { nombre: 'Chucao', img: 'img/chucao.jpg', desc: 'Ave terrestre de potente canto que actúa como centinela del sotobosque valdiviano.' },
            { nombre: 'Caracol Negro', img: 'img/caracol-negro.jpg', desc: 'El molusco terrestre más grande de Chile, descompone materia orgánica en el suelo del bosque.' },
            { nombre: 'Güiña', img: 'img/guina.jpg', desc: 'Felino pequeño que trepa árboles en busca de aves y roedores.' },
            { nombre: 'Carpintero Negro', img: 'img/carpintero-negro.jpg', desc: 'Ave de cabeza roja que nidifica en árboles grandes de la selva valdiviana.' }
        ]
    },

    // --- X REGION: LOS LAGOS -------------------------------
    {
        id: 'CL-LL',
        name: 'Los Lagos',
        num: 'X',
        clim: 'Marítimo',
        col: '#1E6B55',
        desc: 'Chiloé, volcán Osorno, Carretera Austral.',
        modelo: { kind: 'pudu', nombre: 'Pudú' },
        animales: [
            { nombre: 'Pudú', img: 'img/pudu.jpg', desc: 'El ciervo más pequeño del mundo, vive en bosques densos.' },
            { nombre: 'Zorro de Darwin', img: 'img/zorro-de-darwin.jpg', desc: 'Uno de los cánidos más amenazados del planeta.' },
            { nombre: 'Cisne Cuello Negro', img: 'img/cisne-cuello-negro.jpg', desc: 'La mayor ave acuática del país.' },
            { nombre: 'Monito del Monte', img: 'img/monito-del-monte.jpg', desc: 'Pequeño marsupial considerado fósil viviente, dispersor de semillas nativas.' },
            { nombre: 'Chucao', img: 'img/chucao.jpg', desc: 'Ave de canto penetrante que habita el denso sotobosque de los bosques del sur.' },
            { nombre: 'Huillín', img: 'img/huillin.jpg', desc: 'Nutria de agua dulce en peligro de extinción que habita ríos y estuarios.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Felino que recorre bosques, cerros y bordes de lagos.' },
            { nombre: 'Cisne Coscoroba', img: 'img/cisne-coscoroba.jpg', desc: 'Ave acuática blanca de pico rojo que vive en lagunas y humedales del sur.' }
        ]
    },

    // --- XI REGION: AYSEN ----------------------------------
    {
        id: 'CL-AI',
        name: 'Aysén',
        num: 'XI',
        clim: 'Subpolar',
        col: '#2B7D80',
        desc: 'Patagonia salvaje. Campos de hielo y fiordos.',
        modelo: { kind: 'condor', nombre: 'Cóndor' },
        animales: [
            { nombre: 'Huemul', img: 'img/huemul.jpg', desc: 'Ciervo del escudo nacional chileno, en peligro.' },
            { nombre: 'Cóndor', img: 'img/condor.jpg', desc: 'El ave voladora más grande del hemisferio occidental.' },
            { nombre: 'Martín Pescador', img: 'img/martin-pescador.jpg', desc: 'Se lanza en picada por peces en ríos patagónicos.' },
            { nombre: 'Delfín Chileno', img: 'img/delfin-chileno.jpg', desc: 'Cetáceo pequeño y endémico de Chile que habita fiordos y canales patagónicos.' },
            { nombre: 'Pudú', img: 'img/pudu.jpg', desc: 'El ciervo más pequeño del mundo, se desplaza sigiloso entre los bosques templados.' },
            { nombre: 'Güiña', img: 'img/guina.jpg', desc: 'Felino más pequeño de América, depredador esquivo de bosques australes.' },
            { nombre: 'Cormorán Imperial', img: 'img/cormoran-imperial.jpg', desc: 'Ave marina buceadora de plumaje negro y blanco que forma colonias en fiordos.' },
            { nombre: 'Lobo Fino Austral', img: 'img/lobo-fino-austral.jpg', desc: 'Lobo marino de pelaje espeso que descansa en roqueríos y costas patagónicas.' }
        ]
    },

    // --- XII REGION: MAGALLANES ----------------------------
    {
        id: 'CL-MA',
        name: 'Magallanes',
        num: 'XII',
        clim: 'Polar',
        col: '#5A9EB5',
        desc: 'Torres del Paine y territorio antártico.',
        modelo: { kind: 'pinguino-rey', nombre: 'Pingüino Rey' },
        animales: [
            { nombre: 'Pingüino Rey', img: 'img/pinguino-rey.jpg', desc: 'Segundo pingüino más grande, colonia en Tierra del Fuego.' },
            { nombre: 'Puma', img: 'img/puma.jpg', desc: 'Rey de Torres del Paine, avistado frecuentemente.' },
            { nombre: 'Elefante Marino', img: 'img/elefante-marino.jpg', desc: 'Gigantesco mamífero marino del extremo sur.' },
            { nombre: 'Huemul', img: 'img/huemul.jpg', desc: 'Ciervo andino en peligro extremo, emblemático de Torres del Paine.' },
            { nombre: 'Guanaco', img: 'img/guanaco.jpg', desc: 'Camélido silvestre que pastorea libremente en las pampas magallánicas.' },
            { nombre: 'Cóndor Andino', img: 'img/condor-andino.jpg', desc: 'El ave voladora más grande del mundo, utiliza las corrientes térmicas patagónicas.' },
            { nombre: 'Pingüino de Magallanes', img: 'img/pinguino-magallanes.jpg', desc: 'Pingüino que nidifica en colonias de Tierra del Fuego y los canales australes.' },
            { nombre: 'Tonina Overa', img: 'img/tonina-overa.jpg', desc: 'Delfín pequeño blanco y negro que nada en canales y bahías del extremo sur.' }
        ]
    },

];
