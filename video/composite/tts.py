"""Generate narration per line and a timeline.json.
Usage: python3 tts.py piper | azure
azure: env AZURE_REGION (e.g. eastasia); key injected by proxy (dummy sent here).
"""
import json, subprocess, sys, os, wave, urllib.request
from pathlib import Path

ENGINE = sys.argv[1] if len(sys.argv) > 1 else "piper"
VOICE = os.environ.get("VOICE", "zh-TW-YunJheNeural")
RATE = os.environ.get("RATE", "-4%")
HERE = Path(os.environ.get("VID_DIR") or Path(__file__).parent)
OUT = HERE / "audio"; OUT.mkdir(exist_ok=True)
SR = 24000
LEAD, GAP = 0.5, 0.35

def piper(text, path):
    raw = path.with_suffix(".raw.wav")
    subprocess.run([sys.executable, "-m", "piper", "-m", str(HERE.parent / "piper/zh_CN-chaowen-medium.onnx"),
                    "-f", str(raw), "--length-scale", "1.05"], input=text.encode(), check=True, capture_output=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-ar", str(SR), "-ac", "1", str(path)], check=True)
    raw.unlink()

def azure(text, path):
    region = os.environ["AZURE_REGION"]
    ssml = (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="zh-TW">'
            f'<voice name="{VOICE}"><prosody rate="{RATE}">{text}</prosody></voice></speak>')
    req = urllib.request.Request(f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1", data=ssml.encode(), method="POST",
        headers={"Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "riff-24khz-16bit-mono-pcm",
                 "Ocp-Apim-Subscription-Key": os.environ.get("AZURE_KEY", "dummy"), "User-Agent": "tts-script"})
    with urllib.request.urlopen(req) as r:
        path.write_bytes(r.read())

def files(text, path):  # mp3s produced by make_voice.py on the user's PC, unzipped into audio_in/
    src = HERE / "audio_in" / (path.stem + ".mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse",
                    "-ar", str(SR), "-ac", "1", str(path)], check=True)

def dur(path):
    with wave.open(str(path)) as w:
        return w.getnframes() / w.getframerate()

scenes = json.loads((HERE / "narration.json").read_text())
t = 0.0
timeline = []
for s in scenes:
    start = t
    lt = LEAD
    lines = []
    for i, ln in enumerate(s["lines"]):
        lt += ln.get("before", 0)  # 重點前的停頓（秒）
        p = OUT / f'{s["id"]}_{i}.wav'
        {"piper": piper, "azure": azure, "files": files}[ENGINE](ln.get("tts", ln["sub"]), p)
        d = dur(p)
        lines.append({"sub": ln["sub"], "at": round(lt, 3), "dur": round(d, 3), "file": p.name})
        lt += d + GAP
    total = lt - GAP + s["pad"]
    timeline.append({"id": s["id"], "start": round(start, 3), "dur": round(total, 3), "lines": lines})
    t += total
json.dump({"total": round(t, 3), "scenes": timeline}, open(HERE / "timeline.json", "w"), ensure_ascii=False, indent=1)
print("total", round(t, 2))

# assemble narration track
inputs, filt = [], []
for s in timeline:
    for ln in s["lines"]:
        inputs += ["-i", str(OUT / ln["file"])]
        ms = int((s["start"] + ln["at"]) * 1000)
        filt.append(f"[{len(filt)}]adelay={ms}|{ms}[a{len(filt)}]")
mix = "".join(f"[a{i}]" for i in range(len(filt)))
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex",
                ";".join(filt) + f";{mix}amix=inputs={len(filt)}:normalize=0,apad,atrim=0:{t}[out]",
                "-map", "[out]", "-ar", "48000", str(HERE / "voice.wav")], check=True)
print("voice.wav ok")
