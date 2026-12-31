# Roadmap

- [x] Seguridad seleccionada: permisos tras la baja, enlaces propios y fechas protegidas; importaciones Garmin/Wahoo bloqueadas para cuentas inactivas. Comprobaciones con permisos reales sin conservar datos de prueba; 396 pruebas correctas. Cambios de código pendientes de publicar y sin dispositivo Garmin real.
- [x] Autenticidad Garmin: receptor cerrado sin autenticación; envíos Connect IQ excluidos de propuestas, asignación manual/automática, recuperación e informes, nuevos logros y test de umbral. Deduplicación no permite que un envío directo suprima una actividad oficial. Revisadas la finalización manual y la sincronización oficial de Intervals, que se conservan. 408 pruebas correctas y petición real sin autenticación rechazada; registros completados intactos, cambios pendientes de publicar.
- [ ] Activar avisos oficiales Garmin: configurar un secreto compartido y comprobar que el emisor admite la autenticación exigida. No hay conexiones OAuth Garmin actuales; dispositivos vinculados conservados. Sin comprobar con Garmin real.
- [ ] Contraseñas filtradas: requiere activar la protección manualmente en Authentication de Supabase.

- [x] Calculadoras de Nutrición: fondo oscuro general en Avituallamiento y Mezclas; parámetros, cantidades por bidón, totales y concentración en tarjetas de cristal para Mezclas. Seis comprobaciones con sesión simulada a 320/390/1280 px, nueve pruebas de cálculos correctas; cuenta real y publicación pendientes.

- [x] Calendario móvil: Mes compacto con puntos, agenda del día y próximo evento; Semana con siete tarjetas y Descanso; «Mover a otro día» reutiliza la reprogramación y respeta las sesiones omitidas/completadas. Escritorio conserva rejilla y arrastre. Seis comprobaciones con datos simulados a 320/390 px y escritorio, 387 pruebas y compilación correctas. Cuenta real y publicación pendientes.

- [x] Menú móvil: «Más» abre el mismo menú completo que el botón superior; la pantalla de inicio ya no intercepta toques durante su animación. Verificado a 390 px con sesión simulada, menú completo visible y sin errores; cuenta real y publicación pendientes.

- [x] Nutrición: cabecera con cubiertos, selector Lun–Dom, comidas desplegables con icono y foto inferior, mosaico Hidratación/Durante la salida, ola decorativa con objetivo y aviso de 70 kg, y accesos secundarios al final; sin Pre-entreno ni registro de consumo. Seis comprobaciones con menú simulado en escritorio/móvil, sin desbordamiento horizontal; cuenta real y publicación pendientes.

- [x] Progreso: selector 4 sem/3 meses/6 meses sobre PMC, cuatro tarjetas con minigráficos (FTP y W/kg con evolución; distancia y desnivel anuales con barras mensuales), curva con chips y tabla lateral, último test compacto y todos los gráficos secundarios plegados en Más análisis. Resumen semanal intacto. Ocho comprobaciones móvil/escritorio con datos simulados, 387 pruebas y compilación correctas. «Más análisis» corregido para caber sin desplazamiento horizontal a 320 y 390 px con todos los gráficos desplegados. Cuenta real y publicación pendientes.
- [x] Entrenamientos: tarjeta destacada compacta para el próximo pendiente con gráfico, descargas .zwo/.fit y «Ver detalle» con todas las acciones; carga semanal TSS/objetivo, rosquilla de zonas y lista Lun–Dom con Descanso y acciones desplegables. Umbrales, propuestas y generador quedan al final. Cinco comprobaciones móvil/escritorio con datos simulados, descargas verificadas y sin desbordamiento; 408 pruebas y compilación correctas. Cuenta real y publicación pendientes.
- [x] Inicio y Progreso: totales anuales de distancia/desnivel desde actividades, Forma (TSB) comparada con el mismo día del mes anterior, sin las cuatro tarjetas redundantes; Dispositivos al final y Salidas solo con próximas salidas/competiciones. Siete comprobaciones móvil/escritorio con datos simulados, sin errores de consola; 386 pruebas y compilación correctas. Cuenta real y publicación pendientes.

- [x] Aproximar Inicio, Entrenamientos, Nutrición y Progreso a las referencias conservando operaciones; aviso enlazado a Perfil con hidratación estimada a 70 kg. Ocho comprobaciones visuales móvil/escritorio con datos simulados y estados sin peso/con peso/sin Readiness; 381 pruebas correctas. No réplica exacta: Readiness sigue 1–5, hidratación sin registro de consumo, periodos y navegación existentes conservados. Publicación y cuenta real pendientes.

