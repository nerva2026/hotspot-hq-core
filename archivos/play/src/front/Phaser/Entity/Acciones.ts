import * as Phaser from "phaser";
import { PositionMessage_Direction } from "@workadventure/messages";
import type { PosturaDeMuneco } from "../../../common/Hotspot/munecos";
import { ALTO_MUNECO, ANCHO_MUNECO, fotogramaDe, MANOS, ORIGEN_Y } from "../../../common/Hotspot/munecos";
import { PlayerAnimationTypes } from "../Player/Animation";
import type { Character } from "./Character";

/**
 * Acciones de los muñecos (parche 08 de hotspot-hq-core; este archivo va en «archivos/», el parche solo lo engancha).
 *
 * El script del mapa (src/hq.js del repositorio de mapas) guarda en dos variables públicas del jugador lo que hace:
 *
 * - «accion»: una postura y, si se quiere, un efecto, unidos con «+».
 *     posturas: "bailar", "sentado:arriba" | "sentado:abajo" | "sentado:izquierda" | "sentado:derecha",
 *               "saludar", "aplaudir", "beber" y "quieto" (de pie sin más: sirve para llevar solo un efecto)
 *     efectos:  "notas", "gotas", "nube", "burbujas", "zetas", "corazones" y "chispas" (dibujitos que suben sobre la
 *               cabeza) y dos gestos, que valen con cualquier postura: "mano" (la mano que saluda, junto a la cabeza)
 *               y "palmas" (dos manos que se juntan y se separan delante del pecho, con un destello a cada lado
 *               cuando chocan)
 *   Ejemplos: "bailar" (lleva las notas de serie), "sentado:abajo", "sentado:abajo+zetas", "quieto+burbujas",
 *   "sentado:abajo+mano" (saluda sin levantarse), "bailar+palmas". "saludar" es de pie, de frente y con la mano de
 *   serie; "aplaudir", de pie, de frente, con un botecito y las palmas de serie.
 * - «lleva»: lo que tiene en la mano ("lata", "cafe", "agua", "cana", "snack" o "disco"), o nada.
 *
 * Cada postura es un dibujo suyo, hecho para ella (v0.6.0: la hoja de cada muñeco trae las sentadas, los pasos de baile, el
 * brazo que saluda…; ver common/Hotspot/munecos.ts). Aquí se elige cuál toca en cada momento, hacia dónde mira y qué va por
 * encima: lo que lleva en la mano, los dibujitos que suben y los destellos de las palmas. Un muñeco que no es de la casa (el gris
 * de WorkAdventure, si fallara la textura) no tiene esos dibujos: se queda de pie, con sus dibujitos.
 *
 * Quien deja de estar sentado SIN andar (se levanta con la X, o pasa a otra postura) se queda de pie mirando hacia
 * donde miraba el asiento, hasta que ande o gire: sin esto, quien había llegado al sofá andando hacia arriba se
 * levantaba de espaldas. El script del mapa no puede girar al jugador; el cambio de la variable les llega a todos, así
 * que todos lo dibujan igual. Es solo el dibujo: el muñeco es el de siempre, quieto, mirando hacia ese lado (el que se
 * levanta de un asiento que mira hacia abajo queda exactamente igual que uno que no ha hecho nada y mira hacia abajo).
 *
 * Qué significa cada cosa (y con qué palabras se ofrece) lo decide el mapa: aquí solo se dibuja. Las variables llegan
 * a todos (a quien entra después también, en la lista inicial de jugadores). Un valor que no se entiende se toma
 * por «nada»: así un mapa más nuevo que esta oficina, o al revés, no rompe nada.
 *
 * Las posturas solo se ven mientras el muñeco está quieto: en cuanto anda, dibujar() lo deja todo en su sitio y
 * Character.playAnimation dibuja lo de siempre (lo que lleva en la mano sí se ve al andar). No se toca la posición del
 * muñeco (ni su cuerpo, ni las colisiones, ni el nombre, la burbuja o el compañero): solo se mueven sus dibujos dentro
 * de él y se le añaden dibujos pequeños. El ritmo sale del reloj (Date.now), no de un contador propio, así que todos
 * los que bailan van a la vez.
 */

