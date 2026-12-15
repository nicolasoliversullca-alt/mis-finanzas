# Mis finanzas

App de finanzas personales y de negocio para **Mayda** (Tarija, Bolivia). La ayuda **Nicolas**, que está aprendiendo:
háblale siempre en español y con palabras simples.

## Qué hace

Mayda necesita saber en todo momento dónde está su dinero, cuánto tiene disponible, cuánto gastó y cuánto ganó de verdad.

- **Cuentas:** Banco 1 Ventas (`b1`), Banco 2 Capital (`b2`, desde aquí presta), Banco 3 Personal (`b3`, sueldo y gastos
  personales), Efectivo Negocios (`en`) y Efectivo Personal (`ep`).
- **Partes (actividades):** tienda de bikinis, tienda de dulces, personal y capital.
- **Movimientos:** gasto, ingreso, transferencia, préstamo dado, cobro de préstamo, diezmo u ofrenda, ajuste de saldo.
  Las transferencias **no** cuentan como ingreso ni gasto. Lo prestado se separa de lo disponible.
- **Registro:** escribiendo una frase ("Gasté 50 en taxi") o con formulario. Si falta un dato, la app lo pide en rojo.
  Nada se guarda hasta tocar Guardar.
- **Préstamos:** persona, monto, fecha, interés mensual, vencimiento, pagos, intereses cobrados, saldo pendiente y alertas.
- **Diezmo:** sugerido como % (10% por defecto) del ingreso real = sueldo + ganancia de tiendas + intereses.
- **Reportes** por mes y año con gráficos, PDF (imprimir) y CSV para Excel.
- **Corregir sin perder historial:** el registro viejo queda marcado `void` ("corregido" o "anulado") y deja de contar.
- **Guía de bienvenida** de 8 pasos: un cuadro flotante con flecha apunta a cada parte y la app cambia sola de
  pestaña (Inicio → Movimientos → Préstamos → Reportes → Más). Los pasos están en `TOUR` en `ui.js`. Sale una vez (personas nuevas y quienes ya tenían la app), se puede saltar y
  se vuelve a ver en Más → Ver la guía. Se guarda en `localStorage` con la clave `mayda-finanzas-guia`, aparte de los
  datos. Para mostrarla de nuevo a todos en una versión futura, subir `TOUR_VERSION` en `ui.js`.
- **Respaldo** JSON (guardar y cargar), **PIN** de 4 números y **huella** opcional (WebAuthn). Modo oscuro automático.
- Moneda: bolivianos, formato `Bs 1.234,50`.

El diseño de referencia es `Mis_finanzas_pantallas.pdf` (18 pantallas). La app debe verse **igual** al PDF:
mismas pantallas, colores, textos y orden.

## Organización del código

```
src/
  core.js     lógica pura, sin pantalla (se puede probar con node): cuentas, saldos, préstamos,
              resúmenes/reportes, alertas, validación (missing), guardar/corregir/anular,
              intérprete de frases sin IA (parse), datos de ejemplo, CSV, validación de respaldo
  ui.js       pantallas y eventos: Inicio, Movimientos, Préstamos, Reportes, Más, hoja inferior,
              formulario, PIN/huella, respaldo/CSV/PDF
  style.css   el diseño (colores en variables CSS, modo oscuro)
  shell.html  la plantilla HTML donde se insertan el CSS y el JS
  build.py    junta todo en index.html
index.html            la app armada (GENERADA: no editar a mano)
manifest.webmanifest  datos de la app instalable (nombre, ícono, color)
sw.js                 service worker: guarda copia para usarla sin internet
icon-192.png, icon-512.png, icon-maskable.png
```

Dentro de `index.html`: el primer `<script>` es `Core` (core.js) y el segundo es la interfaz (ui.js).
`window.__app` expone funciones útiles para probar con Playwright (`fromText`, `setView`, `openLoan`, etc.).

## Cómo se arma

1. Cambiar el código en `src/`.
2. Desde la carpeta del proyecto, ejecutar `python src/build.py` (en Windows: `py src\build.py`) para volver a generar
   `index.html`. `shell.html` tiene las marcas `/*@STYLE*/`, `/*@CORE*/` y `/*@UI*/` donde se pegan los archivos.
3. Probar `index.html` en el navegador en tamaño de celular.

## Decisiones

- **PWA** (web app instalable): se abre con un enlace y se instala en la pantalla del celular. Sin tienda de apps.
- **Datos solo en el celular** (`localStorage`, clave `mayda-finanzas-v1`, formato `v: 1`). No hay servidor ni costos.
  Nadie más ve los datos.
- **Respaldo manual** exportando/importando un archivo JSON (Drive o WhatsApp). No hay sincronización entre celulares.
- **Sin IA de pago:** el intérprete de frases son reglas simples en `core.js`.
- Publicación gratis en **GitHub Pages** (HTTPS, necesario para el service worker y la huella).

### Cuidado con los datos de Mayda

- **No cambiar** la clave `mayda-finanzas-v1` ni la estructura de datos sin una migración que convierta los datos viejos.
- **No cambiar** el usuario de GitHub ni el dominio: los datos están atados a la dirección web; si cambia, la app
  aparece vacía (habría que cargar el respaldo).
- Nunca subir archivos de respaldo (`respaldo-*.json`) ni CSV con datos reales al repositorio.
- Al publicar una versión nueva, subir el nombre del caché en `sw.js` (ahora `mis-finanzas-v3`) y el número de
  versión que se ve al final de Más (en `ui.js`).

### Celulares viejos

- El código debe funcionar en iPhone con iOS 12 o más y en Android con Chrome 64 o más. Por eso no se usa `??`, `?.`,
  "lookbehind" en expresiones regulares (`(?<=`, `(?<!`), `inset` sin respaldo ni `color-mix` sin un color antes.
- La guía debe poder usarse con letra grande y con el celular en horizontal: sus botones siempre a la vista.

## Reglas de trabajo

- Cambiar el código en `src/` y volver a armar `index.html` con `build.py`. **No editar `index.html` a mano.**
- Hacer cambios pequeños, uno a la vez, y explicar cada uno antes de hacerlo.
- No borrar datos ni archivos sin preguntar.
- No agregar servicios de pago ni librerías grandes sin preguntar.
- Si algo no está claro, preguntar en vez de adivinar, con las preguntas **en negrita**.
- Antes de subir algo a GitHub, preguntar a Nicolas si está de acuerdo.
