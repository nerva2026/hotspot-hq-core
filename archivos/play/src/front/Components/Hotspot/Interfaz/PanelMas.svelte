<script lang="ts">
    /*
     * HOT SPOT S.L. · «Más»: el estado, las pantallas de la casa, lo de cada uno y, al final, lo que WorkAdventure trae y
     * no cabe en la barra (seguir a alguien, cerrar la conversación, editor de mapas…), que solo sale cuando se puede usar.
     */
    import { AvailabilityStatus } from "@workadventure/messages";
    import { setContext } from "svelte";
    import { get } from "svelte/store";
    import { analyticsClient } from "../../../Administration/AnalyticsClient";
    import { connectionManager } from "../../../Connection/ConnectionManager";
    import { ENABLE_OPENID } from "../../../Enum/EnvironmentVariable";
    import { gameManager } from "../../../Phaser/Game/GameManager";
    import { EnableCameraScene, EnableCameraSceneName } from "../../../Phaser/Login/EnableCameraScene";
    import { LoginScene, LoginSceneName } from "../../../Phaser/Login/LoginScene";
    import { PwaInstallScene, PwaInstallSceneName } from "../../../Phaser/Login/PwaInstallScene";
    import { SelectCharacterScene, SelectCharacterSceneName } from "../../../Phaser/Login/SelectCharacterScene";
    import { SelectCompanionScene, SelectCompanionSceneName } from "../../../Phaser/Login/SelectCompanionScene";
    import { resetAllStatusStoreExcept } from "../../../Rules/StatusRules/statusChangerFunctions";
    import type { RequestedStatus } from "../../../Rules/StatusRules/statusRules";
    import { loginSceneVisibleStore } from "../../../Stores/LoginSceneStore";
    import { availabilityStatusStore, enableCameraSceneVisibilityStore } from "../../../Stores/MediaStore";
    import { mapMenuVisibleStore, SubMenusInterface, showMenuItem, userIsConnected } from "../../../Stores/MenuStore";
    import { pwaInstallProfileMenuEligibleStore } from "../../../Stores/PwaInstallStore";
    import { selectCharacterSceneVisibleStore } from "../../../Stores/SelectCharacterStore";
    import { selectCompanionSceneVisibleStore } from "../../../Stores/SelectCompanionStore";
    import { getColorHexOfStatus, getStatusLabel } from "../../../Utils/AvailabilityStatus";
    import { audioManagerVisibilityStore } from "../../../Stores/AudioManagerStore";
    import { bottomActionBarVisibilityStore } from "../../../Stores/BottomActionBarStore";
    import { currentPlayerLockableAreasStore } from "../../../Stores/CurrentPlayerAreaLockStore";
    import { currentPlayerGroupLockStateStore } from "../../../Stores/CurrentPlayerGroupStore";
    import { followStateStore } from "../../../Stores/FollowStore";
    import { requestedMegaphoneStore } from "../../../Stores/MegaphoneStore";
    import { inLivekitStore } from "../../../Stores/MediaStore";
    import FollowMenuItem from "../../ActionBar/MenuIcons/FollowMenuItem.svelte";
    import LockDiscussionMenuItem from "../../ActionBar/MenuIcons/LockDiscussionMenuItem.svelte";
    import MegaphoneMenuItem from "../../ActionBar/MenuIcons/MegaphoneMenuItem.svelte";
    import AudioMenuItem from "../../ActionBar/MenuIcons/MusicMenuItem.svelte";
    import AdditionalMenuItems from "../../ActionBar/MenuIcons/AdditionalMenuItems.svelte";
    import MapSubMenuContent from "../../ActionBar/MenuIcons/MapSubMenuContent.svelte";
    import CustomActionBarButton from "../../ActionBar/MenuIcons/CustomActionBarButton.svelte";
    import { abrirNovedades, VERSION } from "../novedades";
    import Icono from "./Icono.svelte";
    import Panel from "./Panel.svelte";
    import type { NombreDeIcono } from "./iconos";
    import {
        alternarPagina,
        BOTONES_CON_SITIO,
        botonesDelMapa,
        cerrarPanel,
        pulsarBotonDelMapa,
        veAdministracion,
    } from "./interfaz";

    interface Props {
        sinLeer: number;
        onchat: () => void;
    }

    let { sinLeer, onchat }: Props = $props();

    // Los menús de WorkAdventure se pintan distinto dentro de un menú: se lo dicen estos dos contextos
    setContext("profileMenu", true);
    setContext("inMenu", true);

    const ESTADOS: Array<RequestedStatus | AvailabilityStatus.ONLINE> = [
        AvailabilityStatus.ONLINE,
        AvailabilityStatus.BUSY,
        AvailabilityStatus.BACK_IN_A_MOMENT,
        AvailabilityStatus.DO_NOT_DISTURB,
    ];
    const puedeCambiar = $derived(
        ESTADOS.some((e) => e === $availabilityStatusStore) || $availabilityStatusStore === AvailabilityStatus.AWAY,
    );

    interface Cosa {
        icono: NombreDeIcono;
        texto: string;
        hace: () => void;
        cuenta?: number;
    }
    const y = (hace: () => void) => () => {
        cerrarPanel();
        hace();
    };
    const crew = $derived($userIsConnected || !ENABLE_OPENID);

    const deLaCasa: Cosa[] = $derived([
        ...($veAdministracion
            ? [
                  {
                      icono: "administracion" as const,
                      texto: "Administración",
                      hace: y(() => alternarPagina("/administracion", 80)),
                  },
              ]
            : []),
        ...($botonesDelMapa.has("musica")
            ? [{ icono: "musica" as const, texto: "Música", hace: y(() => pulsarBotonDelMapa("musica")) }]
            : []),
        { icono: "chat", texto: "Chat", hace: y(onchat), cuenta: sinLeer },
        ...(crew
            ? [
                  {
                      icono: "pizarra" as const,
                      texto: "Pizarra",
                      hace: y(() => alternarPagina("/tareas/pizarra/?solo=1", 80)),
                  },
                  {
                      icono: "tarta" as const,
                      texto: "Cumpleaños",
                      hace: y(() => alternarPagina("/tareas/cumples/", 70)),
                  },
              ]
            : []),
    ]);

    function dejarElMapa(almacen: { set: (v: boolean) => void }, nombre: string, pantalla: Phaser.Scene) {
        almacen.set(true);
        gameManager.leaveGame(nombre, pantalla);
    }
    const deCadaUno: Cosa[] = $derived([
        ...(connectionManager.currentRoom?.opidWokaNamePolicy !== "force_opid"
            ? [
                  {
                      icono: "persona" as const,
                      texto: "Mi nombre",
                      hace: y(() => dejarElMapa(loginSceneVisibleStore, LoginSceneName, new LoginScene())),
                  },
              ]
            : []),
        {
            icono: "persona",
            texto: "Mi muñeco",
            hace: y(() =>
                dejarElMapa(selectCharacterSceneVisibleStore, SelectCharacterSceneName, new SelectCharacterScene()),
            ),
        },
        {
            icono: "gato",
            texto: "Mi mascota",
            hace: y(() =>
                dejarElMapa(selectCompanionSceneVisibleStore, SelectCompanionSceneName, new SelectCompanionScene()),
            ),
        },
        {
            icono: "ajustes",
            texto: "Cámara y sonido",
            hace: y(() => {
                enableCameraSceneVisibilityStore.showEnableCameraScene();
                gameManager.leaveGame(EnableCameraSceneName, new EnableCameraScene());
            }),
        },
        { icono: "tuerca", texto: "Ajustes", hace: y(() => showMenuItem(SubMenusInterface.settings)) },
        { icono: "nuevo", texto: "Novedades", hace: y(abrirNovedades) },
        ...($pwaInstallProfileMenuEligibleStore === true
            ? [
                  {
                      icono: "instalar" as const,
                      texto: "Instalar",
                      hace: y(() => gameManager.leaveGame(PwaInstallSceneName, new PwaInstallScene())),
                  },
              ]
            : []),
        ...(ENABLE_OPENID && $userIsConnected
            ? [{ icono: "salir" as const, texto: "Cerrar sesión", hace: y(cerrarSesion) }]
            : []),
    ]);
    function cerrarSesion() {
        analyticsClient.logout();
        connectionManager.logout();
    }
    // Un botón que ponga el mapa y no tenga sitio en la barra: aquí
    const otros = $derived([...$botonesDelMapa.values()].filter((b) => !BOTONES_CON_SITIO.includes(b.id)));

    function ponerEstado(e: RequestedStatus | AvailabilityStatus.ONLINE) {
        resetAllStatusStoreExcept(e === AvailabilityStatus.ONLINE ? null : e);
    }
    // El editor y el explorador del mapa piden sitio y ratón: en un móvil no tenían ni botón de cerrar
    const mapaVisible =
        get(mapMenuVisibleStore) && window.innerWidth >= 900 && window.matchMedia("(hover: hover)").matches;
    const enGrupo = $derived($bottomActionBarVisibilityStore && !$inLivekitStore);
