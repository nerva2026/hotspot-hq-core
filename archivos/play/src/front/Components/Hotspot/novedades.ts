/**
 * HOT SPOT S.L. · versión de la oficina, novedades que se enseñan al entrar e histórico de versiones.
 *
 * Es lo único que hay que tocar para sacar una versión nueva:
 *   1. VERSION: lo que pone al final de «Más».
 *   2. VERSION_DEL_AVISO: la versión de la que habla el aviso. Es su «clave»: a cada persona le sale una sola vez por
 *      cada valor distinto (se apunta en su navegador). Lo normal es que sea la misma que VERSION; si una versión no
 *      tiene nada que contar, se deja la anterior y el aviso no vuelve a salir.
 *   3. TITULO, DESTACADAS y NOVEDADES: el texto del aviso. Lo destacado, de dos a cuatro cosas con su icono; lo demás, frases
 *      cortas, una por línea.
 *   4. HISTORICO: al sacar una versión nueva, lo que eran FECHA y NOVEDADES de la anterior se pasa aquí, ARRIBA del todo
 *      (de la más nueva a la más vieja). El aviso lo enseña debajo, plegado, versión por versión.
 *   5. Una novedad que solo tiene sentido si el servidor lo tiene listo lleva la marca `requiere` (por ahora solo
 *      "musica": que Spotify esté conectado). Novedades.svelte lo pregunta al servidor al abrir el aviso y, si no
 *      contesta a tiempo o no está conectado, esa línea no sale (tampoco en el histórico).
 *
 * El componente que lo dibuja es Novedades.svelte (parche 06).
 */

import { writable } from "svelte/store";
import type { NombreDeIcono } from "./Interfaz/iconos";

/** Una línea del aviso: el texto solo, o el texto con lo que tiene que estar listo en el servidor para enseñarla. */
export type Novedad = string | { texto: string; requiere: "musica" };

/** Una versión del histórico: su número, el día que se publicó, en dos palabras lo más destacado y lo que traía. */
export type VersionAnterior = { version: string; fecha: string; destacado?: string; novedades: Novedad[] };

/** Lo destacado de la versión: sale lo primero, con su icono. */
export type Destacada = { icono: NombreDeIcono; titulo: string; texto: string };

/** «Más» → «Novedades» abre el aviso a mano. */
export const peticionDeNovedades = writable(0);
export const abrirNovedades = (): void => peticionDeNovedades.update((n) => n + 1);

export const VERSION = "v0.7.0";

/** La versión de la que habla el aviso de bienvenida (ver arriba). */
// (El «-2» es para que salga también a quien entró con el primer aviso de la v0.7.0, que no contaba lo de Administración.)
export const VERSION_DEL_AVISO = "v0.7.0-2";

/** El día que se publicó (como se escribe en el histórico). */
export const FECHA = "1 ene 2027";

export const TITULO = "Una oficina completamente nueva";

export const DESTACADAS: Destacada[] = [
    {
        icono: "administracion",
        titulo: "Administración, con Don Balance integrado",
        texto: "Cuentas, facturas y presupuestos de cada fiesta en una sola plataforma. Don Balance apunta, lee las facturas y responde en el chat. Para los socios.",
    },
    {
        icono: "nuevo",
        titulo: "Rediseño de la oficina, la calle y la terraza",
        texto: "Todo se ha dibujado de nuevo, con el doble de detalle y la luz de cada hora del día.",
    },
    {
        icono: "persona",
        titulo: "Personalización de los muñecos",
        texto: "Nuevo editor con cerca de 200 piezas y 62 colores. Disponible en «Más», «Mi muñeco».",
    },
    {
        icono: "tareas",
        titulo: "Nueva interfaz en todas las pantallas",
        texto: "Tablón, pizarras, música y portada comparten el mismo diseño, en el ordenador y en el móvil.",
    },
];

export const NOVEDADES: Novedad[] = [
    "Nuevas animaciones para sentarse, bailar, saludar, aplaudir y beber.",
    "El tablón y el resto de pantallas muestran la cara del muñeco de cada persona.",
    "Nuevas pantallas de carga y de acceso, con el rótulo de HOT SPOT S.L. y Bombo.",
];

/** Lo que pone encima del histórico. */
export const TITULO_DEL_HISTORICO = "Histórico de versiones"; // PROVISIONAL-v0.3.1

/**
 * Las versiones anteriores, de la más nueva a la más vieja, con lo que decía su aviso cuando salieron (las fechas son
 * las de publicación). De antes de la v0.3.0 no queda constancia en el repositorio: si el equipo quiere añadirlas, van
 * al final.
 */
