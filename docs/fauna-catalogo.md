# Catálogo de fauna 3D por zona — Mapa Interactivo de Chile

Una especie por zona (16 regiones). En el mapa cada zona activa muestra **3 ejemplares**
de su especie (`MAX_ANIMALS = 3` en `scene3d.js`). La tabla siguiente relaciona la zona
con la especie, el identificador interno (`kind` de `createAnimal`) y el archivo `.glb`
que debe producirse si se reemplaza el modelo procedural por uno generado en Meshy /
Tripo / Rodin.

| Zona (región) | Especie | Nombre científico | `kind` | Categoría | GLB objetivo |
|---|---|---|---|---|---|
| XV Arica y Parinacota | Vicuña | *Vicugna vicugna* | `vicuna` | Mediana | `vicugna_vicugna_LOD0.glb` |
| I Tarapacá | Guanaco | *Lama guanicoe* | `guanaco` | Mediana | `lama_guanicoe_LOD0.glb` |
| II Antofagasta | Flamenco Andino | *Phoenicoparrus andinus* | `flamenco-andino` | Ave zancuda | `phoenicoparrus_andinus_LOD0.glb` |
| III Atacama | Zorro Chilla | *Lycalopex griseus* | `zorro-gris` | Mediana | `lycalopex_griseus_LOD0.glb` |
| IV Coquimbo | Pingüino de Humboldt | *Spheniscus humboldti* | `pinguino` | Mediana (ave) | `spheniscus_humboldti_LOD0.glb` |
| V Valparaíso | Gato Colocolo | *Leopardus colocolo* | `gato-colocolo` | Mediana | `leopardus_colocolo_LOD0.glb` |
| RM Metropolitana | Zorro Culpeo | *Lycalopex culpaeus* | `zorro` | Mediana | `lycalopex_culpaeus_LOD0.glb` |
| VI O'Higgins | Puma | *Puma concolor* | `puma` | Mayor | `puma_concolor_LOD0.glb` |
| VII Maule | Quique | *Galictis cuja* | `quique` | Pequeña | `galictis_cuja_LOD0.glb` |
| XVI Ñuble | Huemul | *Hippocamelus bisulcus* | `huemul` | Mediana | `hippocamelus_bisulcus_LOD0.glb` |
| VIII Biobío | Coipo | *Myocastor coypus* | `coipo` | Mediana | `myocastor_coypus_LOD0.glb` |
| IX La Araucanía | Güiña | *Leopardus guigna* | `guina` | Pequeña | `leopardus_guigna_LOD0.glb` |
| XIV Los Ríos | Zorro de Darwin | *Lycalopex fulvipes* | `zorro-darwin` | Pequeña | `lycalopex_fulvipes_LOD0.glb` |
| X Los Lagos | Pudú | *Pudu puda* | `pudu` | Pequeña | `pudu_puda_LOD0.glb` |
| XI Aysén | Cóndor Andino | *Vultur gryphus* | `condor` | Mayor (ave) | `vultur_gryphus_LOD0.glb` |
| XII Magallanes | Pingüino Rey | *Aptenodytes patagonicus* | `pinguino-rey` | Mediana (ave) | `aptenodytes_patagonicus_LOD0.glb` |

Modelo extra disponible (no asignado a zona): Huillín (*Lontra provocax*), `kind: huillin`.

---

## 1. Convenciones comunes del catálogo

**Estilo.** Stylized Realism: volúmenes sólidos limpios, silueta reconocible, proporciones
reales. Sin chibi, sin pelo/plumas sueltas; el detalle va en textura y normal map.

**Formato.** `.glb` glTF 2.0 con Meshopt o Draco. Eje +Y arriba, frente hacia +Z, pivote en
el centro de la base (patas en Y = 0), escala (1,1,1) y rotación (0,0,0).

**Geometría (triángulos).**