</script>

{#snippet rejilla(cosas: Cosa[])}
    <div class="rejilla">
        {#each cosas as c (c.texto)}
            <button type="button" onclick={c.hace}>
                <span class="i"
                    ><Icono nombre={c.icono} lado={25} />{#if c.cuenta}<b>{c.cuenta > 99 ? "99+" : c.cuenta}</b
                        >{/if}</span
                >{c.texto}
            </button>
        {/each}
    </div>
{/snippet}

<Panel titulo="Más" onclose={cerrarPanel}>
    <div class="estados" role="group" aria-label="Mi estado">
        {#if puedeCambiar}
            {#each ESTADOS as e (e)}
                <button type="button" aria-pressed={$availabilityStatusStore === e} onclick={() => ponerEstado(e)}>
                    <i style:background={getColorHexOfStatus(e)}></i>{getStatusLabel(e)}
                </button>
            {/each}
        {:else}
            <button type="button" aria-pressed="true" disabled
                ><i style:background={getColorHexOfStatus($availabilityStatusStore)}></i>{getStatusLabel(
                    $availabilityStatusStore,
                )}</button
            >
        {/if}
    </div>
    {@render rejilla(deLaCasa)}
    {@render rejilla(deCadaUno)}
    <div class="hs-de-wa">
        {#if $audioManagerVisibilityStore !== "hidden"}<AudioMenuItem />{/if}
        {#if enGrupo || $followStateStore !== "off"}<FollowMenuItem />{/if}
        {#if $currentPlayerLockableAreasStore.length > 0 || (enGrupo && $currentPlayerGroupLockStateStore !== undefined)}<LockDiscussionMenuItem
            />{/if}
        {#if $requestedMegaphoneStore}<MegaphoneMenuItem />{/if}
        {#if mapaVisible}<MapSubMenuContent />{/if}
        <AdditionalMenuItems menu="profileMenu" />
        {#each otros as b (b.id)}<CustomActionBarButton button={b} />{/each}
    </div>
    <p class="version">HOT SPOT S.L. · {VERSION}</p>
</Panel>

<style>
    .estados {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
    }
    .estados button {
        display: flex;
        align-items: center;
        gap: 9px;
        min-height: 46px;
        padding: 0 13px;
        border-radius: 14px;
        background: #fff;
        font-size: 15px;
        text-align: left;
        line-height: 1.15;
    }
    .estados button[aria-pressed="true"] {
        box-shadow: inset 0 0 0 2px var(--hsi-tinta);
        font-weight: 600;
    }
    .estados i {
        width: 11px;
        height: 11px;
        border-radius: 50%;
        flex: none;
        box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
    }
    .rejilla {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        background: #fff;
        border-radius: 18px;
        padding: 6px;
    }
    .rejilla button {
        min-height: 82px;
        padding: 8px 2px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 7px;
        border-radius: 13px;
        font-size: 13px;
        line-height: 1.15;
        text-align: center;
    }
    .rejilla button:hover {
        background: #f3efe0;
    }
    .i {
        position: relative;
    }
    .i b {
        position: absolute;
        left: 16px;
        top: -6px;
        min-width: 19px;
        height: 19px;
        padding: 0 5px;
        border-radius: 7px;
        background: var(--hsi-naranja);
        font-size: 12px;
        line-height: 19px;
    }
    .version {
        margin: 0;
        text-align: center;
        font-size: 13px;
        color: var(--hsi-gris);
    }
</style>
