<script lang="ts">
    /* HOT SPOT S.L. · un muñeco pequeño, quieto: el trozo que toca, ampliado a puntos enteros. */
    import type { DatosDeMunecos, PosturaDeMuneco, Receta } from "../../../../common/Hotspot/munecos";
    import { ALTO_MUNECO, ANCHO_MUNECO, nuevoLienzo, pintarPostura } from "../../../../common/Hotspot/munecos";
    import type { Recorte } from "./piezas";

    interface Props {
        datos: DatosDeMunecos;
        receta: Receta;
        recorte: Recorte;
        postura?: PosturaDeMuneco;
        sombra?: boolean;
    }
    let { datos, receta, recorte, postura = "quieto-d", sombra = false }: Props = $props();

    let lienzo: HTMLCanvasElement | undefined = $state();
    const ancho = $derived(recorte[2]);
    const alto = $derived(recorte[4] ?? recorte[2]);

    $effect(() => {
        const pincel = lienzo?.getContext("2d");
        if (!pincel) return;
        const dibujo = nuevoLienzo(ANCHO_MUNECO, ALTO_MUNECO);
        pintarPostura(datos, receta, postura, dibujo, 0, 0, { sombra });
        const suelto = new ImageData(new Uint8ClampedArray(dibujo.puntos), ANCHO_MUNECO, ALTO_MUNECO);
        pincel.clearRect(0, 0, ancho, alto);
        pincel.putImageData(suelto, -recorte[0], -recorte[1]);
    });
</script>

<canvas bind:this={lienzo} width={ancho} height={alto} style:width="{ancho * recorte[3]}px" aria-hidden="true"></canvas>

<style>
    canvas {
        display: block;
        max-width: 100%;
        image-rendering: pixelated;
        pointer-events: none;
    }
</style>
