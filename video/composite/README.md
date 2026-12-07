# 複合投資法介紹影片（原始檔）

- `narration.json`：旁白／字幕文字（改字從這裡改）
- `scene.html`：所有動畫場景（render(t) 逐格繪製）
- `tts.py`：產生配音與時間軸（`piper`＝離線暫代、`files`＝使用者電腦用 make_voice.py 產生的雲哲 mp3 放在 audio_in/、`azure`）
- `music.py`：程式合成背景音樂（無版權問題）
- `build.sh`：Playwright 逐格截圖 → ffmpeg 合成 MP4（需先 `npm i` 安裝字型套件）
- `make_voice.py`：在 Windows 用 edge-tts 產生「雲哲」台灣男聲