- [x] Diseños bento: anillo de Readiness, menú de hoy con kcal, dispositivos conectados y altimetría en Inicio; rosquilla de zonas semanal; hidratación y fotos fijas de platos en Nutrición; cuadrícula en Readiness, Actividades, Perfil y Ajustes. Comprobado en pantalla con datos simulados; pendiente de publicación.
- [ ] Repasar las pantallas nuevas con una cuenta real: Supabase externo no permite abrir sesión de prueba.

- [x] Informe semanal separado de la generación (`summary=1`, domingo noche) y repesca del sábado por la mañana solo para pendientes; programaciones creadas y 361 pruebas correctas. Pendiente de publicación.

- [x] Cron semanal: programación real del viernes cada 10 minutos, inicio permitido a las 22:00 Madrid y margen de 5 minutos; un usuario bloqueado cede su hueco al siguiente con trabajo acotado. Suite completa: 361 pruebas correctas. Cambios del endpoint pendientes de publicación.

- [x] Cron semanal: aislamiento por usuario, hasta dos reintentos ante fallos transitorios y recuperación sin duplicados como pruebas de aceptación; nutrición/Intervals fallidos conservan los entrenamientos. Sin ejecutar generación real.

- [x] Cron semanal con tres trabajadores y límite predeterminado de 100; 37 pruebas verifican concurrencia, límite, orden entrenamiento→nutrición y conservación de sesiones. Sin ejecutar generación real ni cambiar la programación.

- [x] Exterior conserva rangos; rodillo usa objetivos fijos en tarjeta, generación, conversión y envío a Intervals/Wahoo/Garmin. FIT corregido (campos de deporte/pasos, duración abierta y potencia absoluta con offset 1000); 28 pruebas y lector oficial Garmin verifican integridad y objetivo ERG.
- [ ] Verificar ERG en rodillo físico y conversión autenticada: requiere dispositivo y sesión de Supabase externo.

- [x] Revisión transversal por código: cron, generación anticipada/detección, núcleo IA, generación manual/botón, Entrenamientos, Calendario, Telegram, Inicio/consejo/avisos, Nutrición, Progreso/semanas, redistribución e importación. Corregida generación manual por huecos y botón bloqueado por automatización; acotadas lecturas de Calendario/Telegram/nutrición/consejo/avisos; resumen usa semana anterior y objetivo correctos también el lunes. SQL consultado: cron activo, ninguna función SQL decide generación semanal. 50 pruebas y compilación correctas. Sin cambios adicionales de registros; publicación y comprobación visual autenticada siguen pendientes por Supabase externo.

- [x] Semana de Miguel reparada: creados miércoles 18, viernes 20 y domingo 22; lunes completado intacto, guardado confirmado. Otros 12 usuarios automáticos con semanas completas. Comprobación por fechas corregida en cron y generación anticipada; 26 pruebas y compilación correctas. Corrección automática pendiente de publicación; vista autenticada no verificable con Supabase externo.

- [x] Nota de continuidad en cada tarjeta; nuevas generaciones guardan explicación por sesión y referencias verificadas. Planes antiguos indican contexto no registrado sin inventarlo.

- [x] Revisión transversal por lectura de código: Entrenamientos/generador/tarjetas, Inicio/consejo/readiness/avisos locales, Calendario/reprogramación, Progreso/carga/resumen, Telegram/contexto/modificación/readiness, rodillo, ajustes rápidos/diarios y propuestas/redistribución; cron semanal, generación anticipada por actividad, daily-adjust y readiness-push. Corregidos histórico compartido, consejo/caché, selección de sesiones vencidas/omitidas, baja adherencia sin fatiga y compensación automática de carga perdida. 79 pruebas correctas; compilación correcta. Historial completado y envíos existentes intactos.
- [x] Migraciones locales revisadas: tablas/estados de workouts y disparadores de fechas no prescriben recuperación ni generan entrenamientos; ninguna modificación de permisos o configuración. Funciones y cron desplegados no comprobados en esta revisión.

- [x] Continuidad semanal: generación manual y automática consideran estados, fechas, RPE y sensaciones de la semana anterior; una tirada no realizada no justifica recuperación. Caso domingo/lunes y generación a mitad de semana comprobados; 48 pruebas correctas. No modifica planes existentes.
- [ ] Verificar una nueva generación con la cuenta real: Supabase externo sin sesión de prueba disponible.