export const HISTORICO: VersionAnterior[] = [
    {
        version: "v0.6.0",
        fecha: "1 ene 2027",
        destacado: "Nueva oficina y nuevos muñecos",
        novedades: [
            "Editor de muñecos con cerca de 200 piezas y 62 colores. Disponible en «Más», «Mi muñeco».",
            "Todas las salas y el mobiliario se han dibujado de nuevo, con el doble de detalle.",
            "Movimientos propios para sentarse, bailar, saludar, aplaudir y beber.",
            "Los muñecos anteriores se han adaptado automáticamente al nuevo estilo.",
            "El editor permite guardar varios looks y recuperarlos en cualquier momento.",
            "La iluminación de la oficina cambia a lo largo del día.",
            "El estudio incorpora una pista de baile iluminada.",
            "Bombo, la Jefa de Producción y Don Balance se han rediseñado en el mismo estilo.",
            "La distribución se mantiene: salas, asientos y objetos siguen en su sitio.",
        ],
    },
    {
        version: "v0.5.1",
        fecha: "1 ene 2027",
        destacado: "Don Balance ya contesta",
        novedades: [
            "Acércate a la mesa de Don Balance, en Admin, y escríbele. Te contesta ahí mismo.",
            "Los socios tienen en su mesa el mismo chat que en Administración, con su historial.",
            "El resto puede charlar con él. De las cuentas, eso sí, no suelta prenda.",
        ],
    },
    {
        version: "v0.5.0",
        fecha: "1 ene 2027",
        destacado: "Interfaz nueva",
        novedades: [
            "Una barra abajo, con nombres: Ir a, Tareas, Micro, Cámara y Más.",
            "«Ir a»: el plano de la oficina. Toca una sala o a alguien y tu muñeco va solo.",
            "Un botón naranja cuando hay algo que hacer al lado.",
            "En el móvil, la palanca se ve y los gestos tienen su propio botón.",
            "Durante una conversación, «Salir» te aparta de un toque.",
            "Administración está en la barra (solo para los socios).",
            "La noche ya no es gris: luz violeta, lámparas cálidas y neones encendidos.",
            "Arriba ves en qué sala estás, quién hay y quién pincha.",
            "«Más» junta tu estado, el chat, la pizarra, tu muñeco y los ajustes, sin menús de sobra.",
        ],
    },
    {
        version: "v0.4.1",
        fecha: "3 oct 2026",
        destacado: "Arreglos",
        // Textos PROVISIONAL-v0.3.1: los repasa el equipo antes de publicar.
        novedades: [
            "Vuelven los botones de la barra de arriba (Saludar, Bailar, Sentarse…): en la v0.4.0 no salían.",
            "La letra e, redibujada: se lee mejor.",
            "ESPACIO sale resaltado en amarillo en los avisos.",
            "En la calle ya no te sales por los bordes.",
            "Las teclas de ayuda ya no quedan tapadas en ventanas estrechas.",
            "El retrete libre ya no dice «Ocupado».",
            "A los flight cases se vuelve a llegar por arriba.",
        ],
    },
    {
        version: "v0.4.0",
        fecha: "3 oct 2026",
        destacado: "Teclas, objetos y oficina reformada",
        // Textos PROVISIONAL-v0.3.1: los repasa el equipo antes de publicar.
        novedades: [
            "Teclas nuevas: X para sentarte, B para bailar, H para saludar y V para aplaudir. También mientras hablas con alguien.",
            "Los objetos hacen cosas: la nevera, la cafetera, el timbre, el espejo… y el baño.",
            "Oficina reformada: mesa larga en reuniones, despacho grande, aseos pequeños y luz que cambia con la hora.",
            "La calle y la terraza, terminadas. Ya te puedes sentar en ellas.",
            "Los cumpleaños, en el calendario del hall.",
            {
                texto: "Música: suena sola al abrir «Música», también en la terraza, y se nota cuando alguien pincha.",
                requiere: "musica",
            },
            "Cada personaje enseña solo lo suyo.",
            "Bombo, más gato que nunca.",
            "Letras y números más claros, y burbujas de decir y pensar nuevas.",
        ],
    },
    {
        version: "v0.3.0",
        fecha: "2 oct 2026",
        destacado: "Sentarse, bailar y música",
        // (los textos del aviso de la v0.3.0, tal cual salieron)
        novedades: [
            "Sentarse en sillas y sofás, y bailar (botón «Bailar» o la pista del estudio).",
            { texto: "El estudio de música: escuchar juntos lo que pone el DJ desde su Spotify.", requiere: "musica" },
            "El archivo de documentos.",
            "La pizarra de la sala de reuniones.",
            "El libro de cuentas, con su propia pantalla (Excel y CSV).",
            "Los cumpleaños: aviso del día y tartas en el calendario.",
            "El muñeco se guarda con tu cuenta.",
        ],
    },
];
