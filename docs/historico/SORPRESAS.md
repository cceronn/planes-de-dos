## Citas sorpresa

Copia los archivos en la raíz de tu repositorio conservando .git. Mantén la base DB y los secretos actuales. El comando de despliegue es

    npx wrangler@4 d1 migrations apply DB --remote && npx wrangler@4 deploy

0006.sql agrega columnas, una tabla y un disparador. El Worker revisa los avisos cada minuto. Verifica el cron en Cloudflare y vuelve a abrir la app en ambos teléfonos para actualizar el service worker.

Prueba con una revelación a tres minutos y ambas cuentas conectadas. Comprueba que el segundo usuario solo vea las indicaciones. Al abrir, comprueba el aviso en el primer teléfono, el destino en el mapa si hay pin y la insignia en pendientes. Para probar el aviso de 24 horas, programa a 24 horas y tres minutos. Si falta menos de un día al programar, se omite ese recordatorio. Se necesita una sesión vigente y avisos activos. La entrega depende del servicio push.

Una sorpresa ocupa el cupo hasta que se abre o cancela. Solo se puede cambiar la hora o cancelar mientras está bloqueada. El nombre, la carta, las notas y el destino se comparten al abrir. Las indicaciones se conservan en las notas. La fecha de realización no se fija.

Pruebas locales con Node 24 desde la raíz

    node test-surprises.mjs
