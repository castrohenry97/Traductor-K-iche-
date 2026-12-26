# Traductor Kꞌicheꞌ (PWA, versión 2.8.0)

## Probarla en tu computadora
Abre una terminal en esta carpeta, ejecuta `python -m http.server 8000` y entra a http://localhost:8000.
Con doble clic en `index.html` no funciona: una PWA necesita una dirección web.

## Publicarla (GitHub Pages)
1. Crea un repositorio y sube el contenido de esta carpeta, con `index.html` en la raíz.
2. En Settings, Pages, elige la rama `main` y la carpeta raíz.
3. Abre la dirección que te da GitHub desde el teléfono. En Android toca «Instalar»; en iPhone, Compartir y «Agregar a inicio».

Sirve cualquier alojamiento con HTTPS. Las rutas son relativas, así que funciona dentro de una subcarpeta.

## Cambiar algo
- Palabras: `diccionario.json`, una por línea.
- Explicaciones: `explicaciones.json`, con la clave `kꞌicheꞌ|primera palabra en español`.
- Scripts o servicios de otros sitios: la política de seguridad de `index.html` los bloquea; hay que permitirlos ahí.
- Después de cualquier cambio, sube el número de `VERSION` en `sw.js`. Sin eso, los teléfonos siguen con la versión anterior. Con eso, la reciben sola o desde el menú, en «Buscar actualización».

| Campo | Contenido |
|---|---|
| `e` | español; los sinónimos van separados con ` / ` |
| `k` | kꞌicheꞌ; la glotal es la letra `ꞌ` (U+A78C), no una comilla |
| `c` | categoría gramatical (opcional) |
| `m` | partes de la palabra: `[parte, tipo, significado]` (opcional) |
| `x` | ejemplos: `[kꞌicheꞌ, español]` (opcional) |
| `f` | fuente (opcional) |
| `r` | motivo por el que hay que revisarla (opcional) |

Ejemplo de palabra mínima: `{"e":"agua","k":"Jaꞌ"}`

## Archivos
`index.html` y `estilos.css` son la pantalla; `buscador.js`, la búsqueda; `app.js`, el comportamiento; `sw.js`, el uso sin conexión; `manifest.webmanifest`, la instalación.
El diseño sigue a UTM Total (Material 3 Expressive). La tipografía es Google Sans Flex, con licencia OFL.
