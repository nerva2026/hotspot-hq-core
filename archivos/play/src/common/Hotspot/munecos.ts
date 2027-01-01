/**
 * Los muñecos de HOT SPOT S.L. (v0.6.0). Lo usan el servidor (para pintar el PNG que ve todo el mundo) y el navegador (para el
 * editor de «Tu muñeco», que así enseña los cambios al momento).
 *
 * Un muñeco es una receta corta: complexión, piel, tatuajes y, por cada ranura (ojos, pelo, chaqueta…), qué pieza y de qué dos
 * colores. La receta cabe en un texto de 56 letras, que es su identificador de textura («hs3-…»): con eso basta para dibujarlo.
 *
 * Las piezas están pintadas de antemano, sueltas, en «munecos.bin» (la cabeza) y «munecos-0/1/2.bin» (la ropa, una por complexión);
 * las hace «herramientas/arte/munecos/datos.py» del repositorio de mapas. De cada punto se guarda el material, el tono y la altura:
 * al juntarlas, en cada punto se ve la que queda más cerca de quien mira. Por eso cualquier pelo va con cualquier gorra.
 *
 * Para añadir piezas: siempre al final de su ranura (el número de pieza va en la receta de la gente y no puede cambiar).
 */

export const PREFIJO_MUNECO = "hs3-";

/** Las ranuras, en el orden de la receta. No cambiar el orden; si hiciera falta una más, al final y con otro prefijo. */
export const RANURAS = [
    "ojos",
    "cejas",
    "boca",
    "cara",
    "pelo",
    "barba",
    "gafas",
    "oidos",
    "gorro",
    "arriba",
    "chaqueta",
    "abajo",
    "pies",
    "cuello",
    "bolso",
    "manos",
] as const;
export type Ranura = (typeof RANURAS)[number];

/** Una pieza puesta: su número y sus dos colores. */
export type Puesta = [pieza: number, a: number, b: number];

export interface Receta {
    complexion: 0 | 1 | 2;
    piel: number;
    tatuajes: number;
    /** La camiseta, por dentro del pantalón. */
    remetida: boolean;
    puestas: Record<Ranura, Puesta>;
}

interface DatosDeRanura {
    id: string;
    nombre: string;
    piezas: string[];
    /** Qué colores usa cada pieza: 1, el primero; 2, el segundo; 3, los dos. */
    usa: number[];
    a: number[];
    b: number[];
    cabeza: boolean;
}

interface Cabecera {
    ancho: number;
    alto: number;
    posturas: string[];
    lado: number[];
    ancla: [number, number, number][];
    sentado: number[];
    manos: [number, number][];
    colores: [string, number[]][];
    materiales: number[][];
    ranuras: DatosDeRanura[];
    tapa: number[];
}

interface Dibujo {
    x: number;
    y: number;
    ancho: number;
    alto: number;
    codigos: Uint8Array;
    alturas: Uint8Array;
}

export interface DatosDeMunecos extends Cabecera {
    /** dibujos de la cabeza, por ranura, pieza y lado */
    cabezas: Dibujo[];
    /** dibujos de la ropa, por complexión: por ranura, pieza y postura */
    cuerpos: (Dibujo[] | undefined)[];
}

// ---------- leer los archivos ----------

