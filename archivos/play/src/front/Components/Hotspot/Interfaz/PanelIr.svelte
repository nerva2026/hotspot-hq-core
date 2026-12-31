<script lang="ts">
    /*
     * HOT SPOT S.L. · «Ir a»: el plano de la oficina. Se toca una sala o a una persona y el muñeco va andando solo.
     * El plano y sus sitios los pone el mapa (propiedad «plano»); sin ella salen la gente y los otros mapas.
     */
    import { onMount } from "svelte";
    import { AvailabilityStatus } from "@workadventure/messages";
    import { gameManager } from "../../../Phaser/Game/GameManager";
    import { availabilityStatusStore } from "../../../Stores/MediaStore";
    import { playersStore } from "../../../Stores/PlayersStore";
    import { userIsConnected } from "../../../Stores/MenuStore";
    import { ENABLE_OPENID } from "../../../Enum/EnvironmentVariable";
    import { chatVisibilityStore } from "../../../Stores/ChatStore";
    import { navChat } from "../../../Chat/Stores/ChatStore";
    import { Room } from "../../../Connection/Room";
    import { getColorHexOfStatus, getStatusLabel } from "../../../Utils/AvailabilityStatus";
    import Woka from "../../Woka/WokaFromUserId.svelte";
    import Icono from "./Icono.svelte";
    import Panel from "./Panel.svelte";
    import {
        cerrarPanel,
        escena,
        irACasilla,
        irAndando,
        irConPersona,
        planoDelMapa,
        salaDe,
        type Sitio,
    } from "./interfaz";

    interface Props {
        /** Solo la gente («Quién está», desde la pieza de arriba a la derecha). */
        soloGente?: boolean;
    }

    let { soloGente = false }: Props = $props();

    const CASILLA = 32;
    const plano = planoDelMapa();
    const gente = $derived([...$playersStore.values()].sort((a, b) => a.name.localeCompare(b.name, "es")));

    // Los otros mapas de la casa. La oficina y la terraza son del crew: quien no ha entrado con cuenta solo tiene la calle.
    const MAPAS = [
        { nombre: "La oficina", ruta: "oficina", crew: true },
        { nombre: "La terraza", ruta: "terraza", crew: true },
        { nombre: "La calle", ruta: "calle", crew: false },
    ];
    const aqui = window.location.pathname;
    const esEste = (ruta: string) => aqui.includes(ruta) || (ruta === "oficina" && aqui.includes("hq"));
    const mapas = MAPAS.filter((m) => !esEste(m.ruta) && (!m.crew || $userIsConnected || !ENABLE_OPENID));

    interface Punto {
        id: number;
        x: number;
        y: number;
        yo: boolean;
        nombre: string;
    }
    let puntos: Punto[] = $state([]);
    let salas: Map<number, string | null> = $state(new Map());

    function mirar() {
        const juego = escena();
        if (!juego?.CurrentPlayer) return;
        const otros = [...juego.MapPlayersByKey.entries()].map(([id, p]) => ({
            id,
            x: p.x,
            y: p.y,
            yo: false,
            nombre: p.playerName,
        }));
        puntos = [...otros, { id: -1, x: juego.CurrentPlayer.x, y: juego.CurrentPlayer.y, yo: true, nombre: "Tú" }];
        salas = new Map(puntos.map((p) => [p.id, salaDe(plano, p.x, p.y)]));
    }
    onMount(() => {
        mirar();
        const reloj = setInterval(mirar, 400);
        return () => clearInterval(reloj);
    });

    const izquierda = (x: number) => (plano ? ((x / CASILLA - plano.x0) / (plano.x1 - plano.x0)) * 100 : 0);
    const arriba = (y: number) => (plano ? ((y / CASILLA - plano.y0) / (plano.y1 - plano.y0)) * 100 : 0);

    function tocarPlano(evento: MouseEvent) {
        if (!plano) return;
        const caja = (evento.currentTarget as HTMLElement).getBoundingClientRect();
        const x = (plano.x0 + ((evento.clientX - caja.left) / caja.width) * (plano.x1 - plano.x0)) * CASILLA;
        const y = (plano.y0 + ((evento.clientY - caja.top) / caja.height) * (plano.y1 - plano.y0)) * CASILLA;
        const sala = plano.sitios.find((s) => s.nombre === salaDe(plano, x, y));
        void irAndando(x, y, sala?.nombre ?? "ese sitio");
    }
    const ir = (s: Sitio) => void irACasilla(s.x, s.y, s.nombre);

    function irAlMapa(ruta: string) {
        cerrarPanel();
        const juego = gameManager.getCurrentGameScene();
        juego
            .onMapExit(Room.getRoomPathFromExitUrl(`/${ruta}`, window.location.toString()))
            .catch((e) => console.error(e));
    }
    function escribir() {
        cerrarPanel();
        navChat.switchToUserList();
        chatVisibilityStore.set(true);
    }
</script>

