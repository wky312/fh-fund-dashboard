# 介紹影片原始檔

`composite/`＝複合投資法（含兩支共用的工具），`../dca/`＝定時定額。成品是各資料夾的 `*-intro.mp4`。

- `narration.json`：旁白／字幕文字（改字從這裡改）。`tts`＝念法，`before`＝句前停頓秒數
- `scene.html`：動畫場景（render(t) 逐格繪製）。定時定額改 `scenes.js`，再跑 `make_scene.py`
- `gen_audio.py`：用 edge-tts 產生配音（曉臻，語速 +6%），存到 `audio_in/`
- `tts.py files`：把 `audio_in/` 的 mp3 組成配音與時間軸
- `build.sh [資料夾]`：逐格截圖 → ffmpeg 合成 MP4（需先在 composite `npm i`）
- `../make_script_doc.py`：產生 Word 錄音稿

## 重做一支影片（Git Bash，在影片資料夾內）

```bash
export PYTHONUTF8=1 VID_DIR="$(pwd)"
python ../composite/gen_audio.py          # 改用他人錄音時略過，直接放進 audio_in/
python ../composite/tts.py files
OUT=dca-intro.mp4 bash ../composite/build.sh "$(pwd)"   # 複合投資法用 composite-intro.mp4
```
