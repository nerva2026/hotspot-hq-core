import type * as Phaser from "phaser";
import { ALTO_MUNECO, ANCHO_MUNECO, esMuneco } from "../../../common/Hotspot/munecos";

/**
 * La cara de un muñeco de HOT SPOT S.L., para la lista de personas, el chat y las burbujas. Se recorta de su hoja con un lienzo
 * corriente: no hace falta pedirle nada a la tarjeta gráfica, que es lo que tarda en las fotos de WorkAdventure.
 */
const LADO = 32;
const AUMENTO = 2;
const alturas = new Map<string, number>();

function hojaDe(escena: Phaser.Scene, clave: string): CanvasImageSource | undefined {
    const hoja = escena.textures.get(clave)?.getSourceImage();
    return hoja instanceof HTMLImageElement || hoja instanceof HTMLCanvasElement ? hoja : undefined;
}

/** En qué fila del fotograma empieza el muñeco (el pelo, el gorro o las orejas), mirando de frente. */
export function coronilla(escena: Phaser.Scene, clave: string): number {
    const sabida = alturas.get(clave);
    if (sabida !== undefined) return sabida;
    let fila = 14;
    try {
        const hoja = hojaDe(escena, clave);
        const lienzo = document.createElement("canvas");
        lienzo.width = ANCHO_MUNECO;
        lienzo.height = ALTO_MUNECO;
        const pincel = lienzo.getContext("2d");
        if (hoja && pincel) {
            pincel.drawImage(hoja, 0, 0, ANCHO_MUNECO, ALTO_MUNECO, 0, 0, ANCHO_MUNECO, ALTO_MUNECO);
            const { data } = pincel.getImageData(0, 0, ANCHO_MUNECO, ALTO_MUNECO);
            const primero = data.findIndex((v, i) => i % 4 === 3 && v === 255);
            if (primero >= 0) fila = Math.min(20, Math.floor(primero / 4 / ANCHO_MUNECO));
        }
    } catch (error) {
        console.warn("No se ha podido medir el muñeco", error);
    }
    alturas.set(clave, fila);
    return fila;
}

/** La foto (una imagen en texto), o nada si no es un muñeco de la casa. */
export function retrato(escena: Phaser.Scene, claves: Iterable<string>): string | undefined {
    for (const clave of claves) {
        const hoja = esMuneco(clave) ? hojaDe(escena, clave) : undefined;
        if (!hoja) continue;
        const lienzo = document.createElement("canvas");
        lienzo.width = lienzo.height = LADO * AUMENTO;
        const pincel = lienzo.getContext("2d");
        if (!pincel) return undefined;
        pincel.imageSmoothingEnabled = false;
        // de la coronilla a la barbilla (fila 38), como mucho; con un peinado muy alto se corta por arriba
        const desde = Math.max(38 - LADO + 2, Math.min(12, coronilla(escena, clave) - 2));
        pincel.drawImage(hoja, (ANCHO_MUNECO - LADO) / 2, desde, LADO, LADO, 0, 0, LADO * AUMENTO, LADO * AUMENTO);
        return lienzo.toDataURL();
    }
    return undefined;
}
