# Sorteo IG

App web para sortear entre quienes comentaron una publicación de Instagram. Pegás el link, sorteás y se muestra el ganador con su usuario y foto de perfil.

## Uso

Abrí `index.html` o publicá el repo con GitHub Pages (Settings → Pages → Deploy from branch → `main` / root).

1. Pegá el link de la publicación o reel.
2. Elegí cómo obtener los comentarios:
   - **Con API de Instagram**: token de acceso de tu cuenta profesional. Solo funciona con publicaciones de tu propia cuenta.
   - **Pegar comentarios**: un comentario por línea (`usuario`, `@usuario texto` o `usuario: texto`).
3. Ajustá las reglas (ganadores, suplentes, menciones mínimas, palabra clave, usuarios excluidos) y tocá **Sortear**.

## Notas importantes

- Instagram no permite leer comentarios de publicaciones ajenas sin autorización, y la API oficial solo expone las de tu cuenta Business/Creator. Por eso existe el modo de pegado manual.
- La API oficial devuelve solo comentarios de primer nivel (no respuestas) y no entrega la foto de perfil de quien comenta. La foto se intenta cargar desde [unavatar.io](https://unavatar.io); si no está disponible, se muestran las iniciales.
- Cada usuario participa una sola vez. El azar usa `crypto.getRandomValues` con rechazo para evitar sesgo.
- El token nunca sale de tu navegador (solo se envía a Instagram/Facebook). "Recordar token" lo guarda en `localStorage`; no lo uses en computadoras compartidas.

## Tests

```
node tests/test.js ./app.js
```
