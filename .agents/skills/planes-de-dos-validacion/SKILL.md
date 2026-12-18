---
name: planes-de-dos-validacion
description: Verifica Planes de dos en local con las pruebas del repositorio, dos sesiones, WebSocket y vistas adaptables. Úsalo para ensayar flujos, comprobar regresiones o revisar resultados de CI.
---

# Validación de Planes de dos

- Desde la raíz y con Node 24 o posterior, ejecuta `npm run check` para sintaxis, rutas, integridad del APK, comprobaciones estáticas de privacidad y pruebas. Usa `npm run lint` si estás reproduciendo el paso correspondiente de CI.
- Para integración, aplica `npx wrangler d1 migrations apply DB --local` y abre `npm run preview`. El simulador usa cuentas de ensayo en `http://127.0.0.1:8791`. Si otro proceso ya ocupa ese puerto, verifica que sea la vista previa de este proyecto antes de usarlo. Cierra la vista previa que hayas iniciado al terminar.
- Ejecuta `npm run live` contra la vista previa para comprobar que una sesión recibe los cambios de la otra y que cerrar sesión revoca tanto la API como el WebSocket. El ensayo escribe un plan en la base local. Usa perfiles o contextos de navegador separados si repites la prueba manualmente.
- Para interfaz, usa `node scripts/ui.mjs` después de iniciar la vista previa y ejecutar `npm run live`, que prepara las cuentas del ensayo. Consulta el [flujo de CI](../../../.github/workflows/verificar.yml) para la versión de Playwright y Chromium. El script revisa 390, 820 y 1440 px. Comprueba manualmente el flujo afectado cuando dependa de geolocalización, carga efectiva de fotos, service worker o interacción que el script no cubra.
- Para mapa, carrusel o álbum, parte de los datos de prueba y sigue el [ensayo aislado](../../../README.md#ensayo-aislado) si el caso necesita datos privados locales. Indica qué flujo ejecutaste y cuáles dependen de datos, dispositivos o herramientas que faltan.