| Categoría | LOD0 | LOD1 |
|---|---|---|
| Fauna mayor | 4.000–8.000 | 1.000–2.500 |
| Fauna mediana | 2.500–5.000 | 800–1.500 |
| Fauna pequeña | 1.000–2.500 | 400–800 |

**Materiales.** Un material por animal (1 draw call). Atlas 1024×1024 (512×512 en fauna
pequeña). Base Color sin sombras pintadas; Roughness 0,75–0,95 para pelaje/plumaje y
0,15–0,40 para ojos, trufa, pico, pezuñas y garras; Normal map horneado.

**Rig.** 15–35 huesos, máximo 4 influencias por vértice. Arquetipos: cuadrúpedo (columna
3–4, cuello/cabeza 2, 4 patas de 3 huesos, cola 2–3), ave zancuda/terrestre (columna,
cuello en S, cabeza/pico, 2 patas, 2 alas de 2 huesos), ave voladora (cuerpo, cabeza, cola
1–2, alas de 3 huesos), reptil/anfibio (cuerpo, 4 patas simples, cola segmentada).

**Clips obligatorios en el mismo `.glb`** (24–30 fps, nombres exactos en minúsculas):
`idle` (3–5 s, loop), `walk` (1–1,5 s, loop, in-place), `action_1` (2–4 s, una vez).
Opcional: `run`, `fly` o `swim` (0,8–1,2 s, loop, in-place). Primer y último frame del
loop idénticos.

**FSM en el mapa (ya implementada en `scene3d.js`).** `walk` → `idle` (espera 4–10 s) →
`action_1` con probabilidad 0,6 → `walk`. Crossfade 0,25–0,35 s. Solo se actualizan y
dibujan los animales de la zona activa (culling por región). Variación por ejemplar:
escala 0,9–1,1 y desfase de tiempo (`phase`) aleatorio. La raíz del animal la mueve el
motor; la animación `walk` es in-place.

El archivo `docs/fauna-fsm.json` contiene los mismos parámetros de comportamiento en
formato listo para consumir.

---

## 2. Fichas por zona

### XV — Arica y Parinacota · Vicuña (*Vicugna vicugna*)
- **Zona / hábitat:** Altiplano andino y puna, sobre 4.000 m. Praderas cortas y bofedales.
- **Categoría:** Fauna mediana. `kind: vicuna`.
- **Rasgos anatómicos:** camélido esbelto y grácil; cuello largo y fino, cabeza pequeña, orejas
  largas y puntiagudas, ojos grandes con pestañas, hocico corto, patas largas y delgadas,
  cola corta. Mordida inferior visible. Silueta alta y estrecha.
- **Paleta:** canela claro dorsal `#C08A55`; pecho y vientre crema `#F2E3C8`; patas canela con
  calcetines claros; hocico crema; trufa parda `#5B4638`; pezuñas oscuras.
- **action_1:** ramoneo / pastoreo con cabeza baja.
- **Prompt EN:**
  > Stylized realism 3D game asset of a vicuña (Vicugna vicugna), slender wild South American camelid, long thin neck, small head, long pointed ears, big dark-lashed eyes, short muzzle with visible lower incisors, long slim legs, short tail. Cinnamon-tan coat with darker back, cream chest and belly, pale socks, dark hooves. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, texture atlas, baked normal map. Standing neutral pose, +Y up, facing +Z, pivot at ground center. Rigged, 25 bones.
- **Rig:** cuadrúpedo (columna 4, cuello 2, cabeza 1, 4 patas × 3, cola 2, orejas 2). Clips: `idle`, `walk`, `action_1`.
- **FSM:** radio 28 u del mapa, pradera alta; velocidad 1,4 m/s; idle 5–9 s; action_1 0,65 (3 s); escala 0,95–1,08; desfase 0–9 s.

### I — Tarapacá · Guanaco (*Lama guanicoe*)
- **Zona / hábitat:** Pampa del Tamarugal, desierto y precordillera. Planicies abiertas.
- **Categoría:** Fauna mediana. `kind: guanaco`.
- **Rasgos anatómicos:** camélido más robusto que la vicuña; cuello largo y grueso, orejas
  medianas y rectas, hocico gris oscuro, patas largas, cola corta algo tupida. Porte erguido.
