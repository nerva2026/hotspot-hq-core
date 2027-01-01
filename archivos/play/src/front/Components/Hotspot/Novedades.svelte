<script lang="ts">
    /*
     * HOT SPOT S.L. · el aviso de novedades y el histórico de versiones.
     *
     * - El aviso sale solo una vez por versión (se apunta en localStorage), cuando ya se ha entrado en el mapa:
     *   no encima de las pantallas de nombre, muñeco, compañero o cámara, ni del tutorial de WorkAdventure.
     * - Se cierra con el botón, con Esc o pulsando fuera. Se vuelve a abrir desde «Más» → «Novedades».
     * - Qué versión es y qué novedades salen: novedades.ts (no hay que tocar este archivo).
     * - Debajo de las novedades va el histórico: las versiones anteriores, cada una plegada (se abre pulsándola) con lo
     *   que traía. También sale de novedades.ts.
     * - Las novedades con `requiere: "musica"` solo salen si el servidor tiene Spotify conectado: se le pregunta (con la
     *   cookie de la sesión del tablón, esperando como mucho 2 s) antes de abrir el aviso. Si no contesta, o la música no
     *   está conectada, esa línea no sale.
     */
    import { onDestroy, tick } from "svelte";
    import { gameSceneIsLoadedStore } from "../../Stores/GameSceneStore";
    import { loaderVisibleStore } from "../../Stores/LoaderStore";
    import { errorScreenStore } from "../../Stores/ErrorScreenStore";
    import { loginSceneVisibleStore } from "../../Stores/LoginSceneStore";
    import { selectCharacterSceneVisibleStore } from "../../Stores/SelectCharacterStore";
    import { selectCompanionSceneVisibleStore } from "../../Stores/SelectCompanionStore";
    import { enableCameraSceneVisibilityStore } from "../../Stores/MediaStore";
    import { pwaInstallSceneVisibleStore } from "../../Stores/PwaInstallStore";
    import { onboardingStore } from "../../Stores/OnboardingStore";
    import { inputFormFocusStore } from "../../Stores/UserInputStore";
    import { duplicateUserConnectedStore } from "../../Stores/DuplicateUserConnectedStore";
    import Icono from "./Interfaz/Icono.svelte";
    import {
        DESTACADAS,
        HISTORICO,
        NOVEDADES,
        peticionDeNovedades,
        TITULO,
        TITULO_DEL_HISTORICO,
        VERSION_DEL_AVISO,
        type Novedad,
    } from "./novedades";

    /** En localStorage: la última versión cuyo aviso ya salió. */
    const CLAVE_VISTA = "hotspot-novedades-vistas";
    /** Se deja ver el mapa un momento antes de poner el aviso. */
    const ESPERA_MS = 1500;
    /** El estado de la música en el servidor del tablón (misma web que la oficina: lleva la cookie de la sesión). */
    const URL_MUSICA = "/tareas/api/musica";
    /** Lo máximo que se espera a que el servidor diga si la música está conectada. */
    const ESPERA_MUSICA_MS = 2000;

    let abierto = $state(false);
    let botonCerrar: HTMLButtonElement | undefined = $state();
    let ventana: HTMLDivElement | undefined = $state();
    let origenDelFoco: HTMLElement | null = null;
    /** Aunque localStorage no funcione, el aviso no sale más de una vez por visita. */
    let yaSalio = false;
    /** ¿Está conectada la música? Solo es true si el servidor lo ha dicho a tiempo (sin sesión, sin respuesta o sin Spotify: false). */
    let musicaConectada = $state(false);
    let preguntando: Promise<void> | null = null;

    /** Pregunta al servidor si la música está conectada, con tope de ESPERA_MUSICA_MS. Nunca falla. */
    function preguntarPorLaMusica(): Promise<void> {
        if (preguntando) return preguntando;
        preguntando = (async () => {
            const control = new AbortController();
            const tope = setTimeout(() => control.abort(), ESPERA_MUSICA_MS);
            let conectada = false;
            try {
                const respuesta = await fetch(URL_MUSICA, {
                    credentials: "same-origin",
                    cache: "no-store",
                    signal: control.signal,
                });
                if (respuesta.ok) conectada = (await respuesta.json())?.configurado === true;
            } catch {
                // sin respuesta, sin sesión o respuesta rara: la línea de la música no sale
            } finally {
                clearTimeout(tope);
            }
            musicaConectada = conectada;
        })().finally(() => {
            preguntando = null;
        });
        return preguntando;
    }

    /** ¿Sale esta línea? Las que piden música solo salen si está conectada. */
    const sale = (novedad: Novedad): boolean =>
        typeof novedad === "string" || novedad.requiere !== "musica" || musicaConectada;
    const textoDe = (novedad: Novedad): string => (typeof novedad === "string" ? novedad : novedad.texto);
    const novedades = $derived(NOVEDADES.filter(sale).map(textoDe));
    /** El histórico, con las mismas reglas: de cada versión anterior, las líneas que salen. */
    const historico = $derived(
        HISTORICO.map((anterior) => ({
            version: anterior.version,
            fecha: anterior.fecha,
            destacado: anterior.destacado,
            lineas: anterior.novedades.filter(sale).map(textoDe),
        })),
    );

    function versionVista(): string | null {
        try {
            return localStorage.getItem(CLAVE_VISTA);
        } catch {
            return null;
        }
    }

    function apuntarVista(): void {
        try {
            localStorage.setItem(CLAVE_VISTA, VERSION_DEL_AVISO);
        } catch {
            // sin localStorage no se puede recordar: queda el aviso de «yaSalio»
        }
    }

    // ¿Ya se está dentro del mapa? Es la condición con la que GameOverlay enseña la interfaz del juego,
    // más que no haya ninguna pantalla de entrada ni el tutorial de WorkAdventure por delante.
    const enElMapa = $derived(
        $gameSceneIsLoadedStore &&
            !$loaderVisibleStore &&
            $errorScreenStore === undefined &&
            !$loginSceneVisibleStore &&
            !$selectCharacterSceneVisibleStore &&
            !$selectCompanionSceneVisibleStore &&
            !$enableCameraSceneVisibilityStore &&
            !$pwaInstallSceneVisibleStore &&
            !$duplicateUserConnectedStore &&
            $onboardingStore === null,
    );

    $effect(() => {
        if (!enElMapa || yaSalio || versionVista() === VERSION_DEL_AVISO) return;
        const espera = setTimeout(async () => {
            yaSalio = true;
            await preguntarPorLaMusica(); // hasta 2 s: el aviso sale ya con sus líneas definitivas
            apuntarVista();
            void abrir();
        }, ESPERA_MS);
        return () => clearTimeout(espera);
    });

    async function abrir(): Promise<void> {
        if (abierto) return;
        origenDelFoco = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        abierto = true;
        inputFormFocusStore.set(true); // mientras está abierto, las flechas y el espacio no mueven al muñeco
        await tick();
        botonCerrar?.focus();
    }

    /** Desde «Más» → «Novedades»: sale ya, y la línea de la música aparece si el servidor contesta a tiempo. */
    function abrirAMano(): void {
        void preguntarPorLaMusica();
        void abrir();
    }

    // «Más» lo pide sumando uno (abrirNovedades(), en novedades.ts)
    //eslint-disable-next-line svelte/no-ignored-unsubscribe
    const dejarDeMirar = peticionDeNovedades.subscribe((n) => {
        if (n > 0) abrirAMano();
    });

    function cerrar(): void {
        if (!abierto) return;
        abierto = false;
        inputFormFocusStore.set(false);
        if (origenDelFoco?.isConnected) origenDelFoco.focus();
        origenDelFoco = null;
    }

    function alPulsarFondo(evento: MouseEvent): void {
        if (evento.target === evento.currentTarget) cerrar();
    }

    function alPulsarTecla(evento: KeyboardEvent): void {
        if (!abierto) return;
        if (evento.key === "Escape") {
            evento.preventDefault();
            evento.stopPropagation();
            cerrar();
        } else if (evento.key === "Tab") {
            // El foco da la vuelta dentro del aviso (las versiones del histórico y el botón): no se escapa al mapa de detrás.
            evento.preventDefault();
            const paradas = ventana ? Array.from(ventana.querySelectorAll<HTMLElement>("summary, button")) : [];
            if (paradas.length === 0) {
                botonCerrar?.focus();
                return;
            }
            const ahora = document.activeElement instanceof HTMLElement ? paradas.indexOf(document.activeElement) : -1;
            const paso = evento.shiftKey ? -1 : 1;
            const siguiente =
                ahora === -1
                    ? evento.shiftKey
                        ? paradas.length - 1
                        : 0
                    : (ahora + paso + paradas.length) % paradas.length;
            paradas[siguiente]?.focus();
        }
    }

    onDestroy(() => {
        dejarDeMirar();
        if (abierto) inputFormFocusStore.set(false);
    });
