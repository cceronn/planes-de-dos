# Planes de dos

El Worker se inicia desde `src/worker.mjs`. La web vive en `public/`. Las migraciones están en `migrations/` y los ensayos en `tests/`. Consulta [CHANGELOG.md](CHANGELOG.md) para la versión compartida y el estado del APK firmado.

## Antes de publicar

No subas esta rama a un servicio que despliegue automáticamente hasta preparar D1. El inicio de sesión muestra una portada. El carrusel y las coordenadas se cargan en una sesión válida desde D1. Los once JPEG y la ubicación se recuperan del commit original únicamente desde tu equipo. No publiques .wrangler, archivos SQL privados ni respaldos. Conserva privado el repositorio. El historial anterior contiene fotografías y la ubicación. Cambiar la rama publicada no elimina las copias históricas o cachés externas.

Usa Node 24 o posterior y una copia Git completa que contenga el commit inicial. Desde la carpeta del repositorio ejecuta en CMD

```bat
npm ci
npm run check
node scripts/private.mjs
```

El último comando reconstruye y compara cada foto byte a byte en SQLite. Genera .wrangler/private.sql y no modifica Cloudflare. Si parte de un respaldo separado, también acepta una carpeta con casa.json (lat y lon) y fotos/01.jpeg hasta 11.jpeg.

## Ensayo aislado

```bat
npx wrangler d1 migrations apply DB --local
npx wrangler d1 execute DB --local --file=.wrangler/private.sql
npm run preview
```

En otra terminal, `npm run live` prueba dos sesiones locales, actualización y cierre. La vista previa usa cuentas de ensayo, aisladas de producción. No la expongas a la red. En el navegador comprueba ingreso, regalo, carrusel, mapa, edición y álbum. La automatización de GitHub añade tres anchos de pantalla y revisión del APK. El envío real con los teléfonos requiere una prueba posterior.

## Preparación remota y publicación

Tras validar el ensayo, verifica con `npx wrangler whoami` que estés en tu cuenta. Comprueba en wrangler.jsonc que DB corresponde a tu instancia de planes-de-dos. Evita editar planes durante la migración.

```bat
node scripts/prepare-remote.mjs --remote
```

Este paso modifica D1. Genera primero una exportación privada y un resumen SHA-256 en .wrangler, aplica las migraciones pendientes y carga las fotos sin sobrescribir filas existentes. Compara cantidades de partes y tamaños, y comprueba la presencia de la casa. Detente si aparece un error. Guarda el respaldo fuera del repositorio en un sitio protegido. Verifica la restauración en una base aislada antes de depender de la copia. El script no publica el Worker.

Con la preparación terminada y la rama probada puedes incorporar el cambio al despliegue automático existente desde CMD

```bat
git switch main
git merge --ff-only mejoras-tecnicas
git push origin main
```

El comando de Cloudflare puede seguir siendo `npx wrangler@4 d1 migrations apply DB --remote && npx wrangler@4 deploy`. Las claves ACTIVACION_1 y ACTIVACION_2 se mantienen como secretos de Cloudflare. No las cambies durante esta actualización. También sirven para recuperar la contraseña.

## Regreso y compatibilidad

Antes de fusionar, `git switch main` recupera el código original. La migración 0012 es compatible con las columnas anteriores y no borra recuerdos. Restablecer el código antiguo volvería a servir las fotos públicamente. Si debes revertir en producción, ten en cuenta esa exposición y las escrituras posteriores al respaldo. No restaures una base antigua sobre la actual de forma automática.

Los recuerdos de citas reabiertas quedan asociados a archived_completions. Para los registros que ya estaban desvinculados se mantiene la fecha histórica desconocida. Borrar definitivamente el plan sigue eliminando sus recuerdos por cascada. Las fotografías del álbum conservan el formato existente. No se requiere R2 ni un nuevo servicio.

## Mantenimiento

- La versión visible de web y PWA viene de `package.json`. `npm run version:app -- patch` sincroniza sus indicadores y el lector sin conexión. Para cambios de funcionalidad o compatibilidad se puede usar `minor` o `major`. Registra la versión en `CHANGELOG.md` y ejecuta `npm run check`.
- `npm test` ejecuta pruebas sin conectarse a producción. `npm run lint` y `npm run format` utilizan versiones concretas de ESLint y Prettier.
- Para verificar un APK publicado usa `node scripts/android.mjs RUTA_BUILD_TOOLS` con Java y las herramientas del SDK de Android.
- Para una versión nueva usa `node scripts/android.mjs RUTA_BUILD_TOOLS RUTA_APK "Notas de la versión"`. Comprueba firma, paquete, versión ascendente y coincidencia con Gradle antes de actualizar el binario y su JSON. Revisa ambos con Git.
- Los documentos en docs/historico son antecedentes de la instalación original. Esta guía prevalece para la nueva estructura.
