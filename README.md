# Planes de dos

Una sola lista privada con dos cuentas. Cada uno activa su cuenta una vez con un código diferente y elige su usuario y contraseña. Se admiten números solos y se conservan los ceros iniciales. El código de activación se usa únicamente al crear la cuenta.

## Primera publicación desde GitHub

1. En Cloudflare abre Storage & databases → D1 → Create database. Llámala planes-de-dos. Copia el Database ID y sustituye REEMPLAZAR_CON_ID_DE_D1 en wrangler.jsonc. Ese ID identifica la base y no es una contraseña.
2. En GitHub crea un repositorio privado llamado planes-de-dos. Extrae el ZIP y sube su contenido a la raíz de la rama main. Ahí deben quedar wrangler.jsonc y worker.mjs junto a las carpetas public y migrations.
3. En Cloudflare abre Workers & Pages → Create application, elige un Worker e importa el repositorio de GitHub. Autoriza acceso a este repositorio. Usa el nombre planes-de-dos, rama main y directorio raíz. Deja vacío el comando de compilación. En el comando de despliegue escribe:
   
   npx wrangler@4 d1 migrations apply DB --remote && npx wrangler@4 deploy
   
   La credencial del despliegue requiere permiso de edición de Workers y D1 para tu cuenta. Si Cloudflare solicita un subdominio workers.dev, elígelo para tu cuenta. Abre la URL HTTPS que Cloudflare muestre al terminar.
4. Dentro del Worker abre Settings → Variables and Secrets. Añade ACTIVACION_1 y ACTIVACION_2 como Secret con dos valores distintos, largos y privados. Puedes generarlos con el generador de tu gestor de contraseñas. Guarda y despliega los cambios. Los secretos permanecen fuera de GitHub.
5. Entra al enlace HTTPS y toca «Activar mi cuenta». Usa el primer código y elige tu usuario y contraseña. Comparte el enlace y el segundo código directamente con tu pareja. Ella hace lo mismo. Tras la activación basta con «Entrar» desde cualquier dispositivo. El nombre de usuario distingue mayúsculas y minúsculas.
6. Para probar el despliegue, crea un plan desde tu cuenta y ábrelo desde la de ella usando datos móviles. Un visitante sin sesión solo puede ver el formulario.

## Cambios posteriores

Clona el repositorio en GitHub Desktop, edita en VS Code, haz Commit to main y Push origin. Cloudflare publica desde esa rama. Para modificar la estructura de datos, añade una migración SQL con el siguiente número. Conserva las migraciones anteriores y el mismo Database ID para mantener los planes. Esta primera publicación crea un cuaderno vacío. Las cuentas y planes de la versión local de Windows se guardan aparte.
