---
name: planes-de-dos-privacidad
description: Revisa y corrige la protección de fotos, coordenadas y datos de sesión en Planes de dos. Úsalo para comprobar acceso autenticado, separación entre salas o manejo de información privada en archivos y cachés.
---

# Privacidad de Planes de dos

- Revisa `src/api.mjs` y `src/http.mjs` para confirmar dónde se exige una sesión válida y cómo se limita la galería a la sala de esa sesión. Comprueba la entrega de coordenadas en el estado autenticado y el comportamiento al cerrar sesión.
- Revisa `public/`, el flujo del carrusel y el service worker si el cambio puede exponer imágenes o coordenadas en archivos estáticos o cachés. Verifica `Cache-Control: private, no-store` para la galería y `no-store` para el estado de la API.
- Usa `tests/test-api.mjs`, `tests/test-live.mjs` y `npm run check` según el flujo. Verifica con datos sintéticos el rechazo sin sesión, la revocación y el aislamiento entre salas cuando corresponda.
- El [README](../../../README.md) documenta que el historial anterior contiene material privado. Mantén el repositorio privado y los respaldos, exportaciones D1 y SQL privados fuera de los archivos versionados. En diagnósticos y pruebas comparte rutas y resultados sin mostrar fotos, coordenadas privadas, cookies ni claves de activación.
- Si el usuario pide una revisión, entrega hallazgos y propuesta antes de editar. Si pide corregir una exposición, aplica y verifica la corrección en local. Distingue qué queda protegido en el código actual de lo que pueda persistir en historial o copias previas.
