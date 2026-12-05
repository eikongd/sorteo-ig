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
```
