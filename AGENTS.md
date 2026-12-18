# Planes de dos

## Qué es la app

Planes de dos es un cuaderno privado en español para una pareja. Sirve para guardar ideas de citas, elegir qué hacer juntos y recordar lo que ya vivieron. «Lo que nos queda por vivir» es el título de la web y el texto de la portada. Conserva el tono cálido, cercano y breve de «Nuestro rincón», «Nuestros planes» y «Nuestro álbum».

La portada pública permite entrar, activar o recuperar la cuenta y descargar el APK. La navegación principal aparece después de iniciar sesión. `public/app.js` arma el menú inferior, mueve paneles del HTML y cambia el encabezado según la vista. Revisa el DOM después de entrar cuando modifiques navegación o estilos.

| Entrada | Qué permite hacer |
| --- | --- |
| Inicio | Ver el tiempo juntos, el carrusel privado, el resumen de planes y las sorpresas. |
| Mapa | Explorar los planes con ubicación, consultar pines, centrarse por región y usar la ubicación del dispositivo. |
| Agregar plan | Abre el formulario desde el menú para crear una idea normal o preparar una cita sorpresa. |
| Nuestros planes | Consultar pendientes y realizados, editar los planes, revisar la próxima cita o elegir con «Que decida el destino». |
| Álbum | Ver recuerdos de planes realizados y abrir el libro para descargarlo en PDF. |

«Configuración» se abre desde la cabecera tras iniciar sesión y reúne las opciones de cuenta, instalación, avisos y lectura sin conexión. La lectura sin conexión se activa de forma voluntaria en cada dispositivo y se puede desactivar para borrar la copia local.

## Identidad visual

La interfaz tiene tema claro con violetas, fondos lavanda, tarjetas blancas redondeadas, sombras tenues y corazones en los puntos donde ya forman parte de la marca. Los títulos usan Georgia. El texto y los controles heredan `DM Sans` con `system-ui` como respaldo.

| Uso | Color vigente |
| --- | --- |
| Texto principal | `--ink` · `#39224f` |
| Acento, acciones principales y selección | `--violet` · `#7040af` |
| Violeta profundo de marca, portada, tema PWA y arranque Android | `#512b81` |
| Bordes de tarjetas y paneles | `--edge` · `#e6d9f4` |
| Fondo de la web | Gradiente `#f4edff` → `#fdfaff`, con resplandor `#eaddff` |
| Tarjetas y diálogos generales | `#ffffff`, con `--shadow` en las superficies principales |
| Campos de formulario | `#fdfaff` con borde `#dacbe8` |
| Foco visible de teclado | `#8550c2` con un aro blanco exterior |

Los tokens compartidos están en [`public/css/base.css`](public/css/base.css). [`public/violeta.css`](public/violeta.css) aplica el tema y ajusta la vista autenticada. El orden de estilos en [`public/index.html`](public/index.html) importa. Revisa también `cuaderno.css` para los paneles, `atlas.css` para el mapa y `destino.css` para la ruleta cuando cambies esas superficies. Para cambios de marca, revisa el color del tema en [`public/manifest.webmanifest`](public/manifest.webmanifest) y el tema de arranque de Android.

Para controles nuevos, reutiliza los botones, tarjetas y estados de foco existentes. Mantén visibles la selección y la retroalimentación de formularios. Respeta el área segura del menú inferior, la navegación por teclado y `prefers-reduced-motion`. Ajusta primero el componente que cambias y revisa el resultado a 390, 820 y 1440 px cuando afecte su distribución.

## Dónde modificar

| Área | Archivos de entrada |
| --- | --- |
| Portada, sesión en la web, menú y estado del cuaderno | `public/index.html`, `public/app.js`, `public/core/request.js` |
| Mapa Leaflet, selector de ubicación, agenda y carrusel | `public/cuaderno.js`, `public/lugares.js`, `public/citas.js` |
| Recuerdos, álbum y libro PDF | `public/recuerdos.js`, `public/libro.js`, `src/memories.mjs` |
| Citas sorpresa y ruleta | `public/app.js`, `public/destino.js`, `src/surprises.mjs`, `src/roulette.mjs` |
| Cuenta, sincronización, avisos y lectura sin conexión | `src/accounts.mjs`, `src/live.mjs`, `public/live.js`, `src/push.mjs`, `public/avisos.js`, `public/sw.js`, `public/offline.js` |
| API y persistencia | `src/worker.mjs`, `src/api.mjs`, `wrangler.jsonc`, `migrations/` |
| Instalación | `public/manifest.webmanifest` para la PWA, `android/` para la Trusted Web Activity y `public/descargas/` para el APK y sus metadatos |

