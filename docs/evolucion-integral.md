# Evolución de RADAR

Rama local `feature/radar-evolucion-integral` a partir de `5ea1dce`. El trabajo se organizó en cuatro bloques. Primero se revisaron las cuentas y la autenticación, después los componentes de interacción, los datos y la composición de Resumen, y finalmente la agenda y la ejecución programada. La intervención sobre la cuenta de prueba se verificó por separado.

## Resultado

La bienvenida presenta el recorrido desde el análisis hasta la planificación. Resumen da prioridad a las cifras, la comparación de publicaciones y las próximas decisiones. El registro diario y los objetivos quedan juntos. La agenda comparte la información con Publicaciones y distingue programación, autorización y envío.

| ID | Estado | Implementación | Verificación y límites |
|---|---|---|---|
| R01 | Completado | Bienvenida ilustrada sin porcentajes ficticios, movimiento reducido y mensaje exacto de credenciales. | Inspección en móvil y escritorio. Formularios vacíos, credenciales incorrectas, fallo técnico y acceso con respuestas de prueba. |
| R02 | Parcialmente completado | Cuenta activa de solo lectura, sincronización por cuenta, selector persistente, alta, reautorización vinculada al perfil, desvinculación y borrado con protección de la principal. | Navegador con dos cuentas, cambio durante la sincronización, reintento y cancelación. Permisos y borrado en SQL aislado. Falta desplegar y verificar OAuth y sincronización contra Meta. |
| R03 | Completado | Cierre exterior y Esc en capas, devolución del foco, teclado en diálogos y protección de formularios. | Interacción con perfil, gestión, confirmación anidada, detalles y gráfica. La cancelación no envió solicitudes. Los avisos nativos de descarte dependen del navegador. |
| R04 | Completado | Cabecera breve con ilustración vectorial. | Comparación visual de altura, lectura y espacio disponible. |
| R05 | Completado | Cuatro indicadores sin tarjetas anidadas. Diferencia entre cero, ausencia y datos parciales. Saldo entre dos lecturas del período. | Pruebas de cálculo, lecturas insuficientes y cambio de cuenta. Los ceros antiguos sin metadatos conservan la ambigüedad original hasta resincronizar. |
| R06 | Completado | Gráfica independiente con histórico, días, semanas, referencia, meses disponibles, detalle y diferencias respecto a la media. | Cálculo, fechas, media cero, selección táctil y por teclado. Se probaron 1.100 puntos con media 549,5 y acceso al último punto. |
| R07 | Completado | Mes actual destacado con texto, estilo y marca accesible. | Pruebas de calendario y revisión de las barras en varias anchuras. |
| R08 | Completado | Títulos, iconos, enlaces y separación uniformes. | Inspección de Resumen en escritorio, tableta y móvil. |
| R09 | Completado | Podio con posición, trofeo y tonos oro, plata y bronce. Conserva la ordenación por interacciones. | Revisión de vistas previas, métricas y distribución en tableta y móvil. |
| R10 | Completado | Reconocimientos visibles agrupados por publicación. | Pruebas de máximos, empates y varios logros en una misma pieza. |
| R11 | Parcialmente completado | Agenda común de imágenes y vídeos, enlace al editor, versiones, almacenamiento privado, autorización persistente y ejecutor programado. | Alta, edición, enlace y autorización en navegador con servicios simulados. SQL aislado y pruebas del ejecutor. Pendientes despliegue, permisos, activación y verificación externa. Sin envíos reales. |
| R12 | Completado | Objetivos mensuales con diana, acción de añadir y persistencia local por cuenta. | Alta, edición, borrado y persistencia en navegador. |
| R13 | Completado | Registro diario compacto y desplegable. | Guardado y comprobación del resultado por cuenta en navegador. |
| R14 | Completado | Familia SVG común para métricas, navegación, formatos y acciones. Se conservaron vectores coherentes existentes. | Revisión de código, inspección de vistas principales y análisis automático de accesibilidad. No se recorrió cada combinación de estados externos. |
| R15 | Completado | Registro manual inmediatamente antes de objetivos en el orden del documento. | Comprobación de estructura e inspección visual. |
| R16 | Completado | Eliminación real de `demodawwork` en la base de RADAR vinculada al proyecto. | Se comprobó nombre exacto, identificador, propietario, relaciones y protección de la principal. Tras el borrado se verificaron cero coincidencias y cero referencias en las 14 tablas con cuenta. La principal sigue conectada. |

## Criterios de producto y datos

