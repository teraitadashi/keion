#!/usr/bin/env python3
"""Sparkで作った画像をゲームに取り込む。
使い方: python3 tools/ingest_assets.py <画像フォルダ> [--chars-only（人物だけ取り込み直す）]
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

def _key_core(im):
    """背景（画像の外周の色＝マゼンタ〜ピンク〜紫系）を透過する。
    ①外周とつながる背景色に近い画素 ②「マゼンタっぽさ」(min(R,B)-G)が強い画素は、髪の間・腕のすき間など閉じた場所でも消す
    ③縁は、背景色の混ざった画素を内側の本当の色で塗り直し、半透明に整えて、紫のふち取りを残さない"""
    from scipy import ndimage
    a = np.asarray(im.convert('RGB'), dtype=np.float32)
    H, W, _ = a.shape
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    mg = np.minimum(R, B) - G                      # 背景のマゼンタ ≒ 250、肌・髪・服 ≒ 0〜50
    border = np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3), a[:, :6].reshape(-1, 3), a[:, -6:].reshape(-1, 3)])
    bgc = np.median(border, axis=0)
    d = np.sqrt(((a - bgc) ** 2).sum(-1))
    near = d < 70
    lab, n = ndimage.label(near)
    edge_labels = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge_labels))
    strong = (mg > 85) & (R > 100) & (B > 100)     # 暗い紫のすき間も含めて、強いマゼンタ系は背景
    # 暗い紫（Rと Bが近く、Gが大きく低い）のすき間・影も背景。服・髪・肌にはこの色が無い
    purple = (R > 60) & (B > 60) & (np.abs(R - B) < 35) & (G < 0.62 * np.minimum(R, B))
    strong = strong | purple
    bg = ndimage.binary_opening(bg, iterations=1) | strong  # 背景色に近いだけの孤立点は残し、強いマゼンタ系は必ず消す
    # 縁（背景から2画素）：色を内側の色で塗り直し、透明度はマゼンタっぽさで決める
    ring = ndimage.binary_dilation(bg, iterations=3) & ~bg
    core = ~ndimage.binary_dilation(bg, iterations=3) & ~bg
    idx = ndimage.distance_transform_edt(~core, return_distances=False, return_indices=True)
    rgb = a.copy()
    for c in range(3): rgb[..., c][ring] = a[..., c][idx[0], idx[1]][ring]
    mbg = max(float(np.minimum(bgc[0], bgc[2]) - bgc[1]), 120.0)
    alpha_ring = np.clip(1.0 - (mg - 25.0) / (mbg - 25.0), 0, 1)
    alpha_ring = np.clip((alpha_ring - 0.35) / 0.55, 0, 1)   # 背景寄りの画素は消し、内側寄りは残す
    al = np.where(bg, 0.0, 1.0)
    al = np.where(ring, alpha_ring, al)
    al = ndimage.gaussian_filter(al, 0.6) * (~bg)
    return Image.fromarray(np.dstack([rgb, al * 255.0]).astype(np.uint8), 'RGBA')

def key_out_magenta(im, W=8, erode=2.0, maxs=140.0):
    """背景を抜いたあと、縁に混ざったマゼンタ系の色（ピンクや紫のふち取り）を取り除く。
    縁を約2画素削り、縁から8画素のあいだで「背景色のほうへずれた分」だけ内側の色に引き戻す"""
    from scipy import ndimage
    r = _key_core(im); arr = np.asarray(r).astype(np.float32); rgb = arr[..., :3]; A = arr[..., 3]
    vis = A > 10
    d = ndimage.distance_transform_edt(vis)
    core = d >= W
    idx = ndimage.distance_transform_edt(~core, return_distances=False, return_indices=True)
    C = rgb[idx[0], idx[1]]
    a0 = np.asarray(im.convert('RGB'), dtype=np.float32)
    border = np.concatenate([a0[:6].reshape(-1, 3), a0[-6:].reshape(-1, 3), a0[:, :6].reshape(-1, 3), a0[:, -6:].reshape(-1, 3)])
    bgc = np.median(border, axis=0)
    u = bgc - C; u = u / (np.linalg.norm(u, axis=-1, keepdims=True) + 1e-6)
    s = np.clip(((rgb - C) * u).sum(-1), 0, maxs)            # 背景色（マゼンタ）のほうへずれた量
    w = np.where(vis, np.clip(1.0 - (d - 1.0) / (W - 1.0), 0, 1), 0)
    k = (w * np.clip(s / 30.0, 0, 1))[..., None]              # ずれが大きい縁の画素ほど、内側の色に混ぜる（引き算だと補色の緑が出るため、混ぜる方式）
    rgb2 = np.clip(rgb * (1 - k) + C * k, 0, 255)
    A2 = A * np.clip((d - 0.5) / erode, 0, 1)
    return Image.fromarray(np.dstack([rgb2, A2]).astype(np.uint8), 'RGBA')

def cover(im, W=1080, H=1920):
    im = im.convert('RGB'); w, h = im.size; s = max(W / w, H / h)
    im = im.resize((round(w * s), round(h * s)), Image.LANCZOS); w, h = im.size
    l, t = (w - W) // 2, (h - H) // 2
    return im.crop((l, t, l + W, t + H))

def _one(args):
    folder, fn, chars_only = args
    m = re.match(r'^([a-z0-9_]+)\.(png|jpg|jpeg|webp)$', fn, re.I)
    if not m: return ('skip', fn)
    name = m.group(1).lower()
    if name.startswith('ref_'): return None
    if chars_only and (name.startswith('bg_') or name.startswith('cg_') or name.startswith('live_')): return None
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
    return ('ok', name)

def main(folder, chars_only=False):
    from multiprocessing import Pool
    os.makedirs(OUT, exist_ok=True)
    jobs = [(folder, fn, chars_only) for fn in sorted(os.listdir(folder))]
    with Pool(max(1, (os.cpu_count() or 2))) as p: res = [r for r in p.map(_one, jobs, chunksize=2) if r]
    done = [n for k, n in res if k == 'ok']; skip = [n for k, n in res if k == 'skip']
    print('取り込み:', len(done), '枚', ('／対象外: ' + ', '.join(skip)) if skip else '')
    import make_spark_prompts as M
    want = M.all_names()
    have = set(f[:-5] for f in os.listdir(OUT) if f.endswith('.webp'))
    miss = [w for w in want if w not in have]
    print('まだ無い画像:', len(miss), '枚', ' '.join(miss[:40]) + (' …' if len(miss) > 40 else ''))

if __name__ == '__main__':
    if len(sys.argv) < 2: sys.exit(__doc__)
    main(sys.argv[1], '--chars-only' in sys.argv)
