---
name: planes-de-dos-cambios
description: Diagnostica, corrige o implementa cambios en la web y la API de Planes de dos. Úsalo para errores y mejoras en planes, mapa, álbum, avisos, sesiones o sincronización.
---

# Cambios en Planes de dos

- Ante «arregla», «corrige» o «implementa», aplica el cambio y ejecuta las comprobaciones pertinentes. Ante «diagnostica», «revisa» o «muéstrame la propuesta primero», reúne evidencia y entrega causa probable, archivos afectados y verificación propuesta antes de editar.
- Usa [README.md](../../../README.md) y el código actual como referencia. `public/` contiene la web, `src/worker.mjs` es la entrada del Worker y `src/api.mjs` despacha la API. Para comportamiento compartido y persistencia, sigue el flujo hasta el módulo de dominio y las migraciones de D1.
- Para mapa y carrusel, empieza en `public/cuaderno.js`. Sigue la obtención de estado, coordenadas o imágenes hasta la API cuando el síntoma dependa de la sesión. Para sesiones y sincronización, revisa `src/accounts.mjs`, `src/live.mjs` y `public/live.js` según el síntoma.
- Si tocas planes completados, conserva la asociación de recuerdos al reabrir y la compatibilidad con registros históricos. Para cambios de estado, comprueba los efectos en la otra sesión cuando el flujo se comparte.
- Ejecuta la prueba existente más cercana con `node --test tests/archivo.mjs`, sustituyendo el nombre por el archivo real. Usa `npm run check` antes de cerrar cambios de código. Si el resultado depende de WebSocket o de la interfaz móvil, sigue [Validación](../planes-de-dos-validacion/SKILL.md) para el escenario pertinente.