function leerDibujos(datos: Uint8Array): { cabecera: Cabecera; dibujos: Dibujo[] } {
    const largo = datos[0] | (datos[1] << 8) | (datos[2] << 16) | (datos[3] << 24);
    const cabecera = JSON.parse(new TextDecoder().decode(datos.subarray(4, 4 + largo))) as Cabecera & { n: number };
    const inicio = 4 + largo;
    const medidas = datos.subarray(inicio, inicio + 4 * cabecera.n);
    let c = inicio + 4 * cabecera.n;
    let puntos = 0;
    for (let i = 0; i < cabecera.n; i++) puntos += medidas[4 * i + 2] * medidas[4 * i + 3];
    let z = c + puntos;
    const dibujos: Dibujo[] = [];
    for (let i = 0; i < cabecera.n; i++) {
        const [x, y, ancho, alto] = medidas.subarray(4 * i, 4 * i + 4);
        const codigos = datos.subarray(c, c + ancho * alto);
        const alturas = new Uint8Array(ancho * alto);
        c += ancho * alto;
        let anterior = 0;
        for (let k = 0; k < codigos.length; k++) {
            if (codigos[k] === 0) continue;
            anterior = (anterior + datos[z++]) & 255;
            alturas[k] = anterior;
        }
        dibujos.push({ x, y, ancho, alto, codigos, alturas });
    }
    return { cabecera, dibujos };
}

/** Lee «munecos.bin» (ya descomprimido). */
export function leerDatos(comun: Uint8Array): DatosDeMunecos {
    const { cabecera, dibujos } = leerDibujos(comun);
    return { ...cabecera, cabezas: dibujos, cuerpos: [undefined, undefined, undefined] };
}

/** Añade la ropa de una complexión («munecos-0/1/2.bin», ya descomprimido). */
export function leerCuerpo(datos: DatosDeMunecos, complexion: number, archivo: Uint8Array): void {
    datos.cuerpos[complexion] = leerDibujos(archivo).dibujos;
}

// ---------- la receta ----------

const LETRAS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_.";
const LARGO = 4 + 3 * RANURAS.length;

export const esMuneco = (id: string): boolean => id.startsWith(PREFIJO_MUNECO);

export function escribirReceta(r: Receta): string {
    const numeros = [r.complexion, r.piel, r.tatuajes, r.remetida ? 1 : 0];
    for (const ranura of RANURAS) numeros.push(...r.puestas[ranura]);
    return PREFIJO_MUNECO + numeros.map((n) => LETRAS[n] ?? "0").join("");
}

/** Lee una receta. Con «datos», comprueba además que cada pieza y cada color existen. Si algo no vale, nada. */
export function leerReceta(id: string, datos?: DatosDeMunecos): Receta | undefined {
    if (!esMuneco(id) || id.length !== PREFIJO_MUNECO.length + LARGO) return undefined;
    const n = Array.from(id.slice(PREFIJO_MUNECO.length), (c) => LETRAS.indexOf(c));
    if (n.some((v) => v < 0) || n[0] > 2 || n[3] > 1) return undefined;
    const puestas = {} as Record<Ranura, Puesta>;
    RANURAS.forEach((ranura, i) => {
        puestas[ranura] = [n[4 + 3 * i], n[5 + 3 * i], n[6 + 3 * i]];
    });
    const receta: Receta = {
        complexion: n[0] as 0 | 1 | 2,
        piel: n[1],
        tatuajes: n[2],
        remetida: n[3] === 1,
        puestas,
    };
    if (datos) {
        const colores = datos.colores.length;
        const piezas = new Map(datos.ranuras.map((r) => [r.id, r.piezas.length]));
        if (receta.piel >= colores || receta.tatuajes >= (piezas.get("cuerpo") ?? 0)) return undefined;
        for (const ranura of RANURAS) {
            const [p, a, b] = puestas[ranura];
            if (p >= (piezas.get(ranura) ?? 0) || a >= colores || b >= colores) return undefined;
        }
    }
    return receta;
}

// ---------- pintar ----------

// de abajo arriba: si dos piezas quedan a la misma altura, gana la última
const PILA = [
    "cuerpo",
    "abajo",
    "pies",
    "arriba",
    "chaqueta",
    "cuello",
    "bolso",
    "manos",
    "cabeza",
    "cara",
    "ojos",
    "cejas",
    "boca",
    "barba",
    "pelo",
    "gafas",
    "oidos",
    "gorro",
] as const;
const PIEL = 2; // el material «piel» de la ropa (rotos, mallas…), que toma el color de la piel
const OJOS_CERRADOS = 7;
const NADA = -99;

