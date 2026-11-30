# CuentaClara — Plan de Registro de Gastos, Boletas y Facturas

Una herramienta personal y familiar en Soles (PEN) para registrar gastos diarios, escanear fotos o PDFs de boletas y facturas con desglose automático de IGV y RUC, clasificar movimientos por categoría y periodo (diario, semanal, mensual, anual o rango libre) y exportar reportes listos para Excel.

---

## Revisión del Usuario y Decisiones Clave

> [!IMPORTANT]
> Antes de empezar a construir, confirma si estás de acuerdo con este enfoque basado en tus respuestas y con las decisiones sugeridas a continuación. Si deseas ajustar categorías, nombre o flujos, indícalo antes de aprobar.

- **Contexto confirmado**: Finanzas personales o familiares.
- **Ingreso de comprobantes confirmado**: Formulario rápido manual + escaneo automático de foto o PDF (extracción inteligente de datos con revisión previa antes de guardar).
- **Almacenamiento y salida confirmados**: Base de datos en la nube con cuenta de usuario (acceso desde celular o computadora) + exportación a Excel (`.xlsx`) y CSV.
- **Moneda e impuestos confirmados**: Soles (`S/` PEN) con soporte de RUC (11 dígitos), tipo de comprobante (Boleta, Factura, Recibo, Ticket, Sin comprobante) y desglose de IGV (18%).
- **Decisión sugerida — Acceso con cuenta Google**: Usaremos inicio de sesión con cuenta de Google para sincronizar tus gastos de forma segura y privada en la nube sin gestionar contraseñas adicionales. *(Por defecto recomendado).*
- **Decisión sugerida — Manejo de archivos escaneados**: Al subir una foto o PDF, el sistema extrae todos los datos fiscales (RUC, comercio, serie-número, fecha, subtotal, IGV, total) y guarda los datos estructurados en tu cuenta. No se almacenan archivos binarios pesados en la base de datos para mantener la app rápida y dentro de la cuota gratuita. *(Por defecto recomendado).*

---

## 1. Visión General y Por Dónde Empezar

### Qué hace la herramienta
**CuentaClara** centraliza todos los egresos del hogar en un solo lugar, combinando la rapidez de una libreta de gastos diarios (como compras en mercado, pasajes o pagos por Yape/Plin) con el orden formal de un registro de comprobantes electrónicos peruanos (Boletas de Venta, Facturas, Recibos por Honorarios y tickets).

### Público y contexto de uso
Personas y familias en Perú que desean saber exactamente en qué se va su dinero cada día, semana o mes, mantener un respaldo ordenado de boletas y facturas (incluyendo RUC e IGV para control propio o gastos deducibles), y descargar hojas de cálculo limpias cuando lo necesiten.

### Sugerencia práctica: ¿Por dónde empezar?
Para construir una herramienta así de forma ordenada y sin complicarse de más al inicio, lo más efectivo es estructurarla en **4 bloques progresivos** (que dejaremos integrados y funcionando de extremo a extremo):

1. **Bloque 1 — Modelo de datos y clasificación clara (La base)**: Definir bien la diferencia entre *Tipo de Comprobante* (Boleta, Factura, Recibo, Sin comprobante), *Categoría de Gasto* (Supermercado, Servicios, Salud, Transporte, etc.) y *Medio de Pago* (Yape/Plin, Efectivo, Tarjeta). Si esto está bien diseñado desde el inicio, cualquier reporte futuro será automático.
2. **Bloque 2 — Registro rápido + Escaneo de Foto/PDF**: Resolver la fricción principal de cualquier app de gastos (la pereza de tipear). Un botón directo permite subir una foto del ticket o un PDF de boleta/factura electrónica; el sistema lee RUC, comercio, fecha, serie-número, IGV y total para que tú solo verifiques y pulses Guardar.
3. **Bloque 3 — Filtros temporales y tablero de control**: Vistas instantáneas de **Hoy (Diario)**, **Esta Semana**, **Este Mes**, **Este Año** y **Rango Personalizado**, con navegación rápida entre periodos (ej. semana anterior / mes anterior), comparativo de gasto acumulado y desglose por categoría y tipo de comprobante.
4. **Bloque 4 — Sincronización en la nube y exportación a Excel**: Respaldo en la nube protegido por tu cuenta y descarga en un clic de un archivo Excel (`.xlsx`) ordenado con columnas contables (Fecha, Tipo, Serie-Número, RUC, Comercio, Categoría, Medio de Pago, Subtotal, IGV, Total).

---

## 2. Experiencia de Usuario y Diseño Visual

### Flujos clave del usuario

