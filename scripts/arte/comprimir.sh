#!/bin/bash
# Texturas em WebP e malha em meshopt (EXT_meshopt_compression + KHR_mesh_quantization).
# Uso: comprimir.sh gaita|flauta|escaleta|escaleta-37 ...
set -e
cd "$(dirname "$0")/../.."
T=${ARTE_TMP:-/tmp/folego-arte}
G="npx -y @gltf-transform/cli@4.2.1"
for n in "$@"; do
  $G dedup "$T/$n.glb" "$T/$n.1.glb" >/dev/null
  $G webp "$T/$n.1.glb" "$T/$n.2.glb" --quality 82 >/dev/null
  $G meshopt "$T/$n.2.glb" "src/assets/modelos/$n.glb" --level high --quantize-position 14 --quantize-normal 10 --quantize-texcoord 12 >/dev/null
  $G inspect "src/assets/modelos/$n.glb" | sed -n '1,200p' > "$T/$n.txt"
  echo "$n: $(($(stat -c %s "src/assets/modelos/$n.glb") / 1024)) KB"
done