/** El índice del primer dibujo de una pieza. */
function primero(
    datos: DatosDeMunecos,
    ranura: string,
    pieza: number,
): { indice: number; cabeza: boolean } | undefined {
    const por = { true: 3, false: datos.posturas.length };
    let indice = 0;
    let deCabeza = false;
    for (const r of datos.ranuras) {
        if (r.cabeza !== deCabeza) {
            deCabeza = r.cabeza;
            indice = 0;
        }
        const pasos = r.cabeza ? por.true : por.false;
        if (r.id === ranura)
            return pieza < r.piezas.length ? { indice: indice + pieza * pasos, cabeza: r.cabeza } : undefined;
        indice += r.piezas.length * pasos;
    }
    return undefined;
}

export interface Lienzo {
    ancho: number;
    alto: number;
    /** RGBA */
    puntos: Uint8ClampedArray;
}

export const nuevoLienzo = (ancho: number, alto: number): Lienzo => ({
    ancho,
    alto,
    puntos: new Uint8ClampedArray(ancho * alto * 4),
});

/** Pinta un fotograma del muñeco en un lienzo, con la esquina en (x0, y0). */
export function pintarPostura(
    datos: DatosDeMunecos,
    receta: Receta,
    postura: string,
    lienzo: Lienzo,
    x0 = 0,
    y0 = 0,
    opciones: { sombra?: boolean; parpadea?: boolean } = {},
): void {
    const { ancho, alto } = datos;
    const f = datos.posturas.indexOf(postura);
    const cuerpo = datos.cuerpos[receta.complexion];
    if (f < 0 || !cuerpo) return;
    const altura = new Float32Array(ancho * alto).fill(NADA);
    const quien = new Int8Array(ancho * alto).fill(-1);
    const tono = new Uint8Array(ancho * alto);
    const rampa: (number[] | undefined)[] = new Array(ancho * alto);
    const colorDe = (i: number): number[] => datos.colores[i]?.[1] ?? datos.colores[0][1];
    const piel = colorDe(receta.piel);
    const altoDelGorro = datos.tapa[receta.puestas.gorro[0]] ?? NADA * -1;
    const [dx, dy, dz] = datos.ancla[f];
    const delPantalon = receta.remetida ? new Uint8Array(ancho * alto) : undefined;

    PILA.forEach((ranura, orden) => {
        let puesta: Puesta;
        if (ranura === "cuerpo") puesta = [receta.tatuajes, receta.piel, receta.piel];
        else if (ranura === "cabeza") puesta = [0, receta.piel, receta.piel];
        else puesta = receta.puestas[ranura];
        if (ranura === "ojos" && opciones.parpadea) puesta = [OJOS_CERRADOS, puesta[1], puesta[2]];
        const donde = primero(datos, ranura, puesta[0]);
        if (!donde) return;
        const d = donde.cabeza ? datos.cabezas[donde.indice + datos.lado[f]] : cuerpo[donde.indice + f];
        if (!d || d.ancho === 0) return;
        const a = colorDe(puesta[1]);
        const b = colorDe(puesta[2]);
        const [mx, my, mz] = donde.cabeza ? [dx, dy, dz] : [0, 0, 0];
        for (let j = 0; j < d.alto; j++) {
            const y = d.y + j + my;
            if (y < 0 || y >= alto) continue;
            for (let i = 0; i < d.ancho; i++) {
                const codigo = d.codigos[j * d.ancho + i];
                if (codigo === 0) continue;
                const x = d.x + i + mx;
                if (x < 0 || x >= ancho) continue;
                const z = d.alturas[j * d.ancho + i] / 4;
                if (ranura === "pelo" && z > altoDelGorro) continue; // lo que tapa el gorro
                const h = z + mz + orden * 0.02;
                const k = y * ancho + x;
                if (h <= altura[k]) continue;
                // la camiseta por dentro: donde está el pantalón, gana el pantalón (salvo una mano o un brazo por delante)
                if (delPantalon && ranura === "arriba" && delPantalon[k] === 1 && h - altura[k] < 2.2) continue;
                const material = Math.floor((codigo - 1) / 6);
                altura[k] = h;
                quien[k] = orden;
                tono[k] = (codigo - 1) % 6;
                rampa[k] =
                    material === 0 ? a : material === 1 ? b : material === PIEL ? piel : datos.materiales[material];
                if (delPantalon) delPantalon[k] = ranura === "abajo" ? 1 : 0;
            }
        }
    });

    const poner = (k: number, color: number, fuerza: number, opaco: number): void => {
        const q = ((y0 + Math.floor(k / ancho)) * lienzo.ancho + x0 + (k % ancho)) * 4;
        lienzo.puntos[q] = (color >> 16) * fuerza;
        lienzo.puntos[q + 1] = ((color >> 8) & 255) * fuerza;
        lienzo.puntos[q + 2] = (color & 255) * fuerza;
        lienzo.puntos[q + 3] = opaco;
    };
    const conSombra = (opciones.sombra ?? true) && datos.sentado[f] === 0;
    for (let y = 0; y < alto; y++) {
        for (let x = 0; x < ancho; x++) {
            const k = y * ancho + x;
            if (quien[k] < 0) {
                // el borde: el color más oscuro de lo que tiene al lado
                const abajo = y + 1 < alto && quien[k + ancho] >= 0 ? rampa[k + ancho] : undefined;
                const otro =
                    (y > 0 && quien[k - ancho] >= 0 ? rampa[k - ancho] : undefined) ??
                    (x > 0 && quien[k - 1] >= 0 ? rampa[k - 1] : undefined) ??
                    (x + 1 < ancho && quien[k + 1] >= 0 ? rampa[k + 1] : undefined);
                if (otro) poner(k, otro[0], 0.78, 255);
                else if (abajo) poner(k, abajo[1], 0.9, 255);
                else if (conSombra) {
                    const sx = (x - ancho / 2 - 1) / 10.5;
                    const sy = (y - alto + 9) / 4.4;
                    if (sx * sx + sy * sy < 1) poner(k, 0x1e0c2a, 1, 84);
                }
                continue;
            }
            // lo que queda detrás de otra pieza se oscurece un poco en el borde
            let t = tono[k];
            const detras = (v: number): boolean =>
                quien[v] >= 0 && quien[v] !== quien[k] && altura[v] - altura[k] > 1.6;
            if (t > 0 && ((y > 0 && detras(k - ancho)) || (x > 0 && detras(k - 1)) || (x + 1 < ancho && detras(k + 1))))
                t--;
            poner(k, rampa[k]?.[t] ?? 0, 1, 255);
        }
    }
}