// Hacia dónde mira un asiento (nombre del script del mapa) → nombre en las animaciones del muñeco
const MIRADAS = new Map([
    ["arriba", "up"],
    ["abajo", "down"],
    ["izquierda", "left"],
    ["derecha", "right"],
]);
const POSTURAS = new Set(["bailar", "saludar", "aplaudir", "beber", "quieto"]);
// Hacia dónde anda el muñeco → nombre en sus animaciones
const CARAS = new Map([
    [PositionMessage_Direction.UP, "up"],
    [PositionMessage_Direction.DOWN, "down"],
    [PositionMessage_Direction.LEFT, "left"],
    [PositionMessage_Direction.RIGHT, "right"],
]);

const TIEMPO = 500; // ms por tiempo (120 pulsos por minuto)
const SUBEN = 3; // dibujitos a la vez sobre la cabeza: sale uno por tiempo y cada uno dura SUBEN tiempos
const SUBIDA = 36; // píxeles que sube un dibujito mientras vive
const LADOS = [-14, 14, -8, 18, -18, 8]; // por dónde sale cada dibujito, a un lado y a otro (se van alternando)

/** El baile, a dos pasos por tiempo: la postura y si va del revés (para tirar hacia el otro lado). Ocho pasos y vuelta. */
const BAILE: [PosturaDeMuneco, boolean][] = [
    ["baila1-d", false],
    ["baila0-d", false],
    ["baila1-d", false],
    ["baila0-d", true],
    ["baila1-d", false],
    ["baila2-d", false],
    ["baila3-d", false],
    ["baila2-d", false],
];

const TINTA = "#1c1715";

type Dibujo = { forma: string[]; colores: Record<string, string> };

