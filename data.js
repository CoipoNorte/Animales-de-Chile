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
        clim: '🏜️ Desértico costero',
        col: '#C4956A',
        desc: 'Región más septentrional. Altiplano andino, valles y desierto costero.',
        animales: [
            { nombre: 'Vicuña', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d5/Vicunacrop2.jpg/250px-Vicunacrop2.jpg', desc: 'Camélido silvestre de fibra finísima que vive sobre los 4.000 metros.' },
            { nombre: 'Flamenco Chileno', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/Phoenicopterus_chilensis_%28foto_toradji_uraoka%29.jpg/250px-Phoenicopterus_chilensis_%28foto_toradji_uraoka%29.jpg', desc: 'Ave rosada que habita lagunas altiplanicas sobre los 3.500 metros.' },
            { nombre: 'Suri', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e7/Rhea_pennata_pennata_%286%29.JPG/250px-Rhea_pennata_pennata_%286%29.JPG', desc: 'Ñandú petiso, ave corredora del altiplano andino.' },
            { nombre: 'Vizcacha de la Puna', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Lagidium_viscacia.jpg/250px-Lagidium_viscacia.jpg', desc: 'Roedor social de pelaje denso que vive en colonias sobre zonas rocosas del altiplano.' },
            { nombre: 'Quirquincho de la Puna', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/60/Andean_hairy_armadillo.jpg/250px-Andean_hairy_armadillo.jpg', desc: 'Armadillo adaptado a la altura, con coraza ósea y pelaje rígido que excava buscando insectos.' },
            { nombre: 'Tagua Gigante', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a2/Fulica_gigantea_2.jpg/250px-Fulica_gigantea_2.jpg', desc: 'Gallineta gigante de altiplano con frontal amarillo verdoso, habita lagunas sobre 4.000 m.' }
        ]
    },

    // --- I REGION: TARAPACA --------------------------------
    {
        id: 'CL-TA',
        name: 'Tarapacá',
        num: 'I',
        clim: '🏜️ Desértico',
        col: '#BF8C5A',
        desc: 'Pampa del Tamarugal, salitreras y geoglifos gigantes en el desierto.',
        animales: [
            { nombre: 'Guanaco', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Guanaco_Patagonico.jpg/250px-Guanaco_Patagonico.jpg', desc: 'Camélido capaz de sobrevivir en el desierto gracias a la camanchaca.' },
            { nombre: 'Gaviota Garuma', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Gaviota_garuma_%28Leucophaeus_modestus%29._Parque_nacional_Pan_de_Az%C3%BAcar._Regi%C3%B3n_de_Atacama._Chile.jpg/250px-Gaviota_garuma_%28Leucophaeus_modestus%29._Parque_nacional_Pan_de_Az%C3%BAcar._Regi%C3%B3n_de_Atacama._Chile.jpg', desc: 'Gaviota gris única que nidifica en pleno desierto interior.' },
            { nombre: 'Lobo Marino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Male_southern_sea_lion.jpg/250px-Male_southern_sea_lion.jpg', desc: 'Mamífero marino común en el litoral costero e islotes.' },
            { nombre: 'Cóndor Andino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/AndeanCondorMale.jpg/250px-AndeanCondorMale.jpg', desc: 'Ave carroñera de gran envergadura que sobrevuela los valles y la cordillera.' },
            { nombre: 'Taruca', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Hippocamelus_antensis.jpg/250px-Hippocamelus_antensis.jpg', desc: 'Cérvido andino de pelaje pardo que habita los pastizales de alta montana.' },
            { nombre: 'Culebra de Cola Larga', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/49/Philodryas_chamissonis.jpg/250px-Philodryas_chamissonis.jpg', desc: 'Serpiente endémica de Chile, esbelta y de coloración grisácea que se camufla en el desierto.' }
        ]
    },

    // --- II REGION: ANTOFAGASTA ----------------------------
    {
        id: 'CL-AN',
        name: 'Antofagasta',
        num: 'II',
        clim: '🏜️ Hiperárido',
        col: '#B8834E',
        desc: 'Corazón del Atacama. Cielos mas limpios del mundo.',
        animales: [
            { nombre: 'Flamenco Andino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Two_andeanflamingo_june2003_arp.jpg/250px-Two_andeanflamingo_june2003_arp.jpg', desc: 'Ave rosada que nidifica en el Salar de Atacama.' },
            { nombre: 'Vizcacha', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ed/Vizcacha_de_la_Sierra_%28Lagidium_viscacia%29%2C_Desierto_de_Siloli%2C_Bolivia%2C_2016-02-03%2C_DD_31.JPG/250px-Vizcacha_de_la_Sierra_%28Lagidium_viscacia%29%2C_Desierto_de_Siloli%2C_Bolivia%2C_2016-02-03%2C_DD_31.JPG', desc: 'Roedor de largas orejas en los roqueríos cordilleranos.' },
            { nombre: 'Gato Andino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Gato_andino.jpg/250px-Gato_andino.jpg', desc: 'Felino esquivo y amenazado de la alta montaña.' },
            { nombre: 'Zorro Chilla', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Zorrito_Chile.JPG/250px-Zorrito_Chile.JPG', desc: 'Pequeño cánido oportunista que controla poblaciones de roedores en zonas áridas.' },
            { nombre: 'Piquero Peruano', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Peruvian_Booby_%28Sula_variegata%29_-standing.jpg/250px-Peruvian_Booby_%28Sula_variegata%29_-standing.jpg', desc: 'Ave marina que se lanza en picada al mar para capturar peces en las costas antofagastinas.' },
            { nombre: 'Chinchilla', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/18/Chinchilla_lanigera_%28Wroclaw_zoo%29-2.JPG/250px-Chinchilla_lanigera_%28Wroclaw_zoo%29-2.JPG', desc: 'Roedor de pelaje denso en peligro crítico de la precordillera.' }
        ]
    },

    // --- III REGION: ATACAMA -------------------------------
    {
        id: 'CL-AT',
        name: 'Atacama',
        num: 'III',
        clim: '🏜️ Árido',
        col: '#A97B4B',
        desc: 'Desierto florido. Valles transversales y costa rica en biodiversidad.',
        animales: [
            { nombre: 'Chinchilla', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/18/Chinchilla_lanigera_%28Wroclaw_zoo%29-2.JPG/250px-Chinchilla_lanigera_%28Wroclaw_zoo%29-2.JPG', desc: 'Roedor de pelaje denso en peligro crítico de la precordillera.' },
            { nombre: 'Zorro Chilla', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Zorrito_Chile.JPG/250px-Zorrito_Chile.JPG', desc: 'Cánido pequeño de las llanuras y matorrales áridos.' },
            { nombre: 'Cóndor', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/AndeanCondorMale.jpg/250px-AndeanCondorMale.jpg', desc: 'Ave carroñera de gran envergadura en la cordillera.' },
            { nombre: 'Guanaco', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Guanaco_Patagonico.jpg/250px-Guanaco_Patagonico.jpg', desc: 'Camélido silvestre que habita los valles interiores y la precordillera atacameña.' },
            { nombre: 'Culebra de Cola Larga', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/49/Philodryas_chamissonis.jpg/250px-Philodryas_chamissonis.jpg', desc: 'Reptil endémico de Chile que se camufla entre la vegetación de los valles transversales.' },
            { nombre: 'Zorrito del Desierto', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8e/Lycalopex_gyaloc%2C_Chile.jpg/250px-Lycalopex_gyaloc%2C_Chile.jpg', desc: 'Pequeño cánido endémico del norte de Chile, adaptado a los oasis del desierto costero.' }
        ]
    },

    // --- IV REGION: COQUIMBO -------------------------------
    {
        id: 'CL-CO',
        name: 'Coquimbo',
        num: 'IV',
        clim: '🌵 Semiárido',
        col: '#8B7355',
        desc: 'Valle del Elqui, pisco, observatorios y transición climática.',
        animales: [
            { nombre: 'Pingüino de Humboldt', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Spheniscus_humboldti_%28Humboldt-Pinguine_-_Humboldt_Penguins%29_-_Weltvogelpark_Walsrode_2013-01.jpg/250px-Spheniscus_humboldti_%28Humboldt-Pinguine_-_Humboldt_Penguins%29_-_Weltvogelpark_Walsrode_2013-01.jpg', desc: 'Ave marina de la Reserva Nacional Pingüino de Humboldt.' },
            { nombre: 'Chungungo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Lfelina.jpg/250px-Lfelina.jpg', desc: 'La nutria marina más pequeña del mundo.' },
            { nombre: 'Pelícano', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Pelikan_Walvis_Bay.jpg/250px-Pelikan_Walvis_Bay.jpg', desc: 'Ave marina de gran pico presente en la costa.' },
            { nombre: 'Iguana Chilena', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c0/Callopistes_maculatus.jpg/250px-Callopistes_maculatus.jpg', desc: 'El lagarto más grande de Chile, depredador activo de insectos y pequenos reptiles.' },
            { nombre: 'Pequén', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/Athene_cunicularia_florida.jpg/250px-Athene_cunicularia_florida.jpg', desc: 'Pequeño búho diurno que anida en madrigueras subterráneas en el secano costero.' },
            { nombre: 'Vizcacha de Montana', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Lagidium_viscacia.jpg/250px-Lagidium_viscacia.jpg', desc: 'Roedor andino que vive en colonias entre los roqueríos de la cordillera de Coquimbo.' }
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
        animales: [
            { nombre: 'Degu', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/Octodon_Degus_fr.jpg/250px-Octodon_Degus_fr.jpg', desc: 'Roedor diurno y sociable del matorral esclerófilo.' },
            { nombre: 'Lobo Marino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f0/Male_southern_sea_lion.jpg/250px-Male_southern_sea_lion.jpg', desc: 'Mamifero marino frecuente en los muelles de Valparaíso.' },
            { nombre: 'Pelícano', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Pelikan_Walvis_Bay.jpg/250px-Pelikan_Walvis_Bay.jpg', desc: 'Ave marina de gran pico presente en los puertos.' },
            { nombre: 'Zorro Chilla', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Zorrito_Chile.JPG/250px-Zorrito_Chile.JPG', desc: 'Cánido grisáceo y omnívoro que habita en la cordillera de la costa.' },
            { nombre: 'Gato Colocolo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/Lydekker_-_Colocolo.JPG/250px-Lydekker_-_Colocolo.JPG', desc: 'Felino silvestre esquivo de pelaje largo que habita quebradas y matorrales densos.' },
            { nombre: 'Rana Chilena', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Calyptocephalella_gayi_foto.jpg/250px-Calyptocephalella_gayi_foto.jpg', desc: 'El anfibio nativo más grande de Chile, habita cuerpos de agua dulce de la zona central.' }
        ]
    },

    // --- RM: METROPOLITANA DE SANTIAGO ---------------------
    {
        id: 'CL-RM',
        name: 'Metropolitana de Santiago',
        num: 'RM',
        clim: 'Mediterráneo',
        col: '#6B8E23',
        desc: 'Capital, 7 millones de habitantes.',
        animales: [
            { nombre: 'Zorro Culpeo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d9/Culpeo_MC.jpg/250px-Culpeo_MC.jpg', desc: 'El cánido nativo más grande de Chile central.' },
            { nombre: 'Aguila', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/08/Parque_Nacional_do_Catimbau_Almir_das_Neves_Araujo_%2811%29_%28cropped%29.jpg/250px-Parque_Nacional_do_Catimbau_Almir_das_Neves_Araujo_%2811%29_%28cropped%29.jpg', desc: 'Rapaz que sobrevuela los cerros de la precordillera.' },
            { nombre: 'Taranntula', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Grammostola_rosea_adult_weiblich.jpg/250px-Grammostola_rosea_adult_weiblich.jpg', desc: 'Araña pollito, tarántula nativa de los cerros.' },
            { nombre: 'Cóndor Andino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Vultur_gryphus_-upper_body-8a_%281%29.JPG/250px-Vultur_gryphus_-upper_body-8a_%281%29.JPG', desc: 'El ave voladora más grande del hemisferio occidental, habita la alta cordillera.' },
            { nombre: 'Vizcacha de la Sierra', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Lagidium_viscacia.jpg/250px-Lagidium_viscacia.jpg', desc: 'Roedor gregario de pelaje tupido que vive en las laderas rocosas de la precordillera.' },
            { nombre: 'Quique', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Galictis.jpg/250px-Galictis.jpg', desc: 'Pequeño mustélido carnívoro y ágil que caza roedores en diversos paisajes.' }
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
        animales: [
            { nombre: 'Loro Tricahue', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/65/Cyanoliseus_patagonus_-Psittacara_patagonica_Patagonian_Parrakeet-Maccaw_-by_Edward_Lear_1812-1888.jpg/250px-Cyanoliseus_patagonus_-Psittacara_patagonica_Patagonian_Parrakeet-Maccaw_-by_Edward_Lear_1812-1888.jpg', desc: 'El loro más grande de Chile, habita en colonias.' },
            { nombre: 'Puma', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a3/Puma_concolor_puma_2.JPG/250px-Puma_concolor_puma_2.JPG', desc: 'El mayor felino de Chile, señor de la cordillera.' },
            { nombre: 'Lagartija', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b6/Liolaemus_Tenuis.jpg/250px-Liolaemus_Tenuis.jpg', desc: 'Reptil endémico de colores verdes y azules intensos.' },
            { nombre: 'Chingue', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Chingue_%28Conepatus_chinga%29_Inao_V%C3%A1squez_001.jpg/250px-Chingue_%28Conepatus_chinga%29_Inao_V%C3%A1squez_001.jpg', desc: 'Zorrillo de franja blanca dorsal que usa glándulas de olor defensivo.' },
            { nombre: 'Yaca', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/Chile%2C_Punta_Curaumilla%2C_Thylamys_elegans_%2830651956098%29.jpg/250px-Chile%2C_Punta_Curaumilla%2C_Thylamys_elegans_%2830651956098%29.jpg', desc: 'Pequeño marsupial trepador nocturno con cola prensil que almacena grasa.' },
            { nombre: 'Zorro Chilla', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Zorrito_Chile.JPG/250px-Zorrito_Chile.JPG', desc: 'Pequeño cánido oportunista de pelaje grisáceo presente en campos y viñedos.' }
        ]
    },

    // --- VII REGION: MAULE ---------------------------------
    {
        id: 'CL-ML',
        name: 'Maule',
        num: 'VII',
        clim: '🌲 Templado',
        col: '#4F8735',
        desc: 'Gran región vitivinícola y tradición huasa.',
        animales: [
            { nombre: 'Quique', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b7/Galictis.jpg/250px-Galictis.jpg', desc: 'Carnívoro alargado emparentado con hurones.' },
            { nombre: 'Lechuza', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3e/Tyto_alba_close_up.jpg/250px-Tyto_alba_close_up.jpg', desc: 'Rapaz nocturna presente en campos y graneros.' },
            { nombre: 'Coipo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/Myocastor_coypus_-_ragondin.jpg/250px-Myocastor_coypus_-_ragondin.jpg', desc: 'Roedor semiacuático de los ríos y humedales.' },
            { nombre: 'Turca', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/Pteroptochos_megapodius.jpg/250px-Pteroptochos_megapodius.jpg', desc: 'Ave endémica de Chile que camina con la cola levantada y escarba el suelo.' },
            { nombre: 'Carpintero Pitio', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/af/Colaptes_pitius_2.jpg/250px-Colaptes_pitius_2.jpg', desc: 'Pájaro carpintero de campos abiertos que nidifica en barrancos.' },
            { nombre: 'Zorro Culpeo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7b/Culpeo_MC.jpg/250px-Culpeo_MC.jpg', desc: 'Segundo cánido más grande de Sudamérica, depredador clave de la zona central.' }
        ]
    },

    // --- XVI REGION: NUBLE ---------------------------------
    {
        id: 'CL-NU',
        name: 'Ñuble',
        num: 'XVI',
        clim: '🌲 Templado',
        col: '#488040',
        desc: 'Región más joven. Termas de Chillán.',
        animales: [
            { nombre: 'Carpintero Negro', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Magellanic_Woodpecker_Male_%28Campephilus_magellanicus%29.jpg/250px-Magellanic_Woodpecker_Male_%28Campephilus_magellanicus%29.jpg', desc: 'Ave imponente de cabeza roja en bosques nativos.' },
            { nombre: 'Gato Colocolo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/09/Lydekker_-_Colocolo.JPG/250px-Lydekker_-_Colocolo.JPG', desc: 'Felino nativo pequeño, difícil de avistar.' },
            { nombre: 'Cóndor', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/Vultur_gryphus_-Dou%C3%A9-la-Fontaine_Zoo%2C_France-8a.jpg/250px-Vultur_gryphus_-Dou%C3%A9-la-Fontaine_Zoo%2C_France-8a.jpg', desc: 'Majestuoso carroñero de las cumbres andinas.' },
            { nombre: 'Huemul', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Huemul_de_la_Reserva_Nacional_Cerro_Castillo.jpg/250px-Huemul_de_la_Reserva_Nacional_Cerro_Castillo.jpg', desc: 'Ciervo andino en peligro de extincion que encuentra refugio en los bosques de Ñuble.' },
            { nombre: 'Monito del Monte', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/51/Monito_del_Monte_ps6.jpg/250px-Monito_del_Monte_ps6.jpg', desc: 'Marsupial considerado fósil viviente que dispersa semillas de plantas nativas.' },
            { nombre: 'Güiña', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Leopardus_guigna.jpeg/250px-Leopardus_guigna.jpeg', desc: 'El felino más pequeño de América, depredador nocturno de bosques y costas.' }
        ]
    },

    // --- VIII REGION: BIOBIO -------------------------------
    {
        id: 'CL-BI',
        name: 'Biobío',
        num: 'VIII',
        clim: '🌲 Templado',
        col: '#3D7A45',
        desc: 'Zona industrial y forestal. Rio Biobío.',
        animales: [
            { nombre: 'Rana', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Calyptocephalella_gayi_foto.jpg/250px-Calyptocephalella_gayi_foto.jpg', desc: 'Anfibios nativos habitan los bosques húmedos del sur.' },
            { nombre: 'Loro Choroy', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/78/Enicognathus_leptorhynchus_en_Chilo%C3%A9.JPG/250px-Enicognathus_leptorhynchus_en_Chilo%C3%A9.JPG', desc: 'Loro endémico que vuela en bandadas ruidosas.' },
            { nombre: 'Zorrillo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Chingue_%28Conepatus_chinga%29_Inao_V%C3%A1squez_001.jpg/250px-Chingue_%28Conepatus_chinga%29_Inao_V%C3%A1squez_001.jpg', desc: 'Chingue nativo con glándulas de olor defensivo.' },
            { nombre: 'Coipo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/07/Myocastor_coypus_02.jpg/250px-Myocastor_coypus_02.jpg', desc: 'Roedor semiacuatico abundante en los humedales y riberas del Biobío.' },
            { nombre: 'Quique', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Greater_Grison_2.jpg/250px-Greater_Grison_2.jpg', desc: 'Mustélido feroz y ágil que caza pequeños mamíferos en bosques y campos.' },
            { nombre: 'Carpintero Pitio', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/af/Colaptes_pitius_2.jpg/250px-Colaptes_pitius_2.jpg', desc: 'Ave carpintera de campos abiertos con canto onomatopéyico característico.' }
        ]
    },

    // --- IX REGION: LA ARAUCANIA ---------------------------
    {
        id: 'CL-AR',
        name: 'La Araucanía',
        num: 'IX',
        clim: '🌲 Templado lluvioso',
        col: '#2E7548',
        desc: 'Tierra Mapuche. Volcanes y araucarias.',
        animales: [
            { nombre: 'Güiña', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Leopardus_guigna.jpeg/250px-Leopardus_guigna.jpeg', desc: 'El felino más pequeño de América, gran trepador.' },
            { nombre: 'Carpintero Negro', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Magellanic_Woodpecker_Male_%28Campephilus_magellanicus%29.jpg/250px-Magellanic_Woodpecker_Male_%28Campephilus_magellanicus%29.jpg', desc: 'Ave imponente de cabeza roja en bosques de araucarias.' },
            { nombre: 'Bandurria', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f1/Theristicus_melanopis_1_Frank_Vassen.jpg/250px-Theristicus_melanopis_1_Frank_Vassen.jpg', desc: 'Ave de pico curvo en praderas y humedales.' },
            { nombre: 'Ranita de Darwin', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7e/Rhinoderma_darwinii_%28Darwin%27s_frog%29.jpg/250px-Rhinoderma_darwinii_%28Darwin%27s_frog%29.jpg', desc: 'Anfibio endémico cuyo macho transporta las crías en su saco gular hasta la metamorfosis.' },
            { nombre: 'Tollo', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Diplomystes_campsoides.jpg/250px-Diplomystes_campsoides.jpg', desc: 'Pez fósil viviente que habita en ríos y lagos de aguas frías y oxigenadas.' },
            { nombre: 'Pudu', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a7/Pudu_puda_01.jpg/250px-Pudu_puda_01.jpg', desc: 'El ciervo más pequeño del mundo que se desplaza sigiloso entre la vegetación baja.' }
        ]
    },

    // --- XIV REGION: LOS RIOS ------------------------------
    {
        id: 'CL-LR',
        name: 'Los Ríos',
        num: 'XIV',
        clim: '🌧‍🌪️ Lluvioso',
        col: '#267050',
        desc: 'Selva valdiviana, bosque templado milenario.',
        animales: [
            { nombre: 'Monito del Monte', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/51/Monito_del_Monte_ps6.jpg/250px-Monito_del_Monte_ps6.jpg', desc: 'Marsupial fósil viviente de la selva valdiviana.' },
            { nombre: 'Nutria', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Lontra_provocax.jpg/250px-Lontra_provocax.jpg', desc: 'Huillín, nutria de agua dulce en ríos nativos.' },
            { nombre: 'Martín Pescador', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Common_Kingfisher_Alcedo_atthis.jpg/250px-Common_Kingfisher_Alcedo_atthis.jpg', desc: 'Ave colorida que pesca en ríos y esteros.' },
            { nombre: 'Zorro de Darwin', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Pseudalopex_fulvipes-primer_plano.jpg/250px-Pseudalopex_fulvipes-primer_plano.jpg', desc: 'Cánido endémico de pelaje oscuro, uno de los más amenazados del planeta.' },
            { nombre: 'Chucao', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6c/Chucao_01.jpg/250px-Chucao_01.jpg', desc: 'Ave terrestre de potente canto que actúa como centinela del sotobosque valdiviano.' },
            { nombre: 'Caracol Negro', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/Macrocyclis_peruvianus.jpg/250px-Macrocyclis_peruvianus.jpg', desc: 'El molusco terrestre más grande de Chile, descompone materia orgánica en el suelo del bosque.' }
        ]
    },

    // --- X REGION: LOS LAGOS -------------------------------
    {
        id: 'CL-LL',
        name: 'Los Lagos',
        num: 'X',
        clim: 'Marítimo',
        col: '#1E6B55',
        desc: 'Chiloé, volcan Osorno, Carretera Austral.',
        animales: [
            { nombre: 'Pudu', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a7/Pudu_puda_01.jpg/250px-Pudu_puda_01.jpg', desc: 'El ciervo más pequeño del mundo, vive en bosques densos.' },
            { nombre: 'Zorro de Darwin', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Pseudalopex_fulvipes-primer_plano.jpg/250px-Pseudalopex_fulvipes-primer_plano.jpg', desc: 'Uno de los cánidos más amenazados del planeta.' },
            { nombre: 'Cisne Cuello Negro', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/50/Cygnus_melancoryphus_-Puerto_Natales%2C_Patagonia%2C_Chile-8.jpg/250px-Cygnus_melancoryphus_-Puerto_Natales%2C_Patagonia%2C_Chile-8.jpg', desc: 'La mayor ave acuática del país.' },
            { nombre: 'Monito del Monte', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/51/Monito_del_Monte_ps6.jpg/250px-Monito_del_Monte_ps6.jpg', desc: 'Pequeño marsupial considerado fósil viviente, dispersor de semillas nativas.' },
            { nombre: 'Chucao', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/6c/Chucao_01.jpg/250px-Chucao_01.jpg', desc: 'Ave de canto penetrante que habita el denso sotobosque de los bosques del sur.' },
            { nombre: 'Huillin', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d4/Lontra_provocax.jpg/250px-Lontra_provocax.jpg', desc: 'Nutria de agua dulce en peligro de extinción que habita ríos y estuarios.' }
        ]
    },

    // --- XI REGION: AYSEN ----------------------------------
    {
        id: 'CL-AI',
        name: 'Aysén',
        num: 'XI',
        clim: '🧊 Subpolar',
        col: '#2B7D80',
        desc: 'Patagonia salvaje. Campos de hielo y fiordos.',
        animales: [
            { nombre: 'Huemul', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Huemul_de_la_Reserva_Nacional_Cerro_Castillo.jpg/250px-Huemul_de_la_Reserva_Nacional_Cerro_Castillo.jpg', desc: 'Ciervo del escudo nacional chileno, en peligro.' },
            { nombre: 'Cóndor', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b9/AndeanCondorMale.jpg/250px-AndeanCondorMale.jpg', desc: 'El ave voladora más grande del hemisferio occidental.' },
            { nombre: 'Martín Pescador', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Common_Kingfisher_Alcedo_atthis.jpg/250px-Common_Kingfisher_Alcedo_atthis.jpg', desc: 'Se lanza en picada por peces en ríos patagónicos.' },
            { nombre: 'Delfin Chileno', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b0/Cephalorhynchus_eutropia.jpg/250px-Cephalorhynchus_eutropia.jpg', desc: 'Cetáceo pequeño y endémico de Chile que habita fiordos y canales patagónicos.' },
            { nombre: 'Pudu', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a7/Pudu_puda_01.jpg/250px-Pudu_puda_01.jpg', desc: 'El ciervo más pequeño del mundo, se desplaza sigiloso entre los bosques templados.' },
            { nombre: 'Güiña', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Leopardus_guigna.jpeg/250px-Leopardus_guigna.jpeg', desc: 'Felino más pequeño de América, depredador esquivo de bosques australes.' }
        ]
    },

    // --- XII REGION: MAGALLANES ----------------------------
    {
        id: 'CL-MA',
        name: 'Magallanes',
        num: 'XII',
        clim: '🧊 Polar',
        col: '#5A9EB5',
        desc: 'Torres del Paine y territorio antártico.',
        animales: [
            { nombre: 'Pingüino Rey', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Manchot_royal_-_King_Penguin.jpg/250px-Manchot_royal_-_King_Penguin.jpg', desc: 'Segundo pingüino más grande, colonia en Tierra del Fuego.' },
            { nombre: 'Puma', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a3/Puma_concolor_puma_2.JPG/250px-Puma_concolor_puma_2.JPG', desc: 'Rey de Torres del Paine, avistado frecuentemente.' },
            { nombre: 'Elefante Marino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d8/See_elefanten_edit.jpg/250px-See_elefanten_edit.jpg', desc: 'Gigantesco mamífero marino del extremo sur.' },
            { nombre: 'Huemul', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Huemul_de_la_Reserva_Nacional_Cerro_Castillo.jpg/250px-Huemul_de_la_Reserva_Nacional_Cerro_Castillo.jpg', desc: 'Ciervo andino en peligro extremo, emblemático de Torres del Paine.' },
            { nombre: 'Guanaco', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Guanaco_Patagonico.jpg/250px-Guanaco_Patagonico.jpg', desc: 'Camélido silvestre que pastorea libremente en las pampas magallánicas.' },
            { nombre: 'Cóndor Andino', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Vultur_gryphus_-upper_body-8a_%281%29.JPG/250px-Vultur_gryphus_-upper_body-8a_%281%29.JPG', desc: 'El ave voladora más grande del mundo, utiliza las corrientes térmicas patagónicas.' }
        ]
    },

];

const COLORS = {
    'CL-AP': '#C4956A',
    'CL-TA': '#BF8C5A',
    'CL-AN': '#B8834E',
    'CL-AT': '#A97B4B',
    'CL-CO': '#8B7355',
    'CL-VS': '#7A7A42',
    'CL-RM': '#6B8E23',
    'CL-LI': '#5E8B30',
    'CL-ML': '#4F8735',
    'CL-NU': '#488040',
    'CL-BI': '#3D7A45',
    'CL-AR': '#2E7548',
    'CL-LR': '#267050',
    'CL-LL': '#1E6B55',
    'CL-AI': '#2B7D80',
    'CL-MA': '#5A9EB5',
};