- **Paleta:** pardo rojizo dorsal `#A86C43`; vientre y pecho crema `#F0E2CC`; cara gris ahumada
  con hocico negruzco `#4A3A30`; patas pardas con calcetines claros.
- **action_1:** vigilar de pie con la cabeza alta, orejas girando.
- **Prompt EN:**
  > Stylized realism 3D game asset of a guanaco (Lama guanicoe), wild camelid, upright elegant stance, long thick neck, medium straight ears, dark grey muzzle, long legs, short fluffy tail. Reddish-brown back, cream chest and belly, smoky grey face, pale socks, dark hooves. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Neutral standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 26 bones.
- **Rig:** cuadrúpedo estándar + 2 orejas. Clips: `idle`, `walk`, `action_1` (alerta con cuello y orejas).
- **FSM:** radio 30, llanura/desierto; velocidad 1,6 m/s; idle 4–8 s; action_1 0,6 (3 s); escala 0,95–1,08; desfase 0–9 s.

### II — Antofagasta · Flamenco Andino (*Phoenicoparrus andinus*)
- **Zona / hábitat:** Salar de Atacama y lagunas altoandinas someras.
- **Categoría:** Ave zancuda. `kind: flamenco-andino`.
- **Rasgos anatómicos:** ave alta y esbelta; cuello largo en S; cabeza pequeña con pico
  grueso, curvado hacia abajo, negro en la punta y amarillo en la base; patas largas con
  dedos palmeados; alas con plumas negras primarias; cola corta.
- **Paleta:** cuerpo rosa pálido `#E8A8A8`; cuello y pecho rosado más intenso; primarias
  negras `#26242A`; pico amarillo pálido y punta negra; patas amarillo verdosas `#D8C24A`;
  ojo amarillo con pupila negra.
- **action_1:** sumergir el pico en el agua / filtrar con cabeceo lateral.
- **Prompt EN:**
  > Stylized realism 3D game asset of an Andean flamingo (Phoenicoparrus andinus), tall wading bird, long S-curved neck, small head, thick down-curved bill pale yellow with black tip, long yellow-green legs with webbed toes, black flight feathers, folded wings. Pale rose-pink body, deeper pink chest, black primaries. Clean sculpted volumes, realistic proportions, no loose feathers, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 24 bones.
- **Rig:** ave zancuda (columna 2, cuello 4, cabeza/pico 2, 2 patas × 3, alas 2 × 2). Clips: `idle`, `walk` (zancada lenta), `action_1` (sumergir pico).
- **FSM:** radio 18, laguna; velocidad 0,8 m/s; idle 6–11 s; action_1 0,8 (3,5 s); escala 0,95–1,06; desfase 0–8 s.

### III — Atacama · Zorro Chilla (*Lycalopex griseus*)
- **Zona / hábitat:** Matorrales áridos, llano y precordillera de Atacama.
- **Categoría:** Fauna mediana. `kind: zorro-gris`.
- **Rasgos anatómicos:** cánido pequeño y grácil; hocico alargado y fino; orejas grandes y
  triangulares; patas cortas y delgadas; cola larga y tupida con punta negra.
- **Paleta:** dorso gris jaspeado `#8C8E8C` con lomo más oscuro `#6F7478`; cara, mejillas y
  vientre crema `#F2EADC`; patas y flancos canela rojizo `#B0764A`; punta de cola negra.
- **action_1:** olfatear el suelo y escarbar con una pata delantera.
- **Prompt EN:**
  > Stylized realism 3D game asset of a South American grey fox (Lycalopex griseus), small slender canid, long pointed muzzle, large triangular ears, thin short legs, long bushy tail with black tip. Grizzled grey back, darker saddle, cream face, cheeks and belly, reddish-tan flanks and legs. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 26 bones.