// Dibujos en pixel art: cada letra es un color de «colores» y el punto es hueco. El contorno de tinta se calcula solo.
const NARANJA = "#e0562a";
const AMARILLO = "#ffd84a";
const CREMA = "#f3e6d8";
const CORCHEA = [
    "...XX..",
    "...XXX.",
    "...X.XX",
    "...X..X",
    "...X..X",
    "...X...",
    ".XXX...",
    "XXXX...",
    "XXXX...",
    ".XX....",
];
const DOS_CORCHEAS = [
    "..XXXXXXXX",
    "..XXXXXXXX",
    "..X......X",
    "..X......X",
    "..X......X",
    ".XX.....XX",
    "XXX....XXX",
    "XXX....XXX",
    ".X......X.",
];
const GOTA = ["...X...", "...X...", "..XXX..", "..XXX..", ".XXXXX.", ".XhXXX.", ".XhXXX.", ".XXhXX.", "..XXX.."];
const NUBE = ["....XXX....", ".XXXXXXX...", "XXhhXXXXXX.", "XhXXXXXXXXX", "XXXXXXXXXXX", ".XXXX.XXXX."];
const BURBUJA = [".XXXX.", "XhhhhX", "XhwhhX", "XhhhhX", "XhhhhX", ".XXXX."];
const ZETA = ["XXXXXX", "XXXXXX", "...XX.", "..XX..", ".XX...", "XXXXXX", "XXXXXX"];
const CORAZON = [".XX.XX.", "XhhXXXX", "XhXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
const CHISPA = ["...X...", "...X...", "..XhX..", "XXhhhXX", "..XhX..", "...X...", "...X..."];

/** Lo que sube sobre la cabeza con cada efecto: una lista de dibujos que se van alternando. */
const EFECTOS: Record<string, Dibujo[]> = {
    notas: [
        { forma: CORCHEA, colores: { X: NARANJA } },
        { forma: CORCHEA, colores: { X: AMARILLO } },
        { forma: DOS_CORCHEAS, colores: { X: NARANJA } },
        { forma: DOS_CORCHEAS, colores: { X: AMARILLO } },
    ],
    gotas: [{ forma: GOTA, colores: { X: "#6fc3f5", h: "#d9f1ff" } }],
    nube: [
        { forma: NUBE, colores: { X: "#b89a7a", h: "#d8c2a6" } },
        { forma: NUBE, colores: { X: "#d2bda3", h: "#eadcc8" } },
    ],
    burbujas: [
        { forma: BURBUJA, colores: { X: "#8fd4ff", h: "#d4f0ff", w: "#ffffff" } },
        { forma: BURBUJA, colores: { X: "#bfe9ff", h: "#eaf8ff", w: "#ffffff" } },
    ],
    zetas: [{ forma: ZETA, colores: { X: "#8fb8d8" } }],
    corazones: [
        { forma: CORAZON, colores: { X: "#e8467c", h: "#ffb3cb" } },
        { forma: CORAZON, colores: { X: NARANJA, h: "#ffc2a3" } },
    ],
    chispas: [
        { forma: CHISPA, colores: { X: AMARILLO, h: "#ffffff" } },
        { forma: CHISPA, colores: { X: NARANJA, h: AMARILLO } },
    ],
};

/** La mano que saluda, para quien está sentado de lado o de espaldas: no hay dibujo suyo con el brazo en alto. */
const MANO: Dibujo = {
    forma: ["...X.X..", ".X.X.X.X", ".X.X.X.X", ".XXXXXXX", "XXXXXXXX", "XXXXXXXh", ".XXXXXh.", "..XXXX.."],
    colores: { X: AMARILLO, h: "#e0a52a" },
};
/** El destello de cada palmada, a los lados del pecho. */
const DESTELLO: Dibujo = { forma: ["..X..", "..X..", "XXXXX", "..X..", "..X.."], colores: { X: "#ffffff" } };
const DESTELLO_X = 15;
const DESTELLO_Y = -4;

/** Lo que se puede llevar en la mano. «agarre» es por dónde se coge: a cuántos puntos de su borde de abajo queda la mano. */
const OBJETOS: Record<string, Dibujo & { agarre: number }> = {
    lata: {
        forma: [".ggg.", "gwggG", "ohooO", "ohcoO", "occcO", "ohcoO", "ohooO", ".GGG."],
        colores: { g: "#d9d6de", w: "#ffffff", G: "#9a97a6", o: "#ff5900", h: "#ff9a5c", O: "#b83c10", c: CREMA },
        agarre: 3,
    },
    cafe: {
        forma: ["wwwwww..", "wmmmmwww", "wwwwwW.w", "whwwwW.w", "whwwwWww", "wwwwwW..", ".WWWW..."],
        colores: { w: "#f4f0ea", h: "#ffffff", W: "#bdb4c4", m: "#6b3f24" },
        agarre: 3,
    },
    agua: {
        forma: [".aa.", ".aa.", "bbbB", "bhbB", "bhbB", "cccC", "cccC", "bhbB", "bbbB"],
        colores: { a: "#2f6fd8", b: "#9adcff", h: "#e8f9ff", B: "#5fa8d8", c: "#ffffff", C: "#c9d6e8" },
        agarre: 4,
    },
    cana: {
        forma: [".www..", "wwwwww", "wwwwwW", "yhyyyY", "yhyyyY", "yhyyyY", "yhyyyY", ".yyyY."],
        colores: { w: "#fffaf0", W: "#e0d4c0", y: "#f5a81c", h: "#ffe08a", Y: "#c97a10" },
        agarre: 3,
    },
    snack: {
        forma: ["r.rr.r.", "rrrrrrR", "rhyyyrR", "ryyyyrR", "rycyyrR", "ryyccrR", "rrrrrrR", "r.rr.r."],
        colores: { r: "#d02f2f", R: "#8f1f2a", h: "#fff2b0", y: "#ffd23c", c: "#e08a1c" },
        agarre: 4,
    },
    disco: {
        forma: ["ooooook..", "oooooookk.", "ooccooOkkk", "occccoOkKk", "ooccooOkkk", "ooooooOkk.", "OOOOOOk..."],
        colores: { o: "#ff5900", O: "#b83c10", c: CREMA, k: "#25222c", K: "#82808c" },
        agarre: 3,
    },
};

/** Dibuja (una sola vez por juego) un dibujo como textura y devuelve su clave. */
function textura(escena: Phaser.Scene, clave: string, dibujo: Dibujo): string {
    if (escena.textures.exists(clave)) return clave;
    const forma = dibujo.forma;
    const ancho = Math.max(...forma.map((fila) => fila.length)) + 2; // un punto de margen para el contorno
    const alto = forma.length + 2;
    const lienzo = escena.textures.createCanvas(clave, ancho, alto);
    if (!lienzo) return clave;
    const punto = (x: number, y: number): string => {
        if (y < 1 || y > forma.length) return ".";
        const c = forma[y - 1].charAt(x - 1);
        return c === "" ? "." : c;
    };
    const pincel = lienzo.getContext();
    for (let y = 0; y < alto; y++) {
        for (let x = 0; x < ancho; x++) {
            const propio = punto(x, y);
            const tocaForma = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => punto(x + dx, y + dy) !== "."));
            if (!tocaForma) continue;
            pincel.fillStyle = propio === "." ? TINTA : (dibujo.colores[propio] ?? TINTA);
            pincel.fillRect(x, y, 1, 1);
        }
    }
    lienzo.refresh();
    lienzo.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return clave;
}