- Se conservaron la paleta Retorika y la tipografía del sistema. El podio usa jerarquía tipográfica y color. En móvil el orden de lectura sigue la clasificación. Las pautas de mantenimiento están en [AGENTS.md](../AGENTS.md).
- Las interacciones son acumuladas. El intervalo filtra por fecha de publicación. La media incluye los puntos que tienen al menos un dato de interacción. Las cifras incompletas se señalan y una media cero impide calcular un porcentaje. El gráfico tiene una entrada de tabulación, flechas, Inicio, Fin e Intro.
- Resumen pagina el histórico almacenado en RADAR. La sincronización existente solicita una página de hasta 100 publicaciones a Instagram por ejecución. No garantiza todo el archivo de la plataforma. Los metadatos de disponibilidad y actualización se incorporan al sincronizar con la nueva versión.
- El saldo es la diferencia entre el último recuento y el primero dentro del intervalo, sin extrapolar días ausentes. Los objetivos, las métricas manuales y los borradores locales dependen del navegador y la cuenta.
- La eliminación de la cuenta de prueba retiró dos registros de métricas, dos diagnósticos y un token asociados. El perfil externo de Instagram queda intacto. Si el identificador guardado deja de existir, RADAR elige una cuenta disponible con preferencia por la principal.

## Evidencias de validación

**Pruebas automatizadas.** Compilación con `npm run build`, análisis con `npm run lint` y 47 pruebas con `node --test tests/*.test.mjs`. Deno verificó los tipos de las ocho funciones indicadas abajo. En PostgreSQL aislado con PGlite se probaron las migraciones sobre una base de prueba, incluidas la protección de la principal, propiedad, desvinculación, fecha, zona, actividad del ejecutor, invalidación al editar, reserva única y finalización. Quedan ocho advertencias de lint relacionadas con efectos, dependencias y Fast Refresh, y un aviso de Vite por el paquete principal de unos 707 kB antes de comprimir.

**Interacción en navegador.** Playwright controló Chromium contra Vite local con datos aislados y respuestas de servicios simuladas. Se ejercitaron clics, tacto emulado, teclado, recarga, formularios, menús y enlaces. Axe no detectó incidencias en los estados analizados de acceso, Resumen, Audiencia, Publicaciones, Gestión de contenidos, Radar y la confirmación de cuenta. Estas pruebas no certifican todos los estados ni sustituyen el uso de un lector de pantalla.

**Inspección visual.** Se compararon capturas antes y después y se revisaron composiciones a 390, 768, 1024, 1440 y 1920 px, con una comprobación adicional a 320 px. Se ajustaron contraste, navegación, anchuras, jerarquía y podio. No se detectó desbordamiento horizontal de página. El gráfico permite desplazamiento interno con series largas.

**Pendiente de validación externa.** Las pruebas de navegador y PostgreSQL se ejecutaron con herramientas temporales fuera del repositorio. La comprobación de la eliminación sí se hizo en el proyecto vinculado. No se desplegaron cambios de infraestructura ni se publicó contenido. Queda la prueba de integración con credenciales, almacenamiento y permisos reales. No se probaron Safari ni dispositivos físicos.

## Despliegue de cuentas y publicaciones

1. Sobre la base con las migraciones previas de RADAR, aplicar en orden [controles de cuenta](../supabase/migrations/20261215_account_controls.sql) y [órdenes de publicación](../supabase/migrations/20261216_publication_orders.sql). Revisar previamente el historial del entorno elegido.
2. Desplegar la interfaz y las funciones `instagram-manage`, `instagram-sync`, `instagram-oauth-start`, `instagram-oauth-callback`, `instagram-direct-oauth-start`, `instagram-direct-oauth-callback`, `demo-instagram-link-start` e `instagram-publish`.
3. Configurar el permiso de publicación de Meta del flujo avanzado y renovar la autorización. Consultar la [documentación de publicación de Meta](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api?entity=request-23987686-ab559ffb-8e2c-4b0a-b43a-5737b6d2f672). La publicación automática requiere una cuenta avanzada y un archivo JPEG, MP4 o MOV compatible. Para material de Drive se debe adjuntar el archivo en el editor. Los archivos de borradores locales pueden requerir nueva selección al recargar.
4. Configurar `RADAR_PUBLISH_SECRET` solo en servidor y el mismo valor en Vault como `radar_publish_secret`. Guardar la URL base del proyecto en Vault como `radar_project_url`. Habilitar Cron y pg_net, instalar [la tarea periódica](../supabase/schedule-publications.sql) y activar `RADAR_PUBLISH_ENABLED=true` únicamente en el entorno preparado. Verificar la actividad del ejecutor antes de autorizar.
5. Validar en un entorno controlado la identidad devuelta por OAuth, sincronización, lectura de miniaturas privadas, edición y cancelación. El sistema exige actividad del ejecutor en los últimos tres minutos. La autorización guarda una orden futura y los cambios relevantes la invalidan. La zona predeterminada es Europe/Madrid.

La tarea programada reserva una orden por minuto. Una orden con más de diez minutos de retraso pasa a fallo. Un envío sin confirmación pasa a revisión y requiere conciliación con Instagram antes de intervenir. Se evita repetir automáticamente un envío incierto. Para detener el ejecutor se desactiva la variable de habilitación. Antes de reactivarla, revisar las órdenes pendientes.