- **Rig:** cuadrúpedo + cola 4 + orejas 2. Clips: `idle`, `walk`, `run` (opcional), `action_1` (oler/escarbar).
- **FSM:** radio 30, matorral/llano; velocidad 1,5 m/s; idle 4–9 s; action_1 0,65 (2,8 s); escala 0,92–1,08; desfase 0–9 s.

### IV — Coquimbo · Pingüino de Humboldt (*Spheniscus humboldti*)
- **Zona / hábitat:** Costa rocosa, islotes y reserva de Punta de Choros.
- **Categoría:** Mediana (ave no voladora). `kind: pinguino`.
- **Rasgos anatómicos:** cuerpo fusiforme erguido; cabeza redondeada; pico grande, grueso y
  puntiagudo; alas rígidas en forma de remo; patas cortas palmeadas hacia atrás; cola corta.
- **Paleta:** dorso y cabeza negro azulado `#1E2126`; vientre blanco con banda pectoral negra
  y franja blanca en arco sobre el ojo; pico negro con base rosada; patas negras.
- **action_1:** acicalarse el pecho con el pico / sacudir las alas.
- **Prompt EN:**
  > Stylized realism 3D game asset of a Humboldt penguin (Spheniscus humboldti), upright spindle-shaped body, rounded head, large heavy pointed bill, stiff paddle flippers, short webbed feet, short tail. Black-blue back and head, white belly with black breast band, white stripe over the eye, black bill with pink base. Clean sculpted volumes, realistic proportions, no loose feathers, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 22 bones.
- **Rig:** ave terrestre/acuática (cuerpo, cuello, cabeza, cola 1, 2 alas × 2, 2 patas × 2). Clips: `idle`, `walk` (balanceo torpe), `swim` (opcional), `action_1` (acicalarse).
- **FSM:** radio 14, costa/roquerío; velocidad 0,6 m/s; idle 5–10 s; action_1 0,7 (3 s); escala 0,92–1,06; desfase 0–8 s.

### V — Valparaíso · Gato Colocolo (*Leopardus colocolo*)
- **Zona / hábitat:** Matorral esclerófilo y quebradas con cobertura densa.
- **Categoría:** Fauna mediana. `kind: gato-colocolo`.
- **Rasgos anatómicos:** felino de cuerpo robusto y pelaje largo; cabeza ancha, orejas
  redondeadas, hocico corto; patas fuertes; cola gruesa con pelo largo.
- **Paleta:** base gris-parda `#9A8663` con líneas dorsales oscuras `#5A4A34`; vientre y
  garganta crema `#E0D2B8`; cara gris clara; patas con barras pardas; trufa rosado oscuro.
- **action_1:** agazaparse y vigilar el entorno con la cola erizada.
- **Prompt EN:**
  > Stylized realism 3D game asset of a colocolo wild cat (Leopardus colocolo), stocky long-haired feline, broad head, rounded ears, short muzzle, strong legs, thick bushy tail. Grey-brown coat with dark dorsal stripes, cream belly and throat, pale face, barring on legs, dark pink nose. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 27 bones.
- **Rig:** cuadrúpedo felino (paw, cola 4, orejas 2). Clips: `idle`, `walk`, `run` (opcional), `action_1` (agazaparse/vigilar).
- **FSM:** radio 26, matorral; velocidad 1,2 m/s; idle 6–12 s; action_1 0,6 (3,2 s); escala 0,92–1,08; desfase 0–9 s.

### RM — Metropolitana · Zorro Culpeo (*Lycalopex culpaeus*)
- **Zona / hábitat:** Precordillera, cerros y bordes de la ciudad.
- **Categoría:** Fauna mediana. `kind: zorro`.
- **Rasgos anatómicos:** cánido grande y robusto; hocico alargado; orejas grandes y
  triangulares; patas fuertes; cola muy tupida con punta negra.
