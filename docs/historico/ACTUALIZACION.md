# Planes de dos · Conexión y Android

Combina el contenido de este ZIP con tu repositorio. Conserva .git, las migraciones, los secretos, la firma y la base de datos actuales. Haz commit y push a main. No hay cambios de esquema ni de comando de despliegue. La sincronización requiere mantener RoomLive en wrangler.jsonc.

## En ambos teléfonos

Abre el sitio conectado tras el despliegue y vuelve a abrirlo para que el nuevo service worker tome el control. En Cuenta y avisos activa Leer sin conexión solo en equipos personales. Espera el mensaje de copia lista. Pon el teléfono en modo avión, cierra y abre la aplicación. Aparecerá un lector de pendientes y álbum. El enlace Ver copia también aparece si pierdes la red con la app abierta. Vuelve a conectar para editar. No se guardan cambios pendientes, mapas, rutas, avisos ni sorpresas sin revelar.

La copia local es opcional y no está cifrada por la aplicación. Incluye hasta 12 fotos recientes. Se renueva con el estado recibido y deja de abrirse a los 7 días o al vencer la sesión, lo que ocurra antes. Se elimina al detectar el vencimiento al leer, al desactivar, al cerrar sesión o al recibir un 401 de estado. El navegador puede borrar datos antes. Una revocación remota requiere conexión para detectarse. No equivale a una copia de respaldo.

Prueba con ambas cuentas abiertas. Crea un plan en un teléfono y comprueba que aparezca en el otro. Si hay un diálogo abierto, la actualización se aplica al cerrarlo. Prueba también desconectar y reconectar. Los WebSockets existentes tienen reintentos y comprobaciones HTTP de respaldo.

## Android

La descarga mantiene el APK firmado 1.0.1 (código 2). En Cuenta y avisos pulsa Ya instalé la v1.0.1 solo si esa es tu versión. Se recuerda en ese navegador. Buscar actualizaciones consulta public/descargas/version.json. Se revisa también al iniciar, al reconectar y periódicamente en primer plano. Más tarde pospone el aviso un día. Descargar nunca equivale a instalar.

El código Android está preparado para 1.0.2 (código 3). Para publicarlo, compila release con la misma firma y alias de ANDROID.md. Verifica la firma y prueba instalar encima de 1.0.1 sin desinstalar. Copia el nuevo APK en public/descargas/PlanesDeDos.apk y actualiza public/descargas/version.json en el mismo commit con {"code":3,"version":"1.0.2","notes":"Detección de versión al abrir desde Android."}. No publiques el cambio de versión antes de tener el APK firmado. Abre desde el icono después de instalar. El parámetro androidBuild sirve solo para la interfaz, nunca para autenticación.

Ejecuta node --test test-*.mjs con Node 26 para las pruebas locales. Las nuevas pruebas usan simulaciones de navegador y red.
