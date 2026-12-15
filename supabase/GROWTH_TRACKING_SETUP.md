# Seguimiento diario de crecimiento

El seguimiento reutiliza Gemini mediante `instagram-growth-tracking`; la clave `GEMINI_API_KEY` y el modelo `GEMINI_MODEL` permanecen en los secretos de Supabase. La función valida la sesión, la propiedad de la cuenta y la estructura de la respuesta. Las cifras y el progreso se calculan en el navegador; cada recomendación y tarea debe apuntar a un hecho recibido y el texto de la evidencia se construye a partir de ese hecho. La IA sigue siendo probabilística y sus propuestas requieren revisión humana.

El historial y los objetivos actuales están asociados a la cuenta **en el navegador**, no en una base compartida. Los cambios de meta requieren confirmación, mantienen la meta original y registran el valor anterior y el nuevo. Las tareas conservan su estado y se puede descargar un archivo JSON con el resumen, los planes y los eventos disponibles. No se pueden recuperar eventos anteriores a la implantación que no hubieran sido registrados. El archivo se descarga al pulsar el botón, no se escribe automáticamente en una ruta del ordenador.

La aplicación intenta generar un análisis al abrir Resumen como máximo una vez por día de Madrid cuando hay sesión y datos disponibles. Reutiliza el análisis guardado para ese día; «Actualizar análisis» solicita otro explícitamente. Si la IA falla, el panel lo indica y no se inventan tareas. Las publicaciones que aparecen en la agenda no se publican ni autorizan por esta función. La validez de datos manuales y la cobertura del historial importado no están garantizadas; métricas acumuladas no son una serie diaria.

## Limitación de ejecución programada

Existe una plantilla de `pg_cron`/`pg_net` para propuestas (`schedule-daily-proposals.sql`), pero una función programada no puede leer los objetivos y el historial de `localStorage` del navegador. Por eso esta versión **no se ejecuta con el navegador cerrado** ni puede garantizar el cierre diario, el acceso desde otros dispositivos o la recuperación si se borran los datos del navegador.

La solución compatible más sencilla es trasladar metas versionadas, datos manuales, tareas, análisis e historial a tablas Supabase con RLS por cuenta y escritura transaccional; después crear un trabajo `pg_cron`/`pg_net` usando Vault y una función autenticada para generar como máximo un análisis por cuenta y fecha de Madrid. La migración debe incluir copia de los datos locales existentes y deduplicación, controles de cuota y reintentos. No activar el trabajo ni modificar permisos sin revisar el proyecto y la facturación de Gemini.

## Despliegue y comprobación

Desplegar únicamente `instagram-growth-tracking`, comprobar los secretos existentes sin mostrarlos y verificar con una cuenta autorizada: generación, reutilización en el mismo día, actualización manual, estados persistentes de tareas y rechazo de referencias inexistentes. Probar también el caso de cuota agotada y la exportación del historial. No se requieren cambios en las tablas para esta versión local.