// ---------- la hoja de fotogramas ----------

export const COLUMNAS = 8;
/** Lo que mide un fotograma y por dónde se apoya en el suelo (el muñeco pisa donde pisaba el de antes). */
export const ANCHO_MUNECO = 64;
export const ALTO_MUNECO = 72;
export const ORIGEN_Y = 53 / ALTO_MUNECO;
export const PARPADEOS = ["quieto-d", "quieto-r"];

/** En qué fotograma de la hoja está cada postura. No hay de «izquierda»: es la derecha, del revés. */
export const POSTURAS = [
    "quieto-d",
    "quieto-r",
    "quieto-u",
    "anda0-d",
    "anda1-d",
    "anda2-d",
    "anda3-d",
    "anda0-r",
    "anda1-r",
    "anda2-r",
    "anda3-r",
    "anda0-u",
    "anda1-u",
    "anda2-u",
    "anda3-u",
    "lleva-d",
    "lleva-r",
    "lleva-u",
    "sienta-d",
    "sienta-r",
    "sienta-u",
    "sientasal0-d",
    "sientasal1-d",
    "sientapal0-d",
    "sientapal1-d",
    "saluda0-d",
    "saluda1-d",
    "palma0-d",
    "palma1-d",
    "bebe-d",
    "bebe-r",
    "baila0-d",
    "baila1-d",
    "baila2-d",
    "baila3-d",
] as const;
export type PosturaDeMuneco = (typeof POSTURAS)[number];

