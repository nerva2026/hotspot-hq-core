<script lang="ts">
    /*
     * HOT SPOT S.L. · la barra de la oficina (parche 16: va en lugar de la ActionBar de WorkAdventure).
     *
     * Abajo, la barra con nombres. Arriba, dónde estás (izquierda) y quién está (derecha). En un móvil, el abanico de
     * gestos cuelga de su propio botón, a la derecha. Las medidas van por el hueco que deja el mapa («@container
     * main-layout»), no por la pantalla: con un panel abierto al lado también se recoloca.
     */
    import { AvailabilityStatus } from "@workadventure/messages";
    import { onMount } from "svelte";
    import { gameManager } from "../../../Phaser/Game/GameManager";
    import {
        availabilityStatusStore,
        cameraListStore,
        microphoneListStore,
        requestedCameraState,
        requestedMicrophoneState,
        silentStore,
    } from "../../../Stores/MediaStore";
    import {
        inExternalServiceStore,
        myCameraStore,
        myMicrophoneStore,
        proximityMeetingStore,
    } from "../../../Stores/MyMediaStore";
    import { chatVisibilityStore } from "../../../Stores/ChatStore";
    import { chatNotificationStore } from "../../../Stores/ProximityNotificationStore";
    import { selectedRoomStore } from "../../../Chat/Stores/SelectRoomStore";
    import { navChat } from "../../../Chat/Stores/ChatStore";
    import {
        activeSubMenuStore,
        mediaSettingsOpenStore,
        menuVisiblilityStore,
        screenSharingActivatedStore,
        userIsConnected,
    } from "../../../Stores/MenuStore";
    import {
        isScreenSharingSupported,
        requestedScreenSharingState,
        screenSharingAvailableStore,
    } from "../../../Stores/ScreenSharingStore";
    import { isInRemoteConversation } from "../../../Stores/StreamableCollectionStore";
    import { highlightFullScreen } from "../../../Stores/ActionsCamStore";
    import {
        activePictureInPictureStore,
        askPictureInPictureActivatingStore,
        pictureInPictureSupportedStore,
        videoStreamElementsStore,
    } from "../../../Stores/PeerStore";
    import { localUserStore } from "../../../Connection/LocalUserStore";
    import { coWebsiteRatio, coWebsites } from "../../../Stores/CoWebsiteStore";
    import SayPopUp from "../../PopUp/SayPopUp.svelte";
    import { popupStore } from "../../../Stores/PopupStore";
    import { playersStore } from "../../../Stores/PlayersStore";
    import { displayEmote, emoteDataStore, isEmoteIndex } from "../../../Stores/EmoteStore";
    import { ENABLE_OPENID } from "../../../Enum/EnvironmentVariable";
    import { analyticsClient } from "../../../Administration/AnalyticsClient";
    import MediaSettingsList from "../../ActionBar/MediaSettingsList/MediaSettingsList.svelte";
    import Woka from "../../Woka/WokaFromUserId.svelte";
    import Icono from "./Icono.svelte";
    import PanelIr from "./PanelIr.svelte";
    import PanelMas from "./PanelMas.svelte";
    import type { NombreDeIcono } from "./iconos";
    import {
        alternarPagina,
        alternarPanel,
        botonesDelMapa,
        caminoA,
        cerrarPanel,
        escena,
        nombreDelMapa,
        panelAbierto,
        pararse,
        planoDelMapa,
        pulsarBotonDelMapa,
        salaDe,
        salirDeLaConversacion,
        soltarElFoco,
        teclaDelMapa,
        veAdministracion,
    } from "./interfaz";

    interface Props {
        /** Lo que tapan del mapa el chat, por la izquierda, y el editor, por la derecha (en píxeles). */
        izquierda?: number;
        derecha?: number;
    }

    let { izquierda = 0, derecha = 0 }: Props = $props();

    const juego = gameManager.getCurrentGameScene();
    const mapa = nombreDelMapa();
    const plano = planoDelMapa();
    let sala: string | null = $state(null);
    onMount(() => {
        const reloj = setInterval(() => {
            const yo = escena()?.CurrentPlayer;
            if (yo) sala = salaDe(plano, yo.x, yo.y);
        }, 500);
        return () => clearInterval(reloj);
    });

    // ---------- micro y cámara ----------
    const CALLADOS = [
        AvailabilityStatus.BUSY,
        AvailabilityStatus.AWAY,
        AvailabilityStatus.BACK_IN_A_MOMENT,
        AvailabilityStatus.SOUND_BLOCKED,
        AvailabilityStatus.DO_NOT_DISTURB,
    ];
    const callado = $derived(CALLADOS.includes($availabilityStatusStore) || $silentStore === true);
    const hayMicro = $derived($microphoneListStore === undefined || $microphoneListStore.length > 0);
    const hayCamara = $derived($cameraListStore === undefined || $cameraListStore.length > 0);
    const micro = $derived($requestedMicrophoneState && hayMicro && !callado);
    const camara = $derived($requestedCameraState && hayCamara && !callado);

    function alternarMicro() {
        analyticsClient.microphone();
        if ($silentStore) return;
        if ($requestedMicrophoneState) requestedMicrophoneState.disableMicrophone();
        else requestedMicrophoneState.enableMicrophone();
    }
    function alternarCamara() {
        analyticsClient.camera();
        if ($silentStore) return;
        if ($requestedCameraState) requestedCameraState.disableWebcam();
        else requestedCameraState.enableWebcam();
    }
    function alternarPantalla() {
        analyticsClient.screenSharing();
        if ($requestedScreenSharingState) requestedScreenSharingState.disableScreenSharing();
        else requestedScreenSharingState.enableScreenSharing();
    }

    /** La conversación en una ventanita aparte, para seguir hablando con otra pestaña delante. */
    function alternarFlotante() {
        analyticsClient.clickPictureInPicture(!$askPictureInPictureActivatingStore);
        if (!localUserStore.getAllowPictureInPicture()) localUserStore.setAllowPictureInPicture(true);
        askPictureInPictureActivatingStore.set(!$askPictureInPictureActivatingStore);
    }

    // ---------- chat ----------
    const chats = juego.proximityChatRoomManager;
    const sinLeerCerca = chats.unreadMessagesCount;
    const { nbUnreadRoomsMessages, nbUnreadDirectRoomsMessages, nbUnreadInvitationsMessages } =
        gameManager.chatConnection;
    const sinLeer = $derived(
        $sinLeerCerca + $nbUnreadRoomsMessages + $nbUnreadDirectRoomsMessages + $nbUnreadInvitationsMessages,
    );

    function abrirChat() {
        cerrarPanel();
        menuVisiblilityStore.set(false);
        activeSubMenuStore.activateByIndex(0);
        if ($chatVisibilityStore) {
            chatVisibilityStore.set(false);
            return;
        }
        navChat.switchToChat();
        if (!juego.room.isChatEnabled) {
            const cerca = chats.resolveTargetRoom();
            if (cerca) {
                selectedRoomStore.set(cerca);
                cerca.hasUnreadMessages.set(false);
                cerca.unreadMessagesCount.set(0);
                chatNotificationStore.clearRoom(cerca.id);
                cerca.unreadNotificationCount.set(0);
            }
        }
        // Con una página abierta al lado, se le quita ancho a ella: si no, el chat taparía el mapa entero
        const libre = window.innerWidth - 335 - 320;
        if (libre > 300 && $coWebsites.length > 0 && $coWebsiteRatio * window.innerWidth > libre)
            coWebsiteRatio.set(libre / window.innerWidth);
        chatVisibilityStore.set(true);
        analyticsClient.openedChat();
    }

    /** Con el foco en un botón, ESPACIO e Intro son para ese botón: el juego no se entera (ni hace el café, ni abre «Decir»). */
    function noPasarAlJuego(evento: KeyboardEvent) {
        if ((evento.key === " " || evento.key === "Enter") && evento.target instanceof HTMLButtonElement)
            evento.stopPropagation();
    }

    // ---------- lo que pone el mapa ----------
    const tareas = $derived($botonesDelMapa.get("tablon-tareas"));
    const urgentes = $derived(Number(String(tareas?.label ?? "").match(/\d+/)?.[0] ?? 0));
    const crew = $derived($userIsConnected || !ENABLE_OPENID);
    /** En la oficina, el tablón lo abre el script del mapa (y pone el número); en los otros mapas, la barra. */
    function abrirTareas() {
        cerrarPanel();
        if (tareas) pulsarBotonDelMapa("tablon-tareas");
        else alternarPagina("/tareas/", 70);
    }
    const musica = $derived($botonesDelMapa.get("musica"));
    /** «Música: pincha Víctor» → «Víctor pincha» (el texto del botón lo pone src/musica.js, en hotspot-hq-mapa). */
    const pincha = $derived.by(() => {
        const t = String(musica?.tooltipTitle ?? "");
        if (/pinchas tú/i.test(t)) return "Pinchas tú";
        const quien = /pincha (.+)$/i.exec(t)?.[1];
        return quien ? `${quien} pincha` : null;
    });
    const hayGestos = $derived($botonesDelMapa.has("saludar"));
    const GESTOS: { icono: NombreDeIcono; texto: string; tecla: string; letra: string }[] = [
        { icono: "mano", texto: "Saludar", tecla: "KeyH", letra: "H" },
        { icono: "palmas", texto: "Aplaudir", tecla: "KeyV", letra: "V" },
        { icono: "baila", texto: "Bailar", tecla: "KeyB", letra: "B" },
        { icono: "silla", texto: "Sentarse", tecla: "KeyX", letra: "X" },
    ];
    function gesto(tecla: string) {
        cerrarPanel();
        teclaDelMapa(tecla);
    }
    function decir() {
        cerrarPanel();
        popupStore.addPopup(SayPopUp, { type: "say" }, "say");
        analyticsClient.openSayBubble();
    }
    function emote(n: number) {
        cerrarPanel();
        if (isEmoteIndex(n)) displayEmote(n);
    }

    const gente = $derived([...$playersStore.values()]);
    const enConversacion = $derived($isInRemoteConversation);
    const escondida = $derived($videoStreamElementsStore.length > 0 && $highlightFullScreen);
    const teclado = window.matchMedia("(hover: hover)").matches;