const GESTOS = new Set(["mano", "palmas"]); // los efectos que son un gesto (no suben sobre la cabeza)

type Postura = { nombre: string; mira?: string; efecto?: string; gesto?: string };

/**
 * Lee el valor de «accion» ("sentado:abajo+zetas"…). Lo que no se entiende es «nada».
 * Detrás del «+» va un efecto (dibujitos que suben) o un gesto (la mano, las palmas). De serie, bailar lleva las notas,
 * saludar la mano y aplaudir las palmas.
 */
function leerAccion(valor: unknown): Postura | null {
    if (typeof valor !== "string" || valor.length > 60) return null;
    const [postura, pedido, sobra] = valor.split("+");
    if (sobra !== undefined) return null;
    const gestoPedido = pedido !== undefined && GESTOS.has(pedido) ? pedido : undefined;
    const efectoPedido = gestoPedido === undefined ? pedido : undefined;
    if (efectoPedido !== undefined && !Object.prototype.hasOwnProperty.call(EFECTOS, efectoPedido)) return null;
    if (postura.startsWith("sentado:")) {
        const mira = MIRADAS.get(postura.slice(8));
        return mira ? { nombre: "sentado", mira, efecto: efectoPedido, gesto: gestoPedido } : null;
    }
    if (!POSTURAS.has(postura)) return null;
    // «quieto» sin efecto ni gesto no es nada
    if (postura === "quieto" && pedido === undefined) return null;
    return {
        nombre: postura,
        efecto: efectoPedido ?? (postura === "bailar" ? "notas" : undefined),
        gesto: gestoPedido ?? (postura === "saludar" ? "mano" : postura === "aplaudir" ? "palmas" : undefined),
    };
}

export class Acciones {
    private valor: string | null = null; // el texto de «accion» ya comprobado, o nada
    private postura: Postura | null = null;
    private objeto: string | null = null; // lo que lleva en la mano («lleva»), ya comprobado
    private ultimaDireccion = PositionMessage_Direction.DOWN;
    private ultimoMoviendo = false;
    private cara = "down"; // hacia dónde mira ahora el dibujo ("up", "down", "left" o "right")
    // Hacia dónde miraba el asiento del que se ha levantado sin andar ("up", "down", "left" o "right"): mientras no ande
    // ni gire, de pie mira hacia ahí. Si no viene de estar sentado (o ya ha andado), nada.
    private dePie: string | null = null;
    private animando = false; // si hay algo que se mueve solo (baile, saludo, efecto…) y por tanto se escucha cada fotograma
    private inicio = 0; // cuándo empezó lo de ahora (ms): los dibujitos que habrían salido antes no se enseñan
    private cabeza = 0; // altura (dentro del muñeco) de la que salen los dibujitos: justo encima de su nombre
    private suben: Phaser.GameObjects.Image[] = [];
    private mano: Phaser.GameObjects.Image | null = null; // la mano que saluda (sentado de lado o de espaldas)
    private destellos: Phaser.GameObjects.Image[] = []; // los dos destellos de las palmas
    private enLaMano: Phaser.GameObjects.Image | null = null;

    constructor(private readonly personaje: Character) {}

    /** Lo último que se le pidió dibujar al muñeco (para redibujarlo cuando cambia la acción). */
    public get ultima(): { direccion: PositionMessage_Direction; moviendo: boolean } {
        return { direccion: this.ultimaDireccion, moviendo: this.ultimoMoviendo };
    }

