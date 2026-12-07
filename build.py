#!/usr/bin/env python3
"""src/ → www/（Capacitor用）と dist/single.html（単一HTML）を作る
  python3 build.py [--native]
  - src/index.src.html に src/js/*.js を埋め込む
  - src/img/*.webp（Spark画像）を同梱
  - src/audio/<曲ID>.m4a|mp3 と <曲ID>.json（tools/ingest_songs.py が作る譜面）があれば同梱し、曲ファイルで再生する（無ければ内蔵バンドサウンド）
"""
import os, sys, json, base64, shutil
root = os.path.dirname(os.path.abspath(__file__))
native = '--native' in sys.argv
JS = ['core.js', 'chars.js', 'songs.js', 'art.js', 'ui.js', 'live.js', 'game.js', 'talk.js', 'events.js', 'story.js', 'talk_more.js', 'talk_more2.js', 'talk_more3.js', 'main.js']
src = open(f'{root}/src/index.src.html', encoding='utf-8').read()
js = '\n'.join(open(f'{root}/src/js/{f}', encoding='utf-8').read() for f in JS)
imgdir = f'{root}/src/img'
imgs = sorted(f[:-5] for f in os.listdir(imgdir) if f.endswith('.webp')) if os.path.isdir(imgdir) else []
auddir = f'{root}/src/audio'
songs = {}
if os.path.isdir(auddir):
    for f in sorted(os.listdir(auddir)):
        if f.endswith('.json'):
            sid = f[:-5]; ch = json.load(open(f'{auddir}/{f}', encoding='utf-8'))
            for ext in ('m4a', 'mp3', 'wav'):
                if os.path.exists(f'{auddir}/{sid}.{ext}'): ch['audio'] = f'audio/{sid}.{ext}'; break
            if 'audio' in ch: songs[sid] = ch
shutil.rmtree(f'{root}/www', ignore_errors=True); os.makedirs(f'{root}/www')
tags = '<script>window.IMG_LIST=' + json.dumps(imgs) + ';window.SONG_FILES=' + json.dumps(songs) + ';</script>\n'
if native: tags += '<script src="native.js"></script>\n'
tags += '<script>\n' + js + '\n</script>'
open(f'{root}/www/index.html', 'w', encoding='utf-8').write(src.replace('<!--SCRIPTS-->', tags))
if imgs: shutil.copytree(imgdir, f'{root}/www/img')
if songs:
    os.makedirs(f'{root}/www/audio')
    for sid, ch in songs.items(): shutil.copy(f'{auddir}/{os.path.basename(ch["audio"])}', f'{root}/www/audio/')
# dist/single.html（1ファイルで動く版：画像はdata URI、曲はdata URI）
os.makedirs(f'{root}/dist', exist_ok=True)
data = {n: 'data:image/webp;base64,' + base64.b64encode(open(f'{imgdir}/{n}.webp', 'rb').read()).decode() for n in imgs}
sf = {}
for sid, ch in songs.items():
    c2 = dict(ch); p = f'{auddir}/{os.path.basename(ch["audio"])}'; mt = 'audio/mp4' if p.endswith('m4a') else 'audio/mpeg' if p.endswith('mp3') else 'audio/wav'
    c2['audio'] = f'data:{mt};base64,' + base64.b64encode(open(p, 'rb').read()).decode(); sf[sid] = c2
single = '<script>window.IMG_LIST=' + json.dumps(imgs) + ';window.IMG_DATA=' + json.dumps(data) + ';window.SONG_FILES=' + json.dumps(sf) + ';</script>\n'
single += '<script>\n' + js + '\n</script>'
open(f'{root}/dist/single.html', 'w', encoding='utf-8').write(src.replace('<!--SCRIPTS-->', single))
print('built: www/ + dist/single.html  images:', len(imgs), ' songs(file):', len(songs), ' size(single):', os.path.getsize(f'{root}/dist/single.html'))
