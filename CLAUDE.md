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
  pestaña (Inicio → Movimientos → Préstamos → Reportes → Ajustes). Los pasos están en `TOUR` en `ui.js`. Sale una vez (personas nuevas y quienes ya tenían la app), se puede saltar y
  se vuelve a ver en Ajustes → Ver la guía. Se guarda en `localStorage` con la clave `mayda-finanzas-guia`, aparte de los
  datos. Para mostrarla de nuevo a todos en una versión futura, subir `TOUR_VERSION` en `ui.js`.
- **Bienvenida:** si no hay nombre guardado, pregunta el nombre y pide elegir un PIN (quien ya tenía PIN solo pone
  el nombre). Después saluda por el nombre.
- **Respaldo** JSON: "Guardar en el teléfono" (descarga) o "Guardar en Drive" (menú de compartir; si el celular no
  lo tiene, descarga y explica cómo subirlo). **Recordatorio** al abrir la app según `settings.backupEvery`
  (`diario`, `semanal` o `nunca`; elegido en Ajustes). "Más tarde" lo pospone un día (clave `mayda-finanzas-recordatorio`).
  Cargar un respaldo cuenta como respaldo guardado.
- **PIN** de 4 números y **huella** opcional (WebAuthn). **Pregunta secreta** (`settings.secretQ` y solo el hash de
  la respuesta en `secretHash`, con la misma sal del PIN + ":pregunta"; sin mayúsculas, acentos ni espacios extra):
  se elige al crear el PIN y sirve en "¿Olvidaste tu PIN?" para poner uno nuevo (5 errores = esperar 1 minuto).
  A quien ya tenía PIN se le ofrece una vez (clave `mayda-finanzas-pregunta`). Quitar el PIN borra la pregunta.
  Sin pregunta secreta, "¿Olvidaste tu PIN?" ofrece borrar todo (escribiendo BORRAR) y luego cargar un respaldo.
  Cargar un respaldo **no cambia** el PIN, la sal, la pregunta ni la huella del celular (`SEC_KEYS` en `ui.js`).
- **Bloqueo:** pide el PIN al abrir la app, al volver después de más de 30 s fuera, o tras 3 min sin tocarla.
  Recargar (deslizar hacia abajo) no bloquea si se usó hace menos de 3 min (`sessionStorage`, clave `mayda-finanzas-activo`).
- **Apariencia** (Ajustes): claro, oscuro o automático por hora (por defecto oscuro de 19:00 a 07:00). Se guarda en
  `localStorage` con la clave `mayda-finanzas-tema`; `shell.html` la aplica antes de dibujar y `ui.js` la revisa cada minuto.
- **Ojo de privacidad** en Inicio: pone borrosos los montos. Clave `mayda-finanzas-ojo`.
- **Estilo glassy** (vidrio translúcido) al final de `style.css`, con versión casi sólida para celulares sin
  desenfoque o con "reducir transparencia". Para que vaya fluido, el desenfoque real (`backdrop-filter`) se usa solo
  en lo que flota (barra de pestañas, botón +, hojas y guía); las tarjetas son vidrio pintado y el fondo de colores
  está en `body::before` (capa fija aparte). No volver a poner desenfoque en cada tarjeta.
- **Datos de ejemplo** (`settings.sample`): se borran solos al terminar o saltar la guía y luego se piden los saldos
  iniciales (se conservan nombre, PIN, pregunta, diezmo y frecuencia de respaldo).
- **Novedades:** después de cada actualización sale una vez la lista `NEWS` de `ui.js` (clave
  `mayda-finanzas-novedades` = última `APP_VERSION` vista). Las personas nuevas no la ven. También en Ajustes.
- **Presupuestos** por categoría de gasto (`data.budgets = {categoría: límite en Bs}`), en Ajustes → Presupuestos.
  Aviso al 80% y al pasarse (alertas, mensaje al guardar y panel en Reportes).
- **Cuentas en Bs o USD** (`cur` de cada cuenta: `BOB` o `USD`; no se cambia si la cuenta ya tiene movimientos).
  Transferencia entre monedas: se pide `fx` (Bs por 1 dólar) y se guarda `amountTo` (lo que llega). Inicio y los
  totales muestran **Bs y US$ por separado, sin convertir**; los reportes en Bs no incluyen lo de cuentas en dólares
  (va en una línea aparte). Pendiente: préstamos desde cuentas en dólares siguen sumando en "Te deben" como Bs.
- **Reportes → Resumen del mes:** gasto por categoría comparado con el mes (o año) anterior.
- **Lector de frases:** entiende números con letras (`wordsToNumbers`) y sugiere la cuenta usada en los últimos gastos
  de esa categoría (`usualAccount`, si se usó al menos 2 veces); lo sugerido queda marcado para revisar.
- Moneda: bolivianos, formato `Bs 1.234,50` (dólares: `US$ 1.234,50`).

