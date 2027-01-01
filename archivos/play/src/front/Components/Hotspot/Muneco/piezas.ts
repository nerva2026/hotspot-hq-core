/**
 * HOT SPOT S.L. · «Tu muñeco»: lo que necesita el editor además del dibujo (common/Hotspot/munecos.ts): bajar las piezas,
 * cómo se agrupan las ranuras y los looks que guarda cada uno (en su navegador).
 */
import { ABSOLUTE_PUSHER_URL } from "../../../Enum/ComputedConst";
import type { DatosDeMunecos, PosturaDeMuneco, Ranura, Receta } from "../../../../common/Hotspot/munecos";
import { escribirReceta, leerCuerpo, leerDatos, leerReceta } from "../../../../common/Hotspot/munecos";

async function bajar(nombre: string): Promise<Uint8Array> {
    // «no-cache»: pregunta si ha cambiado (y si no, sirve la copia): las piezas y la oficina tienen que ser de la misma versión
    const respuesta = await fetch(`${ABSOLUTE_PUSHER_URL}resources/characters/hotspot/${nombre}`, {
        cache: "no-cache",
    });
    if (!respuesta.ok || !respuesta.body) throw new Error(`No se ha podido bajar ${nombre}`);
    const entero = respuesta.body.pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(entero).arrayBuffer());
}

let enCamino: Promise<DatosDeMunecos> | undefined;
/** Las piezas (una sola vez por visita). Si falla, el siguiente intento vuelve a probar. */
export function traerDatos(): Promise<DatosDeMunecos> {
    enCamino ??= bajar("munecos.bin")
        .then(leerDatos)
        .catch((error: unknown) => {
            enCamino = undefined;
            throw error;
        });
    return enCamino;
}
/** La ropa de una complexión, si no estaba ya. */
export async function traerCuerpo(datos: DatosDeMunecos, complexion: number): Promise<void> {
    if (!datos.cuerpos[complexion]) leerCuerpo(datos, complexion, await bajar(`munecos-${complexion}.bin`));
}

/** Qué trozo del muñeco enseña cada miniatura: [x, y, ancho] en puntos del fotograma, cuánto se amplía y el alto, si no es cuadrado. */
export type Recorte = [x: number, y: number, ancho: number, aumento: number, alto?: number];

export interface Apartado {
    ranura: Ranura;
    nombre: string;
    recorte: Recorte;
    /** lo que estorbaría para verlo */
    sin?: Ranura[];
}
export interface Grupo {
    id: string;
    nombre: string;
    apartados: Apartado[];
}

const CARA: Recorte = [20, 16, 24, 4];
const CABEZA: Recorte = [9, 1, 46, 2];
const TORSO: Recorte = [16, 36, 32, 3];
const PIERNAS: Recorte = [16, 40, 32, 3];
export const ENTERO: Recorte = [12, 1, 40, 2, 70];

/** Los grupos de arriba y, dentro de cada uno, sus apartados. Los nombres, los de siempre en una tienda de ropa. */
export const GRUPOS: Grupo[] = [
    { id: "looks", nombre: "Looks", apartados: [] },
    { id: "cuerpo", nombre: "Cuerpo", apartados: [] },
    {
        id: "cara",
        nombre: "Cara",
        apartados: [
            { ranura: "ojos", nombre: "Ojos", recorte: CARA, sin: ["gafas", "gorro"] },
            { ranura: "cejas", nombre: "Cejas", recorte: CARA, sin: ["gafas", "gorro"] },
            { ranura: "boca", nombre: "Boca", recorte: CARA, sin: ["gorro"] },
            { ranura: "barba", nombre: "Barba", recorte: CARA, sin: ["gorro"] },
            { ranura: "cara", nombre: "Detalles", recorte: CARA, sin: ["gafas", "gorro"] },
        ],
    },
    { id: "pelo", nombre: "Pelo", apartados: [{ ranura: "pelo", nombre: "Pelo", recorte: CABEZA, sin: ["gorro"] }] },
    {
        id: "ropa",
        nombre: "Ropa",
        apartados: [
            { ranura: "arriba", nombre: "Arriba", recorte: TORSO, sin: ["chaqueta", "bolso", "cuello"] },
            { ranura: "chaqueta", nombre: "Chaqueta", recorte: TORSO, sin: ["bolso"] },
            { ranura: "abajo", nombre: "Abajo", recorte: PIERNAS, sin: ["chaqueta", "bolso"] },
            { ranura: "pies", nombre: "Calzado", recorte: [20, 48, 24, 4] },
        ],
    },
    {
        id: "complementos",
        nombre: "Complementos",
        apartados: [
            { ranura: "gorro", nombre: "Cabeza", recorte: CABEZA },
            { ranura: "gafas", nombre: "Gafas", recorte: CARA, sin: ["gorro"] },
            { ranura: "oidos", nombre: "Oídos", recorte: CABEZA, sin: ["gorro"] },
            { ranura: "cuello", nombre: "Cuello", recorte: TORSO, sin: ["bolso"] },
            { ranura: "bolso", nombre: "Bolso y espalda", recorte: [8, 24, 48, 2] },
            { ranura: "manos", nombre: "Manos", recorte: TORSO, sin: ["chaqueta"] },
        ],
    },
];

/** La mochila, las alas y la capa se miran por detrás. */
export const posturaDe = (ranura: Ranura, pieza: number): PosturaDeMuneco =>
    ranura === "bolso" && [3, 6, 7].includes(pieza) ? "quieto-u" : "quieto-d";

// ---------- los looks guardados ----------

const CLAVE = "hs-looks";
const MAXIMO = 12;

export function looksGuardados(datos: DatosDeMunecos): Receta[] {
    try {
        const ids = JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as unknown;
        if (!Array.isArray(ids)) return [];
        return ids.flatMap((id) => (typeof id === "string" ? (leerReceta(id, datos) ?? []) : [])).slice(0, MAXIMO);
    } catch {
        return [];
    }
}
/** Guarda la lista (los últimos, primero). Si el navegador no deja, se queda en esta visita y ya está. */
export function guardarLooks(looks: Receta[]): Receta[] {
    const lista = looks.slice(0, MAXIMO);
    try {
        localStorage.setItem(CLAVE, JSON.stringify(lista.map(escribirReceta)));
    } catch {
        // sin sitio o en privado: no pasa nada
    }
    return lista;
}
