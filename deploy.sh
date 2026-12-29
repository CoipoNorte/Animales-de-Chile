#!/usr/bin/env bash
# despliegue a GitHub Pages (Debian/xfce)
# publica en la rama gh-pages.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

REPO="https://github.com/CoipoNorte/Animales-de-Chile.git"
SITE="https://coiponorte.github.io/Animales-de-Chile/"
BRANCH="gh-pages"
GIT_NAME="${GIT_NAME:-$(git config --global --get user.name || echo deploy)}"
GIT_EMAIL="${GIT_EMAIL:-$(git config --global --get user.email || echo deploy@local)}"

echo ""
echo "=========================================="
echo "  despliegue gh-pages"
echo "=========================================="
echo ""

for cmd in git tar; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "ERROR: '$cmd' es necesario y no se encontro en el PATH."
    exit 1
  fi
done

echo "[1/4] Inicializando repositorio..."
if [ ! -d ".git" ]; then
  git init -q -b main
  git remote add origin "$REPO" 2>/dev/null || true
else
  echo "  Repositorio ya inicializado."
  if git remote get-url origin >/dev/null 2>&1; then
    REPO="$(git remote get-url origin)"
  else
    git remote add origin "$REPO"
  fi
fi

echo "[2/4] Preparando archivos estaticos en dist/..."
rm -rf dist
mkdir -p dist
tar \
  --exclude='./.git' \
  --exclude='./dist' \
  --exclude='./deploy.sh' \
  --exclude='./node_modules' \
  -cf - . | tar -xf - -C dist

if [ ! -f "dist/index.html" ]; then
  echo "ERROR: no se encontro index.html."
  exit 1
fi

# Sello de version para romper la cache de GitHub Pages / navegador.
VER="$(date +%s)"
grep -rl '__V__' dist --include='*.html' --include='*.js' 2>/dev/null | while read -r f; do
  sed -i "s/__V__/$VER/g" "$f"
done

echo "[3/4] Publicando dist en la rama $BRANCH..."
DEPLOY_TMP="$(mktemp -d)"
trap 'rm -rf "$DEPLOY_TMP"' EXIT
DIST_DIR="$SCRIPT_DIR/dist"
(
  cd "$DEPLOY_TMP"
  git init -q -b "$BRANCH"
  PUSHED=0
  BATCH_BYTES=0
  BATCH_LIMIT=800000

  commit_and_push() {
    git add -A
    git -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit -q -m "Deploy Patitas al Rescate"
    local extra=""
    [ "$PUSHED" -eq 0 ] && extra="-f"
    if ! git -c http.version=HTTP/1.1 -c http.postBuffer=524288000 push -q $extra "$REPO" "$BRANCH"; then
      echo "ERROR: no se pudo publicar en $BRANCH (revisa tus credenciales de GitHub)." >&2
      exit 1
    fi
    PUSHED=1
    BATCH_BYTES=0
  }

  while IFS= read -r -d '' f; do
    rel="${f#./}"
    mkdir -p "$DEPLOY_TMP/$(dirname "$rel")"
    cp -a "$DIST_DIR/$rel" "$DEPLOY_TMP/$rel"
    size="$(stat -c %s "$DIST_DIR/$rel")"
    BATCH_BYTES=$((BATCH_BYTES + size))
    if [ "$BATCH_BYTES" -ge "$BATCH_LIMIT" ]; then
      commit_and_push
    fi
  done < <(cd "$DIST_DIR" && find . -type f -print0 | sort -z)
  if [ -n "$(git status --porcelain)" ]; then
    commit_and_push
  fi
)

echo "[4/4] Guardando cambios del codigo (opcional)..."
git add -A
if git diff --cached --quiet; then
  echo "       Sin cambios nuevos en el codigo."
else
  git -c user.name="$GIT_NAME" -c user.email="$GIT_EMAIL" commit -m "Actualiza Patitas al Rescate" >/dev/null
fi
# Publica los fuentes aunque no haya cambios nuevos.
if ! git push -u origin main 2>/dev/null; then
  echo "       Aviso: no se pudieron subir los fuentes; la build si se publico."
fi

echo ""
echo "=========================================="
echo "  LISTO. Juego publicado en:"
echo "  $SITE"
echo ""
echo "  Si es la primera vez, abre:"
echo "  GitHub - Settings - Pages - Branch: $BRANCH - /root"
echo "=========================================="
echo ""
