/**
 * HOT SPOT S.L. · la interfaz de la oficina: lo que comparten la barra, los paneles y los avisos (parche 16).
 *
 * Los componentes están en esta misma carpeta: Barra.svelte (la barra de abajo y las piezas de arriba), Panel.svelte (la
 * hoja en la que se abre todo), PanelIr.svelte («Ir a»), PanelMas.svelte («Más») y Aviso.svelte (el botón naranja y los
 * mensajes de los objetos).
 */
import { derived, get, readable, writable } from "svelte/store";
import { gameManager } from "../../../Phaser/Game/GameManager";
import type { GameScene } from "../../../Phaser/Game/GameScene";
import { iframeListener } from "../../../Api/IframeListener";
import { coWebsites } from "../../../Stores/CoWebsiteStore";
import { SimpleCoWebsite } from "../../../WebRtc/CoWebsite/SimpleCoWebsite";
import { getAdditionalMenuItemStore } from "../../../Stores/AdditionalItemsMenuStore";
import { inputFormFocusStore } from "../../../Stores/UserInputStore";
import { PathTileType } from "../../../Utils/PathfindingManager";
import type { NombreDeIcono } from "./iconos";

const CASILLA = 32;

/** El panel que está abierto (solo hay uno a la vez). */
export type NombreDePanel = "ir" | "gente" | "mas" | "gestos";
export const panelAbierto = writable<NombreDePanel | null>(null);
export const cerrarPanel = (): void => panelAbierto.set(null);
export const alternarPanel = (nombre: NombreDePanel): void =>
    panelAbierto.update((p) => (p === nombre ? null : nombre));

// Con un panel abierto, las flechas y el espacio no mueven al muñeco (salvo con los gestos, que se usan andando)
//eslint-disable-next-line svelte/no-ignored-unsubscribe
derived(panelAbierto, (p) => p !== null && p !== "gestos").subscribe((abierto) => inputFormFocusStore.set(abierto));

/** El mapa en el que se está, si ya se ha cargado. */
export function escena(): GameScene | null {
    try {
        return gameManager.getCurrentGameScene();
    } catch {
        return null;
    }
}

/** Cómo se llama el mapa: «HOT SPOT S.L. · Oficina» → «Oficina» (propiedad «mapName»). */
export function nombreDelMapa(): string {
    const nombre = escena()?.mapFile.properties?.find((p) => p.name === "mapName")?.value;
    return (typeof nombre === "string" ? nombre.split("·").pop()?.trim() : "") || "HOT SPOT S.L.";
}

/**
 * Un botón pulsado con el ratón o el dedo no se queda con el foco: si no, el ESPACIO de un objeto («Abrir la nevera») volvería
 * a pulsar el último botón de la barra (y a abrir el micro, por ejemplo). Con el teclado (detail 0) el foco se queda.
 */
export function soltarElFoco(evento: MouseEvent): void {
    const foco = document.activeElement;
    if (evento.detail > 0 && foco instanceof HTMLButtonElement) foco.blur();
}

// ---------- los botones que pone el script del mapa ----------

/** Los botones del mapa, por su id («musica», «saludar», «bailar», «sentarse», «tablon-tareas»…). */
export const botonesDelMapa = getAdditionalMenuItemStore("top");
/** Los que la barra ya coloca en su sitio: los demás salen en «Más». */
export const BOTONES_CON_SITIO = ["musica", "saludar", "bailar", "sentarse", "tablon-tareas"];
export const pulsarBotonDelMapa = (id: string): void => iframeListener.sendButtonActionBarTriggered(id);

/** Las teclas del mapa (parche 11), para los gestos: X sentarse, B bailar, H saludar y V aplaudir. */
export const teclaDelMapa = (code: string): void => {
    iframeListener.dispatchReceivedEvent({ name: "hs:tecla", data: { code } });
};

// ---------- las páginas de la casa ----------

