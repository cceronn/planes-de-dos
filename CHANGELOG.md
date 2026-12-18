# Historial de versiones

## [1.11.5]

- La web, la PWA, los avisos y el código de Android adoptan el nombre «Lo Nuestro».
- Se incluye el APK firmado de Android 1.11.5 (código 5), con el certificado de la app existente. La descarga se presenta como LoNuestro.apk.

## [1.11.4]

- La prueba de interfaz espera la foto actual del álbum durante las actualizaciones en vivo.

## [1.11.3]

- La migración de fotos reintenta consultas de D1 interrumpidas mediante actualizaciones condicionadas.

## [1.11.2]

- La migración de fotos reintenta las transferencias a R2 cuando se interrumpe la conexión.

## [1.11.1]

- El álbum, el mapa y el libro comparten una cola de carga de fotos con reintentos.
- Las fotos nuevas se suben individualmente al almacenamiento privado R2. Al editar se conservan las fotos existentes por referencia.
- Se prepara una migración verificable de fotos antiguas y se ocultan los parámetros de consulta en los registros del Worker.

## [1.11.0]

- El corazón flotante abre un historial privado de señales con burbujas, horas y separadores por día.
- La barra inferior despliega las señales disponibles. Se envían al tocarlas y cada persona puede enviar otra después de cinco segundos.
- El historial se actualiza entre sesiones y conserva las señales de los últimos 30 días. Los contadores anteriores se conservan sin crear mensajes históricos.

## [1.10.0]

- El formulario de recuerdos reúne cómo te sentiste y qué te gustó en una pregunta. Las sugerencias y lo que no te gustó son opcionales para ambos.
- La campana muestra las citas pendientes de responder. Cada persona puede elegir cuál responder y dejar las demás para después.
- En celulares y tabletas, el álbum muestra los nombres de las citas y permite desplegar sus fotos. En computadores, muestra las fotos directamente.

## [1.9.0]

- «Configuración» reúne la cuenta, los avisos del dispositivo, la descarga del APK y la lectura sin conexión.
- Puedes cambiar el nombre de usuario y la contraseña con tu contraseña actual. Al cambiar la contraseña, las demás sesiones de tu cuenta se cierran.

## [1.8.0]

- Primera versión registrada para la experiencia compartida de Planes de dos. La web, la PWA y la app Android muestran la versión de la interfaz. El lector sin conexión muestra la versión que quedó guardada.
- «Cuenta y avisos» muestra la versión del APK registrado en Android. El candidato para compilar es `1.8.0` (código `4`). El APK firmado incluido en el repositorio es `1.0.1` (código `2`).
- Se incorporaron las instrucciones del proyecto, cinco skills y un comando para incrementar y verificar la versión de la app.

## Cambios anteriores al versionado de web y PWA

| Evidencia en Git | Qué se incorporó |
| --- | --- |
| `435eea0` a `b70b4ad` | Primera web, inicio de sesión, mapa, agenda, regalo y primeros recuerdos. |
| `ba31507` a `580ac64` | Cambios de cuenta y contraseña, álbum violeta y correcciones al subir fotos. |
| `4f70770` a `c8f818d` | Instalación como PWA, notificaciones y rediseño violeta. |
| `8492bbe` a `bb17623` | Citas sorpresa, ruleta, mensajes, estadísticas y mejoras del mapa. |
| `c35b7b3` a `51d02ee` | Android, avisos, descarga del APK, sincronización en tiempo real, álbum y ajustes de ubicación. |
| `87905f2` a `79fcac8` | Galería y ubicación privadas, preservación de recuerdos al reabrir planes, verificación de migraciones, sesiones y correcciones del mapa. |

### Versiones previas de Android

- `1.0.0` (código `1`). Primera configuración de la app Android.
- `1.0.1` (código `2`). Mejoras en los avisos. Es el APK firmado incluido en esta versión del repositorio.
- `1.0.2` (código `3`). Se preparó en Gradle. El APK incluido siguió siendo `1.0.1`.
