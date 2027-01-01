# Notas para Claude · oficina de HOT SPOT S.L. (rama `hotspot`)

Esta rama es la personalización de la oficina virtual de HOT SPOT S.L. (https://oficina.hot-spot.es),
hecha sobre WorkAdventure v1.33.10 autoalojado. La llevan Diego y Víctor, socios de HOT SPOT. Los mapas
están en otro repositorio: `nerva2026/hotspot-hq-mapa` (con su propio `CLAUDE.md`).

## Cómo trabajar

- Idioma: castellano, en la interfaz y en el código (nombres, comentarios, commits).
- Para quien la usa, la oficina se llama **HOT SPOT S.L.**; «HOT-SPOT HQ» o «hq» es solo el nombre interno.
- Los textos visibles se deciden con el equipo: no inventar cifras, nombres ni contenido.
- **Dos estilos (v0.5.0, decidido por Diego el 31/12/2026):** el mundo es pixel art retro; la interfaz va limpia, como
  Administración: letra Outfit, piezas en marfil `#f7f4e8`, tinta `#1a1a1a`, granate `#6d0808` y naranja `#ff5900` solo para lo
  que se puede hacer o está pasando. Nada de cristal ni transparencias (lo probó y no le gustó). Vive en
  `Components/Hotspot/Interfaz/` y `hotspot-interfaz.css` (parche 16). Un botón pulsado con el ratón suelta el foco
  (`soltarElFoco()`): si no, el ESPACIO de un objeto lo volvería a pulsar.
- Lo retro (el mundo y las pantallas del tablón): pixel art (tipo Habbo). Paleta: tinta `#1c1715`, crema `#f3e6d8`, naranja `#e0562a`,
  acento `#c4461f`, amarillo `#ffd84a`. Letras Silkscreen (títulos) y Pixelify Sans (texto), sin ligaduras
  (Pixelify dibuja «fi» como una A). Las cifras (importes, fechas, horas, contadores), siempre a un tamaño de la
  rejilla de su letra: Silkscreen a 16 px (8, 24…); Pixelify Sans a 11, 16 o 21–22 px (ver `tareas/README.md`).
  En `hotspot-retro.css` todo `font-size` es de esa rejilla (11 o 16 px; el de las burbujas lo calcula el parche 13):
  la hora del chat y el mensaje citado, a 11 px; el mensaje y la franja de avisos (`WA.ui.banner`), a 16 px. Y lo que
  lleva `letter-spacing: -0.027em` (burbujas y avisos junto al muñeco) lleva también `text-rendering:
  geometricPrecision`: sin él, con «hinting» (Linux) los huecos entre letras salen desiguales.
- **El servidor no es accesible desde Claude.** Lo que haya que hacer allí se prepara como un bloque para
  pegar en la consola (escrito a un archivo y ejecutado con `bash`, con copias `*.antes-…` de lo que toca),
  se prueba antes en seco con un `docker` falso y lo ejecuta una persona del equipo.
- Nunca poner contraseñas, secretos ni el `.env` en el repositorio.
- Los nombres sobre la cabeza (`.username-display`, en `hotspot-retro.css`) son mitad interfaz y mitad juego: marfil, tinta y Outfit, en una
  caja con contorno de un punto y esquinas en escalera; quien habla, con el contorno en naranja. Los personajes de la casa llevan la misma
  caja en granate (`public/paginas/nombre.html`, en `hotspot-hq-mapa`): si se toca una, la otra también.

## Qué hay en esta rama

| Ruta | Qué es |
| --- | --- |
| `parches/01…17-*.patch` | Cambios sobre WorkAdventure, en orden (tabla en `README.md`). |
| `archivos/` | Archivos propios que se copian encima (estilo retro, letras, marca, las piezas de los muñecos). |
| `herramientas/retoques.py` | Dibuja los retoques de las letras (`hs-retoques-*.woff`: cifras claras y unas pocas letras de Pixelify Sans que se confundían) y los deja en `archivos/…/fonts/hotspot/` y en `tareas/publico/fuentes/`. Cada retoque lleva el mismo trato de «hinting» que la letra a la que acompaña (tablas `prep` y `gasp` de «sin ajuste»; los de Silkscreen, además, el bit de «tamaño en píxeles enteros»): sin ellas, Chromium en Linux les pasa su ajuste automático y las letras retocadas avanzan distinto que las de al lado (huecos desiguales). Los archivos llevan una fecha fija: volver a generarlos sin cambiar un dibujo no cambia ni un byte. |
| `.github/workflows/hotspot-imagen.yml` | Construye la imagen `ghcr.io/nerva2026/hotspot-hq-play` (~7 min). |
| `.github/workflows/hotspot-comprobar.yml` | En las ramas `oficina-v*` y en las PR hacia `hotspot`: parches, tipos (`tsc` y `svelte-check`) e imagen **sin publicar**. Es la forma de saber que una rama compila antes de fusionarla. |
| `tareas/` | Servicio propio (Node sin dependencias): portada `/`, cuentas del crew `/cuentas`, tablón `/tareas` (con el cumpleaños y el personaje de cada uno: `/tareas/api/oficina`, `/tareas/api/yo/personaje`), libro de cuentas `/tareas/libro/`, pizarra `/tareas/pizarra/`, archivo de documentos `/tareas/archivo/`, música `/tareas/musica/` (cabina del DJ con Spotify, «escuchar a la vez» con el reproductor oficial; `musica/mini/` es la barra pequeña de 360×128 para la oficina; hace falta crear la aplicación de Spotify, ver «Música (Spotify)»), el puente invisible de la oficina `/tareas/oficina/` (la abre el mapa y deja las tareas y los cumpleaños de quien juega en las variables privadas `hsSesion`, `hsTareas`, `hsCumples` y `hsMusica`; esta última, `{ configurado, dj, suena, desde, silenciada }`, dice si Spotify está conectado, quién pincha, si suena, desde cuándo pincha y si en ese navegador se pulsó «Silenciar», en directo: de `configurado` depende el botón «Música» y la línea de la música en las novedades, y de `suena`, que el mapa abra solo el reproductor) y el cartel de cumpleaños `/tareas/cumples/` (lo abre el mapa desde el calendario de la pared de la oficina, en un panel: todos los cumpleaños del crew y el propio). Detalles en `tareas/README.md`. |
| `.github/workflows/hotspot-tareas-comprobar.yml` | En las ramas `oficina-v*` y en las PR hacia `hotspot`, si cambia `tareas/`: pasa las mismas pruebas que `hotspot-tareas.yml` (lee sus pasos y los ejecuta tal cual), **sin construir ni publicar**. |
| `.github/workflows/hotspot-tareas.yml` | Prueba y construye `ghcr.io/nerva2026/hotspot-hq-tareas` (~1 min): una prueba por pantalla (cada paso con su servidor y su puerto, ver «Las pruebas de `tareas/`») e incluye una con `openid-client` 5 (la librería de WorkAdventure). |

### Los muñecos (v0.6.0)

Un muñeco es una receta (`hs3-` y 56 caracteres en total) que se guarda en la cuenta de cada persona: no cambiar el orden de las ranuras
ni el número de una pieza o de un color (`common/Hotspot/munecos.ts`); lo nuevo, siempre al final. Las piezas se dibujan en el
repositorio del mapa (`herramientas/arte/munecos/`), y los `.bin` de aquí salen de allí: no se tocan a mano.

### Hacer o cambiar un parche

1. Clonar la versión oficial: `git clone --depth 1 --branch v1.33.10 https://github.com/workadventure/workadventure.git`.
2. Aplicar en orden los parches anteriores y hacer un commit temporal.
3. Editar, y sacar el parche con `git diff` (o `git add -A && git diff --cached` si hay archivos nuevos).
4. Comprobar que toda la cadena aplica sobre una copia limpia (`git apply` de 01 a N).
5. La comprobación de tipos de verdad la hace `hotspot-comprobar.yml` en GitHub al subir una rama `oficina-v*` (la
   construcción de la imagen no comprueba tipos).

### Probar `tareas/` en local

```sh
cd tareas
node pruebas/google-falso.mjs &            # Google de mentira en :8412 (otro puerto: node pruebas/google-falso.mjs 8422)
TAREAS_DATOS=/tmp/t TAREAS_PUERTO=8413 TAREAS_URL=http://localhost:8413/tareas/ \
GOOGLE_CLIENT_ID=cliente-google GOOGLE_CLIENT_SECRET=secreto-google \
GOOGLE_AUTH_URL=http://localhost:8412/auth GOOGLE_TOKEN_URL=http://localhost:8412/token \
OIDC_SECRETO=x OIDC_REDIRECCIONES=http://localhost:9999/openid-callback CREW_ADMIN=admin@example.com \
node servidor/principal.js
# http://localhost:8412/usar?correo=… cambia con qué correo «entra» el Google de mentira
```

### Las pruebas de `tareas/`

Una por pantalla, en `tareas/pruebas/`. En el workflow cada paso arranca su propio servidor (con su carpeta de
datos y su puerto, ninguno repetido) y lo para al acabar; los comandos exactos están en
`.github/workflows/hotspot-tareas.yml` y la tabla, en `tareas/README.md` («Las pruebas»).

| Paso | Archivo | Puerto |
| --- | --- | --- |
| Probar el servidor | `curl` | 3999 |
| Probar el libro de cuentas | `libro.mjs` | 3991 |
| Probar el archivo | `archivo.mjs` | 3992 |
| Probar el tablón | `tablon.mjs` | 3993 |
| Probar cumpleaños y personaje | `cumple.mjs` (con `TAREAS_HOY` fijo) | 3994 |
| Probar la música | `musica.mjs` + `spotify-falso.mjs` | 3995 (3996 lo arranca la prueba) y 8614 |
| Probar el reproductor de la música | `reproductor.mjs` (los estados del reproductor, sin servidor ni navegador) | ninguno |
| Probar la pizarra | `pizarra.mjs` | 3997 |
| Probar el modo solo | `solo.mjs` (`?solo=1`, sin navegador) | 3990 |
| Probar el acceso de la oficina | `oficina-oidc.mjs` + `google-falso.mjs` (instala `openid-client`) | 3998 y 8412 |

Una prueba nueva lleva su puerto, su carpeta de datos y su registro propios. Y una pantalla nueva se enlaza en las
demás (pestañas de arriba, las mismas en las cinco pantallas, y menú de la cuenta, con los nombres de siempre: «Tablón
de tareas», «Libro de cuentas», «Pizarra», «Archivo» y «Música»), marcando cada enlace y la fila de pestañas entera con
la clase `otra-pantalla`: con `?solo=1` (como las abre el mapa desde un personaje o un objeto) no salen. El nombre de
la pantalla va siempre en la cabecera (`.nombre-app`). Detalles en `tareas/README.md` («Solo lo suyo»); lo vigila
`pruebas/solo.mjs`.
La fila de pestañas va en el mismo sitio en las cinco pantallas y el nombre no se corta: con 860 px o más, una fila con
el nombre a ancho fijo; de 601 a 859 px, dos filas (pestañas arriba, nombre debajo). Quien toque la cabecera la vuelve a
medir con un navegador de 600 a 1100 px, con y sin `?solo=1` (`tareas/README.md`, «La cabecera con pestañas, por anchos»).
Una hora dentro de una frase sale siempre de `laHora()` (`publico/app/util.js`): «desde la 1:08», «desde las 13:05».
Lo que se abre encima de una pantalla (ventanas, la ficha de una tarea, menús) pasa por `publico/app/capas.js`: el foco no
sale de ahí (el tabulador da la vuelta dentro), lo de detrás de una ventana queda inerte y «atrás» la cierra sin ensuciar el
historial. Una ventana nueva se hace con `ventana()` (`menus.js`), nunca a mano (lo vigila `pruebas/tablon.mjs`).
La pestaña «Cuentas» sale solo a quien puede ver el libro, y en directo en las cinco pantallas (`libro-pestana.js`).
La lista del tablón cabe siempre a lo ancho: de 721 a 1114 px esconde por orden las columnas menos importantes
(`@container lista` en `estilo.css`); quien añada o ensanche una columna tiene que rehacer esos cortes y volver a medir.
Nada de lo que escribe la gente (un título, un nombre, una etiqueta, un concepto, un nombre de archivo, con o sin
espacios) puede ensanchar la página ni empujar a lo de al lado: una caja de ancho fijo dentro de un `flex` lleva
`min-width: 0` y su texto se corta con «…» (entero en el `title`).
Un texto que se guarda con retraso (las notas de una tarea, una nota de la pizarra) pasa por `publico/app/guardado.js`:
se guarda también al cerrar o recargar la página. Un formulario con mensaje de error lo engancha con
`quitarErrorAlCorregir()` (`util.js`; lo vigila `pruebas/tablon.mjs`). Importar una descarga del propio libro no puede
cambiar nada (columna escondida «Id»; prueba de ida y vuelta en `pruebas/libro.mjs`).
El cartel de cumpleaños (`/tareas/cumples/`) y el puente (`/tareas/oficina/`) no se enlazan: solo los abre el mapa.

## El servidor (VPS en Hostinger)

- `/opt/workadventure`: WorkAdventure oficial con Docker Compose y Traefik v3 (`docker-compose.yaml`, `.env`).
  - El servicio `play` usa nuestra imagen `ghcr.io/nerva2026/hotspot-hq-play:latest`; `back`,
    `map-storage`, etc. son los oficiales de la misma versión.
  - `.env` tiene el acceso con cuenta: `OPENID_CLIENT_ID=oficina`, `OPENID_CLIENT_SECRET` (igual que
    `OIDC_SECRETO` del tablón), `OPENID_CLIENT_ISSUER=http://tareas:3000/cuentas`,
    `OPENID_WOKA_NAME_POLICY=force_opid`.
  - Traefik: el router `hq-entrada` (prioridad 1000) manda `/_/…` a la calle; la portada `/` la sirve
    `tareas` con prioridad 1100.
- `/opt/hotspot-tareas`: `docker-compose.yaml` del servicio `tareas` (en la red de Traefik, rutas `/`,
  `/cuentas`, `/tareas`), `.env` con las claves (Google, Spotify, OIDC, primer admin; permisos 600) y `datos/`
  (`tablon.json`, copias diarias en `copias/`, `clave-oidc.pem`, y de las pantallas: `pizarras.json` y `pizarra/`,
  `musica.json` y `archivo/`).
- Actualización sola cada 5 minutos: `/etc/cron.d/hotspot-oficina` (imagen `play`) y
  `/etc/cron.d/hotspot-tareas` (imagen `tareas`). Un push a esta rama llega solo a la oficina.
- Los paquetes de `ghcr.io` son públicos (si no, el servidor no puede descargarlos).

## Cosas de WorkAdventure que conviene saber

- El servidor `back` solo acepta salas `/~/…` y `/_/…`: las direcciones cortas (`/oficina`) son alias
  (parche 05).
- Muñecos: texturas de 96×128 (3×4 fotogramas de 32×32; filas abajo, izquierda, derecha, arriba).
- `WA.room.website.create` se coloca en píxeles del mapa; `WA.state` necesita objetos de tipo «variable»
  en el mapa; los iframes transparentes necesitan `color-scheme: dark` para no salir con fondo blanco.
- Google no deja entrar desde un marco (iframe): por eso el tablón abre Google en una pestaña si está
  dentro de la oficina.

## Pendiente (ideas, sin decidir)

- Audio y vídeo en grupo (LiveKit / TURN).
- Logo de verdad (`archivos/play/public/static/images/hotspot/marca.png` es provisional).
- Fase 2 de la interfaz retro (paneles claros, burbujas de chat).
- Error de la colección de entidades del editor de mapas (URL mal formada por la configuración).