/** Dónde queda la mano que lleva las cosas, en el fotograma (lo dice «datos.py»: mano_en_pantalla). De espaldas no se ve. */
export const MANOS: Partial<Record<PosturaDeMuneco, [x: number, y: number]>> = {
    "quieto-d": [40, 49],
    "quieto-r": [31, 57],
    "anda0-d": [40, 53],
    "anda1-d": [40, 48],
    "anda2-d": [40, 44],
    "anda3-d": [40, 48],
    "anda0-r": [26, 55],
    "anda1-r": [31, 56],
    "anda2-r": [35, 57],
    "anda3-r": [31, 56],
    "lleva-d": [38, 49],
    "lleva-r": [37, 50],
    "sienta-d": [38, 54],
    "sienta-r": [33, 58],
    "sientasal0-d": [44, 38],
    "sientasal1-d": [47, 38],
    "bebe-d": [36, 44],
    "bebe-r": [41, 41],
};

export const fotogramaDe = (postura: PosturaDeMuneco): number => POSTURAS.indexOf(postura);
export const fotogramaDelParpadeo = (lado: "d" | "r"): number => POSTURAS.length + (lado === "d" ? 0 : 1);

/** La hoja entera: todas las posturas y los dos parpadeos, en filas de ocho. */
export function pintarHoja(datos: DatosDeMunecos, receta: Receta): Lienzo {
    const total = POSTURAS.length + PARPADEOS.length;
    const hoja = nuevoLienzo(COLUMNAS * datos.ancho, Math.ceil(total / COLUMNAS) * datos.alto);
    [...POSTURAS, ...PARPADEOS].forEach((postura, i) => {
        pintarPostura(
            datos,
            receta,
            postura,
            hoja,
            (i % COLUMNAS) * datos.ancho,
            Math.floor(i / COLUMNAS) * datos.alto,
            {
                parpadea: i >= POSTURAS.length,
            },
        );
    });
    return hoja;
}

// ---------- recetas hechas ----------

/** Un muñeco escrito en corto: [complexión, piel, tatuajes, remetida] y las ranuras que no van vacías. */
type EnCorto = { base: [0 | 1 | 2, number, number, 0 | 1] } & Partial<Record<Ranura, Puesta>>;
const DE_SERIE: Record<Ranura, Puesta> = {
    ojos: [0, 18, 0],
    cejas: [0, 18, 0],
    boca: [0, 38, 0],
    cara: [0, 38, 0],
    pelo: [1, 18, 40],
    barba: [0, 18, 0],
    gafas: [0, 37, 37],
    oidos: [0, 60, 37],
    gorro: [0, 37, 29],
    arriba: [0, 29, 40],
    chaqueta: [0, 37, 29],
    abajo: [0, 54, 29],
    pies: [0, 29, 40],
    cuello: [0, 60, 29],
    bolso: [0, 37, 40],
    manos: [0, 37, 40],
};

function entera({ base, ...puestas }: EnCorto): Receta {
    return {
        complexion: base[0],
        piel: base[1],
        tatuajes: base[2],
        remetida: base[3] === 1,
        puestas: { ...DE_SERIE, ...puestas },
    };
}

