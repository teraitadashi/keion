#!/usr/bin/env python3
"""Geminiで作った曲（mp3/wav/m4a）を取り込む。BPM・ビートを解析し、タップ譜面（ノーツ位置）を作る。
使い方: python3 tools/ingest_songs.py <曲フォルダ> [--max 16]
  <曲ID>.mp3 → src/audio/<曲ID>.m4a（無音カット・16秒以内・最後にフェードアウト）と <曲ID>.json（bpm, dur, notes[秒], big[秒]）
  曲IDは tools/song_meta.json（make_song_prompts.pyが出力）にあるもの。難易度（diff）でノーツの密度が変わる。
  ffmpeg と numpy が必要。"""
import os, sys, json, subprocess, re
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'audio')
SR = 22050
DENS = {1: 1.7, 2: 2.3, 3: 3.0, 4: 3.6, 5: 4.2}  # 1秒あたりのノーツ数の目安

def load(path):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True)
    if p.returncode: raise RuntimeError(p.stderr.decode()[:200])
    return np.frombuffer(p.stdout, dtype=np.float32)

def stft_mag(x, n=1024, hop=256):
    w = np.hanning(n).astype(np.float32); nf = 1 + (len(x) - n) // hop
    idx = np.arange(n)[None, :] + hop * np.arange(nf)[:, None]
    return np.abs(np.fft.rfft(x[idx] * w, axis=1)), hop

def onset_env(x):
    M, hop = stft_mag(x); L = np.log1p(M * 30)
    d = np.maximum(0, np.diff(L, axis=0)); env = d[:, 2:160].sum(axis=1)  # 約40Hz〜3.4kHz
    env = np.concatenate([[0], env]); env = env - np.convolve(env, np.ones(21) / 21, mode='same'); env = np.maximum(env, 0)
    return env / (env.max() + 1e-9), hop / SR

def tempo(env, fr):
    ac = np.correlate(env, env, 'full')[len(env) - 1:]; best, bl = 0, None
    for bpm in np.arange(70, 200, 0.5):
        lag = 60 / bpm / fr; i = int(round(lag)); 
        if i < 2 or i * 4 >= len(ac): continue
        # 拍・8分・2拍の自己相関を合算（テンポの倍/半を避けるため重み付け）
        sc = ac[i] + 0.5 * ac[int(round(lag / 2))] + 0.7 * ac[min(len(ac) - 1, int(round(lag * 2)))] + 0.5 * ac[min(len(ac) - 1, int(round(lag * 4)))]
        sc *= 1 - abs(bpm - 135) / 400
        if sc > best: best, bl = sc, bpm
    return float(bl or 120)

def phase(env, fr, bpm):
    per = 60 / bpm / fr; best, bo = -1, 0
    for o in np.arange(0, per, 0.5):
        pos = np.arange(o, len(env) - 1, per).astype(int); sc = env[pos].sum()
        if sc > best: best, bo = sc, o
    return bo * fr

def peaks(env, fr, thr=0.12):
    out = []
    for i in range(2, len(env) - 2):
        if env[i] >= thr and env[i] == env[i - 2:i + 3].max(): out.append((i * fr, float(env[i])))
    return out

def make_chart(x, diff, bpm_hint=None):
    env, fr = onset_env(x); bpm = tempo(env, fr)
    if bpm_hint and (abs(bpm - bpm_hint) > 4):
        for m in (0.5, 2.0):
            if abs(bpm * m - bpm_hint) < 5: bpm = bpm * m
        if abs(bpm - bpm_hint) > 8: bpm = float(bpm_hint)
    off = phase(env, fr, bpm); b = 60 / bpm
    pk = peaks(env, fr); dur = len(x) / SR
    cand = []
    for t, s in pk:
        g = round((t - off) / (b / 2)); tg = off + g * (b / 2)  # 8分音符グリッド
        if abs(tg - t) < 0.045: t = tg
        cand.append((t, s))
    # 同じ位置を統合
    cand.sort(); mrg = []
    for t, s in cand:
        if mrg and t - mrg[-1][0] < 0.12:
            if s > mrg[-1][1]: mrg[-1] = (t, s)
        else: mrg.append((t, s))
    want = int(DENS.get(diff, 2.5) * dur)
    sel = sorted(mrg, key=lambda a: -a[1])[:want]; sel = sorted(sel)
    # 最初の1秒と最後の0.3秒は譜面を置かない（準備・余韻）
    sel = [(t, s) for t, s in sel if 0.9 <= t <= dur - 0.3]
    # 間隔が近すぎるものを間引く
    fin = []
    for t, s in sel:
        if fin and t - fin[-1][0] < 0.17: continue
        fin.append((t, s))
    notes = [round(t, 3) for t, s in fin]
    # 小節の頭に近いノーツ＝大きいバー
    bar = b * 4; big = []
    for t in notes:
        k = (t - off) / bar
        if abs(k - round(k)) * bar < 0.06: big.append(t)
    return {'bpm': round(bpm, 1), 'offset': round(off, 3), 'dur': round(dur, 2), 'notes': notes, 'big': big}

def ingest(path, sid, meta, maxd):
    x = load(path)
    # 先頭の無音をカット
    rms = np.sqrt(np.convolve(x * x, np.ones(512) / 512, mode='same')); on = np.argmax(rms > 0.02); st = max(0, on - int(0.02 * SR)); x = x[st:]
    d = min(len(x) / SR, maxd); x = x[:int(d * SR)]
    ch = make_chart(x, meta.get('diff', 2), meta.get('bpm'))
    os.makedirs(OUT, exist_ok=True)
    tmp = os.path.join(OUT, sid + '.m4a')
    af = f'atrim=start={st / SR}:duration={d},asetpts=PTS-STARTPTS,afade=t=out:st={max(0, d - 0.5)}:d=0.5'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-af', af, '-ac', '2', '-c:a', 'aac', '-b:a', '128k', tmp], check=True)
    ch['dur'] = round(d, 2); ch['lead'] = 0
    json.dump(ch, open(os.path.join(OUT, sid + '.json'), 'w'), ensure_ascii=False)
    return ch

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    folder = sys.argv[1]; maxd = float(sys.argv[sys.argv.index('--max') + 1]) if '--max' in sys.argv else 16.0
    meta = json.load(open(os.path.join(ROOT, 'tools', 'song_meta.json'), encoding='utf-8')); done, miss = [], []
    for sid in meta:
        f = next((os.path.join(folder, sid + e) for e in ('.mp3', '.m4a', '.wav') if os.path.exists(os.path.join(folder, sid + e))), None)
        if not f: miss.append(sid); continue
        ch = ingest(f, sid, meta[sid], maxd); done.append(sid)
        print(f'{sid}: BPM {ch["bpm"]}（想定 {meta[sid]["bpm"]}） {ch["dur"]}秒 ノーツ {len(ch["notes"])} 個（大 {len(ch["big"])}）')
    print('取り込み', len(done), '曲 ／ まだ無い曲:', ' '.join(miss) or 'なし')
if __name__ == '__main__': main()
