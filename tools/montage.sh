#!/bin/sh
# montage.sh — film the scenes, rebuild the soundtrack, and cut them together.
# usage: sh tools/montage.sh <outDir> <scene> [scene ...]   (in montage order; a scene may repeat)
set -e
out="$1"; shift
here="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$out"
node "$here/render.js" "$out" $(printf '%s\n' "$@" | awk '!seen[$0]++')
python3 "$here/soundtrack.py" "$out" "$@"
: > "$out/list.txt"
for s in "$@"; do echo "file '$s.mp4'" >> "$out/list.txt"; done
ffmpeg -y -loglevel error -f concat -safe 0 -i "$out/list.txt" -c copy "$out/silent.tmp.mp4"
ffmpeg -y -loglevel error -i "$out/silent.tmp.mp4" -i "$out/soundtrack.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -shortest "$out/montage.tmp.mp4"
mv "$out/montage.tmp.mp4" "$out/montage.mp4"
rm "$out/silent.tmp.mp4"
echo "wrote $out/montage.mp4"
