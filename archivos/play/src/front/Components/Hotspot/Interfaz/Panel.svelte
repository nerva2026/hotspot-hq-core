<script lang="ts">
    /*
     * HOT SPOT S.L. · la hoja en la que se abre todo lo de la barra: en un móvil sube desde abajo (se cierra también
     * arrastrándola); en un ordenador, a la derecha. Escape o pulsar fuera la cierran, y el foco vuelve a donde estaba.
     */
    import { onDestroy, onMount, type Snippet } from "svelte";
    import Icono from "./Icono.svelte";

    interface Props {
        titulo: string;
        onclose: () => void;
        children: Snippet;
    }

    let { titulo, onclose, children }: Props = $props();

    let hoja: HTMLElement | undefined = $state();
    let tiron = $state(0);
    let origen: number | null = $state(null);
    const antes = document.activeElement;

    // Con una página abierta al lado, en un móvil casi no queda mapa: la hoja sale entonces por encima de todo
    const hueco = document.getElementById("main-layout");
    const sinSitio = !hueco || hueco.clientHeight < 340 || hueco.clientWidth < 300;
    function alCuerpo(capa: HTMLElement) {
        if (!sinSitio) return;
        document.body.appendChild(capa);
        return () => capa.remove();
    }

    onMount(() => hoja?.focus({ preventScroll: true }));
    onDestroy(() => {
        if (antes instanceof HTMLElement && antes.isConnected) antes.focus({ preventScroll: true });
    });

    function teclas(evento: KeyboardEvent) {
        if (evento.key === "Escape") {
            evento.stopPropagation();
            onclose();
        }
    }

    // Arrastrar la cabecera hacia abajo (solo con el dedo)
    function empieza(evento: PointerEvent) {
        if (evento.pointerType === "mouse" || (evento.target instanceof Element && evento.target.closest("button")))
            return;
        origen = evento.clientY;
        (evento.currentTarget as HTMLElement).setPointerCapture(evento.pointerId);
    }
    function arrastra(evento: PointerEvent) {
        if (origen !== null) tiron = Math.max(0, evento.clientY - origen);
    }
    function suelta() {
        if (origen === null) return;
        origen = null;
        if (tiron > 90) onclose();
        tiron = 0;
    }
</script>

<svelte:window onkeydowncapture={teclas} />

<div class="hs-capa" class:suelta={sinSitio} {@attach alCuerpo}>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="hs-fuera" onclick={onclose}></div>
    <div
        class="hs-hoja"
        role="dialog"
        aria-label={titulo}
        tabindex="-1"
        bind:this={hoja}
        style:transform={tiron ? `translateY(${tiron}px)` : undefined}
        style:transition={origen === null ? undefined : "none"}
    >
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <header onpointerdown={empieza} onpointermove={arrastra} onpointerup={suelta} onpointercancel={suelta}>
            <h2>{titulo}</h2>
            <button type="button" class="hs-x" aria-label="Cerrar" onclick={onclose}
                ><Icono nombre="cerrar" lado={22} grosor={2.2} /></button
            >
        </header>
        <div class="hs-cuerpo">{@render children()}</div>
    </div>
</div>

<style>
    .hs-capa {
        position: absolute;
        inset: 0;
        pointer-events: none !important;
    }
    .hs-capa.suelta {
        position: fixed;
        z-index: 2000;
    }
    .suelta .hs-fuera {
        background: rgba(26, 20, 40, 0.45);
    }
    .suelta .hs-hoja {
        left: 12px;
        right: 12px;
        width: auto;
        max-width: 460px;
        margin: 0 auto;
        bottom: calc(12px + env(safe-area-inset-bottom, 0px));
        max-height: calc(100% - 40px - env(safe-area-inset-top, 0px));
    }
    .hs-fuera {
        position: absolute;
        inset: 0;
        pointer-events: auto;
    }
    .hs-hoja {
        position: absolute;
        right: 20px;
        bottom: calc(var(--hsi-barra) + 10px);
        width: 400px;
        max-width: calc(100% - 24px);
        max-height: calc(100% - var(--hsi-barra) - 30px);
        display: flex;
        flex-direction: column;
        border-radius: 26px;
        background: var(--hsi-marfil);
        color: var(--hsi-tinta);
        box-shadow: var(--hsi-sombra);
        pointer-events: auto;
        outline: 0;
        overflow: hidden;
        transition: transform 0.3s cubic-bezier(0.2, 0.9, 0.3, 1);
        animation: hs-entra 0.28s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .hs-hoja:focus-visible {
        outline: 0 !important;
    }
    header {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 14px 12px 8px 22px;
        touch-action: none;
        flex: none;
    }
    h2 {
        flex: 1;
        margin: 0;
        font-size: 24px;
        font-weight: 600;
        letter-spacing: -0.01em;
        line-height: 1.1;
    }
    .hs-x {
        width: 44px;
        height: 44px;
        border-radius: 14px;
        display: grid;
        place-items: center;
    }
    .hs-x:hover {
        background: rgba(26, 26, 26, 0.07);
    }
    .hs-cuerpo {
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 4px 14px 16px;
        display: grid;
        gap: 14px;
        grid-auto-rows: max-content;
        align-content: start;
    }
    @keyframes hs-entra {
        from {
            opacity: 0;
            transform: translateY(24px);
        }
    }
    @container main-layout (max-width: 799px) {
        .hs-hoja {
            left: 12px;
            right: 12px;
            width: auto;
            max-width: none;
            /* encima de la barra: el micro y salir de la conversación siguen a mano */
            bottom: calc(var(--hsi-barra) + 10px);
            max-height: calc(100% - var(--hsi-barra) - 34px - env(safe-area-inset-top, 0px));
        }
        header::before {
            content: "";
            position: absolute;
            left: calc(50% - 20px);
            top: 7px;
            width: 40px;
            height: 4px;
            border-radius: 2px;
            background: rgba(26, 26, 26, 0.2);
        }
    }
    @container main-layout (max-height: 520px) and (min-width: 560px) {
        .hs-hoja {
            left: auto;
            right: calc(10px + env(safe-area-inset-right, 0px));
            width: 380px;
            bottom: 10px;
            max-height: calc(100% - 20px);
        }
    }
</style>
