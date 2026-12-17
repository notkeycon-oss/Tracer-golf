#!/bin/sh
# builds index.html (repo root) from src/
cd "$(dirname "$0")"
{ cat head.html; echo '<script>'; echo '{'; cat course.js physics.js render.js game.js fx.js cart.js prog.js; echo "boot();"; echo '}'; echo '</script>'; echo '</body></html>'; } > ../index.html