    /** Guarda lo que hace el muñeco (el valor de la variable «accion»). Devuelve si ha cambiado algo. */
    public poner(valor: unknown): boolean {
        const postura = leerAccion(valor);
        const nuevo = postura ? (valor as string) : null;
        if (nuevo === this.valor) return false;
        // Deja de estar sentado sin andar: de pie se queda mirando hacia donde miraba el asiento (ver dibujar())
        const anterior = this.postura;
        const sigueSentado = postura !== null && postura.nombre === "sentado";
        if (
            anterior !== null &&
            anterior.nombre === "sentado" &&
            anterior.mira !== undefined &&
            !sigueSentado &&
            !this.ultimoMoviendo
        ) {
            this.dePie = anterior.mira;
        }
        this.valor = nuevo;
        this.postura = postura;
        // Se empieza de cero: fuera lo que se movía solo (dibujar() pone lo nuevo)
        this.parar();
        return true;
    }

    /** Guarda lo que lleva en la mano (el valor de la variable «lleva»). Devuelve si ha cambiado algo. */
    public ponerObjeto(valor: unknown): boolean {
        const nuevo = typeof valor === "string" && Object.prototype.hasOwnProperty.call(OBJETOS, valor) ? valor : null;
        if (nuevo === this.objeto) return false;
        this.objeto = nuevo;
        return true;
    }

    /**
     * Lo llama Character.playAnimation. Devuelve true si el muñeco está quieto y hace algo, y entonces lo dibuja
     * esta clase; si no, deja todo como estaba y devuelve false para que se dibuje lo de siempre (andar o estar quieto).
     */
    public dibujar(direccion: PositionMessage_Direction, moviendo: boolean): boolean {
        // En cuanto anda o gira (cambia de dirección sin andar), deja de mirar «como el asiento»
        if (moviendo || direccion !== this.ultimaDireccion) this.dePie = null;
        this.ultimaDireccion = direccion;
        this.ultimoMoviendo = moviendo;
        const postura = moviendo ? null : this.postura;
        const nombre = postura?.nombre;
        const deFrente = nombre === "saludar" || nombre === "aplaudir" || nombre === "bailar";

        // Hacia dónde mira el dibujo ahora: el asiento, de frente al saludar, aplaudir o bailar, o hacia donde iba (recién
        // levantado de un asiento sin haber andado, hacia donde miraba el asiento)
        this.cara = postura?.mira ?? (deFrente ? "down" : (this.dePie ?? CARAS.get(direccion) ?? "down"));

        const quietoSinMas = postura === null || (nombre === "quieto" && !this.objeto);
        let propia = false; // si la postura la dibuja esta clase (y no Character)
        if (!moviendo && (!quietoSinMas || this.objeto || this.dePie !== null)) {
            if (quietoSinMas && !this.objeto) this.mirar(this.cara);
            else this.posar();
            propia = true;
        }
        if (postura && (!postura.mira || postura.efecto !== undefined || postura.gesto !== undefined)) this.empezar();
        else this.parar();
        this.colocarObjeto(moviendo);
        this.personaje.scene.markDirty();
        return propia;
    }

    /** Lo llama Character.destroy: deja de escuchar y quita los dibujos que ha añadido. */
    public destruir(): void {
        this.parar();
        this.enLaMano?.destroy();
        this.enLaMano = null;
    }

    /** Hacia dónde mira, como lo dicen los fotogramas: «d», «u» o «r» (a la izquierda es «r» del revés). */
    private get lado(): "d" | "u" | "r" {
        return this.cara === "down" ? "d" : this.cara === "up" ? "u" : "r";
    }

    /** Pone al muñeco quieto, mirando hacia ahí ("up", "down", "left" o "right"), con su animación de siempre. */
    private mirar(direccion: string): void {
        for (const [nombreTextura, sprite] of this.personaje.sprites) {
            if (this.personaje.deLaCasa) sprite.setFlipX(direccion === "left");
            sprite.anims.play(`${nombreTextura}-${direccion}-${PlayerAnimationTypes.Idle}`, true);
        }
    }

