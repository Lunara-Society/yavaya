#!/bin/bash
# unpack.sh <set>: every clip of a film's set becomes a folder of pictures, clips/<name>/00001.jpg…, which is how the film reads them.
set -eu
for film in "$1"/clips/*.mp4; do
  name="${film%.mp4}"
  mkdir -p "$name"
  ffmpeg -loglevel error -y -i "$film" -qmin 1 -q:v 1 -pix_fmt yuvj444p "$name/%05d.jpg" < /dev/null
  rm "$film"
done
