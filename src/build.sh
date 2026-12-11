#!/bin/sh
cd "$(dirname "$0")"
{ cat head.html; echo '<script>'; echo '{'; cat course.js physics.js render.js game.js; echo '}'; echo '</script>'; echo '</body></html>'; } > ../index.html
