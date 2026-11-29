#!/usr/bin/env python3
"""Analyses the ORIGINAL soundtrack files (they are never modified) and writes assets/soundtrack/analysis.json:
   duration (real metadata, ffprobe), integrated loudness (EBU R128, ffmpeg ebur128), the playback gain that evens the tracks out
   (applied by the game at playback time, never baked into the files), the highest-energy 30 s section (used as the victory-sequence entry
   point for the Main Theme), size and sha256 (so tests can prove the shipped file is the supplied file).
   usage: python3 tools/analyze-soundtrack.py          (needs ffmpeg + ffprobe + numpy; the build does NOT need them, it reads analysis.json) """
import hashlib, json, os, re, subprocess, sys
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DIR = os.path.join(ROOT, 'assets', 'soundtrack')
TARGET_LUFS = -17.0          # every track is brought toward this perceived level (gain clamped so nothing is boosted into clipping)
GAIN_MIN, GAIN_MAX = -12.0, 6.0
SR = 11025

def run(cmd):
    return subprocess.run(cmd, capture_output=True, check=False)

def duration_and_bitrate(path):
    out = run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration,bit_rate', '-of', 'json', path]).stdout
    f = json.loads(out)['format']
    return float(f['duration']), int(f.get('bit_rate') or 0)

def loudness(path):
    err = run(['ffmpeg', '-nostdin', '-hide_banner', '-i', path, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-']).stderr.decode('utf8', 'replace')
    m = re.findall(r'I:\s*(-?[\d.]+)\s*LUFS', err)
    return float(m[-1]) if m else None

def energy_curve(path):
    raw = run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-']).stdout
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    hop = SR // 2                                         # 0.5 s frames
    n = len(x) // hop
    return np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(axis=1) + 1e-12)

def climax(env, dur, win=30.0):
    """start (seconds) of the loudest sustained `win` seconds, after the first 15% of the track; snapped to the quietest frame within +-3 s
       (a phrase boundary is usually a dip) so the entry is a clean break, not mid-phrase."""
    w = int(win * 2)
    if len(env) <= w + 4: return 0.0
    csum = np.concatenate([[0], np.cumsum(env)])
    means = (csum[w:] - csum[:-w]) / w
    lo = int(len(env) * .15); hi = len(env) - w
    if hi <= lo: return 0.0
    i = lo + int(np.argmax(means[lo:hi]))
    a, b = max(lo, i - 6), min(hi, i + 6)
    j = a + int(np.argmin(env[a:b + 1]))
    return round(j * 0.5, 1)

def main():
    files = sorted(f for f in os.listdir(DIR) if f.lower().endswith('.mp3'))
    out = {}
    for f in files:
        p = os.path.join(DIR, f)
        data = open(p, 'rb').read()
        dur, br = duration_and_bitrate(p)
        lufs = loudness(p)
        env = energy_curve(p)
        gain = 0.0 if lufs is None else max(GAIN_MIN, min(GAIN_MAX, TARGET_LUFS - lufs))
        out[f] = {'duration': round(dur, 2), 'bitrate': br, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
                  'lufs': lufs, 'gainDb': round(gain, 2), 'climaxStart': climax(env, dur)}
        print(f, out[f], flush=True)
    json.dump({'targetLufs': TARGET_LUFS, 'gainRangeDb': [GAIN_MIN, GAIN_MAX], 'files': out}, open(os.path.join(DIR, 'analysis.json'), 'w'), indent=1)

if __name__ == '__main__':
    sys.exit(main())