- **Paleta:** dorso rojizo `#A96135`; cuello y flancos más claros; mejillas, garganta y
  vientre crema `#F0DFC9`; patas con calcetines oscuros; punta de cola negra.
- **action_1:** olfatear el suelo y escarbar.
- **Prompt EN:**
  > Stylized realism 3D game asset of an Andean fox / culpeo (Lycalopex culpaeus), large robust canid, long muzzle, large triangular ears, strong legs, very bushy tail with black tip. Reddish-brown back, cream cheeks, throat and belly, dark socks, black tail tip. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 27 bones.
- **Rig:** cuadrúpedo + cola 4 + orejas 2. Clips: `idle`, `walk`, `run` (opcional), `action_1`.
- **FSM:** radio 34, cerros/matorral; velocidad 1,7 m/s; idle 4–9 s; action_1 0,6 (2,8 s); escala 0,94–1,08; desfase 0–9 s.

### VI — O'Higgins · Puma (*Puma concolor*)
- **Zona / hábitat:** Cordillera de la costa y precordillera; grandes territorios.
- **Categoría:** Fauna mayor. `kind: puma`.
- **Rasgos anatómicos:** felino grande y musculoso; cabeza redondeada, orejas cortas y
  redondeadas; hocico corto y ancho; patas potentes con garras retráctiles; cola larga y
  gruesa con punta oscura.
- **Paleta:** leonado uniforme `#B99368` con lomo algo más oscuro `#A9825A`; vientre y
  hocico crema `#E6D6BD`; trufa rosado oscuro; ojos ámbar.
- **action_1:** acecho agazapado y latigazo de cola.
- **Prompt EN:**
  > Stylized realism 3D game asset of a puma / cougar (Puma concolor), large muscular big cat, rounded head, short rounded ears, broad short muzzle, powerful paws with claws, long thick tail with dark tip. Uniform tawny coat, pale cream belly and muzzle, dark pink nose, amber eyes. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 32 bones.
- **Rig:** cuadrúpedo felino (columna 4, cuello/cabeza 2, 4 patas × 3, cola 4, orejas 2, mandíbula opcional). Clips: `idle`, `walk`, `run` (opcional), `action_1` (acecho).
- **FSM:** radio 36, cerros/bosque; velocidad 1,5 m/s; idle 6–12 s; action_1 0,6 (3,5 s); escala 0,96–1,10; desfase 0–9 s.

### VII — Maule · Quique (*Galictis cuja*)
- **Zona / hábitat:** Matorrales, campos y humedales del Maule; curso bajo y bajo cobertura.
- **Categoría:** Fauna pequeña. `kind: quique`.
- **Rasgos anatómicos:** mustélido alargado y bajo; cuello largo, cabeza pequeña y achatada,
  orejas redondas pequeñas, patas cortas con dedos y garras, cola larga y delgada.
- **Paleta:** dorso gris salpicado `#8D8478`; vientre, patas y trufa negruzcos `#2A2521`;
  cara oscura con frente y mejillas más claras y una franja clara en el cuello.
- **action_1:** olfatear y escarbar madrigueras de presas.
- **Prompt EN:**
  > Stylized realism 3D game asset of a lesser grison (Galictis cuja), elongated low-slung mustelid, long neck, small flattened head, small round ears, short legs with claws, long thin tail. Grizzled grey back, black belly, legs and nose, dark face with paler forehead and cheek stripe. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 24 bones.
- **Rig:** mustélido (columna 4, cuello/cabeza 2, 4 patas × 3 cortas, cola 4). Clips: `idle`, `walk`, `run` (opcional), `action_1` (escarbar/olfatear).
- **FSM:** radio 20, matorral; velocidad 1,2 m/s; idle 4–8 s; action_1 0,7 (2,4 s); escala 0,9–1,08; desfase 0–8 s.

