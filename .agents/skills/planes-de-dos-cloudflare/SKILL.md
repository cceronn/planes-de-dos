---
name: planes-de-dos-cloudflare
description: Prepara y verifica localmente una publicación de Planes de dos en Cloudflare Workers y D1. Úsalo para ensayar migraciones, comprobar el empaquetado o dejar listo el traspaso de publicación.
---

# Preparación de Cloudflare

- Trabaja sobre una base D1 local y revisa `wrangler.jsonc`, las migraciones nuevas respecto de la versión que se va a sustituir y las instrucciones vigentes del [README](../../../README.md).
- Ejecuta `npm run check`. Ensaya `npx wrangler d1 migrations apply DB --local` sobre estado aislado. Si hay una migración que modifica datos existentes, verifica también el recorrido desde el esquema previo con datos de ensayo representativos.
- Comprueba el paquete del Worker con `npx wrangler deploy --dry-run --outdir .wrangler/check`, tal como hace [CI](../../../.github/workflows/verificar.yml). Para el ensayo local de fotos y ubicación sigue el README y mantén los archivos generados dentro de `.wrangler/`.
- Entrega los comandos probados, el resultado y el punto del README que el usuario debe retomar para publicar. Distingue el respaldo y la preparación de D1 remotos del empaquetado local. El usuario ejecuta la publicación y cualquier escritura remota. Detén el ensayo antes de `--remote`, un despliegue real o un push que active el despliegue.