1. **Acceso y Estado Inicial**:
   - Al entrar por primera vez, una pantalla de bienvenida limpia invita a iniciar sesión con Google para sincronizar sus gastos en la nube.
   - Si todavía no hay registros, se muestra un estado vacío claro con dos acciones directas: **Escanear boleta o factura** y **Registrar gasto manual**.
2. **Registrar un gasto (dos caminos en un mismo modal/panel)**:
   - *Camino rápido (Escaneo)*: El usuario arrastra o selecciona una foto (JPG/PNG/WebP) o un PDF de una boleta/factura. Aparece un indicador claro de lectura y, en segundos, todos los campos se rellenan automáticamente (tipo de comprobante, RUC, nombre del comercio, serie-número, fecha, monto total, subtotal, IGV 18% y categoría sugerida). El usuario revisa, ajusta cualquier detalle si hace falta y guarda.
   - *Camino manual*: Selecciona tipo de comprobante, ingresa el monto total (con cálculo automático de subtotal e IGV 18%, o marca *Sin IGV / Exonerado*), elige categoría, medio de pago y descripción opcional.
3. **Filtrado por periodo y análisis**:
   - En la parte superior del tablero principal hay un selector segmentado de periodo: **Diario · Semanal · Mensual · Anual · Personalizado**, acompañado de flechas para avanzar o retroceder de día, semana o mes.
   - Al cambiar el periodo, todos los indicadores (Total gastado, Cantidad de comprobantes, IGV acumulado, Promedio diario), el gráfico de evolución temporal, el desglose por categorías y la tabla de movimientos se actualizan al instante.
4. **Búsqueda, clasificación y libro de comprobantes**:
   - Barra de búsqueda instantánea por comercio, RUC, número de serie o nota, combinable con filtros por **Categoría**, **Tipo de comprobante** (Boleta, Factura, Sin comprobante, etc.) y **Medio de pago**.
   - Desde cada fila el usuario puede ver el detalle completo, editar la clasificación o eliminar el registro con confirmación segura.
5. **Exportación a Excel**:
   - El botón **Exportar Excel** toma exactamente los filtros activos (por ejemplo, "solo facturas y boletas de este mes" o "todos los gastos de esta semana") y genera un archivo `.xlsx` con dos hojas: *Detalle de Movimientos* y *Resumen por Categoría e IGV*.

### Identidad Visual y Tema
- **Dirección estética**: Tablero financiero personal sobrio, luminoso y de alta claridad operativa (estilo banca moderna y libro contable editorial). Prioriza la legibilidad numérica, el espacio en blanco y la jerarquía limpia sobre decoraciones innecesarias.
- **Paleta de colores y atmósfera (regla 60-30-10)**:
  - *60% Lienzo neutro*: `--background: #F8FAFC` (gris alabastro muy suave) para descansar la vista en uso diario.
  - *30% Superficies estructurales*: `--surface: #FFFFFF` con bordes finos de `1px` (`#E2E8F0`), texto principal en pizarra profundo (`#0F172A`) y metadatos en gris medio (`#64748B`). Sin tarjetas anidadas dentro de tarjetas.
  - *10% Acento principal*: `--primary: #0F766E` (verde petróleo sobrio) concentrado únicamente en el botón de acción principal, la vista activa y los indicadores clave.
  - *Colores semánticos con etiqueta de texto*: Verde (`#16A34A`) para montos dentro de presupuesto / comprobante validado, Ámbar (`#D97706`) para alertas de presupuesto cercano al límite, Carmesí (`#DC2626`) para excesos o acciones destructivas.
- **Tipografía y jerarquía (Regla 2+1)**:
  - *Títulos y navegación*: `Plus Jakarta Sans` (pesos 600–700) para encabezados claros y serenos.
  - *Cuerpo y formularios*: `Public Sans` (pesos 400–600) optimizada para lectura densa en tablas y filtros.
  - *Montos, RUCs, series y fechas*: `JetBrains Mono` con figuras tabulares (`tabular-nums`) para que los decimales de todos los montos en `S/` queden perfectamente alineados en columna.
- **Composición y layout**:
  - Escritorio (`1440px`): Barra lateral izquierda fija (`256px`) con navegación principal (**Resumen**, **Movimientos**, **Categorías y Presupuesto**, **Comprobantes e IGV**) + cabecera superior limpia con título contextual y botón principal único (**+ Registrar gasto**).
  - Tablas de movimientos con filas compactas (`40px–44px`), alineación izquierda para texto y derecha para montos, y metadatos mostrados como texto limpio separado por `·` (sin sobrecargar la tabla con burbujas ni etiquetas tipo píldora).
  - Móvil: Navegación adaptada de acceso rápido respetando una huella fija compacta ($\le 15\%$ de la pantalla) para registrar gastos cómodamente desde el celular tras hacer una compra.

