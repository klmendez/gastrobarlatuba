# Avisos Bre-B para La Tuba

El conector lee avisos compatibles de Nequi y Bancolombia y los registra en Supabase. Los avisos no cambian el estado de pago de los pedidos; comprueba cada pago en el banco.

1. Aplica la migraci?n `supabase/migrations/20261123_breb.sql` al proyecto de Supabase de La Tuba.
2. En Google Apps Script crea un proyecto con `Correo.gs`, `Nequi.gs` y el manifiesto `appsscript.json`; activa el servicio avanzado de Gmail.
3. Configura las propiedades `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `BREB_INGEST_KEY` y `CORREOS_RECEPTORES` (direcciones autorizadas separadas por comas). Obt?n la clave de ingreso ejecutando `select ingestion_key from breb_private.inbox;` en el editor SQL y gu?rdala solo en las propiedades privadas del script.
4. Autoriza el buz?n correspondiente, ejecuta `activarBreb` y configura el reenv?o selectivo de los avisos al buz?n.
5. Abre **Avisos Bre-B** en administraci?n y habilita la voz en el dispositivo. Verifica el primer aviso frente a los movimientos bancarios.
