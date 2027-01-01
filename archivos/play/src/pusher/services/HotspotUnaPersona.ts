import type { PusherWebSocket } from "./PusherWebSocket";

/**
 * HOT SPOT S.L.: una persona, un solo muñeco (parche 20).
 *
 * WorkAdventure deja entrar a la misma persona tantas veces como quiera, y cuando alguien se va de golpe (cierra la aplicación del
 * móvil, se le duerme el portátil) tarda hasta dos minutos y medio en darse cuenta: si vuelve antes, hay dos muñecos suyos.
 *
 * Aquí manda la última vez que se ha abierto la oficina: la página más nueva entra y a las demás de la misma persona, estén en el
 * mapa que estén, se las saca. Cuenta cuándo se ABRIÓ la página y no cuándo se conectó: un portátil que despierta y se vuelve a
 * conectar solo no le quita el sitio al móvil desde el que se está hablando. Para volver a él basta con entrar otra vez.
 */
export class UnaPersona {
    /** Cada página abierta (su «tabId», que nace con ella) y su turno: el orden en que llegó por primera vez. */
    private readonly turnos = new Map<string, number>();
    private readonly dentro = new Map<string, Set<PusherWebSocket>>();
    private ultimoTurno = 0;

    /**
     * Apunta una conexión nueva. Devuelve si puede pasar y, si puede, las que hay que sacar: las de otras páginas (`otras`) y
     * las que se hayan quedado colgadas de esta misma (`suyas`: un cambio de mapa con la conexión caída).
     */
    public llega(socket: PusherWebSocket): { pasa: boolean; otras: PusherWebSocket[]; suyas: PusherWebSocket[] } {
        const { userUuid, tabId } = socket.getUserData();
        // Sin saber quién es o desde qué página viene no se puede comparar con nadie
        if (!userUuid || !tabId) return { pasa: true, otras: [], suyas: [] };

        const turno = this.turnoDe(tabId);
        const otras: PusherWebSocket[] = [];
        const suyas: PusherWebSocket[] = [];
        for (const otro of this.dentro.get(userUuid) ?? []) {
            if (otro === socket || otro.isDisconnecting()) continue;
            const otraPagina = otro.getUserData().tabId;
            if (otraPagina === tabId) suyas.push(otro);
            else if (this.turnoDe(otraPagina ?? "") > turno) return { pasa: false, otras: [], suyas: [] };
            else otras.push(otro);
        }

        const conexiones = this.dentro.get(userUuid) ?? new Set<PusherWebSocket>();
        conexiones.add(socket);
        this.dentro.set(userUuid, conexiones);
        return { pasa: true, otras, suyas };
    }

    public sale(socket: PusherWebSocket): void {
        const { userUuid } = socket.getUserData();
        const conexiones = this.dentro.get(userUuid);
        if (!conexiones) return;
        conexiones.delete(socket);
        if (conexiones.size === 0) this.dentro.delete(userUuid);
    }

    private turnoDe(tabId: string): number {
        let turno = this.turnos.get(tabId);
        if (turno === undefined) {
            turno = ++this.ultimoTurno;
            this.turnos.set(tabId, turno);
            // No crece sin fin: con miles de páginas apuntadas, se olvida la más antigua
            if (this.turnos.size > MAXIMO_DE_PAGINAS) {
                const masAntigua = this.turnos.keys().next().value;
                if (masAntigua !== undefined) this.turnos.delete(masAntigua);
            }
        }
        return turno;
    }
}

const MAXIMO_DE_PAGINAS = 5000;
