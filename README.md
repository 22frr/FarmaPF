# PharmaFlow

Extensión local de Chrome para ayudar a organizar recetas PAMI y asignar unidades desde Kellerhoff. El documento, el padrón y las asignaciones permanecen en el almacenamiento local de la extensión.

## Estado inicial

Incluye el esqueleto Manifest V3, editor local, guardado automático, impresión, limpieza confirmada, bloques de afiliados, AYER, generación de listado y un adaptador inicial de Kellerhoff aislado del editor.

La integración real queda pendiente de inspeccionar el HTML autenticado. El detector actual es una base de prueba y no debe considerarse selector definitivo.

## Instalar durante el desarrollo

1. Abrir `chrome://extensions`.
2. Activar **Modo de desarrollador**.
3. Elegir **Cargar descomprimida**.
4. Seleccionar la carpeta del proyecto.

## Privacidad

No hay servidor, telemetría ni sincronización. La extensión necesita acceso a las páginas de Kellerhoff para insertar el indicador P. El almacenamiento local del navegador no garantiza cifrado frente a otros usuarios de Windows. Usar primero datos ficticios y autorizar el uso de datos reales en la computadora de la farmacia.
