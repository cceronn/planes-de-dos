---
name: planes-de-dos-android
description: Prepara y verifica localmente el APK de Planes de dos. Úsalo para revisar versión, firma, paquete, enlace de aplicación o actualizar el APK y sus metadatos como candidato local.
---

# Preparación de Android

- Revisa la sección de mantenimiento del [README](../../../README.md). Lee `android/app/build.gradle`, `public/descargas/version.json` y `public/.well-known/assetlinks.json` para obtener versiones y firma vigentes.
- Para comprobar el APK incluido, ejecuta `node scripts/android.mjs "RUTA_BUILD_TOOLS"` con Java y la carpeta de Android SDK Build Tools. El script verifica firma, paquete, versión y SHA-256 contra los archivos del proyecto.
- Si el usuario pide preparar una nueva versión y hay un APK firmado con sus notas, ejecuta `node scripts/android.mjs "RUTA_BUILD_TOOLS" "RUTA_APK" "Notas de la versión"`. Antes de escribir, el script comprueba que el código de versión aumente y coincida con Gradle. Revisa que `public/descargas/PlanesDeDos.apk` y `version.json` cambien juntos. Vuelve a ejecutar la verificación del APK y `npm run check`.
- Informa qué APK verificaste y si hubo prueba en un dispositivo. Si falta el archivo firmado o la herramienta de firma, indica qué comprobación quedó pendiente. El candidato se entrega localmente para que el usuario lo publique.