    /** Qué dibujo toca ahora mismo y si va del revés. */
    private queDibujo(): [PosturaDeMuneco, boolean] {
        const lado = this.lado;
        const izquierda = this.cara === "left";
        const postura = this.postura;
        const medio = Math.floor((Date.now() / TIEMPO) * 2); // medios tiempos
        const dos = (medio % 2) as 0 | 1;
        if (!postura || postura.nombre === "quieto")
            return [this.objeto ? `lleva-${lado}` : `quieto-${lado}`, izquierda];
        if (postura.nombre === "sentado") {
            if (lado === "d" && postura.gesto === "mano") return [`sientasal${dos}-d`, false];
            if (lado === "d" && postura.gesto === "palmas") return [`sientapal${dos}-d`, false];
            return [`sienta-${lado}`, izquierda];
        }
        if (postura.nombre === "saludar") return [`saluda${dos}-d`, false];
        if (postura.nombre === "aplaudir") return [`palma${dos}-d`, false];
        if (postura.nombre === "beber") {
            // un trago por cada dos tiempos: sube el vaso y lo baja
            const bebe = medio % 4 < 2 && lado !== "u";
            return [bebe ? `bebe-${lado}` : `lleva-${lado}`, izquierda];
        }
        // bailando; con un gesto, un paso sí y otro no
        if (postura.gesto === "mano" && dos === 1) return [`saluda${(Math.floor(medio / 2) % 2) as 0 | 1}-d`, false];
        if (postura.gesto === "palmas") return [`palma${dos}-d`, false];
        return BAILE[((medio % BAILE.length) + BAILE.length) % BAILE.length];
    }

    /** Pone el dibujo que toca (y devuelve cuál es). Un muñeco que no es de la casa se queda de pie, mirando hacia ahí. */
    private posar(): [PosturaDeMuneco, boolean] {
        const [postura, alReves] = this.queDibujo();
        if (!this.personaje.deLaCasa) {
            this.mirar(this.cara);
            return [postura, alReves];
        }
        const fotograma = fotogramaDe(postura);
        for (const sprite of this.personaje.sprites.values()) {
            sprite.anims.stop();
            if (sprite.frame.name !== String(fotograma)) sprite.setFrame(fotograma);
            sprite.setFlipX(alReves);
        }
        return [postura, alReves];
    }

    /** Lo que lleva en la mano, donde está la mano; de espaldas no se ve. */
    private colocarObjeto(moviendo: boolean): void {
        const objeto = this.objeto ? OBJETOS[this.objeto] : undefined;
        const lado = this.lado;
        if (!objeto || lado === "u") {
            this.enLaMano?.setVisible(false);
            return;
        }
        const escena = this.personaje.scene;
        const clave = textura(escena, `hs-objeto-${this.objeto}`, objeto);
        if (!this.enLaMano) {
            this.enLaMano = new Phaser.GameObjects.Image(escena, 0, 0, clave).setOrigin(0.5, 1);
            this.personaje.add(this.enLaMano);
        } else if (this.enLaMano.texture.key !== clave) {
            this.enLaMano.setTexture(clave);
        }
        // andando, a media altura: la mano va y viene, y el vaso no tiene por qué
        const [postura, alReves]: [PosturaDeMuneco, boolean] = moviendo
            ? [`quieto-${lado}`, this.cara === "left"]
            : this.queDibujo();
        const [x, y] = MANOS[postura] ?? MANOS[`lleva-${lado}`] ?? [32, 48];
        const aparte = (x - ANCHO_MUNECO / 2) * (alReves ? -1 : 1);
        this.enLaMano.setPosition(aparte, Math.round(y - ORIGEN_Y * ALTO_MUNECO + objeto.agarre + 1));
        this.enLaMano.setVisible(true);
    }