- [x] Reserva automática de IA ante retirada/no disponibilidad confirmada, con aviso persistente en Administrador. 51 pruebas correctas; reserva compatible comprobada en catálogo. No cambia modelos por permisos o resultados inciertos.
- [ ] Verificar el nuevo aviso en Administrador con sesión real: Supabase externo no permite restaurar una sesión de prueba.

- [x] Backend → Uso de IA: desglose de llamadas, tokens, créditos y coste por modelo, agrupando versiones fechadas; validado con datos reales de octubre.
- [x] Backend → Uso de IA: selector de mes y consulta global/por usuario de periodos anteriores. Siete pruebas y compilación correctas.

- [x] Backend → Uso de IA: consumo mensual global y por usuario, créditos estimados por modelo y coste a 0,20 USD/crédito. Migración aplicada, cinco pruebas y compilación correctas.
- [x] Backend → Usuarios: créditos del mes y coste estimado por usuario.
- [ ] Verificación visual de Uso de IA con sesión administradora: Supabase externo no permite restaurar una sesión de prueba en el navegador.

- [x] Generación IA real con perfil sintético y prompts/esquemas actuales: menú de 7 días/35 comidas (4324 tokens) y 7 entrenamientos (4135 tokens), ambos JSON completos bajo 16000. Respuestas truncadas/estructura parcial y fechas incompletas rechazadas antes de guardar; reemplazo manual conserva pendientes hasta generación correcta. Sin modificar planes reales; flujo autenticado no comprobable con Supabase externo.

- [x] Strava incluido en detección periódica con sincronización aislada, filtro autenticado por userId y resultados por usuario. 14 pruebas y compilación correctas; sincronización real no ejecutada.

- [x] Corregidos límites de competición y cron semanal: ventana Madrid domingo 21:00–lunes 14:00, usuario/lote, semana correcta e idempotencia por entrenamientos; nutrición y resúmenes conservados. 28 pruebas y compilación correctas; petición sin autorización rechazada. Generación real no ejecutada.

- [x] Entrenamientos completados sin informe: ambos botones visibles, generación bajo demanda con vínculo por fecha y reutilización de sensaciones; valoración manual sin inventar actividades y actualización de tarjetas/calendario. 12 pruebas y compilación correctas.
- [ ] Verificar generación/valoración desde una tarjeta con la cuenta real: Supabase externo sin sesión disponible; la comprobación del navegador termina en acceso.

- [x] Rendimiento: listados de Rutas y panel limitados a columnas de resumen; detalle completo conservado por ID. Prueba de proyección y tipos correctos.
- [x] Rendimiento: ruta aleatoria con una ronda paralela de cuatro candidatas, GPX de hasta 800 puntos con extremos preservados y progreso en tres etapas. Pruebas y compilación correctas; generación autenticada no comprobada por Supabase externo.
- [x] Rendimiento: Open-Meteo sin reintentos, espera máxima de 5 s antes de MET Norway y caché de 60 minutos; progreso meteorológico por etapas conservado. Pruebas y tipos correctos; consulta autenticada pendiente.

- [x] Equipación de respaldo con clima general cuando falten datos horarios, identificada como orientativa; validación y supresión de recomendaciones obsoletas conservadas. 15 pruebas y compilación correctas; tarjeta comprobada en móvil/escritorio. Consulta autenticada continúa bloqueada por sesión externa no disponible.

- [x] Lote 2 de equipación: tarjeta visual bajo la previsión, actualización automática al cambiar hora/duración y estados sin GPX, inválido, carga, error e incompleto. Once pruebas y compilación correctas; tarjeta móvil/escritorio y supresión inmediata de recomendaciones obsoletas verificadas con datos de prueba. Consulta y guardado con cuenta real pendientes en la comprobación meteorológica indicada abajo.

- [x] Rutas con GPX: hora de salida, duración estimada ajustable, previsión horaria localizada hasta la llegada (incluido cambio de día), equipación en cinco idiomas y estado sin previsión a más de tres días; 14 pruebas correctas y compilación automática correcta. Servicio horario real y presentación de recomendaciones comprobados en móvil/escritorio sin desbordamiento.
- [ ] Verificar consulta y persistencia meteorológica completa en Rutas con la cuenta solicitante: no existe cuenta asociada para iniciar sesión automáticamente; requiere iniciar sesión en la vista previa.

- [x] Objetivo refrescado tras altas, cambios y desactivación mediante invalidación compartida y recarga al volver; actualizaciones GPX también refrescan datos. Resumen de influencia en generador y explicación por sesión en tarjetas, traducidos a cinco idiomas. 14 pruebas y compilación correctas; se aplica a nuevas generaciones, sin regenerar sesiones existentes automáticamente.

