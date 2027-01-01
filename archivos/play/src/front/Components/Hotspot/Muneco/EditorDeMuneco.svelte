<script lang="ts">
    /*
     * HOT SPOT S.L. · «Tu muñeco» (v0.6.0): el editor. Sustituye a las dos pantallas de WorkAdventure (elegir uno hecho y
     * «personalizar»). A un lado, el muñeco en grande; al otro, los apartados, cada pieza ya puesta en él y sus colores.
     */
    import { onMount, untrack } from "svelte";
    import type { DatosDeMunecos, Puesta, Ranura, Receta } from "../../../../common/Hotspot/munecos";
    import { alAzar, escribirReceta, PARA_EMPEZAR, recetaDe } from "../../../../common/Hotspot/munecos";
    import { gameManager } from "../../../Phaser/Game/GameManager";
    import Icono from "../Interfaz/Icono.svelte";
    import Escenario from "./Escenario.svelte";
    import Miniatura from "./Miniatura.svelte";
    import {
        ENTERO,
        GRUPOS,
        guardarLooks,
        looksGuardados,
        posturaDe,
        traerCuerpo,
        traerDatos,
        type Apartado,
    } from "./piezas";

    interface Props {
        guardar: (texturas: string[]) => Promise<void> | void;
        error?: string | null;
    }
    let { guardar, error = null }: Props = $props();

    let datos: DatosDeMunecos | undefined = $state.raw();
    let receta: Receta = $state.raw(PARA_EMPEZAR[0]);
    let fallo = $state(false);
    let guardando = $state(false);
    let grupo = $state.raw(GRUPOS[0]);
    let apartado: Apartado | undefined = $state.raw();
    let hace: "quieto" | "anda" | "baila" = $state("quieto");
    let lado: "d" | "r" | "u" | "l" = $state("d");
    let antes: Receta[] = $state.raw([]);
    let mios: Receta[] = $state.raw([]);
    let lista: HTMLElement | undefined = $state();

    const COMPLEXIONES = ["Fina", "Media", "Grande"];
    const BLANCO = 29;
    const NARANJA = 40;
    /** Con qué muñeco se ha entrado, para poder salir sin cambiarlo. */
    let inicial: Receta | undefined = $state.raw();

    async function cargar() {
        fallo = false;
        try {
            const d = await traerDatos();
            const guardado = recetaDe(gameManager.getCharacterTextureIds(), d);
            const inicio = guardado ?? PARA_EMPEZAR[Math.floor(Math.random() * PARA_EMPEZAR.length)];
            // los looks usan las tres complexiones: primero la del muñeco y, después, las otras dos
            await traerCuerpo(d, inicio.complexion);
            receta = inicio;
            inicial = guardado;
            mios = looksGuardados(d);
            if (guardado) elegirGrupo(GRUPOS[4]);
            datos = d;
            await Promise.all([0, 1, 2].map((c) => traerCuerpo(d, c)));
            datos = { ...d };
        } catch (e) {
            console.error("No se han podido cargar las piezas de los muñecos", e);
            fallo = true;
        }
    }
    onMount(() => {
        cargar().catch(() => undefined);
    });

    const ranuras = $derived(new Map((datos?.ranuras ?? []).map((r) => [r.id, r])));
    const deAhora = $derived(apartado ? ranuras.get(apartado.ranura) : undefined);
    const usa = $derived(deAhora && apartado ? deAhora.usa[receta.puestas[apartado.ranura][0]] : 0);

    function cambiar(nueva: Receta) {
        if (escribirReceta(nueva) === escribirReceta(receta)) return;
        antes = [...antes.slice(-40), receta];
        receta = nueva;
    }
    function deshacer() {
        const ultima = antes.at(-1);
        if (!ultima) return;
        antes = antes.slice(0, -1);
        receta = ultima;
    }
    function con(ranura: Ranura, cambio: Partial<{ pieza: number; a: number; b: number }>, base = receta): Receta {
        const [p, a, b] = base.puestas[ranura];
        const puesta: Puesta = [cambio.pieza ?? p, cambio.a ?? a, cambio.b ?? b];
        // una pieza de dos colores, con los dos iguales, no se distinguiría: el detalle pasa a blanco o a naranja
        if (cambio.pieza !== undefined && ranuras.get(ranura)?.usa[cambio.pieza] === 3 && puesta[1] === puesta[2]) {
            puesta[2] = puesta[1] === BLANCO ? NARANJA : BLANCO;
        }
        const puestas = { ...base.puestas, [ranura]: puesta };
        // las cejas y la barba van con el pelo mientras nadie las haya cambiado
        if (ranura === "pelo" && cambio.a !== undefined) {
            for (const otra of ["cejas", "barba"] as const) {
                if (puestas[otra][1] === a) puestas[otra] = [puestas[otra][0], cambio.a, puestas[otra][2]];
            }
        }
        return { ...base, puestas };
    }
    /** El muñeco de una miniatura: con esa pieza y sin lo que la taparía. */
    function muestra(de: Apartado, pieza: number): Receta {
        let r = con(de.ranura, { pieza });
        for (const otra of de.sin ?? []) r = con(otra, { pieza: 0 }, r);
        return r;
    }

    function elegirGrupo(nuevo: (typeof GRUPOS)[number]) {
        grupo = nuevo;
        apartado = nuevo.apartados[0];
        if (lista) lista.scrollTop = 0;
    }
    function elegirApartado(nuevo: Apartado) {
        apartado = nuevo;
        if (lista) lista.scrollTop = 0;
    }
    function girar() {
        if (hace === "baila") hace = "quieto";
        lado = lado === "d" ? "r" : lado === "r" ? "u" : lado === "u" ? "l" : "d";
    }

    const esMio = $derived(mios.some((m) => escribirReceta(m) === escribirReceta(receta)));
    function guardarLook() {
        if (!esMio) mios = guardarLooks([receta, ...mios]);
    }
    function quitarLook(look: Receta) {
        mios = guardarLooks(mios.filter((m) => m !== look));
    }

    async function listo(cual = receta) {
        guardando = true;
        try {
            await guardar([escribirReceta(cual)]);
        } finally {
            guardando = false;
        }
    }

    /** Que el color puesto se vea al abrir la fila (en un móvil no caben todos). */
    function alaVista(elegido: boolean) {
        return (boton: HTMLElement) => {
            const fila = boton.parentElement;
            if (elegido && fila && fila.scrollWidth > fila.clientWidth) {
                fila.scrollLeft = boton.offsetLeft - fila.offsetLeft - fila.clientWidth / 2 + boton.clientWidth / 2;
            }
        };
    }

    const hex = (i: number): string => `#${(datos?.colores[i]?.[1][3] ?? 0).toString(16).padStart(6, "0")}`;