    /** Empieza lo que se mueve solo (baile, saludo, aplauso, los gestos y los dibujitos que suben). */
    private empezar(): void {
        if (this.animando) return;
        this.animando = true;
        this.inicio = Date.now();
        const escena = this.personaje.scene;
        this.cabeza = this.personaje.playerNameOffsetY - 12;
        const efecto = this.postura?.efecto ? EFECTOS[this.postura.efecto] : undefined;
        if (efecto) {
            const primera = textura(escena, this.claveEfecto(0), efecto[0]);
            for (let i = 0; i < SUBEN; i++) {
                const dibujito = new Phaser.GameObjects.Image(escena, 0, 0, primera)
                    .setOrigin(0.5, 1)
                    .setVisible(false);
                this.personaje.add(dibujito);
                this.suben.push(dibujito);
            }
        }
        const sinBrazo = this.postura?.nombre === "sentado" && this.cara !== "down";
        if (this.postura?.gesto === "mano" && sinBrazo) {
            this.mano = new Phaser.GameObjects.Image(escena, 0, 0, textura(escena, "hs-mano", MANO)).setOrigin(0.5, 1);
            this.personaje.add(this.mano);
        } else if (this.postura?.gesto === "palmas") {
            const destello = textura(escena, "hs-destello", DESTELLO);
            for (let i = 0; i < 2; i++) {
                const chispa = new Phaser.GameObjects.Image(escena, 0, 0, destello)
                    .setOrigin(0.5, 0.5)
                    .setVisible(false);
                this.personaje.add(chispa);
                this.destellos.push(chispa);
            }
        }
        escena.events.on(Phaser.Scenes.Events.POST_UPDATE, this.alActualizar);
        this.alActualizar();
    }

    /** Para lo que se mueve solo y quita sus dibujos (lo que lleva en la mano se queda). */
    private parar(): void {
        if (!this.animando) return;
        this.animando = false;
        this.personaje.scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.alActualizar);
        this.suben.forEach((dibujito) => dibujito.destroy());
        this.suben = [];
        this.mano?.destroy();
        this.mano = null;
        this.destellos.forEach((chispa) => chispa.destroy());
        this.destellos = [];
        this.personaje.scene.markDirty();
    }

    /** La textura número m del efecto de ahora (se van alternando). */
    private claveEfecto(m: number): string {
        const nombre = this.postura?.efecto ?? "";
        const n = EFECTOS[nombre]?.length ?? 1;
        return `hs-efecto-${nombre}-${((m % n) + n) % n}`;
    }

    /** Cada fotograma mientras algo se mueve solo (en POST_UPDATE: GameScene.update borra la marca de «sucio» antes). */
    private readonly alActualizar = (): void => {
        const postura = this.postura;
        if (!postura) return;
        const escena = this.personaje.scene;
        const ahora = Date.now();
        const tiempos = ahora / TIEMPO;
        const n = Math.floor(tiempos);

        if (postura.nombre !== "quieto") this.posar();
        if (postura.nombre === "beber") this.colocarObjeto(false);

        if (this.mano) {
            // La mano va y viene junto a la cabeza, dos veces por tiempo
            this.mano.setPosition(17 + Math.round(2 * Math.sin(Math.PI * 4 * tiempos)), this.cabeza + 30);
        }
        // Las palmas chocan en el segundo medio tiempo: entonces salta un destello a cada lado
        const chocan = Math.floor(tiempos * 2) % 2 !== 0;
        const baja = postura.nombre === "sentado" ? 3 : 0;
        this.destellos.forEach((chispa, i) => {
            chispa.setPosition(i === 0 ? -DESTELLO_X : DESTELLO_X, DESTELLO_Y + baja);
            chispa.setVisible(chocan);
        });

        // Dibujitos: el número m sale en el tiempo m y sube mientras vive; cada hueco enseña el último que le toca
        const efecto = postura.efecto ? EFECTOS[postura.efecto] : undefined;
        if (efecto) {
            this.suben.forEach((dibujito, hueco) => {
                const m = n - ((n - hueco) % SUBEN);
                const edad = (tiempos - m) / SUBEN; // de 0 (acaba de salir) a 1 (se va)
                const indice = ((m % efecto.length) + efecto.length) % efecto.length;
                const clave = textura(escena, this.claveEfecto(m), efecto[indice]);
                if (dibujito.texture.key !== clave) dibujito.setTexture(clave);
                dibujito.setPosition(
                    LADOS[m % LADOS.length] + Math.round(2 * Math.sin(edad * 9)),
                    Math.round(this.cabeza - SUBIDA * edad),
                );
                dibujito.setAlpha(Math.min(1, edad * 10, (1 - edad) * 2.5));
                dibujito.setVisible(m * TIEMPO >= this.inicio);
            });
        }
        escena.markDirty();
    };
}