<Panel titulo={soloGente ? "Quién está" : "Ir a"} onclose={cerrarPanel}>
    {#if plano && !soloGente}
        <!-- El plano es para el dedo y el ratón; con el teclado, los botones de las salas, justo debajo -->
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div
            class="plano"
            onclick={tocarPlano}
            style:aspect-ratio="{plano.x1 - plano.x0} / {plano.y1 - plano.y0}"
            data-testid="hs-plano"
        >
            <img src={plano.imagen} alt="" draggable="false" />
            {#each puntos as p (p.id)}
                <span
                    class="punto"
                    class:yo={p.yo}
                    style:left="{izquierda(p.x)}%"
                    style:top="{arriba(p.y)}%"
                    title={p.nombre}
                ></span>
            {/each}
        </div>
        <div class="salas">
            {#each plano.sitios as s (s.nombre)}
                <button type="button" onclick={() => ir(s)}>{s.nombre}</button>
            {/each}
        </div>
    {/if}

    <div class="lista">
        {#if soloGente}
            <div class="fila">
                <span class="cara"><Woka userId={-1} placeholderSrc="" customWidth="72px" /></span>
                <span class="quien"
                    >Tú<small
                        ><i style:background={getColorHexOfStatus($availabilityStatusStore)}></i>{getStatusLabel(
                            $availabilityStatusStore,
                        )}</small
                    ></span
                >
            </div>
        {/if}
        {#each gente as g (g.userId)}
            <div class="fila">
                <span class="cara"><Woka userId={g.userId} placeholderSrc="" customWidth="72px" /></span>
                <span class="quien"
                    >{g.name}<small
                        ><i style:background={getColorHexOfStatus(g.availabilityStatus)}></i>{g.availabilityStatus ===
                            AvailabilityStatus.ONLINE || !g.availabilityStatus
                            ? (salas.get(g.userId) ?? "Por aquí")
                            : getStatusLabel(g.availabilityStatus)}</small
                    ></span
                >
                <button
                    type="button"
                    class="ir"
                    onclick={() => irConPersona(g.userId, g.name)}
                    aria-label="Ir con {g.name}">Ir</button
                >
            </div>
        {/each}
        {#if !soloGente}
            {#each plano?.personajes ?? [] as p (p.nombre)}
                <div class="fila">
                    <span class="cara"
                        >{#if p.foto}<img src={p.foto} alt="" />{/if}</span
                    >
                    <span class="quien">{p.nombre}<small>{p.que ?? ""}</small></span>
                    <button type="button" class="ir" onclick={() => ir(p)} aria-label="Ir con {p.nombre}">Ir</button>
                </div>
            {/each}
        {/if}
        {#if soloGente && gente.length === 0}
            <p class="nadie">Ahora mismo no hay nadie más.</p>
        {/if}
    </div>

    {#if soloGente && gente.length > 0}
        <button type="button" class="hs-boton" onclick={escribir}
            ><Icono nombre="chat" lado={21} />Escribir a alguien</button
        >
    {/if}
    {#if !soloGente}
        <div class="mapas">
            {#each mapas as m (m.ruta)}
                <button type="button" class="hs-boton" onclick={() => irAlMapa(m.ruta)}
                    ><Icono nombre="puerta" lado={21} />{m.nombre}</button
                >
            {/each}
        </div>
    {/if}
</Panel>

<style>
    .plano {
        position: relative;
        overflow: hidden;
        border-radius: 16px;
        cursor: pointer;
        background: #4d463f;
        touch-action: manipulation;
    }
    .plano img {
        display: block;
        width: 100%;
        height: 100%;
        image-rendering: pixelated;
        user-select: none;
    }
    .punto {
        position: absolute;
        width: 14px;
        height: 14px;
        margin: -7px;
        border-radius: 50%;
        background: var(--hsi-marfil);
        border: 3px solid var(--hsi-tinta);
        transition:
            left 0.4s linear,
            top 0.4s linear;
    }
    .punto.yo {
        background: var(--hsi-naranja);
        width: 18px;
        height: 18px;
        margin: -9px;
        z-index: 1;
    }
    .salas {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }
    .salas button {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 13px;
        background: #fff;
        font-size: 15px;
    }
    .salas button:hover {
        background: #ece7d6;
    }
    .lista {
        background: #fff;
        border-radius: 18px;
        overflow: hidden;
    }
    .fila {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 62px;
        padding: 8px 10px 8px 12px;
    }
    .fila + .fila {
        border-top: 1px solid rgba(26, 26, 26, 0.09);
    }
    .cara {
        width: 44px;
        height: 44px;
        flex: none;
        border-radius: 13px;
        background: #ece7d6;
        display: grid;
        place-items: center;
        overflow: hidden;
    }
    .cara img {
        max-width: 38px;
        max-height: 42px;
        image-rendering: pixelated;
    }
    .quien {
        flex: 1;
        min-width: 0;
        font-size: 17px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }
    .quien small {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 14px;
        font-weight: 400;
        color: var(--hsi-gris);
    }
    .quien i {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex: none;
    }
    .ir {
        min-width: 56px;
        height: 44px;
        border-radius: 13px;
        background: var(--hsi-granate);
        color: #fff;
        font-weight: 600;
    }
    .nadie {
        margin: 0;
        padding: 18px;
        color: var(--hsi-gris);
    }
    .mapas {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
        gap: 8px;
    }
</style>