### Feedback Interactivo y Estados
- **Transiciones rápidas ($\le 200\text{ms}$)**: Cambios de periodo, apertura de paneles y filtros con respuesta inmediata.
- **Estados completos**: Esqueletos de carga mientras sincroniza con la nube, estado de procesamiento claro al analizar fotos/PDFs con mensajes de error comprensibles si la imagen está borrosa, estado vacío orientador y notificaciones breves de confirmación al guardar o exportar.

---

## 3. Decisiones Clave de Producto y Trade-Offs

- **Decisión 1: Clasificación independiente en tres dimensiones**
  - *Enfoque elegido*: Separar **Tipo de Comprobante** (Boleta, Factura, Recibo por Honorarios, Ticket, Sin comprobante), **Categoría** (Alimentación, Supermercado, Servicios del Hogar, Transporte, Salud, Educación, Restaurantes, Compras, Entretenimiento, Otros — más creación de categorías propias) y **Medio de Pago** (Yape/Plin, Efectivo, Débito, Crédito, Transferencia).
  - *Por qué*: Evita mezclar conceptos (por ejemplo, una *Factura* puede ser de *Salud* o de *Servicios*, y un gasto *Sin comprobante* puede ser de *Transporte* o *Alimentación*). Permite cruzar filtros con precisión.
  - *Alternativa descartada*: Usar una sola lista de etiquetas planas, lo que dificulta separar los comprobantes tributarios de los gastos informales.

- **Decisión 2: Desglose flexible de IGV (18%) y validación de RUC**
  - *Enfoque elegido*: Cuando el usuario elige *Boleta* o *Factura* e ingresa el monto total (ej. `S/ 118.00`), la herramienta calcula automáticamente Base Imponible (`S/ 100.00`) e IGV (`S/ 18.00`), permitiendo activar una casilla *Exonerado / Sin IGV* o editar el IGV manualmente cuando un comprobante mezcla productos gravados y exonerados. El RUC valida formato de 11 dígitos (iniciando con `10` o `20`).
  - *Por qué*: En Perú muchos gastos familiares (alimentos frescos, colegios, pasajes o gastos sin comprobante) no tienen IGV, mientras que supermercados y restaurantes sí; hacer el cálculo automático pero editable da exactitud sin estorbar.
  - *Alternativa descartada*: Forzar el 18% en todos los gastos, lo cual distorsionaría el total de IGV real.

- **Decisión 3: Escaneo inteligente de fotos y PDFs con verificación humana**
  - *Enfoque elegido*: Enviar la imagen o PDF a una ruta segura en el servidor que utiliza el modelo multimodal `gemini-4-hydrogen` con salida JSON estructurada para extraer fecha, emisor, RUC, tipo de comprobante, serie-número, subtotal, IGV, total y sugerir la categoría, prellenando el formulario.
  - *Por qué*: Ahorra 80% del tiempo de digitación en boletas y facturas electrónicas (incluso tickets térmicos) y mantiene el control total del usuario antes de guardar. Además, `gemini-4-hydrogen` funciona con gran velocidad y sin requerir configuraciones complejas.
  - *Alternativa descartada*: Guardar automáticamente sin revisión (riesgo de errores si una foto sale movida) o solo permitir ingreso manual (mayor fricción diaria).

- **Decisión 4: Persistencia en la nube (Firebase Auth + Firestore) con reglas estrictas**
  - *Enfoque elegido*: Cada usuario autenticado guarda sus gastos, categorías personalizadas y presupuestos mensuales en colecciones privadas aisladas por su identificador de usuario, con sincronización en tiempo real entre dispositivos.
  - *Por qué*: Cumple el requisito de consultar y registrar gastos desde cualquier lugar con seguridad real, sin perder información al cambiar de navegador o celular.
  - *Alternativa descartada*: Almacenamiento local (`localStorage`), que se pierde si se borra caché y no sincroniza entre celular y computadora.

- **Decisión 5: Exportación nativa a Excel (`.xlsx`) y CSV en el cliente**
  - *Enfoque elegido*: Generar libros de Excel multi-hoja directamente a partir de los movimientos filtrados, incluyendo formatos numéricos en Soles y totales al pie.
  - *Por qué*: Permite descargar reportes semanales o mensuales al instante para compartir en familia, llevar control anual o entregarlos a un contador sin depender de servidores externos.

---

## 4. Arquitectura Técnica y Estrategia de Datos *(Referencia Técnica)*