</script>

<svelte:window
    onkeydown={(e) => {
        if (e.key !== "Escape") return;
        if ($panelAbierto === "gestos") cerrarPanel();
        if ($mediaSettingsOpenStore) mediaSettingsOpenStore.set(false);
    }}
/>

{#snippet pieza(icono: NombreDeIcono, texto: string)}
    <span class="i"><Icono nombre={icono} lado={25} /></span><span class="t">{texto}</span>
{/snippet}

{#if !escondida}
    <!-- Hace sitio a las piezas de arriba: los vídeos y los avisos empiezan debajo -->
    <div class="hueco"></div>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div
        class="ui"
        onclickcapture={soltarElFoco}
        class:con-panel={$panelAbierto !== null && $panelAbierto !== "gestos"}
        style:left="{izquierda}px"
        style:right="{derecha}px"
        onkeydown={noPasarAlJuego}
    >
        <div class="arriba">
            <button
                type="button"
                class="p sitio"
                onclick={() => alternarPanel("ir")}
                aria-label="Estás en {sala ?? mapa}. Ir a otro sitio"
            >
                <img src="/static/images/hotspot/logo.png" alt="" /><span>{sala ?? mapa}</span>
            </button>
            <button
                type="button"
                class="p gente"
                onclick={() => alternarPanel("gente")}
                aria-label="Quién está: {gente.length + 1}"
            >
                <span class="cara"><Woka userId={-1} placeholderSrc="" customWidth="54px" /></span>
                {#each gente.slice(0, 2) as g (g.userId)}<span class="cara"
                        ><Woka userId={g.userId} placeholderSrc="" customWidth="54px" /></span
                    >{/each}
                <b>{gente.length + 1}</b>
            </button>
        </div>
        {#if $silentStore}
            <div class="p silencio">Zona silenciosa: aquí no te oye nadie</div>
        {:else if pincha}
            <button
                type="button"
                class="p pincha"
                class:en-llamada={enConversacion}
                onclick={() => pulsarBotonDelMapa("musica")}
                ><Icono nombre="musica" lado={20} grosor={2.2} />{pincha}</button
            >
        {/if}

        {#if $caminoA}
            <button type="button" class="p camino" onclick={pararse} aria-label="Parar"
                >De camino: {$caminoA}<Icono nombre="parar" lado={20} grosor={2.4} /></button
            >
        {/if}

        {#if hayGestos}
            <button
                type="button"
                class="p suelto"
                class:sube={$popupStore.length > 0}
                aria-label="Gestos"
                aria-expanded={$panelAbierto === "gestos"}
                onclick={() => alternarPanel("gestos")}><Icono nombre="mano" lado={29} /></button
            >
        {/if}
        {#if $panelAbierto === "gestos"}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div class="fuera" onclick={cerrarPanel}></div>
            <div class="abanico" class:sube={$popupStore.length > 0}>
                <div class="caras">
                    {#each [...$emoteDataStore.entries()] as [n, e] (n)}<button
                            type="button"
                            onclick={() => emote(n)}
                            aria-label={e.name}>{e.emoji}</button
                        >{/each}
                </div>
                <button type="button" class="p" onclick={decir}
                    ><Icono nombre="chat" />Decir algo{#if teclado}<kbd>Intro</kbd>{/if}</button
                >
                {#each GESTOS as g (g.tecla)}
                    <button type="button" class="p" onclick={() => gesto(g.tecla)}
                        ><Icono nombre={g.icono} />{g.texto}{#if teclado}<kbd>{g.letra}</kbd>{/if}</button
                    >
                {/each}
            </div>
        {/if}

        {#if $panelAbierto === "ir"}<PanelIr />{/if}
        {#if $panelAbierto === "gente"}<PanelIr soloGente />{/if}
        {#if $panelAbierto === "mas"}<PanelMas {sinLeer} onchat={abrirChat} />{/if}
        {#if $mediaSettingsOpenStore}
            <div class="hs-medios"><MediaSettingsList onclose={() => mediaSettingsOpenStore.set(false)} /></div>
        {/if}

        <nav class="barra" aria-label="Barra de la oficina" data-testid="hs-barra">
            {#if !$inExternalServiceStore && $proximityMeetingStore && $myMicrophoneStore}
                <button
                    type="button"
                    class="micro"
                    class:abierto={micro}
                    disabled={callado || !hayMicro}
                    onclick={alternarMicro}
                    aria-label={micro ? "Micro abierto. Silenciar" : "Micro cerrado. Abrir"}
                    data-testid="microphone-button"
                >
                    {@render pieza(micro ? "micro" : "microNo", "Micro")}
                </button>
            {/if}
            {#if !$inExternalServiceStore && $myCameraStore}
                <button
                    type="button"
                    class="camara"
                    class:abierto={camara}
                    disabled={callado || !hayCamara}
                    onclick={alternarCamara}
                    aria-label={camara ? "Cámara encendida. Apagar" : "Cámara apagada. Encender"}
                    data-testid="camera-button"
                >
                    {@render pieza(camara ? "camara" : "camaraNo", "Cámara")}
                </button>
                <button
                    type="button"
                    class="fino ancho"
                    onclick={(e) => {
                        e.stopPropagation();
                        cerrarPanel();
                        mediaSettingsOpenStore.set(!$mediaSettingsOpenStore);
                    }}
                    aria-label="Elegir micro y cámara"
                    title="Elegir micro y cámara"><Icono nombre="abajo" lado={18} grosor={2.4} /></button
                >
            {/if}
            {#if $screenSharingAvailableStore && isScreenSharingSupported()}
                <button
                    type="button"
                    class="ancho"
                    class:abierto={$requestedScreenSharingState}
                    disabled={!$screenSharingActivatedStore}
                    onclick={alternarPantalla}
                    data-testid="screenShareButton">{@render pieza("pantalla", "Pantalla")}</button
                >
            {/if}
            {#if enConversacion}
                {#if $pictureInPictureSupportedStore}
                    <button
                        type="button"
                        class="ancho prescinde"
                        class:abierto={$activePictureInPictureStore}
                        onclick={alternarFlotante}
                        title="La conversación, en una ventana flotante">{@render pieza("flotante", "Flotante")}</button
                    >
                {/if}
                <button
                    type="button"
                    class="colgar"
                    onclick={salirDeLaConversacion}
                    aria-label="Salir de la conversación">{@render pieza("colgar", "Salir")}</button
                >
            {/if}
            <i class="raya ancho"></i>
            <button
                type="button"
                class="ir"
                class:en-llamada={enConversacion}
                onclick={() => alternarPanel("ir")}
                aria-expanded={$panelAbierto === "ir"}>{@render pieza("ir", "Ir a")}</button
            >
            {#if tareas || crew}
                <button
                    type="button"
                    class="tareas"
                    onclick={abrirTareas}
                    aria-label={urgentes ? `Tareas: ${urgentes} para hoy o atrasadas` : "Tareas"}
                >
                    {@render pieza("tareas", "Tareas")}{#if urgentes}<b class="n">{urgentes}</b>{/if}
                </button>
            {/if}
            {#if $veAdministracion}
                <button
                    type="button"
                    class="ancho medio"
                    onclick={() => {
                        cerrarPanel();
                        alternarPagina("/administracion", 80);
                    }}>{@render pieza("administracion", "Administración")}</button
                >
            {/if}
            {#if musica}
                <button
                    type="button"
                    class="ancho prescinde"
                    onclick={() => {
                        cerrarPanel();
                        pulsarBotonDelMapa("musica");
                    }}>{@render pieza("musica", "Música")}</button
                >
            {/if}
            <button type="button" class="ancho" onclick={abrirChat}
                >{@render pieza("chat", "Chat")}{#if sinLeer}<b class="n">{sinLeer > 99 ? "99+" : sinLeer}</b
                    >{/if}</button
            >
            <i class="raya ancho"></i>
            {#if hayGestos}<button
                    type="button"
                    class="ancho"
                    onclick={() => alternarPanel("gestos")}
                    aria-expanded={$panelAbierto === "gestos"}>{@render pieza("mano", "Gestos")}</button
                >{/if}
            <button
                type="button"
                class="mas"
                onclick={() => alternarPanel("mas")}
                aria-expanded={$panelAbierto === "mas"}
                data-testid="action-user"
                >{@render pieza("mas", "Más")}{#if sinLeer}<b class="n estrecho">{sinLeer > 99 ? "99+" : sinLeer}</b
                    >{/if}</button
            >
        </nav>
    </div>
{/if}

<style>
    .hueco {
        height: calc(72px + env(safe-area-inset-top, 0px));
        flex: none;
        pointer-events: none;
    }
    .ui {
        position: absolute;
        inset: 0;
        z-index: 302;
        pointer-events: none;
        overflow: hidden;
    }
    .ui > :global(*) {
        pointer-events: auto;
    }
    /* Una pieza suelta sobre el mapa */
    .p {
        display: flex;
        align-items: center;
        gap: 9px;
        height: 48px;
        padding: 0 16px;
        border-radius: 16px;
        background: var(--hsi-marfil);
        color: var(--hsi-tinta);
        box-shadow: var(--hsi-sombra);
        font-size: 16px;
        font-weight: 600;
        white-space: nowrap;
    }
    .arriba {
        position: absolute;
        top: calc(12px + env(safe-area-inset-top, 0px));
        left: calc(12px + env(safe-area-inset-left, 0px));
        right: calc(12px + env(safe-area-inset-right, 0px));
        display: flex;
        justify-content: space-between;
        gap: 10px;
        pointer-events: none !important;
    }
    .arriba > * {
        pointer-events: auto;
    }
    .sitio {
        padding-left: 8px;
        min-width: 0;
    }
    .sitio img {
        width: 33px;
        height: 33px;
        border-radius: 50%;
        flex: none;
    }
    .sitio span {
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .gente {
        gap: 0;
        padding: 0 15px 0 8px;
        flex: none;
    }
    .gente b {
        margin-left: 10px;
        font-weight: 600;
    }
    .cara {
        width: 33px;
        height: 33px;
        border-radius: 11px;
        background: #e6dfca;
        display: grid;
        place-items: center;
        overflow: hidden;
    }
    .cara + .cara {
        margin-left: -8px;
        box-shadow: 0 0 0 2px var(--hsi-marfil);
    }
    .pincha,
    .silencio,
    .camino {
        position: absolute;
        height: 44px;
        border-radius: 14px;
        font-size: 15px;
    }
    .pincha,
    .silencio {
        top: calc(68px + env(safe-area-inset-top, 0px));
        left: calc(12px + env(safe-area-inset-left, 0px));
    }
    .pincha {
        background: var(--hsi-naranja);
        padding: 0 15px 0 11px;
    }
    .silencio {
        font-weight: 500;
        height: 36px;
    }
    .camino {
        top: calc(68px + env(safe-area-inset-top, 0px));
        right: calc(12px + env(safe-area-inset-right, 0px));
    }
    .suelto {
        display: none;
        position: absolute;
        right: calc(14px + env(safe-area-inset-right, 0px));
        bottom: calc(var(--hsi-barra) + 14px);
        width: 60px;
        height: 60px;
        padding: 0;
        justify-content: center;
        border-radius: 20px;
        transition: bottom 0.2s;
    }
    .fuera {
        position: absolute;
        inset: 0;
    }
    .abanico {
        position: absolute;
        right: max(20px, calc(50% - 400px));
        bottom: calc(var(--hsi-barra) + 12px);
        display: grid;
        gap: 8px;
        justify-items: end;
        animation: hs-sube 0.22s cubic-bezier(0.2, 0.9, 0.3, 1);
    }
    .suelto.sube {
        bottom: calc(var(--hsi-barra) + 80px);
    }
    .abanico .p:hover {
        background: #fff;
    }
    .caras {
        display: flex;
        padding: 4px;
        border-radius: 16px;
        background: var(--hsi-marfil);
        box-shadow: var(--hsi-sombra);
    }
    .caras button {
        width: 44px;
        height: 44px;
        border-radius: 12px;
        font-size: 24px;
        line-height: 1;
    }
    .caras button:hover {
        background: rgba(26, 26, 26, 0.08);
    }
    kbd {
        min-width: 24px;
        padding: 2px 6px;
        border-radius: 7px;
        background: rgba(26, 26, 26, 0.09);
        font: 500 13px var(--hsi-letra);
        text-align: center;
    }
    @keyframes hs-sube {
        from {
            opacity: 0;
            transform: translateY(16px);
        }
    }

    /* La barra */
    .barra {
        position: absolute;
        left: 50%;
        bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%);
        display: flex;
        align-items: center;
        gap: 2px;
        height: 78px;
        padding: 0 10px;
        border-radius: 24px;
        background: var(--hsi-marfil);
        color: var(--hsi-tinta);
        box-shadow: var(--hsi-sombra);
        font-size: 13px;
        font-weight: 500;
        user-select: none;
    }
    .barra button {
        position: relative;
        width: 80px;
        min-height: 64px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        border-radius: 16px;
        color: inherit;
    }
    @media (hover: hover) {
        .barra button:hover {
            background: rgba(26, 26, 26, 0.06);
        }
    }
    .barra button[aria-expanded="true"] {
        background: rgba(26, 26, 26, 0.09);
    }
    .barra .medio {
        width: 92px;
    }
    .barra .fino {
        width: 26px;
        margin-left: -10px;
        color: var(--hsi-gris);
    }
    .barra .fino :global(svg) {
        transform: rotate(180deg);
    }
    .i {
        width: 38px;
        height: 34px;
        border-radius: 12px;
        display: grid;
        place-items: center;
    }
    .abierto .i {
        background: var(--hsi-granate);
        color: #fff;
    }
    .micro:not(.abierto),
    .camara:not(.abierto),
    .barra button:disabled {
        color: var(--hsi-gris);
    }
    .barra button:disabled {
        opacity: 0.6;
    }
    .colgar .i {
        background: #c3190f;
        color: #fff;
    }
    .n {
        position: absolute;
        top: 3px;
        left: calc(50% + 6px);
        min-width: 20px;
        height: 20px;
        padding: 0 5px;
        border-radius: 7px;
        background: var(--hsi-naranja);
        color: var(--hsi-tinta);
        font-size: 12px;
        font-weight: 600;
        line-height: 20px;
        text-align: center;
    }
    .n.estrecho {
        display: none;
    }
    .raya {
        width: 1px;
        height: 34px;
        margin: 0 8px;
        background: rgba(26, 26, 26, 0.16);
    }
    @container main-layout (max-width: 1100px) {
        .barra button {
            width: 72px;
        }
        .barra .medio {
            width: 88px;
        }
        .raya {
            margin: 0 3px;
        }
    }
    @container main-layout (max-width: 1000px) {
        .barra .prescinde {
            display: none;
        }
    }
    /* Móvil y ventanas estrechas: cinco cosas, a lo ancho; lo demás, en «Más» y en el botón de los gestos */
    @container main-layout (max-width: 860px) {
        .barra {
            left: calc(12px + env(safe-area-inset-left, 0px));
            right: calc(12px + env(safe-area-inset-right, 0px));
            transform: none;
            max-width: 460px;
            margin: 0 auto;
            padding: 0 6px;
        }
        .barra button {
            flex: 1 1 0;
            width: auto;
            min-width: 0;
        }
        .barra .ancho {
            display: none;
        }
        .ir {
            order: -2;
        }
        .tareas {
            order: -1;
        }
        /* En una conversación manda la conversación: «Ir a» le deja su sitio a «Salir» (sigue arriba a la izquierda) */
        .ir.en-llamada,
        .pincha.en-llamada {
            display: none;
        }
        .en-llamada ~ .tareas {
            order: 0;
        }
        .suelto {
            display: flex;
        }
        .abanico {
            right: calc(14px + env(safe-area-inset-right, 0px));
            bottom: calc(var(--hsi-barra) + 84px);
        }
        .abanico.sube {
            bottom: calc(var(--hsi-barra) + 150px);
        }
        .n.estrecho {
            display: block;
        }
    }
    /* Móvil tumbado, o un hueco muy bajo (con una página abierta encima): la barra, sin nombres */
    @container main-layout (max-height: 520px) {
        .barra {
            height: 56px;
            bottom: calc(8px + env(safe-area-inset-bottom, 0px));
            border-radius: 18px;
        }
        .barra button {
            min-height: 48px;
        }
        .t {
            display: none;
        }
        .n {
            top: 1px;
        }
        .abanico {
            grid-template-columns: auto auto;
        }
        .caras {
            grid-column: 1 / -1;
        }
        .p {
            height: 44px;
        }
        .suelto {
            width: 56px;
            height: 56px;
            bottom: calc(8px + env(safe-area-inset-bottom, 0px));
        }
        /* (con un panel abierto a la derecha, la barra se aparta a la izquierda: micro y cámara siguen a mano) */
        .con-panel .barra {
            margin: 0;
            max-width: 420px;
        }
        .con-panel .suelto {
            display: none;
        }
    }
    /* Una tira de mapa (el chat o una página abiertos, en un móvil): solo lo que no puede faltar, de arriba abajo */
    @container main-layout (max-width: 230px) {
        .barra {
            left: 0;
            right: 0;
            top: 0;
            bottom: 0;
            margin: auto;
            width: min(56px, 100%);
            height: max-content;
            flex-direction: column;
            padding: 4px;
        }
        .barra button {
            flex: none;
            width: 100%;
            min-height: 48px;
        }
        .t,
        .barra .ir,
        .barra .tareas,
        .arriba,
        .pincha,
        .silencio,
        .camino,
        .suelto,
        .abanico,
        .hueco {
            display: none;
        }
    }
    @container main-layout (max-height: 240px) {
        .arriba,
        .pincha,
        .silencio,
        .suelto,
        .hueco {
            display: none;
        }
    }
</style>
