# Así aprendemos · Herramientas de clase (versión web 1.0)

Aplicación web instalable (PWA) para pantallas interactivas MAXHUB y cualquier pantalla o computadora con un navegador moderno. No necesita servidor propio: se publica gratis con GitHub Pages.

## Qué incluye

- **Pantalla de inicio** a 1920 × 1080, escalada automáticamente a 1080p y 4K: reloj con hora de internet, selector de sección, campana con los eventos del día, idioma español / inglés y Administración.
- **12 herramientas en ventanas flotantes** (mover, cambiar de tamaño, minimizar, maximizar, varias a la vez):
  Selector, Equipos, Preguntas, Ruido, Semáforo, Símbolos de trabajo, Agenda, Marcador, Concurso, Reloj (agujas, digital, temporizador con música que acelera, cronómetro), Ventana web y Calendario.
- **Pantallas guardadas**, que abren varias herramientas juntas.
- **Calendario plegable** con el calendario MEP 2027 (41 eventos), 25 ilustraciones, cuenta regresiva y campana.
- **Administración con PIN** (PIN inicial `1234`): identidad y colores de la institución, listas, calendario y preguntas desde los machotes de Excel (.xlsx o .csv), favoritos web, sonidos, PIN y respaldo para copiar la configuración a otro panel.
- **Funciona sin internet** después de la primera visita.

## Publicar en GitHub Pages (gratis)

1. Cree una cuenta en [github.com](https://github.com) si no tiene una.
2. Cree un repositorio nuevo, por ejemplo `aula`, de tipo **público**.
3. En el repositorio, use **Add file › Upload files** y arrastre **todo el contenido** de esta carpeta (incluido el archivo oculto `.nojekyll`). Confirme con **Commit changes**.
4. Vaya a **Settings › Pages**. En *Source* elija **Deploy from a branch**, rama `main` y carpeta `/ (root)`. Guarde.
5. En uno o dos minutos la app queda en `https://SU-USUARIO.github.io/aula/`.

> **Importante:** el repositorio es público. **Nunca suba listas de estudiantes ni respaldos** al repositorio. Las listas se cargan desde Administración y quedan guardadas solo en el navegador de cada panel.

## Instalar en la MAXHUB

1. Abra la dirección de la app en el navegador Chrome del panel.
2. En el menú de Chrome, elija **Instalar app** o **Agregar a pantalla principal**. La app se abre a pantalla completa con su propio ícono.
3. Entre a Administración (ícono de engranaje, PIN `1234`), cambie el PIN y cargue las listas y el calendario.
4. Para configurar varios paneles iguales: en *Ajustes › Descargar respaldo* guarde el archivo y cárguelo en los demás paneles con *Cargar respaldo*.

## Actualizar la app

Suba los archivos modificados al repositorio. Los paneles reciben la versión nueva la próxima vez que abren la app con internet. Si agrega o quita archivos, actualice la lista `CORE` y la constante `VERSION` en `sw.js`.

## Sonidos propios (opcional)

La app genera sus sonidos y la música del temporizador sin archivos. Para usar sonidos propios, copie archivos `.mp3` u `.ogg` en la carpeta `sonidos/` y escriba sus nombres en `sonidos/sonidos.json`, por ejemplo:

```json
["ui_abrir.mp3", "ui_fin_tiempo.mp3", "musica_temporizador.mp3"]
```

Nombres reconocidos: `ui_abrir`, `ui_cerrar`, `ui_ajuste`, `ui_confirmar`, `ui_negar`, `ui_seleccion`, `ui_tic`, `ui_notificacion`, `ui_aviso`, `ui_fin_tiempo`, `ui_ruido` y `musica_temporizador` (bucle que acelera hasta 1,5 veces en el último 25 % del tiempo).

## Limitaciones conocidas

- **Ventana web:** algunos sitios no permiten mostrarse dentro de otra página. YouTube, las simulaciones PhET y el código para insertar contenido funcionan; si un sitio no carga, use el botón **Abrir aparte**.
- **Hora:** un navegador no puede consultar NTP directamente. La app toma la hora del servidor de GitHub en cada conexión y la guarda para usarla sin internet. Si nunca se ha sincronizado, muestra el aviso «hora del panel».
- **Micrófono:** el medidor de ruido pide permiso la primera vez. Funciona solo en direcciones https (GitHub Pages lo es).

## Publicar en Google Play (opcional)

Una PWA se puede empaquetar como app de Android con [PWABuilder](https://www.pwabuilder.com): escriba la dirección de la app, descargue el paquete para Android y súbalo a Google Play Console.

## Fase 2: Firebase

`js/store.js` concentra todos los datos. En la fase 2 se conecta a Firebase (autenticación anónima por panel, aprobación del administrador y Firestore por institución) sin cambiar el resto de la app.

## Estructura

```
index.html, css/app.css      Pantalla y estilos (escenario de 1920 × 1080)
js/main.js                    Arranque, barra superior, inicio y colores de la institución
js/store.js                   Datos guardados en el panel
js/time.js                    Hora de internet
js/sound.js                   Sonidos y música generados con Web Audio
js/sheet.js                   Lectura de .xlsx y .csv
js/windows.js                 Ventanas flotantes
js/calendar.js                Calendario lateral y utilidades
js/admin.js                   Administración
js/tools/                     Las 12 herramientas
data/                         Calendario MEP 2027 y preguntas de ejemplo
plantillas/                   Machotes de Excel
img/, fonts/                  Ilustraciones, íconos y tipografías (Montserrat e Inter, licencia OFL)
sw.js, manifest.webmanifest   Funcionamiento sin internet e instalación
```
