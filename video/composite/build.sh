#!/bin/bash
# Render video in 4 parallel segments, then mux narration + music.
set -e
cd "$(dirname "$0")"
export NODE_PATH=$(npm root -g)
TOTAL=$(python3 -c "import json;print(json.load(open('timeline.json'))['total'])")
python3 music.py
N=4
python3 - "$TOTAL" $N > segs.txt <<'EOF'
import sys; T=float(sys.argv[1]); N=int(sys.argv[2])
fps=30; frames=int(round(T*fps)); per=-(-frames//N)
for i in range(N):
  a=i*per; b=min(frames,(i+1)*per); print(a/fps, b/fps, f"seg{i}.mp4")
EOF
while read a b o; do node capture.js video $a $b $o & done < segs.txt
wait
printf "file '%s'\n" seg0.mp4 seg1.mp4 seg2.mp4 seg3.mp4 > concat.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i concat.txt -c copy video_only.mp4
# narration loud & clear; music ducked to ~-22 dB under it
ffmpeg -y -loglevel error -i video_only.mp4 -i voice.wav -i music.wav -filter_complex \
 "[1:a]aformat=channel_layouts=stereo,asplit=2[v][sc];[2:a]volume=0.16[m];[m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md];[md][v]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[a]" \
 -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "${OUT:-composite-intro.mp4}"
ls -la "${OUT:-composite-intro.mp4}"
echo done