</script>

<svelte:window onkeydowncapture={alPulsarTecla} />

{#if abierto}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="velo" onclick={alPulsarFondo}>
        <div class="ventana" role="dialog" aria-modal="true" aria-labelledby="hs-novedades-titulo" bind:this={ventana}>
            <div class="cuerpo">
                <div class="rotulo" aria-hidden="true">
                    <picture>
                        <source media="(prefers-reduced-motion: reduce)" srcset="/static/images/hotspot/letras.png" />
                        <img src="/static/images/hotspot/letras.gif" alt="" draggable="false" />
                    </picture>
                </div>
                <h2 id="hs-novedades-titulo">{TITULO}</h2>
                <div class="destacadas">
                    {#each DESTACADAS as d (d.titulo)}
                        <div class="destacada">
                            <span><Icono nombre={d.icono} lado={26} /></span>
                            <p><b>{d.titulo}</b>{d.texto}</p>
                        </div>
                    {/each}
                </div>
                <ul>
                    {#each novedades as novedad}<li>{novedad}</li>{/each}
                </ul>
                {#if historico.length > 0}
                    <h3>{TITULO_DEL_HISTORICO}</h3>
                    <div class="versiones">
                        {#each historico as anterior (anterior.version)}
                            <details data-testid="hotspot-version-anterior">
                                <summary
                                    ><b>{anterior.version}</b><span>{anterior.destacado}</span><small
                                        >{anterior.fecha}</small
                                    ><Icono nombre="abajo" lado={18} grosor={2.2} /></summary
                                >
                                <ul>
                                    {#each anterior.lineas as linea}<li>{linea}</li>{/each}
                                </ul>
                            </details>
                        {/each}
                    </div>
                {/if}
            </div>
            <button
                bind:this={botonCerrar}
                class="cerrar"
                type="button"
                data-testid="hotspot-novedades-cerrar"
                onclick={cerrar}>Entrar en la oficina</button
            >
        </div>
    </div>
{/if}

<style>
    .velo {
        position: fixed;
        inset: 0;
        z-index: 10000;
        display: grid;
        place-items: center;
        padding: calc(14px + env(safe-area-inset-top, 0px)) 14px calc(14px + env(safe-area-inset-bottom, 0px));
        background: rgba(26, 20, 40, 0.5);
        pointer-events: auto;
    }
    .ventana {
        width: 100%;
        max-width: 520px;
        max-height: min(100%, 760px);
        display: flex;
        flex-direction: column;
        border-radius: 28px;
        overflow: hidden;
        background: var(--hsi-marfil);
        color: var(--hsi-tinta);
        box-shadow: var(--hsi-sombra);
        animation: hs-aparece 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .cuerpo {
        flex: 1;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 0 26px 10px;
        display: grid;
        gap: 18px;
        align-content: start;
    }
    /* Arriba, la calle y las letras de la casa, las mismas de las pantallas de entrada */
    .rotulo {
        display: grid;
        place-items: center;
        height: 156px;
        margin: 0 -26px 4px;
        background:
            linear-gradient(rgba(25, 17, 39, 0.3), rgba(25, 17, 39, 0.55)),
            url("/static/images/hotspot/fachada.png") center 62% / 960px;
    }
    .rotulo img {
        display: block;
        width: 376px;
        max-width: 88vw;
        height: auto;
        image-rendering: pixelated;
    }
    h2 {
        margin: 0;
        font-size: 30px;
        font-weight: 600;
        line-height: 1.08;
        letter-spacing: -0.02em;
    }
    h3 {
        margin: 8px 0 -8px;
        font-size: 18px;
        font-weight: 600;
    }
    .destacadas {
        display: grid;
        gap: 14px;
    }
    .destacada {
        display: flex;
        gap: 14px;
        align-items: flex-start;
    }
    .destacada > span {
        width: 48px;
        height: 48px;
        flex: none;
        display: grid;
        place-items: center;
        border-radius: 15px;
        background: var(--hsi-granate);
        color: #fff;
    }
    .destacada p {
        margin: 0;
        font-size: 16px;
        line-height: 1.38;
        text-wrap: pretty;
    }
    .destacada b {
        display: block;
        font-size: 18px;
        font-weight: 600;
        line-height: 1.3;
    }
    ul {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 8px;
        font-size: 16px;
        line-height: 1.38;
    }
    li {
        position: relative;
        padding-left: 18px;
        text-wrap: pretty;
    }
    li::before {
        content: "";
        position: absolute;
        left: 2px;
        top: 0.52em;
        width: 6px;
        height: 6px;
        border-radius: 2px;
        background: var(--hsi-naranja);
    }
    .versiones {
        background: #fff;
        border-radius: 18px;
        overflow: hidden;
    }
    details + details {
        border-top: 1px solid rgba(26, 26, 26, 0.09);
    }
    summary {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 52px;
        padding: 0 14px;
        cursor: pointer;
        list-style: none;
        font-size: 16px;
    }
    summary::-webkit-details-marker {
        display: none;
    }
    summary b {
        font-weight: 600;
    }
    summary span {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        color: var(--hsi-gris);
        font-size: 15px;
    }
    summary small {
        font-size: 14px;
        color: var(--hsi-gris);
        white-space: nowrap;
    }
    details[open] summary :global(svg) {
        transform: rotate(180deg);
    }
    details ul {
        padding: 2px 16px 16px;
        font-size: 15px;
    }
    .cerrar {
        flex: none;
        margin: 14px 22px 22px;
        min-height: 54px;
        border: 0;
        border-radius: 17px;
        background: var(--hsi-granate);
        color: #fff;
        font-size: 17px;
        font-weight: 600;
        cursor: pointer;
    }
    .cerrar:hover {
        background: #850d0d;
    }
    @keyframes hs-aparece {
        from {
            opacity: 0;
            transform: translateY(18px) scale(0.98);
        }
    }
    @media (max-width: 420px) {
        .cuerpo {
            padding: 0 20px 6px;
        }
        .rotulo {
            height: 128px;
            margin: 0 -20px 2px;
        }
        .rotulo img {
            width: 300px;
        }
        summary span {
            display: none;
        }
        summary b {
            flex: 1;
        }
        h2 {
            font-size: 27px;
        }
    }
    @media (prefers-reduced-motion: reduce) {
        .ventana {
            animation: none;
        }
    }
</style>
