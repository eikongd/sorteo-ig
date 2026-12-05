# Sorteo IG

App web para sortear entre quienes comentaron una publicación de Instagram. Pegás el link, sorteás y se muestra el ganador con su usuario y foto de perfil.

## Uso

Abrí `index.html` o publicá el repo con GitHub Pages (Settings → Pages → Deploy from branch → `main` / root).

1. Pegá el link de la publicación o reel.
2. Elegí cómo obtener los comentarios:
   - **Cualquier post** (por defecto): lee los comentarios de cualquier publicación pública a partir del link, mediante [Apify](https://apify.com) con tu propio token (pago por uso, ronda los USD 2 por 1.000 comentarios, con crédito gratis mensual). Trae la foto de perfil real. Es lo que hacen las apps de sorteos: Instagram no ofrece esto en su API oficial, así que se usa un servicio de scraping.
   - **Mi cuenta** (API oficial de Instagram): token de acceso de tu cuenta profesional. Solo funciona con publicaciones de tu propia cuenta.
   - **Pegar**: un comentario por línea (`usuario`, `@usuario texto` o `usuario: texto`).
3. Ajustá las reglas (ganadores, suplentes, menciones mínimas, palabra clave, usuarios excluidos) y tocá **Sortear**.

## Que el usuario solo pegue el link (recomendado)

Para que nadie tenga que poner tokens, el token de Apify se guarda una sola vez en un Cloudflare Worker tuyo:

1. Creá una cuenta en [apify.com](https://apify.com) y copiá tu token (Settings → API & Integrations).
2. En [Cloudflare](https://dash.cloudflare.com) → Workers & Pages → Create → Hello World, pegá el contenido de `worker/index.mjs` y desplegá.
3. En el Worker → Settings → Variables and Secrets, agregá el secreto `APIFY_TOKEN` con tu token. Opcional: la variable `ALLOWED_ORIGIN` = `https://eikongd.github.io` para que solo tu página lo use.
4. Copiá la URL del Worker en `config.js` (`workerUrl`) y subí el cambio.

Con eso la página muestra solo el link y las reglas; "Opciones avanzadas" sigue permitiendo usar otros métodos. Los comentarios los paga tu cuenta de Apify (límite de 2.000 por sorteo en el Worker), así que conviene poner un tope de gasto mensual en Apify.

## Marcador gratis para uso personal

`bookmarklet.html` (se abre desde el pie de la app) instala un marcador del navegador. Estando en una publicación de instagram.com con tu sesión iniciada, lo tocás y abre la app con los comentarios y las fotos ya cargados. No usa tokens ni servicios de pago. Es de computadora, depende de datos internos de Instagram que pueden cambiar sin aviso, y no está permitido por sus condiciones de uso; usalo con moderación. Su código legible está en `bookmarklet/sorteo.js`.

## Notas importantes

- El modo Apify envía `directUrls` y `resultsLimit` al actor `apify/instagram-comment-scraper` (configurable en "Actor"). Si Apify cambia los nombres de campos, hay que ajustar `fetchApify` en `app.js`. Las llamadas sincrónicas de Apify tienen un tope de unos 5 minutos: con publicaciones enormes, bajá el máximo.
- Usar scraping queda fuera de las condiciones de uso de Instagram; es responsabilidad de quien lo usa.
- Instagram no permite leer comentarios de publicaciones ajenas sin autorización, y la API oficial solo expone las de tu cuenta Business/Creator. Por eso existe el modo de pegado manual.
- La API oficial devuelve solo comentarios de primer nivel (no respuestas) y no entrega la foto de perfil de quien comenta. La foto se intenta cargar desde [unavatar.io](https://unavatar.io); si no está disponible, se muestran las iniciales.
- Cada usuario participa una sola vez. El azar usa `crypto.getRandomValues` con rechazo para evitar sesgo.
- El token nunca sale de tu navegador (solo se envía a Instagram/Facebook). "Recordar token" lo guarda en `localStorage`; no lo uses en computadoras compartidas.

## Tests

```
node tests/test.js
node tests/worker.test.mjs
```
