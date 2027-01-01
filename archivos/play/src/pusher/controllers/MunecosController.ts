import { deflateSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Application } from "express";
import type { DatosDeMunecos, Receta } from "../../common/Hotspot/munecos";
import { leerCuerpo, leerDatos, leerReceta, pintarHoja, recetaDe, escribirReceta } from "../../common/Hotspot/munecos";

/**
 * Los muñecos de HOT SPOT S.L.: pinta la hoja de un muñeco a partir de su receta (ver common/Hotspot/munecos.ts).
 *
 *   GET /resources/characters/hotspot/vivo/<receta>.png
 *
 * La receta va en la dirección y el dibujo no cambia nunca para la misma receta y las mismas piezas: se guarda un año en el
 * navegador (la dirección lleva «?v=», que cambia con las piezas) y los últimos, también en memoria.
 */
const CARPETA = "resources/characters/hotspot/";
const EN_MEMORIA = 200;

let datos: DatosDeMunecos | undefined;
let version = "";
const hechos = new Map<string, Buffer>();

/** Lee las piezas del disco. Se llama una vez, al arrancar: si faltan, falla ahí y no a media tarde. */
function cargar(publico: string): void {
    const leer = (nombre: string): Buffer => readFileSync(`${publico}/${CARPETA}${nombre}`);
    const archivos = ["munecos.bin", "munecos-0.bin", "munecos-1.bin", "munecos-2.bin"].map(leer);
    version = createHash("sha256").update(Buffer.concat(archivos)).digest("hex").slice(0, 10);
    const leidos = leerDatos(gunzipSync(archivos[0]));
    for (const c of [0, 1, 2]) leerCuerpo(leidos, c, gunzipSync(archivos[c + 1]));
    datos = leidos;
}

const TABLA = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
function suma(b: Buffer): number {
    let c = 0xffffffff;
    for (const v of b) c = TABLA[(c ^ v) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}
function trozo(tipo: string, contenido: Buffer): Buffer {
    const cuerpo = Buffer.concat([Buffer.from(tipo, "latin1"), contenido]);
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(contenido.length);
    const control = Buffer.alloc(4);
    control.writeUInt32BE(suma(cuerpo));
    return Buffer.concat([largo, cuerpo, control]);
}

/** Un PNG sencillo (RGBA, sin filtros). */
export function png(ancho: number, alto: number, puntos: Uint8ClampedArray): Buffer {
    const filas = Buffer.alloc((ancho * 4 + 1) * alto);
    for (let y = 0; y < alto; y++)
        filas.set(puntos.subarray(y * ancho * 4, (y + 1) * ancho * 4), y * (ancho * 4 + 1) + 1);
    const cabecera = Buffer.alloc(13);
    cabecera.writeUInt32BE(ancho, 0);
    cabecera.writeUInt32BE(alto, 4);
    cabecera.set([8, 6, 0, 0, 0], 8);
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        trozo("IHDR", cabecera),
        trozo("IDAT", deflateSync(filas, { level: 8 })),
        trozo("IEND", Buffer.alloc(0)),
    ]);
}

function hojaDe(receta: Receta): Buffer | undefined {
    if (!datos) return undefined;
    const id = escribirReceta(receta);
    const hecha = hechos.get(id);
    if (hecha) return hecha;
    const { ancho, alto, puntos } = pintarHoja(datos, receta);
    const hoja = png(ancho, alto, puntos);
    hechos.set(id, hoja);
    if (hechos.size > EN_MEMORIA) hechos.delete(hechos.keys().next().value ?? "");
    return hoja;
}

/**
 * La textura de un muñeco guardado: la de su receta o, si es de los de antes, la del nuevo que más se le parece.
 * Nada si no es de la casa o si la receta pide algo que no existe.
 */
export function texturaDelMuneco(ids: string[]): { id: string; url: string } | undefined {
    const receta = datos ? recetaDe(ids, datos) : undefined;
    if (!receta) return undefined;
    const id = escribirReceta(receta);
    return { id, url: `${CARPETA}vivo/${id}.png?v=${version}` };
}

export class MunecosController {
    constructor(app: Application, publico: string) {
        cargar(publico);
        app.get(`/${CARPETA}vivo/:archivo`, (req, res) => {
            const archivo = String(req.params.archivo);
            const receta = archivo.endsWith(".png") ? leerReceta(archivo.slice(0, -4), datos) : undefined;
            const hoja = receta ? hojaDe(receta) : undefined;
            if (!hoja) {
                res.status(404).type("text/plain").send("Ese muñeco no existe");
                return;
            }
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
            res.type("image/png").send(hoja);
        });
    }
}
