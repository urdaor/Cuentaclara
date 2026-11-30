# CuentaClara

Aplicación personal y familiar en Soles (`S/` PEN) para registrar gastos diarios, escanear fotos o PDFs de boletas y facturas con desglose de IGV (18%) y RUC, clasificar movimientos por categoría y periodo, y exportar reportes listos para Excel (`.xlsx` y `.csv`).

## Requisitos e Instalación

```bash
npm install
```

Copia `.env.example` a `.env` y completa tus credenciales:

- **Escaneo inteligente (`server/`)**:
  - `GEMINI_API_KEY`: clave de Google Gemini API (`@google/genai`, modelo por defecto `gemini-4-hydrogen`).
- **Sincronización en la nube (`Firebase Auth + Firestore`)**:
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`

> Si aún no has configurado Firebase, puedes iniciar la app y usar **Explorar vista previa interactiva** en memoria para probar el tablero, registro manual, filtros, presupuestos y exportación Excel.

## Ejecución

```bash
# Levanta cliente Vite (5173) y API Express (3001) en paralelo
npm run dev
```

## Pruebas y Compilación

```bash
npm test
npm run build
npm run build:server
```
