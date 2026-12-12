# Avisos Bre-B para La Tuba

El conector registra en Supabase los avisos de Nequi, las ventas aprobadas por QR Bre-B de Nequi Negocios y los avisos compatibles de Bancolombia. Verifica el abono en el banco y registra la transferencia desde **Cobros y devoluciones** en el pedido.

1. Aplica la migración `supabase/migrations/20261123_breb.sql` al proyecto de Supabase de La Tuba.
2. En Google Apps Script crea un proyecto con `Correo.gs`, `Nequi.gs` y el manifiesto `appsscript.json`; activa el servicio avanzado de Gmail.
3. Configura las propiedades `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `BREB_INGEST_KEY` y `CORREOS_RECEPTORES` (direcciones autorizadas separadas por comas). Obtén la clave de ingreso ejecutando `select ingestion_key from breb_private.inbox;` en el editor SQL y guárdala en las propiedades privadas del script.
4. Para recibir avisos de Bancolombia, configura también `BANCOLOMBIA_TITULARES` con el nombre del titular tal como aparece después de «Bancolombia:» en el correo. Separa por comas los nombres autorizados si el banco usa más de una variante. Si el conector ya está instalado, actualiza ambos archivos `.gs` y agrega la propiedad en ese mismo proyecto.
5. Autoriza el buzón correspondiente, ejecuta `activarBreb` y configura el reenvío automático de los avisos al buzón. Ejecuta `comprobarBreb` para consultar los resultados del lote pendiente en el registro de ejecución.
6. En administración, activa la voz en el dispositivo y consulta el historial en **Avisos Bre-B**. Compara el primer aviso recibido con el movimiento bancario.
