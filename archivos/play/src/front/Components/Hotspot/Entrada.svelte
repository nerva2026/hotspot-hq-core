<script lang="ts">
    // HOT SPOT S.L.: el fondo de las pantallas de entrada (la calle, oscurecida), con las letras y la barra de carga si hacen
    // falta. El estilo está en index.html, porque la primera pantalla sale antes de que cargue nada de esto.
    import Letras from "./Letras.svelte";

    interface Props {
        letras?: boolean;
        /** De 0 a 1: la barra, con Bombo andando por encima. Sin él, no hay barra. */
        progreso?: number;
    }
    let { letras = false, progreso }: Props = $props();
</script>

<div class="hs-entrada">
    {#if letras}<Letras />{/if}
    {#if progreso !== undefined}
        <div class="hs-entrada-barra"><i style:width="{Math.min(1, progreso) * 100}%"><b></b></i></div>
    {/if}
</div>