/** Los muñecos para empezar: se elige uno y se cambia lo que se quiera. */
export const PARA_EMPEZAR: Receta[] = (
    [
        {
            base: [1, 3, 0, 0],
            ojos: [0, 18, 0],
            cejas: [1, 17, 0],
            barba: [1, 17, 0],
            pelo: [3, 17, 40],
            gorro: [2, 39, 39],
            arriba: [3, 37, 40],
            chaqueta: [2, 55, 30],
            abajo: [5, 46, 29],
            pies: [1, 29, 40],
            cuello: [1, 60, 29],
        },
        {
            base: [0, 1, 0, 0],
            ojos: [2, 45, 0],
            cejas: [2, 19, 0],
            boca: [4, 58, 0],
            cara: [4, 43, 0],
            pelo: [20, 59, 43],
            oidos: [4, 60, 29],
            arriba: [8, 59, 29],
            chaqueta: [5, 56, 29],
            abajo: [2, 55, 29],
            pies: [6, 29, 59],
            bolso: [1, 37, 40],
        },
        {
            base: [2, 8, 2, 0],
            cejas: [1, 16, 0],
            boca: [3, 38, 0],
            barba: [1, 16, 0],
            pelo: [24, 16, 40],
            gafas: [6, 37, 40],
            arriba: [7, 29, 29],
            abajo: [6, 37, 29],
            pies: [0, 38, 29],
            cuello: [2, 60, 29],
        },
        {
            base: [1, 2, 0, 1],
            ojos: [4, 52, 0],
            cejas: [1, 25, 0],
            boca: [1, 38, 0],
            barba: [5, 25, 0],
            pelo: [28, 25, 40],
            gafas: [1, 37, 29],
            arriba: [14, 29, 53],
            chaqueta: [7, 53, 29],
            abajo: [7, 53, 29],
            pies: [4, 37, 29],
            cuello: [8, 39, 60],
        },
        {
            base: [0, 0, 0, 0],
            ojos: [11, 49, 0],
            cejas: [3, 16, 0],
            boca: [4, 39, 0],
            pelo: [8, 45, 40],
            oidos: [1, 37, 44],
            arriba: [12, 37, 29],
            chaqueta: [3, 37, 29],
            abajo: [13, 38, 29],
            pies: [3, 37, 29],
        },
        {
            base: [2, 2, 0, 0],
            ojos: [6, 18, 0],
            cejas: [0, 22, 0],
            boca: [3, 38, 0],
            pelo: [1, 22, 40],
            gorro: [3, 30, 40],
            arriba: [16, 49, 43],
            abajo: [8, 30, 29],
            pies: [7, 52, 29],
            cuello: [11, 37, 29],
        },
        {
            base: [1, 7, 0, 0],
            ojos: [1, 19, 0],
            cejas: [0, 16, 0],
            pelo: [6, 17, 40],
            arriba: [20, 44, 37],
            abajo: [0, 36, 29],
            pies: [2, 37, 29],
            bolso: [3, 40, 37],
        },
        {
            base: [1, 0, 0, 0],
            ojos: [2, 19, 0],
            cejas: [2, 27, 0],
            cara: [2, 38, 0],
            pelo: [13, 26, 40],
            gorro: [7, 37, 29],
            arriba: [18, 39, 30],
            abajo: [15, 31, 29],
            pies: [4, 33, 29],
            bolso: [4, 30, 40],
        },
        {
            base: [1, 5, 0, 0],
            ojos: [0, 17, 0],
            cejas: [6, 16, 0],
            barba: [4, 16, 0],
            pelo: [26, 16, 40],
            arriba: [6, 52, 29],
            chaqueta: [4, 53, 40],
            abajo: [6, 53, 29],
            pies: [1, 29, 52],
            gafas: [4, 37, 37],
        },
        {
            base: [0, 6, 0, 1],
            ojos: [5, 18, 0],
            cejas: [2, 17, 0],
            boca: [4, 39, 0],
            pelo: [22, 17, 60],
            oidos: [5, 60, 29],
            arriba: [11, 37, 29],
            chaqueta: [11, 32, 29],
            abajo: [3, 33, 29],
            pies: [5, 33, 30],
        },
        {
            base: [1, 10, 0, 0],
            ojos: [1, 18, 0],
            cejas: [0, 16, 0],
            boca: [4, 58, 0],
            pelo: [23, 16, 40],
            arriba: [21, 56, 40],
            abajo: [11, 37, 29],
            pies: [1, 29, 56],
            oidos: [2, 29, 29],
            bolso: [1, 58, 37],
        },
        {
            base: [1, 3, 0, 0],
            ojos: [0, 18, 0],
            cejas: [0, 17, 0],
            barba: [7, 17, 0],
            pelo: [0, 17, 40],
            gorro: [18, 43, 29],
            arriba: [20, 35, 29],
            chaqueta: [10, 40, 29],
            abajo: [5, 31, 29],
            pies: [3, 32, 29],
            bolso: [5, 32, 60],
        },
    ] satisfies EnCorto[]
).map(entera);

