# Convenciones de RADAR

- Antes de cambiar una vista, revisa sus datos, permisos, estados, estilos, puntos de ruptura y componentes vecinos. Mantén React, TypeScript, Vite y Supabase. Justifica cualquier dependencia nueva.
- Conserva la identidad Retorika. Usa la tipografía del sistema, los tokens de app-polish.css, azul marino para texto, azul para acciones, rosa para interacciones y verde para crecimiento. Prioriza jerarquía, alineación y espacio útil. Evita contenedores, sombras y explicaciones sin función.
- Usa iconos SVG semánticos de la misma familia. Oculta la decoración a lectores de pantalla y da nombre accesible a cada acción. Comprueba foco, teclado, tacto, contraste, estados y movimiento reducido. Prueba móvil, tableta y escritorio en el navegador.
- Mantén aislados los datos, borradores y operaciones por cuenta. Distingue ausencia de datos y cero. No simules integraciones ni uses cifras de ejemplo fuera de pruebas. Valida permisos en servidor y conserva la protección de la cuenta principal.
- Comprueba cambios con npm run build, npm run lint y node --test tests/*.test.mjs. Verifica los flujos modificados e inspecciona el resultado antes de darlo por bueno. Nunca publiques contenido real durante pruebas.
