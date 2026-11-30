# ☁️ Cómo activar tu Radar en la Nube 24/7 (100 % Gratis con el portátil apagado)

Tu proyecto ya funciona **tanto en tu portátil** (doble clic en `start_dashboard.bat`) **como en la nube gratis 24/7** usando **GitHub Actions + GitHub Pages** (sin tarjeta bancaria).

---

## Paso 1: Crear el repositorio en GitHub (1 minuto)
1. Entra en [github.com/new](https://github.com/new) (crea cuenta gratis si no tienes).
2. Ponle un nombre (por ejemplo `gpu-radar`), déjalo en **Public** *(para que GitHub Actions y GitHub Pages tengan minutos ilimitados 100 % gratis)* y **no marques** "Add a README". Pulsa **Create repository**.
3. Haz doble clic en **`subir_a_github.bat`** dentro de esta carpeta y pega el enlace `https://github.com/TU_USUARIO/gpu-radar.git` que te muestra GitHub.  
   *(Tranquilo: gracias a `.gitignore`, tu archivo privado `telegram.json` **jamás** se sube al repositorio público).*

---

## Paso 2: Añadir tus 2 claves secretas de Telegram en GitHub (1 minuto)
Para que la nube te mande alertas al móvil sin que nadie vea tu token:
1. En tu repositorio de GitHub, entra en **Settings** → menú izquierdo **Secrets and variables** → **Actions**.
2. Pulsa **New repository secret** y crea estos **dos secretos exactos**:
   * Nombre: `TELEGRAM_BOT_TOKEN` → Valor: *el token de tu bot (está en tu `telegram.json` local)*.
   * Nombre: `TELEGRAM_CHAT_ID` → Valor: *tu Chat ID numérico (está en tu `telegram.json` local)*.

---

## Paso 3: Activar la web pública para verla desde el móvil (30 segundos)
1. En tu repositorio de GitHub, ve a **Settings** → menú izquierdo **Pages**.
2. En **Build and deployment → Source**, elige **`GitHub Actions`**.
3. Ve a la pestaña superior **Actions**, entra en **`Radar Chollos 24/7 (Telegram + GitHub Pages)`** y pulsa **Run workflow** para lanzarlo por primera vez.

¡Listo! En menos de 1 minuto tendrás:
* 📱 **Tu propia URL web** (`https://tu-usuario.github.io/gpu-radar/`) accesible desde el móvil, tablet o cualquier PC.
* 🤖 **Revisión automática cada 20 minutos las 24 horas** (con tu portátil apagado) y alertas de doble nivel (**👀 Buen precio** y **🚨 Compra instantánea**) directo a tu Telegram.

---

## ¿Cuándo quitar la pestaña de Fuentes 750W después de Reyes?
Después de Reyes Magos, si ya tienes tu fuente nueva, basta con borrar o comentar los grupos `"category": "psu"` en `stores.json` (o dejarlos sin molestarte).