</script>

{#snippet colores(titulo: string, opciones: number[], elegido: number, alElegir: (i: number) => void)}
    <div class="colores" role="group" aria-label={titulo}>
        <span>{titulo}</span>
        <div>
            {#each opciones as i (i)}
                <button
                    type="button"
                    style:--c={hex(i)}
                    aria-label={datos?.colores[i]?.[0]}
                    title={datos?.colores[i]?.[0]}
                    aria-pressed={i === elegido}
                    {@attach alaVista(untrack(() => i === elegido))}
                    onclick={() => alElegir(i)}
                ></button>
            {/each}
        </div>
    </div>
{/snippet}

<div class="fondo">
    <main>
        {#if fallo}
            <div class="aviso">
                <p>No se han podido cargar las piezas.</p>
                <button type="button" class="principal" onclick={() => cargar()}>Volver a probar</button>
            </div>
        {:else if !datos}
            <div class="aviso" aria-busy="true"><p>Preparando el armario…</p></div>
        {:else}
            <section class="escena">
                <Escenario {datos} {receta} {hace} {lado} />
                <div class="mandos">
                    <button type="button" aria-label="Girar" title="Girar" onclick={girar}
                        ><Icono nombre="girar" lado={20} /></button
                    >
                    <button
                        type="button"
                        aria-label="Andar"
                        title="Andar"
                        aria-pressed={hace === "anda"}
                        onclick={() => (hace = hace === "anda" ? "quieto" : "anda")}
                        ><Icono nombre="anda" lado={20} /></button
                    >
                    <button
                        type="button"
                        aria-label="Bailar"
                        title="Bailar"
                        aria-pressed={hace === "baila"}
                        onclick={() => (hace = hace === "baila" ? "quieto" : "baila")}
                        ><Icono nombre="baila" lado={20} /></button
                    >
                    <i></i>
                    <button
                        type="button"
                        aria-label="Deshacer"
                        title="Deshacer"
                        disabled={!antes.length}
                        onclick={deshacer}><Icono nombre="deshacer" lado={20} /></button
                    >
                    <button type="button" class="azar" onclick={() => datos && cambiar(alAzar(datos))}
                        ><Icono nombre="dado" lado={20} />Al azar</button
                    >
                </div>
            </section>

            <section class="armario">
                <header>
                    <h1>Tu muñeco</h1>
                    <div>
                        {#if inicial && escribirReceta(inicial) !== escribirReceta(receta)}
                            <button type="button" class="salir" disabled={guardando} onclick={() => listo(inicial)}
                                >Cancelar</button
                            >
                        {/if}
                        <button type="button" class="principal" disabled={guardando} onclick={() => listo()}
                            >Listo</button
                        >
                    </div>
                </header>
                {#if error}<p class="error" role="alert">{error}</p>{/if}
                <nav aria-label="Apartados">
                    {#each GRUPOS as g (g.id)}
                        <button type="button" aria-pressed={g === grupo} onclick={() => elegirGrupo(g)}
                            >{g.nombre}</button
                        >
                    {/each}
                </nav>
                {#if grupo.apartados.length > 1}
                    <nav class="segundo" aria-label={grupo.nombre}>
                        {#each grupo.apartados as a (a.ranura)}
                            <button type="button" aria-pressed={a === apartado} onclick={() => elegirApartado(a)}
                                >{a.nombre}</button
                            >
                        {/each}
                    </nav>
                {/if}

                <div class="lista" bind:this={lista}>
                    {#if grupo.id === "looks"}
                        <h2>Para empezar</h2>
                        <div class="piezas looks">
                            {#each PARA_EMPEZAR as look, i (i)}
                                {#if datos.cuerpos[look.complexion]}
                                    <button type="button" aria-label="Look {i + 1}" onclick={() => cambiar(look)}
                                        ><Miniatura {datos} receta={look} recorte={ENTERO} sombra /></button
                                    >
                                {/if}
                            {/each}
                        </div>
                        <h2>Los tuyos</h2>
                        <div class="piezas looks">
                            <button type="button" class="nuevo" disabled={esMio} onclick={guardarLook}
                                ><Icono nombre="nuevo" lado={22} />{esMio ? "Guardado" : "Guardar este"}</button
                            >
                            {#each mios as look (escribirReceta(look))}
                                {#if datos.cuerpos[look.complexion]}
                                    <div class="mio">
                                        <button
                                            type="button"
                                            aria-label="Ponerme este look"
                                            onclick={() => cambiar(look)}
                                            ><Miniatura {datos} receta={look} recorte={ENTERO} sombra /></button
                                        >
                                        <button
                                            type="button"
                                            class="quitar"
                                            aria-label="Quitar este look"
                                            onclick={() => quitarLook(look)}
                                            ><Icono nombre="cerrar" lado={13} grosor={2.6} /></button
                                        >
                                    </div>
                                {/if}
                            {/each}
                        </div>
                    {:else if grupo.id === "cuerpo"}
                        <h2>Complexión</h2>
                        <div class="piezas looks">
                            {#each COMPLEXIONES as nombre, c (nombre)}
                                {@const r = { ...receta, complexion: c as 0 | 1 | 2 }}
                                {#if datos.cuerpos[c]}
                                    <button
                                        type="button"
                                        aria-pressed={receta.complexion === c}
                                        onclick={() => cambiar(r)}
                                        ><Miniatura {datos} receta={r} recorte={ENTERO} sombra /><small>{nombre}</small
                                        ></button
                                    >
                                {/if}
                            {/each}
                        </div>
                        {@render colores("Piel", ranuras.get("cuerpo")?.a ?? [], receta.piel, (i) =>
                            cambiar({ ...receta, piel: i }),
                        )}
                        <h2>Tatuajes</h2>
                        <div class="piezas looks">
                            {#each ranuras.get("cuerpo")?.piezas ?? [] as nombre, i (nombre)}
                                {@const r = { ...receta, tatuajes: i }}
                                <button type="button" aria-pressed={receta.tatuajes === i} onclick={() => cambiar(r)}
                                    ><Miniatura
                                        {datos}
                                        receta={con("arriba", { pieza: 7 }, con("chaqueta", { pieza: 0 }, r))}
                                        recorte={ENTERO}
                                        sombra
                                    /><small>{nombre}</small></button
                                >
                            {/each}
                        </div>
                    {:else if apartado && deAhora}
                        {#if apartado.ranura === "arriba"}
                            <label class="opcion"
                                ><input
                                    type="checkbox"
                                    checked={receta.remetida}
                                    onchange={(e) => cambiar({ ...receta, remetida: e.currentTarget.checked })}
                                />Por dentro del pantalón</label
                            >
                        {/if}
                        <div class="piezas">
                            {#each deAhora.piezas as nombre, i (`${apartado.ranura}-${i}`)}
                                <button
                                    type="button"
                                    aria-label={nombre}
                                    title={nombre}
                                    aria-pressed={receta.puestas[apartado.ranura][0] === i}
                                    onclick={() => apartado && cambiar(con(apartado.ranura, { pieza: i }))}
                                >
                                    {#if nombre === "Nada" || nombre === "Ninguna"}
                                        <em>{nombre}</em>
                                    {:else}
                                        <Miniatura
                                            {datos}
                                            receta={muestra(apartado, i)}
                                            recorte={apartado.recorte}
                                            postura={posturaDe(apartado.ranura, i)}
                                        />
                                    {/if}
                                </button>
                            {/each}
                        </div>
                    {/if}
                </div>

                {#if apartado && deAhora && usa > 0}
                    {@const ranura = apartado.ranura}
                    <footer>
                        {#if usa & 1}
                            {@render colores("Color", deAhora.a, receta.puestas[ranura][1], (i) =>
                                cambiar(con(ranura, { a: i })),
                            )}
                        {/if}
                        {#if usa & 2}
                            {@render colores("Detalle", deAhora.b, receta.puestas[ranura][2], (i) =>
                                cambiar(con(ranura, { b: i })),
                            )}
                        {/if}
                    </footer>
                {/if}
            </section>
        {/if}
    </main>
</div>

<style>
    .fondo {
        position: fixed;
        inset: 0;
        z-index: 900;
        display: grid;
        place-items: center;
        padding: 24px;
        background: #120e20;
        color: var(--hsi-tinta);
        font-family: var(--hsi-letra);
        pointer-events: auto;
    }
    main {
        width: min(1080px, 100%);
        height: min(720px, 100%);
        display: grid;
        grid-template-columns: minmax(300px, 400px) 1fr;
        border-radius: 28px;
        overflow: hidden;
        background: var(--hsi-marfil);
        box-shadow: var(--hsi-sombra);
    }
    .escena {
        display: flex;
        flex-direction: column;
        min-height: 0;
        background: #1f1833;
    }
    .mandos {
        flex: none;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 12px 14px 16px;
    }
    .mandos i {
        flex: 1;
    }
    button {
        appearance: none;
        border: 0;
        cursor: pointer;
        font: inherit;
        color: inherit;
        background: none;
        -webkit-tap-highlight-color: transparent;
    }
    button:disabled {
        cursor: default;
    }
    .mandos button {
        height: 44px;
        min-width: 44px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        border-radius: 14px;
        color: #f7f4e8;
        background: rgba(247, 244, 232, 0.12);
        font-weight: 500;
        font-size: 15px;
    }
    .mandos button:hover:not(:disabled) {
        background: rgba(247, 244, 232, 0.2);
    }
    .mandos button[aria-pressed="true"] {
        background: var(--hsi-marfil);
        color: var(--hsi-tinta);
    }
    .mandos button:disabled {
        opacity: 0.35;
    }
    .mandos .azar {
        padding: 0 14px 0 11px;
        white-space: nowrap;
    }

    .armario {
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
    }
    header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 18px 20px 6px 24px;
    }
    h1 {
        margin: 0;
        font-size: 26px;
        font-weight: 600;
        letter-spacing: -0.015em;
    }
    header > div {
        display: flex;
        gap: 4px;
    }
    .salir {
        height: 44px;
        padding: 0 14px;
        border-radius: 14px;
        font-size: 16px;
        color: var(--hsi-gris);
    }
    .salir:hover {
        background: rgba(26, 26, 26, 0.06);
    }
    .principal {
        height: 44px;
        padding: 0 24px;
        border-radius: 14px;
        background: var(--hsi-granate);
        color: #fff;
        font-weight: 600;
        font-size: 16px;
    }
    .principal:hover:not(:disabled) {
        background: #850d0d;
    }
    .principal:disabled {
        opacity: 0.6;
    }
    .error {
        margin: 4px 24px;
        color: #b3261e;
        font-size: 14px;
    }
    nav {
        flex: none;
        display: flex;
        gap: 4px;
        padding: 6px 12px 8px;
        overflow-x: auto;
        scrollbar-width: none;
    }
    nav::-webkit-scrollbar {
        display: none;
    }
    nav button {
        flex: none;
        height: 40px;
        padding: 0 13px;
        border-radius: 12px;
        font-size: 15.5px;
        font-weight: 500;
        color: var(--hsi-gris);
    }
    nav button:hover {
        background: rgba(26, 26, 26, 0.06);
    }
    nav button[aria-pressed="true"] {
        background: var(--hsi-tinta);
        color: var(--hsi-marfil);
    }
    .segundo {
        padding-top: 0;
    }
    .segundo button {
        height: 36px;
        font-size: 14.5px;
        padding: 0 11px;
    }
    .segundo button[aria-pressed="true"] {
        background: rgba(109, 8, 8, 0.1);
        color: var(--hsi-granate);
    }
    .lista {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 4px 20px 20px;
        scrollbar-width: thin;
    }
    h2 {
        margin: 16px 4px 8px;
        font-size: 15px;
        font-weight: 600;
        letter-spacing: 0;
    }
    h2:first-child {
        margin-top: 4px;
    }
    .piezas {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
        gap: 8px;
    }
    .looks {
        grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
    }
    .piezas button {
        position: relative;
        width: 100%;
        min-height: 92px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border-radius: 16px;
        background: #e9e3d3;
        overflow: hidden;
        box-shadow: inset 0 0 0 0 var(--hsi-naranja);
        transition: box-shadow 0.12s;
    }
    .piezas button:hover:not(:disabled) {
        background: #e1dac7;
    }
    .piezas button[aria-pressed="true"] {
        box-shadow: inset 0 0 0 3px var(--hsi-naranja);
        background: #f3ecda;
    }
    .piezas small {
        padding: 0 4px 9px;
        font-size: 12.5px;
        line-height: 1.15;
        color: var(--hsi-gris);
    }
    .piezas em {
        font-style: normal;
        font-size: 14.5px;
        color: var(--hsi-gris);
    }
    .piezas .nuevo {
        gap: 6px;
        font-size: 13px;
        color: var(--hsi-granate);
        background: rgba(109, 8, 8, 0.08);
    }
    .piezas .nuevo:disabled {
        color: var(--hsi-gris);
    }
    .mio {
        position: relative;
    }
    .mio .quitar {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 28px;
        height: 28px;
        min-height: 0;
        border-radius: 10px;
        background: rgba(247, 244, 232, 0.9);
    }
    .opcion {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        min-height: 40px;
        padding: 0 4px;
        margin-bottom: 4px;
        font-size: 14.5px;
        cursor: pointer;
    }
    .opcion input {
        width: 20px;
        height: 20px;
        margin: 0;
        accent-color: var(--hsi-granate);
    }
    footer {
        flex: none;
        padding: 10px 0 14px;
        border-top: 1px solid rgba(26, 26, 26, 0.1);
    }
    .colores {
        display: flex;
        align-items: baseline;
        gap: 10px;
        padding-left: 24px;
    }
    .lista .colores {
        padding: 14px 4px 0;
        flex-wrap: wrap;
    }
    .colores > span {
        flex: none;
        width: 52px;
        font-size: 14px;
        font-weight: 500;
        color: var(--hsi-gris);
    }
    .colores > div {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 5px 20px 5px 4px;
    }
    .lista .colores > div {
        padding-right: 0;
    }
    .colores button {
        flex: none;
        width: 27px;
        height: 27px;
        border-radius: 9px;
        background: var(--c);
        box-shadow: inset 0 0 0 1.5px rgba(26, 20, 40, 0.16);
    }
    .colores button[aria-pressed="true"] {
        box-shadow:
            0 0 0 2px var(--hsi-marfil),
            0 0 0 4px var(--hsi-naranja);
    }
    .aviso {
        grid-column: 1 / -1;
        display: grid;
        place-content: center;
        justify-items: center;
        gap: 14px;
        font-size: 17px;
    }
    .aviso p {
        margin: 0;
    }

    /* En un móvil de pie: el muñeco arriba y el armario debajo, a toda la pantalla */
    @media (max-width: 760px) {
        .fondo {
            padding: 0;
        }
        main {
            height: 100%;
            border-radius: 0;
            grid-template-columns: 1fr;
            grid-template-rows: minmax(190px, 36%) 1fr;
        }
        .escena {
            position: relative;
            padding-top: env(safe-area-inset-top, 0px);
        }
        .mandos {
            padding: 8px 12px 26px;
        }
        .armario {
            margin-top: -18px;
            border-radius: 24px 24px 0 0;
            background: var(--hsi-marfil);
            overflow: hidden;
            z-index: 1;
        }
        header {
            padding: 12px 14px 4px 20px;
        }
        h1 {
            font-size: 22px;
        }
        nav {
            padding: 4px 14px 6px;
        }
        .lista {
            padding: 4px 14px 14px;
        }
        .piezas {
            grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
        }
        .colores {
            padding-left: 18px;
            align-items: center;
        }
        footer .colores > div {
            flex-wrap: nowrap;
            gap: 8px;
            overflow-x: auto;
            scrollbar-width: none;
        }
        .colores button {
            width: 36px;
            height: 36px;
            border-radius: 12px;
        }
        footer {
            padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px));
        }
    }
    /* Un móvil tumbado */
    @media (max-height: 520px) and (min-width: 561px) {
        .fondo {
            padding: 0;
        }
        main {
            height: 100%;
            border-radius: 0;
            grid-template-columns: 38% 1fr;
            grid-template-rows: 1fr;
        }
        .armario {
            margin-top: 0;
            border-radius: 0;
        }
        header {
            padding-top: 8px;
        }
    }
</style>