- [x] Generación manual y automática adaptada a la próxima competición marcada como tal, excluyendo rutas y fechas pasadas; objetivo informativo con nombre/fecha o Entrenamiento libre. 13 pruebas y compilación correctas.
- [ ] Comprobar el campo de competición y generación con la cuenta real: no hay sesión disponible; requiere iniciar sesión en la vista previa.

- [x] Entrenamientos omitidos: etiqueta neutra en cinco idiomas en tarjetas, detalles, Calendario y propuestas; acciones rápidas, conversión y completar bloqueados. Cinco pruebas y compilación correctas; tarjeta y detalle comprobados visualmente. Verificación con cuenta real pendiente: la cuenta solicitante no tiene sesión disponible.

- [x] Bienvenida incorporada al correo de confirmación del registro, con web corporativa y prueba de 30 días. Plantillas de día 25/vencimiento y callback individual protegido preparados; 14 pruebas y compilación correctas.
- [x] Conectado Inngest y el ciclo de altas/cambios de suscripción: disparador activo, avisos individuales con espera hasta día 25/vencimiento, comprobación de suscripción antes de enviar, destinatario verificado e idempotencia. 16 pruebas y compilación correctas; solicitudes no firmadas rechazadas.
- [ ] Activación en producción: publicar y sincronizar la app en Inngest mediante https://coach.globero.app/api/public/hooks/trial-workflow; después programar los hitos pendientes de cuentas existentes y verificar una ejecución real. La versión publicada aún no contiene estos endpoints.

- [x] Backend → Usuarios muestra todas las conexiones desde un registro común, incluye Garmin por vinculación activa y actualiza estados cada 30 segundos sin devolver credenciales. Ocho pruebas y compilación correctas; datos reales comprobados.
- [ ] Verificación visual del panel Usuarios con sesión administradora: no existe cuenta asociada a la sesión solicitante; requiere iniciar sesión en la vista previa.
- [x] Actualizada DOMPurify a 3.4.17; análisis de seguridad confirmó la corrección del hallazgo.

- [x] Suscripción adaptada a Capacitor: pagos internos ocultos, gestión web con Browser nativo y alternativa target blank; Stripe web conservado y pruebas de detección/apertura añadidas.
- [ ] Verificación de Suscripción en dispositivo físico: requiere recompilar e instalar APK con Browser; vista autenticada pendiente porque no hay cuenta asociada a la sesión solicitante.

- [x] Restaurado el disparador de alta ausente; reparados cuatro perfiles y diez roles básicos faltantes. Los 12 usuarios tienen perfil y fecha de prueba; las cuatro reparaciones conservan alta original + 30 días y no alteran perfiles existentes. 14 pruebas de suscripción y compilación correctas.
- [ ] Prueba transaccional completa de alta/recreación en profile-trial.sql: bloqueada por permisos de mantenimiento sobre auth; comprobación de datos y disparador activo verificada.

- [x] Aviso claro y diálogo al bloquear nuevas creaciones, incluidas rutas y balizas; enlace directo a Perfil → Suscripción y Ajustes accesible. 11 pruebas correctas y compilación automática correcta.
- [ ] Verificar el aviso y la pestaña Suscripción con sesión real: no hay sesión disponible de la cuenta solicitante; requiere iniciar sesión en la vista previa.

- [x] Perfil: pestaña Suscripción reutiliza activación, portal de gestión/cancelación y consulta de estado. Bloqueo tras 30 días comprobado en generadores, menús de competición, sustituciones e importación; 21 pruebas correctas. Triggers activos verificados; Perfil/Ajustes no dependen de la suscripción.
- [ ] Verificación de pestaña Perfil y gestión Stripe con cuenta real: requiere sesión en la vista previa; prueba real de pago/publicación sigue pendiente en Fase 2.

- [x] Aviso preventivo desde el día 25 de prueba: aviso en la app con días restantes y acceso a Suscripción; excluye suscripción activa y concesión gratuita. 7 pruebas correctas y compilación automática correcta.
- [ ] Verificación del aviso con cuenta real: bloqueada porque no hay sesión disponible de la cuenta solicitante; requiere iniciar sesión en la vista previa.

- [x] David: corregidas 8 duraciones Hammerhead y eliminadas 9 copias confirmadas de Strava; vínculo e informe conservados. Guarda TSS y 21 pruebas correctas; pantalla autenticada muestra CTL 24, ATL 10 y TSB 14.

- [x] Hammerhead: cron incluye usuarios exclusivos y acepta X-Hmac-Signature; inicio real y milisegundos corregidos. Salida del 22/10 de David vinculada y entrenamiento completado, verificado en pantalla; 8 pruebas correctas.

