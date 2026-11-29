#!/usr/bin/env python3
"""Sparkで作った画像をゲームに取り込む。
使い方: python3 tools/ingest_assets.py <画像フォルダ>
  人物（<人物ID>_<種類>.png / <人物ID>.png）… 背景のマゼンタ #FF00FF を透過 → 余白を詰める → 高さ1100pxに縮小 → webp
  背景（bg_*.png）・イベントCG（cg_*.png）・ライブ映像（live_*.png）… 縦長 1080×1920 に切り抜き → webp
  出力先: src/img/<名前>.webp（build.py が www/img と dist/single.html に入れる）
  ref_*.png（設定画）は取り込まない。
"""
import os, sys, re
from PIL import Image
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'img')
sys.path.insert(0, os.path.join(ROOT, 'tools'))

def key_out_magenta(im):
    """背景（画像の外周の色）を透過する。マゼンタ〜ピンク系の背景に対応。
    外周とつながっている、背景色に近い画素だけを消す（服の中の同じ色は残す）"""
    from scipy import ndimage
    a = np.asarray(im.convert('RGB'), dtype=np.float32)
    H, W, _ = a.shape
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bgc = np.median(border, axis=0)
    d = np.sqrt(((a - bgc) ** 2).sum(-1))
    near = d < 70
    lab, n = ndimage.label(near)
    edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge_labels))
    # 髪の間などに閉じ込められた背景（外周とつながっていない部分）も、色がほぼ同じで一定以上の大きさなら消す
    tight = d < 38
    lab2, n2 = ndimage.label(tight)
    if n2:
        sizes = ndimage.sum(tight, lab2, range(1, n2 + 1))
        big = np.nonzero(sizes > 250)[0] + 1
        bg |= np.isin(lab2, big)
    # 境界をなめらかに（背景からの距離で半透明に）
    soft = np.clip((d - 40) / 50, 0, 1)
    al = np.where(bg, 0.0, 1.0)
    ring = ndimage.binary_dilation(bg, iterations=2) & ~bg
    al = np.where(ring, np.maximum(soft, 0.0), al)
    rgb = a.copy()
    # 縁に残る背景色のにじみを弱める
    rgb[ring] = np.clip(a[ring] + (a[ring] - bgc) * 0.3, 0, 255)
    return Image.fromarray(np.dstack([rgb, al * 255.0]).astype(np.uint8), 'RGBA')

def cover(im, W=1080, H=1920):
    im = im.convert('RGB'); w, h = im.size; s = max(W / w, H / h)
    im = im.resize((round(w * s), round(h * s)), Image.LANCZOS); w, h = im.size
    l, t = (w - W) // 2, (h - H) // 2
    return im.crop((l, t, l + W, t + H))

def main(folder):
    os.makedirs(OUT, exist_ok=True)
    done, skip = [], []
    for fn in sorted(os.listdir(folder)):
        m = re.match(r'^([a-z0-9_]+)\.(png|jpg|jpeg|webp)$', fn, re.I)
        if not m: skip.append(fn); continue
        name = m.group(1).lower()
        if name.startswith('ref_'): continue
        im = Image.open(os.path.join(folder, fn))
        if name.startswith('bg_') or name.startswith('cg_') or name.startswith('live_'):
            out = cover(im); out.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=80, method=6)
        else:
            rgba = key_out_magenta(im)
            bb = rgba.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
            if bb: rgba = rgba.crop(bb)
            w, h = rgba.size
            if h > 1100: rgba = rgba.resize((round(w * 1100 / h), 1100), Image.LANCZOS)
            rgba.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=84, method=6)
        done.append(name)
    print('取り込み:', len(done), '枚', ('／対象外: ' + ', '.join(skip)) if skip else '')
    import make_spark_prompts as M
    want = M.all_names()
    have = set(f[:-5] for f in os.listdir(OUT) if f.endswith('.webp'))
    miss = [w for w in want if w not in have]
    print('まだ無い画像:', len(miss), '枚', ' '.join(miss[:40]) + (' …' if len(miss) > 40 else ''))

if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    main(sys.argv[1])