### XVI — Ñuble · Huemul (*Hippocamelus bisulcus*)
- **Zona / hábitat:** Bosques andinos y estepas de altura de Ñuble; laderas con refugio.
- **Categoría:** Fauna mediana. `kind: huemul`.
- **Rasgos anatómicos:** cérvido rechoncho y robusto; cuerpo compacto, patas relativamente
  cortas, cuello corto y grueso, orejas grandes de hoja, hocico ancho y oscuro; macho con
  astas bifurcadas.
- **Paleta:** pardo `#8A5D39` con lomo más oscuro `#7B5132`; vientre canela claro `#D9B88E`;
  cara parda grisácea; hocico oscuro; grupa crema; astas gris pardas `#8A7458`.
- **action_1:** pastar con la cabeza baja y orejas atentas.
- **Prompt EN:**
  > Stylized realism 3D game asset of a huemul deer (Hippocamelus bisulcus), stocky robust deer, compact body, short strong legs, short thick neck, large leaf-shaped ears, broad dark muzzle, short forked antlers. Brown coat, darker back, pale tan belly, cream rump patch, grey-brown antlers. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 28 bones.
- **Rig:** cuadrúpedo cérvido (cola corta 2, orejas 2, cuello 2). Clips: `idle`, `walk`, `run` (opcional), `action_1` (pastar).
- **FSM:** radio 26, bosque/ladera; velocidad 1,2 m/s; idle 5–10 s; action_1 0,7 (3,2 s); escala 0,95–1,08; desfase 0–9 s.

### VIII — Biobío · Coipo (*Myocastor coypus*)
- **Zona / hábitat:** Ríos, esteros, tranques y humedales del Biobío.
- **Categoría:** Fauna mediana. `kind: coipo`.
- **Rasgos anatómicos:** roedor grande y robusto, cuerpo rechoncho, cuello corto y grueso,
  cabeza grande con hocico romo, orejas pequeñas y redondas, patas cortas, cola larga,
  cilíndrica y casi sin pelo.
- **Paleta:** pardo rojizo `#7A5A3C` con lomo más oscuro `#64482F`; vientre pardo grisáceo
  `#9C7D5C`; hocico y orejas pardos; cola parda oscura; incisivos amarillentos.
- **action_1:** roer / sostener alimento con las patas delanteras.
- **Prompt EN:**
  > Stylized realism 3D game asset of a coypu / nutria (Myocastor coypus), large stocky semi-aquatic rodent, short thick neck, big head with blunt muzzle, small round ears, short legs, long cylindrical sparsely haired tail. Reddish-brown coat, darker back, greyish-brown belly, dark tail, pale incisors. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 24 bones.
- **Rig:** cuadrúpedo roedor (cola 3, orejas 2, mandíbula opcional). Clips: `idle`, `walk`, `swim` (opcional), `action_1` (roer).
- **FSM:** radio 18, ribera/humedal; velocidad 0,8 m/s; idle 5–10 s; action_1 0,7 (2,8 s); escala 0,92–1,08; desfase 0–8 s.

### IX — La Araucanía · Güiña (*Leopardus guigna*)
- **Zona / hábitat:** Bosque templado lluvioso y matorral denso; trepadora.
- **Categoría:** Fauna pequeña. `kind: guina`.
- **Rasgos anatómicos:** el felino más pequeño de América; cuerpo ágil, cabeza redondeada,
  orejas pequeñas y redondeadas, hocico corto, patas cortas, cola relativamente corta y
  anillada, con manchas oscuras en el pelaje.
- **Paleta:** pardo amarillento `#8A6A45` con lomo más oscuro `#6F5335`; vientre y mejillas
  crema `#D8C3A2`; patas pardas oscuras; trufa rosado oscuro; ojos ámbar.
- **action_1:** agazaparse y acechar entre la vegetación.
- **Prompt EN:**
  > Stylized realism 3D game asset of a kodkod / güiña (Leopardus guigna), tiny agile wild cat, rounded head, small rounded ears, short muzzle, short legs, short ringed tail, dark spots on a tawny coat. Tawny-brown body, darker back, cream belly and cheeks, dark paws, pinkish nose, amber eyes. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 26 bones.