- [x] Prioridad Wahoo: wahoo_508494826 vinculada al entrenamiento del 2026-10-21 de Miguel, completado con informe guardado; descartes por ID en app y cron, pruebas correctas.

- [ ] Fase 2 de suscripciones: campos y protección, prueba de 30 días, concesión administrativa, checkout/portal, webhook y guardia central implementados; precio mensual existente de Globero seleccionado. URL Stripe activa verificada; clave de firma guardada y evento firmado de diagnóstico sin cuenta aceptado en preview (200); 8 pruebas correctas. Bloqueado: publicar para desplegar la clave (producción aún devuelve 503), comprobar entrega real de Stripe y suscripción de extremo a extremo; pago real pendiente.

- [x] Salidas: tres tarjetas para Rutas, Garage y Baliza con acceso agrupado; enlaces verificados con cuenta real, sin desbordamiento móvil ni errores de página. Compilación automática correcta.

- [x] Nutrición: tres tarjetas con subvistas existentes y retorno a la pantalla principal; 9 pruebas correctas y compilación automática correcta. Verificación visual con cuenta pendiente de inicio de sesión en la vista previa.

- [x] Reintentos de IA: 429/503 reintentados con esperas 1s/2s/4s (respeta Retry-After) y error propagado al agotarlos; 4 pruebas nuevas y llamada real correcta.


- [x] Lote de optimización IA: menús solo para semana actual/siguiente, instrucciones breves y prompts fijos separados; 33 pruebas correctas, respuesta nutricional real de 7 días sin guardar planes y compilación automática correcta.

- [x] intervals-sync-15min restringido a 06:30–23:30 Europe/Madrid, conservando intervalo y autenticación originales; límites y horario de invierno/verano comprobados.

- [x] Reducir comprobaciones: beacon-watchdog pausado sin balizas vigentes y reactivación por cambios; actividad cada 15 minutos; readiness solo invoca notificaciones en franjas configuradas. Reglas verificadas en PostgreSQL.

- [x] Trazado GPS opcional de la actividad vinculada en las tarjetas compartibles. Mostrar/ocultar, privacidad de ubicación y descarga PNG 1080×1920 verificados con cuenta real; 14 pruebas correctas.

- [x] Privacidad de tarjetas: ocultar trazado GPS, ubicación y métricas; ocultar ubicación excluye también el trazado. PNG privado y restauración verificados con cuenta real.

- [x] Etapa 12: tarjetas story de entrenamientos completados, récords e insignias; compartir y descargar PNG. Descarga 1080×1920 y selección de insignia verificadas con cuenta real; compartir nativo pendiente de dispositivo.

- [x] Etapa 8: calculadora de mezclas caseras y vistas separadas de Menús, Avituallamiento y Mezclas en Nutrición; 9 pruebas correctas. Comprobación con cuenta pendiente de acceso.

- [x] Pantalla "Resumen semanal": km, horas, vatios medios, desnivel y carga (TSS) por semana con comparativa.
- [x] Ficha de ciclista por usuario en Perfil: curva de potencia, techo de carga, umbrales de frescura y preferencias editables.
- [x] Corregir subida GPX y mostrar fuentes de agua cercanas en el mapa y la descarga (radio 200 m).
- [x] Reorganizar «Más» por grupos e integrar «Resumen semanal» como pestaña de Progreso.
- [x] Convertir los grupos del menú en desplegables y ajustar la navegación inferior.

- [ ] i18n: traducir el resto de pantallas (secciones internas de Perfil: notificaciones, conexiones, ficha de atleta; Inicio, Nutrición, Rutas, Calendario, Readiness, Mi Bici, Backend, registro/acceso), avisos Push/Telegram, emails y contenido de la portada por idioma. Hecho: Perfil (datos, ciclista, meteo, nutrición, readiness), Progreso, selector, preferencia guardada, menú, portada, Entrenamientos e IA en el idioma del usuario.
- [x] Botones de conexión Wahoo (OAuth) y Garmin ("Próximamente") en Ajustes
- [x] Enviar entrenamientos a Wahoo y calcular informes/gráficos con sus actividades cuando no haya Intervals.icu
- [x] Corregir actualización directa de entrenamientos y zonas en Wahoo sin Intervals.icu
- [ ] Garmin Connect: código listo; se activa al añadir GARMIN_CLIENT_ID y GARMIN_CLIENT_SECRET (bloqueado: aprobación de Garmin)
- [x] Hammerhead Karoo: OAuth, envío FIT, webhook y actividades (pendiente claves)