/** Abre una página de la oficina al lado del mapa; si ya está abierta, la cierra. */
export function alternarPagina(ruta: string, ancho: number): void {
    const url = new URL(ruta, window.location.origin);
    const abierta = get(coWebsites).find((c) => c.getUrl().pathname === url.pathname);
    if (abierta) {
        coWebsites.remove(abierta);
        return;
    }
    const movil = window.innerWidth < 600 || window.innerHeight < 500;
    coWebsites.add(
        new SimpleCoWebsite(
            url,
            false,
            "clipboard-read; clipboard-write; fullscreen; camera",
            movil ? 90 : ancho,
            true,
            true,
        ),
    );
}

/** ¿Puede ver Administración quien juega? Lo dice el servidor (y es él quien manda: esto solo enseña o esconde el botón). */
export const veAdministracion = readable(false, (set) => {
    fetch("/tareas/api/yo", { credentials: "same-origin", cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((datos) => set(Boolean(datos?.yo?.administracion ?? datos?.yo?.libro)))
        .catch(() => set(false));
});

/** Cómo se llaman, en su pestaña, las páginas de la casa (las demás salen con su dirección, como en WorkAdventure). */
const PAGINAS: [RegExp, string, NombreDeIcono][] = [
    [/^\/(administracion|donbalance|tareas\/balance)\b/, "Administración", "administracion"],
    [/^\/tareas\/pizarra\b/, "Pizarra", "pizarra"],
    [/^\/tareas\/cumples\b/, "Cumpleaños", "tarta"],
    [/^\/tareas\/musica\b/, "Música", "musica"],
    [/^\/tareas\/libro\b/, "Libro de cuentas", "administracion"],
    [/^\/tareas\/archivo\b/, "Archivo", "administracion"],
    [/^\/tareas\/?$/, "Tablón de tareas", "tareas"],
    [/\/paginas\/don-balance\.html$/, "Don Balance", "chat"],
    [/\/paginas\/jefa-produccion\.html$/, "Jefa de Producción", "chat"],
];
export function paginaDeLaCasa(url: URL): { nombre: string; icono: NombreDeIcono } | null {
    if (url.origin !== window.location.origin && !url.pathname.includes("/paginas/")) return null;
    const p = PAGINAS.find(([ruta]) => ruta.test(url.pathname));
    return p ? { nombre: p[1], icono: p[2] } : null;
}

// ---------- los sitios del mapa ----------

/** Un sitio al que ir andando: la casilla y, si es una sala, el rectángulo que ocupa ([x0, y0, x1, y1], en casillas). */
export interface Sitio {
    nombre: string;
    x: number;
    y: number;
    zona?: [number, number, number, number];
    /** Un personaje: qué lleva y su retrato. */
    que?: string;
    foto?: string;
}

export interface PlanoDelMapa {
    imagen: string;
    /** El trozo del mapa que enseña la imagen, en casillas. */
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    sitios: Sitio[];
    personajes: Sitio[];
}

/** El plano sale de la propiedad «plano» del mapa (la pone el generador de hotspot-hq-mapa). Sin ella, no hay plano. */
export function planoDelMapa(): PlanoDelMapa | null {
    const juego = escena();
    if (!juego) return null;
    try {
        const mapa = juego.mapFile;
        const texto = mapa.properties?.find((p) => p.name === "plano")?.value;
        if (typeof texto !== "string") return null;
        const d = JSON.parse(texto);
        const ancho = Number(mapa.width) || 1;
        const alto = Number(mapa.height) || 1;
        const [x0, y0, x1, y1] = d.recorte ?? [0, 0, ancho, alto];
        const lista = (v: unknown): Sitio[] => (Array.isArray(v) ? (v as Sitio[]) : []);
        const entera = (ruta: string) => new URL(ruta, juego.mapUrlFile).toString();
        return {
            imagen: entera(d.imagen),
            x0,
            y0,
            x1,
            y1,
            sitios: lista(d.sitios),
            personajes: lista(d.personajes).map((p) => ({ ...p, foto: p.foto ? entera(p.foto) : undefined })),
        };
    } catch (e) {
        console.warn("El plano del mapa no se entiende", e);
        return null;
    }
}

/** El nombre de la sala de una posición (en píxeles del mapa), si está en alguna. */
export function salaDe(plano: PlanoDelMapa | null, x: number, y: number): string | null {
    const cx = Math.floor(x / CASILLA);
    const cy = Math.floor(y / CASILLA);
    return (
        plano?.sitios.find((s) => s.zona && cx >= s.zona[0] && cy >= s.zona[1] && cx <= s.zona[2] && cy <= s.zona[3])
            ?.nombre ?? null
    );
}

// ---------- ir andando ----------

/** Adónde se está yendo («Yendo a la Cocina», con su botón de parar), o nada. */
export const caminoA = writable<string | null>(null);

export async function irAndando(x: number, y: number, nombre: string): Promise<void> {
    const juego = escena();
    if (!juego) return;
    cerrarPanel();
    caminoA.set(nombre);
    try {
        await juego.moveTo({ x, y }, true);
    } catch (e) {
        console.warn("No se ha podido llegar", e);
    } finally {
        caminoA.update((a) => (a === nombre ? null : a));
    }
}
export const irACasilla = (x: number, y: number, nombre: string): Promise<void> =>
    irAndando(x * CASILLA + 16, y * CASILLA + 16, nombre);

export function pararse(): void {
    const yo = escena()?.CurrentPlayer;
    if (yo)
        void escena()
            ?.moveTo({ x: yo.x, y: yo.y }, true)
            .catch(() => {});
    caminoA.set(null);
}

/** Junto a una persona: se va hacia ella y se para al lado, no encima. */
export function irConPersona(id: number, nombre: string): void {
    const otro = escena()?.MapPlayersByKey.get(id);
    const yo = escena()?.CurrentPlayer;
    if (!otro || !yo) return;
    const lado = yo.x < otro.x ? -1 : 1;
    void irAndando(otro.x + lado * CASILLA, otro.y, nombre);
}

/**
 * Salir de una conversación es apartarse: se busca, andando desde donde se está, la primera casilla libre que quede a más
 * de cuatro de todo el mundo.
 */
export function salirDeLaConversacion(): void {
    const juego = escena();
    if (!juego) return;
    const casillas = juego.getGameMapFrontWrapper().getCollisionGrid({ emitMapChangedEvent: false });
    const gente = [...juego.MapPlayersByKey.values()].map((p) => [p.x / CASILLA, p.y / CASILLA]);
    const origen: [number, number] = [
        Math.floor(juego.CurrentPlayer.x / CASILLA),
        Math.floor(juego.CurrentPlayer.y / CASILLA),
    ];
    const vistas = new Set([origen.join()]);
    const cola: [number, number][] = [origen];
    for (const [x, y] of cola) {
        if (gente.every(([gx, gy]) => Math.hypot(gx - x - 0.5, gy - y - 0.5) > 4.2)) {
            void irACasilla(x, y, "");
            return;
        }
        for (const [a, b] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
        ]) {
            const clave = `${x + a},${y + b}`;
            const que = casillas[y + b]?.[x + a];
            if (que === undefined || que === PathTileType.Collider || que === PathTileType.Exit || vistas.has(clave))
                continue;
            vistas.add(clave);
            cola.push([x + a, y + b]);
        }
    }
}

// ---------- los textos de los avisos ----------

const ORDEN = /^(?:Puls[ae] ESPACIO(?: o to(?:que|ca) aquí)?|To(?:que|ca) aquí)(?: para)?\s+/i;

/**
 * Un aviso del mapa («Pulsa ESPACIO para abrir la nevera», «Toca aquí para abrir la nevera») dice lo que se puede hacer: sale
 * como un botón con esa acción («Abrir la nevera»). Lo que no empieza así es un mensaje y se enseña tal cual.
 */
export function leerAviso(texto: unknown): { accion: boolean; texto: string } {
    const t = String(texto ?? "").trim();
    if (!ORDEN.test(t)) return { accion: false, texto: t };
    const que = t.replace(ORDEN, "").replace(/\.$/, "");
    return { accion: true, texto: que.charAt(0).toUpperCase() + que.slice(1) };
}
