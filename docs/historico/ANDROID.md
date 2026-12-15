# Planes de Dos para Android 1.0.0

## Publicar desde Windows

1. En GitHub Desktop abre cceronn/planes-de-dos, selecciona main y sincroniza con Fetch origin y Pull origin si aparece. Guarda antes los cambios locales. El paquete parte de la versión de tema morado del 15 de diciembre de 2026.
2. Extrae el ZIP de actualización dentro de la carpeta del repositorio. Combina las carpetas, sin borrar public ni migrations. Si hay ediciones posteriores en los mismos archivos, revisa las diferencias antes de reemplazarlos.
3. Verifica que public/.well-known/assetlinks.json aparezca entre los cambios. Conserva la base D1, sus migraciones y los secretos actuales. No incluyas la firma privada, contraseña ni APK. Haz Commit to main y Push origin.
4. Espera que Cloudflare termine. Conserva el comando de despliegue que ya tienes. Wrangler registra el Durable Object SQLite RoomLive con la migración room-v1. No hay cambios de esquema en D1.
5. Abre https://planes-de-dos.cceronnoguera.workers.dev/.well-known/assetlinks.json y verifica que aparezca com.cceronn.planesdedos con la huella del certificado. Debe responder JSON sin redirección. Si ves la web o un error, confirma que GitHub incluyó la carpeta .well-known y revisa el registro de despliegue.

## Instalar y probar

Comparte solo PlanesDeDos.apk por un canal privado. Requiere Android 8 o superior y conviene mantener Chrome actualizado. Abre el archivo en Android, autoriza esa fuente si hace falta y retira el permiso de instalación al terminar. El APK abre el sitio mediante una Trusted Web Activity. Si la validación del dominio falla puede aparecer la barra de Chrome. Si falta un navegador compatible se abre el enlace en el navegador disponible.

Entra con la cuenta existente. Chrome puede compartir su sesión con el APK, así que comprueba el usuario. La sesión dura 30 días. En el menú de avisos pulsa Activar avisos si aparece y permite las notificaciones del sitio y del navegador. El APK utiliza Web Push. Los avisos pueden aparecer bajo Chrome y abrir otra ventana. Si ya hay una PWA con los avisos habilitados en otro navegador, desactívalos allí para evitar duplicados. La base conserva un único registro por endpoint.

- Prueba con un teléfono en datos móviles y el otro en Wi-Fi. Crea un plan en Android, edítalo desde el iPhone y comprueba los cambios sin recargar. Los formularios abiertos posponen la actualización al cerrarse.
- Envía una señal en cada sentido con el receptor bloqueado, respetando los 30 segundos. Comprueba el aviso y su apertura.
- Revisa ubicación, selección de foto, ruleta y sorpresas. Para el álbum usen una cita real, pues marcarla realizada solicita un recuerdo.
- Prueba modo avión y reconexión. Las escrituras necesitan internet. Si una operación se interrumpe, revisa el estado antes de repetirla.

## Mantenimiento

El servidor envía únicamente avisos de actualización a sesiones autenticadas. Cada cliente consulta su estado privado. Con la app visible se hace una comprobación de respaldo aproximadamente cada minuto, o cada 15 segundos sin WebSocket. La ruleta conserva su propia sincronización. Las actualizaciones web llegan desde el mismo dominio.

Para cambiar el APK, abre android en Android Studio con SDK 35, JDK 17 y Gradle 8.9 (instalación local, sin wrapper incluido). Incrementa versionCode y versionName en app/build.gradle. Usa Build → Generate Signed Bundle / APK → APK → release con PlanesFirma.p12 y alias planes. La contraseña es la misma para almacén y clave. Alternativamente define PLANES_KEY con la ruta absoluta y PLANES_PASSWORD en tu entorno privado y ejecuta gradle :app:assembleRelease en android. Conserva la firma y contraseña fuera del repositorio. La compilación entregada se hizo directamente con Android SDK 35, ECJ, R8 y AndroidX Browser 1.8.0. El flujo Gradle queda para futuras compilaciones.

## Comprobaciones realizadas

Se comprobó la firma v2 y v3 del APK. Con Wrangler y Chromium locales se verificaron dos cuentas de prueba, actualización por WebSocket, botón Atrás, desconexión y reconexión, y coincidencia del JSON servido con el archivo del proyecto. También se ejecutaron las pruebas de ruleta, señales, sorpresas y estadísticas. Faltan las pruebas en dispositivos reales y la verificación del dominio publicado.
