<script lang="ts">
    /* HOT SPOT S.L. · el muñeco en grande, vivo: parpadea, anda o baila sobre la pista de luces. */
    import { onDestroy, onMount } from "svelte";
    import type { DatosDeMunecos, Receta } from "../../../../common/Hotspot/munecos";
    import {
        ALTO_MUNECO,
        ANCHO_MUNECO,
        COLUMNAS,
        escribirReceta,
        fotogramaDe,
        fotogramaDelParpadeo,
        pintarHoja,
    } from "../../../../common/Hotspot/munecos";

    interface Props {
        datos: DatosDeMunecos;
        receta: Receta;
        hace: "quieto" | "anda" | "baila";
        lado: "d" | "r" | "u" | "l";
    }
    let { datos, receta, hace, lado }: Props = $props();

    // el dibujo ocupa todo el hueco: se amplía a puntos enteros y lo que sobra es más pista y más pared
    const LIBRE = { ancho: 60, alto: 84 }; // lo que necesita el muñeco, con su aire, en puntos
    const LUCES = ["#ff5c88", "#4cb4ff", "#ffd23c", "#a078ff", "#ff8636"];
    const BAILE = [
        ["baila1-d", false],
        ["baila0-d", false],
        ["baila1-d", false],
        ["baila0-d", true],
        ["baila1-d", false],
        ["baila2-d", false],
        ["baila3-d", false],
        ["baila2-d", false],
    ] as const;

    let caja: HTMLElement | undefined = $state();
    let lienzo: HTMLCanvasElement | undefined = $state();
    let aumento = $state(3);
    let ancho = $state(96);
    let alto = $state(88);
    let reloj = 0;
    let hoja: HTMLCanvasElement | undefined;
    const calma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    $effect(() => {
        const { ancho: w, alto: h, puntos } = pintarHoja(datos, receta);
        const nueva = document.createElement("canvas");
        nueva.width = w;
        nueva.height = h;
        nueva.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(puntos), w, h), 0, 0);
        hoja = nueva;
    });

    function dibujar() {
        reloj = requestAnimationFrame(dibujar);
        const pincel = lienzo?.getContext("2d");
        if (!pincel || !hoja) return;
        const ahora = performance.now();
        pincel.imageSmoothingEnabled = false;
        pincel.fillStyle = "#1f1833";
        pincel.fillRect(0, 0, ancho, alto);
        // la pista: encendida del todo solo cuando baila. El muñeco pisa siempre en la segunda fila
        const pulso = calma ? 0 : Math.floor(ahora / 500);
        const x0 = Math.round((ancho - ANCHO_MUNECO) / 2);
        const y0 = Math.round((alto - ALTO_MUNECO) / 2 + 4);
        const techo = y0 + 34;
        const baila = hace === "baila";
        for (let j = 0; techo + j * 16 < alto; j++) {
            for (let i = -Math.ceil(ancho / 32) - 1; i <= ancho / 32; i++) {
                const encendida = (((i + j + (baila ? pulso : 0)) % 2) + 2) % 2 === 0;
                const color = (i + 20) * 2 + j * 3 + (baila ? pulso : 0);
                pincel.globalAlpha = baila ? (encendida ? 1 : 0.2) : encendida ? 0.3 : 0.13;
                pincel.fillStyle = LUCES[color % LUCES.length];
                pincel.fillRect(Math.round(ancho / 2) + i * 16 + 1, techo + j * 16 + 1, 14, 14);
            }
        }
        pincel.globalAlpha = 1;
        let fotograma = 0;
        let alReves = false;
        if (hace === "baila") {
            const [postura, vuelta] = BAILE[calma ? 1 : Math.floor(ahora / 250) % BAILE.length];
            fotograma = fotogramaDe(postura);
            alReves = vuelta;
        } else {
            const mira = lado === "l" ? "r" : lado;
            alReves = lado === "l";
            if (hace === "anda" && !calma) {
                fotograma = fotogramaDe(`anda${Math.floor(ahora / 130) % 4}-${mira}` as "anda0-d");
            } else if (mira !== "u" && !calma && ahora % 3600 < 130) fotograma = fotogramaDelParpadeo(mira);
            else fotograma = fotogramaDe(`quieto-${mira}`);
        }
        pincel.save();
        if (alReves) {
            pincel.translate(x0 * 2 + ANCHO_MUNECO, 0);
            pincel.scale(-1, 1);
        }
        pincel.drawImage(
            hoja,
            (fotograma % COLUMNAS) * ANCHO_MUNECO,
            Math.floor(fotograma / COLUMNAS) * ALTO_MUNECO,
            ANCHO_MUNECO,
            ALTO_MUNECO,
            x0,
            y0,
            ANCHO_MUNECO,
            ALTO_MUNECO,
        );
        pincel.restore();
    }

    onMount(() => {
        const mide = new ResizeObserver(([{ contentRect }]) => {
            const { width, height } = contentRect;
            // (a puntos enteros de la pantalla, que en un móvil son dos o tres por cada uno de la página)
            const fino = Math.max(1, Math.round(window.devicePixelRatio || 1));
            aumento = Math.max(2, Math.floor(Math.min(width / LIBRE.ancho, height / LIBRE.alto) * fino) / fino);
            ancho = Math.max(1, Math.ceil(width / aumento));
            alto = Math.max(1, Math.ceil(height / aumento));
        });
        if (caja) mide.observe(caja);
        dibujar();
        return () => mide.disconnect();
    });
    onDestroy(() => cancelAnimationFrame(reloj));
</script>

<div class="caja" bind:this={caja} data-muneco={escribirReceta(receta)}>
    <canvas bind:this={lienzo} width={ancho} height={alto} style:width="{ancho * aumento}px" aria-hidden="true"
    ></canvas>
</div>

<style>
    .caja {
        flex: 1;
        min-height: 0;
        width: 100%;
        display: grid;
        place-items: center;
        overflow: hidden;
    }
    canvas {
        display: block;
        image-rendering: pixelated;
        flex: none;
    }
</style>