La web usa HTML, CSS y módulos JavaScript. Cloudflare Workers sirve los archivos y la API. D1 almacena el estado y `RoomLive`, un Durable Object, sincroniza las sesiones por WebSocket.

## Comportamientos que hay que preservar

- Autoriza en el servidor el acceso a datos privados y comprueba la sala de la sesión. Las fotos del carrusel y las coordenadas privadas se entregan después de autenticar. Mantén las fotos, coordenadas, claves y respaldos privados fuera de los archivos públicos y versionados.
- Al cerrar o revocar una sesión deben dejar de funcionar tanto la API autenticada como su WebSocket. Si cambias estado compartido, prueba lo que ve la otra cuenta.
- Un plan puede existir sin fecha ni ubicación. Completarlo permite guardar recuerdos y reabrirlo conserva su historial. Si cambias persistencia, comprueba registros anteriores con las pruebas de migración.
- En una sorpresa, el contenido y el destino permanecen ocultos para quien la recibe hasta la revelación. Conserva esa regla en la API, el mapa y los avisos.

## Cómo trabajar en este repositorio

- Antes de editar, consulta en este `AGENTS.md` el contexto, los archivos y los comportamientos relacionados con la solicitud. Revisa el catálogo de skills disponible abajo y lee completo el `SKILL.md` de cada procedimiento aplicable, aunque el usuario no lo mencione. Si el cambio abarca varias áreas, aplica los procedimientos correspondientes juntos.
- Cuando se pida corregir o implementar, aplica el cambio y verifícalo. Cuando se pida revisar o diagnosticar primero, entrega hallazgos y propuesta antes de editar.
- Con Node 24 o posterior, usa `npm run check` para cambios de código. Para flujos que dependen de dos sesiones, emplea `npm run preview` y `npm run live` con D1 local. Consulta [README.md](README.md) y [CI](.github/workflows/verificar.yml) para el ensayo completo.
- La preparación de Cloudflare y Android se realiza en local. El usuario se encarga de publicar.
- En caso de diferencias con antecedentes de `docs/historico/`, consulta el código actual y el README vigente.

### Versionado y entrega

- Por cada solicitud que modifique el repositorio, incrementa la versión compartida al cerrar el conjunto de cambios. Lee el estado de Git, la versión en `package.json` y [CHANGELOG.md](CHANGELOG.md) antes de elegir el incremento. Usa `npm run version:app -- patch` para correcciones, mantenimiento y documentación, `-- minor` para funciones compatibles y `-- major` para cambios incompatibles. Haz un solo incremento por entrega.
- Describe los cambios bajo la versión nueva en `CHANGELOG.md` y ejecuta `npm run check`. El comando de versionado sincroniza la versión visible de web, PWA, TWA y lector sin conexión. Las consultas y los diagnósticos sin cambios de archivos conservan la versión actual.
- Si una entrega cambia código nativo o prepara un APK, alinea `versionName` en Gradle con la versión compartida e incrementa `versionCode` sobre el mayor código previo. Actualiza `public/descargas/version.json` y el APK juntos, mediante el script de Android y con un binario firmado verificado. Las entregas de web y PWA se ven también dentro de la TWA cuando carga la versión publicada.
- Cuando termines y pases las verificaciones, crea un commit local con los archivos de la entrega y la versión en el mensaje. Mantén fuera del commit los cambios ajenos. En la respuesta indica la versión, el hash corto del commit y el resultado de las comprobaciones. Si falta una comprobación o no se pudo crear el commit, dilo expresamente. La publicación y el push quedan a cargo del usuario.

### Skills del proyecto

| Solicitud | Skill que debes leer |
| --- | --- |
| Corregir o implementar cambios en la web o la API | [Cambios](.agents/skills/planes-de-dos-cambios/SKILL.md) |
| Verificar flujos, dos sesiones, WebSocket, interfaz móvil o CI | [Validación](.agents/skills/planes-de-dos-validacion/SKILL.md) |
| Preparar Cloudflare, D1 o migraciones | [Cloudflare](.agents/skills/planes-de-dos-cloudflare/SKILL.md) |
| Preparar o comprobar el APK, su firma o versión | [Android](.agents/skills/planes-de-dos-android/SKILL.md) |
| Cambiar acceso a fotos, coordenadas, sesiones, cachés o datos privados | [Privacidad](.agents/skills/planes-de-dos-privacidad/SKILL.md) |