- **Rig:** cuadrúpedo felino (cola 4, orejas 2). Clips: `idle`, `walk`, `run` (opcional), `action_1` (acecho).
- **FSM:** radio 18, bosque/matorral; velocidad 1,0 m/s; idle 5–10 s; action_1 0,65 (2,6 s); escala 0,9–1,08; desfase 0–8 s.

### XIV — Los Ríos · Zorro de Darwin (*Lycalopex fulvipes*)
- **Zona / hábitat:** Selva valdiviana costera y bosque templado húmedo.
- **Categoría:** Fauna pequeña. `kind: zorro-darwin`.
- **Rasgos anatómicos:** cánido pequeño y de patas cortas; hocico alargado; orejas medianas
  triangulares; cola tupida con punta negra; pelaje oscuro casi uniforme.
- **Paleta:** pardo oscuro `#5B4A3B` con lomo negruzco `#3F342B`; garganta y vientre canela
  grisáceo `#BFA98C`; patas y orejas oscuras; punta de cola negra.
- **action_1:** olfatear el suelo del bosque y escarbar entre la hojarasca.
- **Prompt EN:**
  > Stylized realism 3D game asset of a Darwin's fox (Lycalopex fulvipes), small short-legged canid, elongated muzzle, medium triangular ears, bushy black-tipped tail, dark brownish coat, dark back, greyish-tan throat and belly, dark legs. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 25 bones.
- **Rig:** cuadrúpedo + cola 4 + orejas 2. Clips: `idle`, `walk`, `run` (opcional), `action_1`.
- **FSM:** radio 22, bosque; velocidad 1,2 m/s; idle 4–9 s; action_1 0,65 (2,8 s); escala 0,92–1,08; desfase 0–9 s.

### X — Los Lagos · Pudú (*Pudu puda*)
- **Zona / hábitat:** Bosques densos de Chiloé y el sur; sotobosque con buena cobertura.
- **Categoría:** Fauna pequeña. `kind: pudu`.
- **Rasgos anatómicos:** el ciervo más pequeño del mundo; cuerpo compacto, patas cortas y
  finas, cuello corto, cabeza pequeña, orejas medianas, hocico corto; macho con astas
  cortas y simples.
- **Paleta:** pardo rojizo oscuro `#7F5535` con lomo más oscuro `#714A2E`; vientre canela
  `#C9A377`; hocico oscuro; grupa crema; astas pardas.
- **action_1:** ramoneo con la cabeza baja y movimientos cautelosos.
- **Prompt EN:**
  > Stylized realism 3D game asset of a pudu (Pudu puda), world's smallest deer, compact body, short thin legs, short neck, small head, medium ears, short muzzle, short simple spike antlers. Dark reddish-brown coat, darker back, tan belly, cream rump patch, dark nose. Clean sculpted volumes, realistic proportions, no fur cards, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 25 bones.
- **Rig:** cuadrúpedo cérvido (cola 2, orejas 2, cuello 2). Clips: `idle`, `walk`, `run` (opcional), `action_1` (ramoneo).
- **FSM:** radio 20, bosque/sotobosque; velocidad 1,0 m/s; idle 5–10 s; action_1 0,7 (3 s); escala 0,92–1,08; desfase 0–8 s.

### XI — Aysén · Cóndor Andino (*Vultur gryphus*)
- **Zona / hábitat:** Cañones, fiordos y campos de hielo de Aysén; planeo en térmicas.
- **Categoría:** Fauna mayor (ave voladora). `kind: condor`.
- **Rasgos anatómicos:** ave gigante de alas muy anchas con primarias separadas en la punta;
  cuerpo robusto, cuello largo con gorguera blanca, cabeza calva y rojiza con cresta carnosa,
  pico ganchudo; patas fuertes con garras; cola corta en abanico.
- **Paleta:** cuerpo y alas negros `#1C1B21`; coberteras del dorso blancas `#F2EEE3`;
  gorguera y pecho blanco; cabeza y cuello rojizos `#9C4C44`; pico gris oscuro con punta clara.
