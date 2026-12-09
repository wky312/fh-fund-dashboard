# 產生配音 mp3 (用法: VID_DIR=影片資料夾 python gen_audio.py)
import asyncio, json, os, edge_tts
from pathlib import Path

HERE = Path(os.environ.get('VID_DIR') or Path(__file__).parent)
VOICE = os.environ.get('VOICE', 'zh-TW-HsiaoChenNeural')  # 曉臻
RATE = os.environ.get('RATE', '+6%')
sc = json.loads((HERE / 'narration.json').read_text(encoding='utf-8'))
(HERE / 'audio_in').mkdir(exist_ok=True)

async def one(s, i, l):
    for k in range(5):
        try:
            await edge_tts.Communicate(l.get('tts', l['sub']), VOICE, rate=RATE).save(str(HERE / 'audio_in' / f"{s['id']}_{i}.mp3"))
            return
        except Exception:
            await asyncio.sleep(2 * (k + 1))
    raise SystemExit(f"fail {s['id']}_{i}")

async def main():
    for s in sc:
        for i, l in enumerate(s['lines']):
            await one(s, i, l)
    print('mp3 ok')

asyncio.run(main())
