#!/bin/bash
# Cuts the film the phone puts a product into ("Roxi presenta tu producto"): three moments of the
# original presentation, joined with short dissolves, upright and at 30 frames a second. Nothing of Roxi is
# drawn again: only cut, cropped and joined. Run from app-next: tools/film/present.sh <sound.wav>
set -e
FILM=assets/districts/nexus/presentation.mp4
# Frames of the original, at 60 a second: she raises her hand, holds, and looks up. The pieces share 10 frames at each join.
ffmpeg -loglevel error -y -i "$FILM" -i "$1" -filter_complex "
[0:v]trim=start_frame=120:end_frame=241,setpts=PTS-STARTPTS[a];
[0:v]trim=start_frame=1520:end_frame=1771,setpts=PTS-STARTPTS[b];
[0:v]trim=start_frame=1780:end_frame=1961,setpts=PTS-STARTPTS[c];
[a][b]xfade=transition=fade:duration=0.1667:offset=1.85[ab];
[ab][c]xfade=transition=fade:duration=0.1667:offset=5.8667[abc];
[abc]crop=592:1052:128:60,scale=720:1280:flags=lanczos,fps=30,format=yuv420p[v];
[1:a]aformat=sample_rates=44100:channel_layouts=mono[s]" -map "[v]" -map "[s]" -shortest \
  -c:v libx264 -profile:v high -preset veryslow -crf 21 -g 30 -movflags +faststart -c:a aac -b:a 64k modules/presenter/android/src/main/assets/presenter/present.mp4
ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate,nb_frames,duration -of compact modules/presenter/android/src/main/assets/presenter/present.mp4