### Diagrama de Arquitectura y Componentes

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         Cliente Web (CuentaClara)                         │
│                                                                           │
│  ┌──────────────────────┐    ┌─────────────────────────────────────────┐  │
│  │  Navegación Lateral  │    │  Cabecera + Selector de Periodo         │  │
│  │  • Resumen           │    │  [Diario | Semanal | Mensual | Anual |  │  │
│  │  • Movimientos       │    │   Personalizado]   < Fecha >   [+ Nuevo]│  │
│  │  • Categorías/Metas  │    └─────────────────────────────────────────┘  │
│  │  • Comprobantes/IGV  │                                                 │
│  └──────────┬───────────┘    ┌─────────────────────────────────────────┐  │
│             │                │  Vistas Principales                     │  │
│             └───────────────►│  • Tarjetas KPI (Total, IGV, Promedio)  │  │
│                              │  • Gráfico de Tendencia y Categorías    │  │
│                              │  • Tabla Filtrable + Búsqueda + Excel   │  │
│                              │  • Modal Registro Manual / Escáner OCR  │  │
│                              └──────────────┬───────────────┬──────────┘  │
└─────────────────────────────────────────────┼───────────────┼─────────────┘
                                              │               │
             Sincronización en tiempo real    │               │ POST /api/receipts/extract
             (SDK cliente + Reglas Firestore) │               │ (Foto / PDF en Base64)
                                              ▼               ▼
                       ┌──────────────────────────┐   ┌───────────────────────────┐
                       │   Firebase (Nube)        │   │  Servidor Backend Express │
                       │  • Auth (Google Sign-In) │   │  • Validación de archivo  │
                       │  • Firestore Database    │   │  • SDK @google/genai      │
                       │    └─ users/{uid}/       │   │    (gemini-4-hydrogen)    │
                       │       ├─ expenses        │   │  • Respuesta JSON tipada  │
                       │       ├─ categories      │   └───────────────────────────┘
                       │       └─ budgets         │
                       └──────────────────────────┘
```

### Modelo de Datos y Estado
- **Gasto / Comprobante (`expenses`)**: Identificador único, `userId`, `date` (fecha de emisión `YYYY-MM-DD`), `description` (concepto o detalle), `merchantName` (comercio o proveedor), `ruc` (opcional, 11 dígitos), `documentType` (`boleta` | `factura` | `recibo` | `ticket` | `sin_comprobante`), `seriesNumber` (ej. `B001-0004521` o `F001-0001290`), `categoryId`, `paymentMethod` (`yape_plin` | `efectivo` | `debito` | `credito` | `transferencia`), `subtotal`, `igv`, `total`, `igvIncluded` (booleano), `notes`, `createdAt`, `updatedAt`.
- **Categoría (`categories`)**: Identificador, `userId`, `name`, `colorToken`, `isDefault`, `monthlyBudget` (opcional, límite mensual en `S/`). Se inicializa automáticamente con categorías familiares peruanas comunes al crear la cuenta.
- **Estado de Filtros y Vista (cliente)**: Granularidad activa (`daily` | `weekly` | `monthly` | `yearly` | `custom`), fecha de referencia / rango personalizado, texto de búsqueda, filtros activos de categoría, tipo de comprobante y medio de pago.

### Mapeo de Interacciones y Transiciones de Estado
- **Inicio de sesión / Cierre de sesión**: Observador de autenticación de Firebase que habilita las suscripciones en tiempo real (`onSnapshot`) solo cuando el usuario está autenticado y siembra las categorías base si es su primera sesión.
- **Escaneo de Boleta o Factura**: El modal acepta imagen (`image/jpeg`, `image/png`, `image/webp`) o `application/pdf` (con límite de tamaño validado). Envía el contenido al endpoint del servidor, pasa a estado `extracting`, recibe los datos estructurados y puebla los campos del formulario con un aviso visual de los campos detectados para revisión del usuario. Si el archivo falla o no es legible, muestra el error sin borrar lo que el usuario ya hubiera escrito.
- **Cálculo y validación del formulario**: Al cambiar `total` o `igvIncluded`, se recalculan `subtotal` e `igv` con precisión de 2 decimales. Al guardar, se validan campos obligatorios (fecha válida, monto > 0, RUC de 11 dígitos si fue ingresado) y se persiste en Firestore con manejo estructurado de errores.
- **Motor de filtrado temporal**: Funciones puras (aisladas y verificables con pruebas unitarias) calculan los rangos exactos de día, semana (lunes a domingo), mes, año o rango libre, agrupan totales por subperiodo para los gráficos, calculan acumulados por categoría vs. presupuesto mensual y suman IGV por tipo de comprobante.
- **Exportación a Excel / CSV**: Toma el conjunto ya filtrado en pantalla, construye las filas con formato contable limpio y dispara la descarga directa del archivo `CuentaClara_<periodo>.xlsx` o `.csv`.