- **action_1:** planeo con leve aleteo y giro de cabeza (en vuelo); en el modelo base, batir de alas.
- **Prompt EN:**
  > Stylized realism 3D game asset of an Andean condor (Vultur gryphus), huge soaring bird, very broad wings with spread primary feathers, robust body, long neck with white ruff, featherless reddish head with fleshy comb, hooked bill, strong talons, short fanned tail. Black body and wings, white wing coverts and chest ruff, reddish bare head and neck. Clean sculpted volumes, realistic proportions, no loose feathers, no chibi. Single PBR material, atlas texture, baked normal map. Neutral pose, +Y up, facing +Z, pivot at body center. Rigged, 30 bones.
- **Rig:** ave voladora (cuerpo, cabeza, cola 2, alas 3 × 3, patas 2 × 2). Clips: `idle`, `fly` (loop in-place), `action_1` (planeo con batido suave). `walk` en suelo opcional.
- **FSM:** órbita aérea, radio 40–70 u, altura 24–44 u sobre la zona; velocidad 5 u/s; aleteo siempre activo; escala 0,94–1,06; desfase 0–8 s; culling fuera de cámara.

### XII — Magallanes · Pingüino Rey (*Aptenodytes patagonicus*)
- **Zona / hábitat:** Colonias de Tierra del Fuego y canales australes.
- **Categoría:** Mediana (ave no voladora). `kind: pinguino-rey`.
- **Rasgos anatómicos:** segundo pingüino más grande; cuerpo alto y erguido; cuello largo con
  parche auricular naranja en forma de cuchara; pico largo y puntiagudo con franja naranja;
  aletas estrechas; patas negras.
- **Paleta:** dorso gris azulado `#4A5560`; vientre blanco `#F2F0EA`; cabeza y garganta
  negras `#1C1E22`; parche auricular y pecho superior amarillo-naranja `#E8A23C`.
- **action_1:** erguirse, estirar el cuello y graznar con cabeceo.
- **Prompt EN:**
  > Stylized realism 3D game asset of a king penguin (Aptenodytes patagonicus), tall upright spindle-shaped body, long neck, small head, long pointed bill with orange stripe, narrow flippers, black feet. Bluish-grey back, white belly, black head and throat, bright yellow-orange ear patch and upper chest. Clean sculpted volumes, realistic proportions, no loose feathers, no chibi. Single PBR material, atlas texture, baked normal map. Standing pose, +Y up, facing +Z, pivot at ground center. Rigged, 24 bones.
- **Rig:** ave terrestre/acuática (cuerpo, cuello 2, cabeza, cola 1, 2 alas × 2, 2 patas × 2). Clips: `idle`, `walk` (balanceo), `swim` (opcional), `action_1` (erguirse/graznar).
- **FSM:** radio 16, costa; velocidad 0,6 m/s; idle 5–10 s; action_1 0,75 (3 s); escala 0,94–1,08; desfase 0–8 s.

---

## 3. Integración en el mapa (resumen)

- `data.js` → `modelo.kind` de cada región indica su especie 3D. `MAX_ANIMALS = 3` en
  `scene3d.js` limita los ejemplares visibles (2 si la región es chica).
- El tamaño y la velocidad se calculan en `buildFauna` según el encuadre de la región.
- `BUILD` de cada animal: `createAnimal(kind)` en `animals3d.js`; `animate(t, moving, speed, action)`
  mezcla `idle`/`walk` y la acción `action_1` (`action` de 0 a 1).
- Culling: solo la zona activa tiene `group.visible = true` y recibe `updateFauna`.
- Crossfade de clips: 0,25–0,35 s (en la versión procedural, `actionW` interpola en 0,5 s).
- Si se sustituye por `.glb`, usar el mismo `kind` y conservar escala, pivote en Y = 0 y
  orientación +Z para no tocar la FSM.