const alguno = <T>(lista: readonly T[], azar: () => number): T =>
    lista[Math.floor(azar() * lista.length) % lista.length];

/** Un muñeco al azar, pero conjuntado: pocos colores, y los complementos no salen siempre. */
export function alAzar(datos: DatosDeMunecos, azar: () => number = Math.random): Receta {
    const r = new Map(datos.ranuras.map((x) => [x.id, x]));
    const pieza = (id: string, desde = 0): number =>
        desde + Math.floor(azar() * ((r.get(id)?.piezas.length ?? 1) - desde));
    const aVeces = (id: string, cuanto: number): number => (azar() < cuanto ? pieza(id, 1) : 0);
    const color = (id: string): number => alguno(r.get(id)?.a ?? [0], azar);
    const neutros = [29, 30, 31, 34, 35, 36, 37, 53, 54, 55];
    const vivos = [38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 56, 57, 58, 59];
    const acento = alguno(vivos, azar);
    const tela = (): number => (azar() < 0.35 ? acento : azar() < 0.7 ? alguno(neutros, azar) : alguno(vivos, azar));
    const pelo =
        azar() < 0.72
            ? alguno(datos.ranuras.find((x) => x.id === "pelo")?.a.slice(0, 13) ?? [16], azar)
            : color("pelo");
    return {
        complexion: alguno([0, 1, 1, 2] as const, azar),
        piel: Math.floor(azar() * 12),
        tatuajes: azar() < 0.2 ? 1 + Math.floor(azar() * 3) : 0,
        remetida: azar() < 0.3,
        puestas: {
            ojos: [pieza("ojos"), color("ojos"), 0],
            cejas: [Math.floor(azar() * 6), pelo, 0],
            boca: [pieza("boca"), color("boca"), 0],
            cara: [aVeces("cara", 0.25), 43, 0],
            pelo: [pieza("pelo"), pelo, acento],
            barba: [aVeces("barba", 0.25), pelo, 0],
            gafas: [aVeces("gafas", 0.25), alguno(neutros, azar), acento],
            oidos: [aVeces("oidos", 0.3), alguno([60, 61], azar), acento],
            gorro: [aVeces("gorro", 0.25), tela(), alguno(neutros, azar)],
            arriba: [pieza("arriba"), tela(), azar() < 0.5 ? acento : 29],
            chaqueta: [aVeces("chaqueta", 0.5), tela(), alguno(neutros, azar)],
            abajo: [pieza("abajo"), azar() < 0.75 ? alguno(neutros, azar) : tela(), azar() < 0.5 ? acento : 29],
            pies: [Math.floor(azar() * 8), azar() < 0.7 ? alguno(neutros, azar) : acento, acento],
            cuello: [aVeces("cuello", 0.3), alguno([60, 61, acento], azar), alguno(neutros, azar)],
            bolso: [azar() < 0.25 ? 1 + Math.floor(azar() * 5) : 0, tela(), acento],
            manos: [aVeces("manos", 0.15), acento, alguno(neutros, azar)],
        },
    };
}

// ---------- los muñecos de antes ----------

