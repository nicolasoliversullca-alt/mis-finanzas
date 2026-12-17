# Pruebas automáticas

Cada archivo abre la app en un navegador (Chromium, con Playwright) y revisa que todo funcione como una persona lo usaría.

| Archivo | Qué revisa |
|---|---|
| `func.js` | Anotar con frases y formulario, saldos, préstamos, reportes, CSV, respaldo, PIN |
| `tour.js` | La guía de bienvenida (pasos, saltar, letra grande, modo oscuro) |
| `sizes.js` | Que la guía se pueda usar en celulares chicos, en horizontal y con letra enorme |
| `ajustes.js` | Cuentas, partes, categorías, diezmo y nombre en Ajustes |
| `welcome.js` | Bienvenida: nombre, PIN y pregunta secreta |
| `eye.js` | El ojo que pone borrosos los montos |
| `look.js` | Apariencia: claro, oscuro y automático por hora |
| `bk.js` | Respaldo en el teléfono o Drive y su recordatorio |
| `sq.js` | Pregunta secreta y PIN olvidado |
| `erase.js` | Borrar todo sin pregunta secreta y cargar un respaldo |
| `lock.js` | Cuándo se bloquea con PIN (salir, 3 minutos sin uso, recargar) |
| `news.js` | La hoja de Novedades después de una actualización |

Para correrlas todas (necesita Node, Python 3 y Playwright con Chromium):

```bash
bash tests/run.sh
```
