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

## Publicaciones · estado al 15 de diciembre de 2026

Este apartado actualiza la situación anterior de la agenda. El proyecto vinculado ya tiene la migración 20261216 aplicada mediante SQL, el almacén privado editorial-files, la función instagram-publish, ambos inicios de OAuth avanzado con solicitud del permiso y la tarea por minuto. El historial de migraciones de la CLI estaba vacío. Comprobar el esquema antes de volver a aplicar SQL. La activación de publicaciones es independiente de los controles de cuentas de 20261215.

| Requisito | Estado | Implementación y comprobación |
|---|---|---|
| R01 | Completado | Cabecera compacta con ilustración de una pieza editorial y una marca de aprobación. Animación de entrada con movimiento reducido y revisión en Chromium. |
| R02 | Parcial | Misma agenda, fechas, estados y enlaces en ambas vistas. Infraestructura activa. La concesión efectiva de Meta y la publicación externa quedan pendientes de comprobar. |
| R03 | Completado | Podios de reels por vistas y carruseles por guardados. Oportunidades por menor engagement. Pruebas de empates, ceros, datos ausentes y revisión visual. |
| R04 | Completado | Conclusiones por formato, día y franja horaria calculadas sobre la selección. Se comprobaron medias, empates y grupos pequeños. |
| R05 | Completado | Diagnóstico separado, enlaces a las piezas y propuestas de comparación. Diferencias expresadas en puntos porcentuales. |
| R06 | Completado | Propuestas plegadas al entrar. La primera apertura monta el contenido y las siguientes conservan su estado. Apertura con Intro y cierre con Esc verificados. |
| R07 | Completado | Dos pestañas con flechas, Inicio y Fin. Pruebas de borradores, selección y cambio de cuenta. |
| R08 | Completado | Accesos de creación, calendario, programadas y selector de borradores. Alta y posterior revisión de una publicación con servicios aislados. |
| R09 | Completado | Resumen estadístico en filtros. Comprobada la suma completa de 200 reels con 24 visibles. |
| R10 | Completado | Miniatura y desglose de Resumen, totales y vista previa bajo demanda. Probada apertura y cierre. |
| R11 | Completado | Índice paginado al entrar en Explora. Tarjetas y referencias multimedia en lotes de 24. Observador de desplazamiento y botón accesible. Verificación con 600 registros locales y API simulada con 1.003. |
| R12 | Completado | Resultados directamente en la página, contador y estados de carga, error y fin. Comprobados búsqueda, orden y cambio de muestra. |

### Autorización

La interfaz anterior convertía cualquier fallo de lectura de publication_orders en el mismo mensaje. La tabla faltaba en el proyecto, junto con el ejecutor y la función de envío. Se comprobó la actividad del programador en la base vinculada y la respuesta CORS en los dos dominios de Vercel. El servidor rechazó peticiones sin sesión. Se verificaron creación de la orden, rechazo de duplicados e invalidación al editar con una transacción de prueba revertida. Después había cero órdenes y una publicación programada. Las pruebas del flujo visual emplearon respuestas controladas y las del envío sustituyeron la red por respuestas de prueba.

La publicación existente estaba vinculada a Drive y su hora ya había pasado. Para autorizarla hay que establecer una fecha futura y adjuntar el archivo desde Ver publicación. Si falta el permiso instagram_content_publish, el titular tendrá que renovar la autorización de Meta y la configuración de inicio de sesión deberá admitir el permiso. Solo una orden confirmada y vigente puede ser reservada al llegar su hora. Se aplican las reglas de ejecución y revisión descritas arriba. Durante la validación no se envió contenido real.

### Exploración y resultados

La versión anterior montaba todas las tarjetas, invertía el orden solicitado y traía las URL en la consulta general. Con 600 registros locales, Chromium a 1440 px pasó de 600 tarjetas y 8.818 elementos a 24 y 1.484. El siguiente lote llegó a 48 tarjetas. En el filtro de reels se mostraron 24 de 200, con 1.059.700 vistas correspondientes a los 200. La segunda prueba recorrió un índice remoto simulado de 1.003 registros, comprobó 48 títulos sin duplicados, encontró la última pieza y cambió a una cuenta con dos registros. La lectura de referencias de medios se limitó a 24 por petición. Estos recuentos miden trabajo inicial y carga gradual. No se midieron fotogramas por segundo ni tiempos de la red real.

El índice de texto y métricas se conserva completo en memoria para filtrar y calcular las estadísticas. Las tarjetas ya recorridas permanecen montadas para mantener la posición, con renderizado diferido fuera de pantalla. El engagement es la media de los porcentajes individuales de interacciones sobre visualizaciones calculables. Los valores ausentes y las tasas sin denominador se excluyen. Se requieren dos grupos de dos o más casos y se descartan empates a la precisión mostrada. La hora se agrupa en franjas y se analiza por separado del día. Las publicaciones antiguas pueden conservar ceros importados sin metadatos de disponibilidad.

Validación integrada con 50 pruebas, TypeScript, Vite, análisis estático, SQL aislado e inspección en Chromium a 320, 390, 768, 1024, 1440 y 1920 px. Ocho avisos previos del analizador y un aviso de tamaño del paquete. Quedan la verificación con una cuenta real que conceda permisos de publicación y la comprobación externa del envío, excluida de estas pruebas.

## Publicaciones · segunda iteración

R01–R05 completados. La biblioteca prepara lotes de 24, reserva el espacio multimedia y conserva la geometría de las tarjetas anteriores. La carga diferida del navegador se aplica a las miniaturas. Rendimiento abre por defecto y analiza la cuenta completa. Explora conserva sus filtros y Estudio mantiene los borradores. Los tres podios usan las métricas originales y la diana identifica la prioridad de mejora. La infografía presenta por separado el engagement, los horarios y el formato líder. El diagnóstico permite abrir los ejemplos comparados.

Verificación local en Chromium de 320 a 1920 px, con axe a 390, 768 y 1440 px. En la prueba con 1003 registros simulados se verificaron la paginación, el fallo, el reintento y el cambio de cuenta. Con miniaturas demoradas, al pasar de 24 a 48 se mantuvieron la posición de desplazamiento y la geometría de la última tarjeta anterior. Compilación correcta, 50 pruebas superadas y ocho avisos previos de lint. Vite mantiene el aviso por tamaño del paquete.

Sin requisitos pendientes de esta iteración. Siguiente comprobación tras desplegar la rama, revisar la disponibilidad de miniaturas de Instagram en cuenta conectada. Sin cambios de backend.
