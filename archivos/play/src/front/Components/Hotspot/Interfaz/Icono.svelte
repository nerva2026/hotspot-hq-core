<script lang="ts">
    import { ICONOS, type NombreDeIcono } from "./iconos";

    interface Props {
        nombre: NombreDeIcono;
        lado?: number;
        grosor?: number;
    }

    let { nombre, lado = 24, grosor = 1.9 }: Props = $props();
</script>

<svg
    class="hs-icono"
    width={lado}
    height={lado}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width={grosor}
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"><path d={ICONOS[nombre]} /></svg
>