`Mis_finanzas_pantallas.pdf` (18 pantallas) muestra el diseño original: sirve de referencia para el orden de las
pantallas y los textos, pero el aspecto visual pasa a ser el estilo "glassy" (ver el plan de trabajo).

## Plan de trabajo (decidido con Nicolas el 16 de diciembre de 2026)

La app pasa a ser para el **público general** (ya no solo para Mayda), con estilo visual **"glassy"** (vidrio
translúcido; la maqueta aprobada está en `Mis_finanzas_estilo_glassy.pdf` fuera del repositorio).
Hecho (versión 9): puntos 1, 2, 3 y 4 completos.

En este orden:
1. **Personalización:** en Ajustes crear, renombrar y ocultar cuentas (banco o efectivo); editar partes (las de
   Mayda quedan como vienen); agregar categorías; diezmo opcional (apagado para personas nuevas).
   El lector de frases reconoce los nombres de cuenta de cada persona.
   Bienvenida: al entrar pregunta el nombre y pide elegir un PIN; desde ahí saluda por el nombre (editable en Ajustes).
2. **Diseño glassy** en toda la app, claro y oscuro. Cuidar que se lea bien (también con letra grande) y usar una
   versión simple en celulares sin desenfoque o con "reducir transparencia".
   En Ajustes, **Apariencia**: "Claro (día)", "Oscuro (noche)" o "Automático por hora". Automático usa la hora del
   teléfono: oscuro desde la hora que elige la persona (por defecto 19:00) hasta otra hora (por defecto 7:00), y la
   app cambia sola mientras está abierta. Se guarda aparte de los datos.
3. **Prioridad alta:**
   - Respaldo: la persona elige "Guardar en el teléfono" (descarga) o "Guardar en Drive" (menú de compartir del
     celular; ese menú muestra otras apps y no se pueden ocultar). Sin opción propia de WhatsApp.
     **Recordatorio de respaldo** lo más automático posible: al abrir la app, si ya toca (cada día o cada semana),
     aparece un aviso con "Guardar en el teléfono", "Guardar en Drive" y "Más tarde". La frecuencia (diario,
     semanal o nunca) se elige en Ajustes. El navegador no deja guardar archivos sin un toque de la persona, por eso
     siempre hace falta ese toque.
   - PIN olvidado: **pregunta secreta** elegida al crear el PIN (guardar la respuesta solo como hash).
   - Datos de ejemplo: se borran solos al terminar o saltar la guía (luego pedir los saldos iniciales).
   - Pruebas automáticas (Playwright) dentro del repositorio.
   - Pantalla de "Novedades" después de cada actualización.
4. **Prioridad media:**
   - Presupuesto por categoría con aviso al acercarse al límite.
   - Cuentas en **BOB o USD**. En una transferencia entre monedas distintas se pone el tipo de cambio y la app
     multiplica sola. En Inicio, **total en Bs y total en USD por separado** (sin convertir).
   - Mejorar el lector de frases (números en palabras, recordar la cuenta usual de cada categoría).
   - Reportes: sección "Resumen del mes" por tipo de gasto, comparada con el mes anterior.
5. **No por ahora:** pagos que se repiten, cobrar por WhatsApp, metas de ahorro, usar en dos celulares, fotos de
   comprobantes, avisos con la app cerrada, cifrar con el PIN.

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
4. Correr las pruebas automáticas: `bash tests/run.sh` (ver `tests/README.md`). Deben pasar todas antes de publicar.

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
- Al publicar una versión nueva, subir el nombre del caché en `sw.js` (ahora `mis-finanzas-v9`) y el número de
  versión que se ve al final de Más (en `ui.js`).

### Celulares viejos

- El código debe funcionar en iPhone con iOS 12 o más y en Android con Chrome 64 o más. Por eso no se usa `??`, `?.`,
  "lookbehind" en expresiones regulares (`(?<=`, `(?<!`), `inset` sin respaldo ni `color-mix` sin un color antes.
- Para celulares sin `gap` en flex, `shell.html` pone la clase `nogap` en `<html>` y `style.css` usa márgenes en su
  lugar. Con `env()`, `clamp()`, `max()` siempre poner antes un valor simple.
- La guía debe poder usarse con letra grande y con el celular en horizontal: sus botones siempre a la vista.

## Reglas de trabajo

- Cambiar el código en `src/` y volver a armar `index.html` con `build.py`. **No editar `index.html` a mano.**
- Hacer cambios pequeños, uno a la vez, y explicar cada uno antes de hacerlo.
- No borrar datos ni archivos sin preguntar.
- No agregar servicios de pago ni librerías grandes sin preguntar.
- Si algo no está claro, preguntar en vez de adivinar, con las preguntas **en negrita**.
- Antes de subir algo a GitHub, preguntar a Nicolas si está de acuerdo.
