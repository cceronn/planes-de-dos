# Planes de Dos · Instalación
Copia el contenido de esta carpeta en la raíz de tu repositorio. Conserva .git y tu configuración de Cloudflare. Sube los cambios a la rama de producción.
El comando de despliegue debe aplicar la migración 0005 antes de publicar.

    npx wrangler@4 d1 migrations apply DB --remote && npx wrangler@4 deploy

Las claves VAPID se generan al activar los avisos y se conservan en D1. Protege el acceso a D1 y sus copias. No publiques la clave privada. No necesitas configurar secretos nuevos.
En iPhone con iOS 16.4 o posterior abre Safari, Compartir, Añadir a pantalla de inicio y activa Abrir como app web si aparece. En Android abre Chrome, menú, Instalar aplicación o Añadir a pantalla de inicio.
En cada teléfono abre la app desde el icono, inicia sesión y despliega «Instalar y recibir avisos». Activa los avisos, acepta el permiso y pulsa Enviar prueba. Luego crea un plan con una cuenta y edítalo con la otra. Verifica que solo reciba el aviso quien no hizo el cambio.
Los avisos dependen de internet, el permiso y una sesión válida. Al cerrar sesión o expirar (30 días), inicia sesión y vuelve a activar los avisos. No hay modo sin conexión. Si el permiso está bloqueado, habilítalo en los ajustes del teléfono. La confirmación de envío indica aceptación por el servicio, no recepción garantizada.