const PELO_ANTES: Record<string, number> = {
    corto: 1,
    largo: 11,
    rapado: 0,
    mono: 17,
    rizos: 5,
    cresta: 25,
    ninguno: 31,
};
const COLOR_PELO_ANTES = [16, 18, 20, 22, 26, 59, 25]; // negro, castaño oscuro, castaño, rubio, pelirrojo, rosa y canoso
const ARRIBA_ANTES: Record<string, number> = { camiseta: 0, sudadera: 20, camisa: 14 };
const COLOR_ROPA_ANTES = [40, 37, 30, 43, 39, 52, 45]; // naranja, negra, crema, amarilla, granate, azul y verde
const PANTALON_ANTES = [37, 53, 53, 37, 37, 31, 33];
const PIEL_ANTES = [1, 3, 5, 7, 8];
// los 24 ya hechos: piel, pelo, color del pelo, prenda, color y complemento (como los hacía «wokas_hs.py»)
const NOMBRES_PELO = ["corto", "largo", "rapado", "mono", "rizos", "cresta"];
const COMPLEMENTOS = ["nada", "nada", "nada", "gafas", "gafas-sol", "gorra", "auriculares", "bigote"];

function conComplemento(receta: Receta, complemento: string): void {
    const p = receta.puestas;
    if (complemento === "gafas") p.gafas = [1, 37, 29];
    if (complemento === "gafas-sol") p.gafas = [4, 37, 37];
    if (complemento === "gorra") p.gorro = [1, 40, 40];
    if (complemento === "auriculares") p.oidos = [1, 37, 40];
    if (complemento === "bigote") p.barba = [4, p.pelo[1], 0];
}

/** El muñeco nuevo que más se parece a uno de los de antes («hs-w05», o sus piezas). Si no era de la casa, nada. */
export function desdeElDeAntes(ids: string[]): Receta | undefined {
    if (!ids.some((id) => id.startsWith("hs-"))) return undefined;
    const receta = entera({ base: [1, 3, 0, 0] });
    receta.puestas = { ...receta.puestas };
    const p = receta.puestas;
    const pelo = (estilo: string, color: number): void => {
        const c = COLOR_PELO_ANTES[color] ?? 16;
        p.pelo = [PELO_ANTES[estilo] ?? 1, c, c];
        p.cejas = [0, c, 0];
    };
    const ropa = (prenda: string, color: number): void => {
        p.arriba = [ARRIBA_ANTES[prenda] ?? 0, COLOR_ROPA_ANTES[color] ?? 29, 29];
        p.abajo = [0, PANTALON_ANTES[color] ?? 53, 29];
    };
    for (const id of ids) {
        const hecho = /^hs-w(\d\d)$/.exec(id);
        const pieza = /^hs-(pelo|ropa)-([a-z]+)-(\d)$/.exec(id);
        const piel = /^hs-cuerpo-(\d)$/.exec(id);
        if (hecho) {
            const i = Number(hecho[1]) - 1;
            receta.piel = PIEL_ANTES[i % 5];
            pelo(NOMBRES_PELO[(i * 5) % 6], (i * 3 + 1) % 7);
            ropa(["camiseta", "sudadera", "camisa"][i % 3], (i * 2 + Math.floor(i / 7)) % 7);
            conComplemento(receta, COMPLEMENTOS[(i * 3) % COMPLEMENTOS.length]);
        } else if (piel) receta.piel = PIEL_ANTES[Number(piel[1]) - 1] ?? 3;
        else if (pieza && pieza[1] === "pelo") pelo(pieza[2], Number(pieza[3]) - 1);
        else if (pieza) ropa(pieza[2], Number(pieza[3]) - 1);
    }
    for (const id of ids) if (!/^hs-w/.test(id)) conComplemento(receta, id.slice(3));
    return receta;
}

/** Los identificadores de un muñeco, pasados a uno de los de ahora; nada si no se reconocen. */
export function recetaDe(ids: string[] | null | undefined, datos?: DatosDeMunecos): Receta | undefined {
    if (!ids || ids.length === 0) return undefined;
    return leerReceta(ids[0], datos) ?? desdeElDeAntes(ids);
}
