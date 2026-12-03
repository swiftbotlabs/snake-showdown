import json, os, sys, subprocess, numpy as np, soundfile as sf
D = os.environ.get('KOKORO_DIR', 'kokoro')  # folder with kokoro-v1.0.onnx + voices-v1.0.bin
sys.path.insert(0, D)
from kokoro_onnx import Kokoro
k = Kokoro(f'{D}/kokoro-v1.0.onnx', f'{D}/voices-v1.0.bin')
lines = json.load(open('voice_lines.json')); out = 'voice'
for key, text in lines.items():
    ogg = f'{out}/{key}.ogg'
    if os.path.exists(ogg): continue
    s, sr = k.create(text, voice='af_heart', speed=0.9, lang='en-us')
    wav = f'tmp_{key}.wav'; sf.write(wav, s, sr)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-ar', '24000', '-c:a', 'libvorbis', '-q:a', '2', ogg], check=True); os.remove(wav)
print('done', len(os.listdir(out)))
