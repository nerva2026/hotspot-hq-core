<script lang="ts">
    /*
     * HOT SPOT S.L. · los avisos del mapa. Lo que se puede hacer sale como un botón naranja con la acción («Abrir la nevera»)
     * y, donde hay teclado, su tecla; lo que contesta un objeto, como un mensaje que se quita al tocarlo.
     */
    import { onDestroy, onMount } from "svelte";
    import type { UserInputManager } from "../../../Phaser/UserInput/UserInputManager";
    import Icono from "./Icono.svelte";
    import { leerAviso, soltarElFoco } from "./interfaz";

    interface Props {
        texto: string;
        onpulsar: () => void;
        userInputManager: UserInputManager;
        /** Un aviso que abre una página siempre es un botón, diga lo que diga su texto. */
        siempreBoton?: boolean;
    }

    let { texto, onpulsar, userInputManager, siempreBoton = false }: Props = $props();

    const aviso = $derived(leerAviso(texto));
    const teclado = window.matchMedia("(hover: hover)").matches;
    const hablar = $derived(/^hablar/i.test(aviso.texto));

    function pulsar(evento: MouseEvent) {
        soltarElFoco(evento);
        onpulsar();
    }

    /** Con el foco en el aviso, ESPACIO ya lo pulsa: que no le llegue también al juego. */
    function tecla(evento: KeyboardEvent) {
        if (evento.key === " " || evento.key === "Enter") evento.stopPropagation();
    }

    onMount(() => userInputManager.addSpaceEventListener(onpulsar));
    onDestroy(() => userInputManager.removeSpaceEventListener(onpulsar));
</script>

{#if aviso.accion || siempreBoton}
    <button type="button" class="hs-aviso hs-accion" onclick={pulsar} onkeydown={tecla} data-testid="hs-accion">
        <Icono nombre={hablar ? "chat" : siempreBoton ? "abrir" : "mano"} lado={22} grosor={2.2} /><span
            >{aviso.texto}</span
        >{#if teclado}<kbd>Espacio</kbd>{/if}
    </button>
{:else}
    <button type="button" class="hs-aviso hs-mensaje" onclick={pulsar} onkeydown={tecla} aria-live="polite"
        >{aviso.texto}</button
    >
{/if}

<style>
    .hs-aviso {
        pointer-events: auto;
        color: var(--hsi-tinta);
        box-shadow: var(--hsi-sombra);
        text-align: left;
        line-height: 1.25;
        animation: hs-aviso-entra 0.2s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .hs-accion {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 54px;
        padding: 8px 18px 8px 15px;
        border-radius: 18px;
        background: var(--hsi-naranja);
        font-size: 17px;
        font-weight: 600;
    }
    .hs-accion:hover {
        background: #ff6d1f;
    }
    .hs-mensaje {
        max-width: 460px;
        padding: 13px 18px;
        border-radius: 18px;
        background: var(--hsi-marfil);
        font-size: 16px;
        font-weight: 500;
    }
    kbd {
        margin-left: 2px;
        padding: 4px 9px;
        border-radius: 8px;
        background: rgba(26, 26, 26, 0.14);
        font: 600 13px var(--hsi-letra);
    }
    /* Con una página abierta queda poco mapa: sin la tecla, el botón cabe en una línea y no pisa la mano. */
    @container main-layout (max-width: 340px) {
        kbd {
            display: none;
        }
        .hs-accion {
            gap: 8px;
            font-size: 15px;
        }
    }
    @keyframes hs-aviso-entra {
        from {
            opacity: 0;
            transform: translateY(12px);
        }
    }
</style>
