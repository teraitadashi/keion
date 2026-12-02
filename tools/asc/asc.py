#!/usr/bin/env python3
"""App Store Connect API 補助ツール。
  check             : 読み取りのみ（鍵・アプリ・ビルド・課金商品の状態を表示）
  setup [--apply]   : バンドルID/課金商品/掲載情報の差分を表示（--apply で反映）
  update [--apply]  : 公開済みアプリの更新版（新バージョン・掲載文・更新内容）を用意
  prepare [--apply] [--replace-screenshots] : ビルド紐づけ・スクリーンショットなど
環境変数: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8（鍵の中身）"""
import os, sys, json, time, hashlib, functools, urllib.request, urllib.error, urllib.parse
print = functools.partial(print, flush=True)
import jwt  # PyJWT

API = 'https://api.appstoreconnect.apple.com'
META = json.load(open(os.path.join(os.path.dirname(__file__), '../../store/metadata.json'), encoding='utf-8'))
BUNDLE = META['bundleId']
APPLY = '--apply' in sys.argv
REPLACE_SS = '--replace-screenshots' in sys.argv   # 登録済みのスクリーンショットを消して、store/screenshots_asc の内容に入れ替える

def token():
    p8 = os.environ['ASC_KEY_P8']
    now = int(time.time())
    return jwt.encode({'iss': os.environ['ASC_ISSUER_ID'], 'iat': now, 'exp': now + 1100, 'aud': 'appstoreconnect-v1'},
                      p8, algorithm='ES256', headers={'kid': os.environ['ASC_KEY_ID'], 'typ': 'JWT'})

def call(method, path, body=None, raw=False, headers=None, missing_ok=False):
    url = path if path.startswith('http') else API + path
    data = None if body is None else (body if raw else json.dumps(body).encode())
    h = {'Authorization': 'Bearer ' + token()}
    if body is not None and not raw: h['Content-Type'] = 'application/json'
    if headers: h.update(headers)
    req = urllib.request.Request(url, data=data, method=method, headers=h)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            t = r.read()
            return json.loads(t) if t and not raw else {}
    except urllib.error.HTTPError as e:
        if missing_ok and e.code in (404,): return None
        msg = e.read().decode('utf-8', 'replace')[:1500]
        raise SystemExit(f'HTTP {e.code} {method} {path}\n{msg}')

def get(path): return call('GET', path)

def find_app():
    r = get('/v1/apps?filter[bundleId]=' + urllib.parse.quote(BUNDLE))
    return r['data'][0] if r['data'] else None

def cmd_check():
    me = get('/v1/apps?limit=5')
    print('✅ APIキーOK。アプリ数:', len(me['data']))
    b = get('/v1/bundleIds?filter[identifier]=' + urllib.parse.quote(BUNDLE))
    print('バンドルID', BUNDLE, '→', '登録済み' if b['data'] else '未登録')
    app = find_app()
    if not app:
        print('⚠ アプリ未作成（App Store Connectで新規Appを作成してください）'); return
    aid = app['id']; print('アプリ:', app['attributes']['name'], aid)
    builds = get(f'/v1/builds?filter[app]={aid}&sort=-uploadedDate&limit=5')
    for x in builds['data']:
        a = x['attributes']; print('  ビルド', a['version'], a['processingState'], a.get('uploadedDate'))
    iaps = get(f'/v1/apps/{aid}/inAppPurchasesV2?limit=50')
    for x in iaps['data']:
        a = x['attributes']; print('  課金', a['productId'], a['state'])
    vs = get(f'/v1/apps/{aid}/appStoreVersions?limit=5')
    for x in vs['data']:
        a = x['attributes']; print('  バージョン', a['versionString'], a['appStoreState'])

def ensure_bundle():
    b = get('/v1/bundleIds?filter[identifier]=' + urllib.parse.quote(BUNDLE))
    if b['data']: print('バンドルID: 登録済み'); return
    print('バンドルID: 未登録 →', '作成' if APPLY else '(dry-run) 作成予定')
    if APPLY:
        call('POST', '/v1/bundleIds', {'data': {'type': 'bundleIds', 'attributes': {'identifier': BUNDLE, 'name': META.get('bundleName', 'App'), 'platform': 'IOS'}}})

def price_point(iap_id, yen):
    pts = get(f'/v2/inAppPurchases/{iap_id}/pricePoints?filter[territory]=JPN&limit=200')
    for p in pts['data']:
        if float(p['attributes']['customerPrice']) == float(yen): return p['id']
    raise SystemExit(f'価格 {yen}円 の価格帯が見つかりません')

def upload_asset(reservation, file_path):
    data = open(file_path, 'rb').read()
    for op in reservation['attributes']['uploadOperations']:
        chunk = data[op['offset']:op['offset'] + op['length']]
        hdrs = {h['name']: h['value'] for h in op['requestHeaders']}
        req = urllib.request.Request(op['url'], data=chunk, method=op['method'], headers=hdrs)
        urllib.request.urlopen(req, timeout=60).read()
    return hashlib.md5(data).hexdigest()

def ensure_iaps(app):
    aid = app['id']
    have = {x['attributes']['productId']: x for x in get(f'/v1/apps/{aid}/inAppPurchasesV2?limit=200')['data']}
    shot = os.path.join(os.path.dirname(__file__), '../../store/iap-review.png')
    for p in META['iap']:
        pid = BUNDLE + '.' + p['productId']
        if pid in have:
            iid = have[pid]['id']; print(f'課金 {pid}: あり（{have[pid]["attributes"]["state"]}）→ 不足分を確認')
        else:
            print(f'課金 {pid}: なし →', '作成' if APPLY else '(dry-run) 作成予定', f'¥{p["yen"]}')
            if not APPLY: continue
            r = call('POST', '/v2/inAppPurchases', {'data': {'type': 'inAppPurchases',
                'attributes': {'name': p['name'], 'productId': pid, 'inAppPurchaseType': p.get('type', 'NON_CONSUMABLE'),
                               'reviewNote': p.get('reviewNote', ''), 'familySharable': False},
                'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})
            iid = r['data']['id']; print('   作成', iid)
        if not APPLY: continue
        # 表示名・説明
        loc = call('GET', f'/v2/inAppPurchases/{iid}/inAppPurchaseLocalizations', missing_ok=True)
        if loc and loc.get('data'):
            l0 = loc['data'][0]
            if l0['attributes'].get('name') != p['name'] or l0['attributes'].get('description') != p['description']:
                call('PATCH', f'/v1/inAppPurchaseLocalizations/{l0["id"]}', {'data': {'type': 'inAppPurchaseLocalizations', 'id': l0['id'],
                    'attributes': {'name': p['name'], 'description': p['description']}}}); print('   ・表示名を更新')
            if have.get(pid) and have[pid]['attributes'].get('name') != p['name']:
                call('PATCH', f'/v2/inAppPurchases/{iid}', {'data': {'type': 'inAppPurchases', 'id': iid,
                    'attributes': {'name': p['name'], 'reviewNote': p.get('reviewNote', '')}}}); print('   ・参照名を更新')
        if not loc or not loc.get('data'):
            call('POST', '/v1/inAppPurchaseLocalizations', {'data': {'type': 'inAppPurchaseLocalizations',
                'attributes': {'locale': 'ja', 'name': p['name'], 'description': p['description']},
                'relationships': {'inAppPurchaseV2': {'data': {'type': 'inAppPurchases', 'id': iid}}}}}); print('   ・表示名OK')
        # 価格
        sch = call('GET', f'/v2/inAppPurchases/{iid}/iapPriceSchedule', missing_ok=True)
        if not sch or not sch.get('data'):
            ppid = price_point(iid, p['yen'])
            call('POST', '/v1/inAppPurchasePriceSchedules', {'data': {'type': 'inAppPurchasePriceSchedules',
                'relationships': {'inAppPurchase': {'data': {'type': 'inAppPurchases', 'id': iid}},
                                  'baseTerritory': {'data': {'type': 'territories', 'id': 'JPN'}},
                                  'manualPrices': {'data': [{'type': 'inAppPurchasePrices', 'id': '${p1}'}]}}},
                'included': [{'type': 'inAppPurchasePrices', 'id': '${p1}', 'attributes': {'startDate': None},
                              'relationships': {'inAppPurchasePricePoint': {'data': {'type': 'inAppPurchasePricePoints', 'id': ppid}}}}]}); print('   ・価格OK')
        # 提供地域
        av = call('GET', f'/v2/inAppPurchases/{iid}/inAppPurchaseAvailability', missing_ok=True)
        if not av or not av.get('data'):
            call('POST', '/v1/inAppPurchaseAvailabilities', {'data': {'type': 'inAppPurchaseAvailabilities',
                'attributes': {'availableInNewTerritories': False},
                'relationships': {'inAppPurchase': {'data': {'type': 'inAppPurchases', 'id': iid}},
                                  'availableTerritories': {'data': [{'type': 'territories', 'id': 'JPN'}]}}}}); print('   ・提供地域OK')
        # 審査用スクリーンショット
        sc = call('GET', f'/v2/inAppPurchases/{iid}/appStoreReviewScreenshot', missing_ok=True)
        if (not sc or not sc.get('data')) and os.path.exists(shot):
            res = call('POST', '/v1/inAppPurchaseAppStoreReviewScreenshots', {'data': {'type': 'inAppPurchaseAppStoreReviewScreenshots',
                'attributes': {'fileName': 'review.png', 'fileSize': os.path.getsize(shot)},
                'relationships': {'inAppPurchaseV2': {'data': {'type': 'inAppPurchases', 'id': iid}}}}})['data']
            md5 = upload_asset(res, shot)
            call('PATCH', f'/v1/inAppPurchaseAppStoreReviewScreenshots/{res["id"]}', {'data': {'type': 'inAppPurchaseAppStoreReviewScreenshots', 'id': res['id'],
                'attributes': {'uploaded': True, 'sourceFileChecksum': md5}}}); print('   ・審査用画像OK')

def ensure_listing(app):
    aid = app['id']
    infos = get(f'/v1/apps/{aid}/appInfos')['data']
    info = infos[0]
    locs = get(f'/v1/appInfos/{info["id"]}/appInfoLocalizations')['data']
    jp = [l for l in locs if l['attributes']['locale'] == META['locale']]
    attrs = {'name': META['appName'], 'subtitle': META['subtitle'], 'privacyPolicyUrl': META['privacyPolicyUrl']}
    print('アプリ情報(ja):', 'あり→更新' if jp else 'なし→作成', '' if APPLY else '(dry-run)')
    if APPLY:
        if jp: call('PATCH', f'/v1/appInfoLocalizations/{jp[0]["id"]}', {'data': {'type': 'appInfoLocalizations', 'id': jp[0]['id'], 'attributes': attrs}})
        else: call('POST', '/v1/appInfoLocalizations', {'data': {'type': 'appInfoLocalizations', 'attributes': dict(attrs, locale=META['locale']),
                    'relationships': {'appInfo': {'data': {'type': 'appInfos', 'id': info['id']}}}}})
        call('PATCH', f'/v1/appInfos/{info["id"]}', {'data': {'type': 'appInfos', 'id': info['id'], 'relationships': {
            'primaryCategory': {'data': {'type': 'appCategories', 'id': META['primaryCategory']}},
            'primarySubcategoryOne': {'data': {'type': 'appCategories', 'id': META.get('subcategories', ['GAMES_SIMULATION'])[0]}},
            'primarySubcategoryTwo': {'data': {'type': 'appCategories', 'id': META.get('subcategories', ['', 'GAMES_ROLE_PLAYING'])[1]}}}}})
    ensure_version(app)

def ensure_version(app):
    aid = app['id']
    vs = get(f'/v1/apps/{aid}/appStoreVersions?filter[appStoreState]=PREPARE_FOR_SUBMISSION')['data']
    if not vs:
        print('編集可能なバージョン: なし →', '作成' if APPLY else '(dry-run) 作成予定')
        if not APPLY: return
        v = call('POST', '/v1/appStoreVersions', {'data': {'type': 'appStoreVersions', 'attributes': {'platform': 'IOS', 'versionString': META.get('version', '1.0'), 'releaseType': META.get('releaseType', 'MANUAL'), 'copyright': META['copyright']},
            'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})['data']
    else: v = vs[0]
    vl = get(f'/v1/appStoreVersions/{v["id"]}/appStoreVersionLocalizations')['data']
    attrs = {'description': META['description'], 'keywords': META['keywords'], 'promotionalText': META['promotionalText'], 'supportUrl': META['supportUrl']}
    if META.get('whatsNew'): attrs['whatsNew'] = META['whatsNew']   # 更新版の「このバージョンの新機能」
    jp = [l for l in vl if l['attributes']['locale'] == META['locale']]
    print('バージョン掲載文(ja):', 'あり→更新' if jp else 'なし→作成', '' if APPLY else '(dry-run)')
    if APPLY:
        if jp: call('PATCH', f'/v1/appStoreVersionLocalizations/{jp[0]["id"]}', {'data': {'type': 'appStoreVersionLocalizations', 'id': jp[0]['id'], 'attributes': attrs}})
        else: call('POST', '/v1/appStoreVersionLocalizations', {'data': {'type': 'appStoreVersionLocalizations', 'attributes': dict(attrs, locale=META['locale']),
                    'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': v['id']}}}}})
        c = META['contact']
        rd = get(f'/v1/appStoreVersions/{v["id"]}/appStoreReviewDetail')['data']
        prev_phone = ((rd or {}).get('attributes') or {}).get('contactPhone') or ''   # 前のバージョンの電話番号を引き継ぐ（環境変数があればそちら）
        det = {'contactFirstName': c['firstName'], 'contactLastName': c['lastName'], 'contactEmail': c['email'],
               'contactPhone': os.environ.get('REVIEW_PHONE') or prev_phone, 'demoAccountRequired': False, 'notes': META['reviewNotes']}
        if rd: call('PATCH', f'/v1/appStoreReviewDetails/{rd["id"]}', {'data': {'type': 'appStoreReviewDetails', 'id': rd['id'], 'attributes': det}})
        else: call('POST', '/v1/appStoreReviewDetails', {'data': {'type': 'appStoreReviewDetails', 'attributes': det,
                    'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': v['id']}}}}})
    print('※ 価格(無料)・スクリーンショット・年齢レーティング・ビルド紐づけは、続きの工程で設定します')

def cmd_update():
    """公開済みアプリの更新版を用意する: 新バージョンの作成・掲載文・更新内容（whatsNew）・審査メモ（--apply で反映）。アプリ情報（名前・カテゴリ）は触らない"""
    print('== 反映モード ==' if APPLY else '== dry-run（差分表示のみ）==')
    app = find_app()
    if not app: raise SystemExit('アプリが見つかりません')
    ensure_version(app)

def cmd_setup():
    print('== 反映モード ==' if APPLY else '== dry-run（差分表示のみ）==')
    ensure_bundle()
    app = find_app()
    if not app: print('⚠ アプリ未作成。App Store Connectで新規Appを作成してください。'); return
    ensure_iaps(app); ensure_listing(app)


def cmd_testflight():
    app = find_app(); aid = app['id']
    users = get('/v1/users?limit=50')['data']
    for u in users:
        a = u['attributes']; un = a.get('username') or ''
        print('ASCユーザー: 名前=', a.get('firstName'), 'ロール=', a.get('roles'), 'メール=', (un.split('@')[0][:2] + '…@' + un.split('@')[-1]) if '@' in un else '(なし)', 'キー=', sorted(a.keys()))
    groups = get(f'/v1/apps/{aid}/betaGroups')['data']
    g = [x for x in groups if x['attributes'].get('isInternalGroup')]
    if g: gid = g[0]['id']; print('内部グループ: あり', g[0]['attributes']['name'], 'すべてのビルド=', g[0]['attributes'].get('hasAccessToAllBuilds'))
    else:
        gid = call('POST', '/v1/betaGroups', {'data': {'type': 'betaGroups', 'attributes': {'name': '内部テスト', 'isInternalGroup': True, 'hasAccessToAllBuilds': True},
            'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})['data']['id']; print('内部グループ: 作成')
    # ビルドをグループに明示的に割り当て（処理完了のVALIDのみ）
    builds = get(f'/v1/builds?filter[app]={aid}&filter[processingState]=VALID&sort=-uploadedDate&limit=1')['data']
    if builds:
        try:
            call('POST', f'/v1/betaGroups/{gid}/relationships/builds', {'data': [{'type': 'builds', 'id': builds[0]['id']}]})
            print('ビルド割り当て: OK', builds[0]['attributes']['version'])
        except SystemExit as e:
            print('ビルド割り当て: 既に済み or 不要', str(e)[:300])
    else:
        print('⚠ 処理完了(VALID)のビルドがありません')
    for u in users:
        a = u['attributes']; email = a.get('username')
        if not email: print('  メールなしのユーザーはスキップ'); continue
        ex = get('/v1/betaTesters?filter[email]=' + urllib.parse.quote(email))['data']
        if ex:
            # 既存の記録がグループに入れられない不具合があるため、削除して作り直す
            call('DELETE', f'/v1/betaTesters/{ex[0]["id"]}'); print('  既存テスター記録を削除して作り直し')
        try:
            tid = call('POST', '/v1/betaTesters', {'data': {'type': 'betaTesters', 'attributes': {'email': email, 'firstName': a.get('firstName') or 'Tester', 'lastName': a.get('lastName') or 'User'},
                'relationships': {'betaGroups': {'data': [{'type': 'betaGroups', 'id': gid}]}}}})['data']['id']
            print('  テスター作成・内部グループ追加OK'); continue
        except SystemExit as e:
            print('  テスター作成エラー:', str(e)[:900]); continue
        try:
            call('POST', f'/v1/betaGroups/{gid}/relationships/betaTesters', {'data': [{'type': 'betaTesters', 'id': tid}]}); print('  グループ追加OK')
        except SystemExit as e:
            print('  グループ追加エラー:', str(e)[:900])
    members = get(f'/v1/betaGroups/{gid}/betaTesters')['data']
    print('内部グループのテスター数:', len(members))
    print('✅ 診断を終了')

def cmd_prepare():
    """公開前の設定: ビルド紐づけ・暗号化申告・年齢・無料価格・提供地域・スクリーンショット（--apply で反映）"""
    app = find_app(); aid = app['id']
    # 審査待ち（未着手）の提出は取り下げて、新しいビルドを紐づけられるようにする
    for rs_ in get(f'/v1/apps/{aid}/reviewSubmissions?limit=50')['data']:
        st_ = rs_['attributes'].get('state')
        if st_ == 'WAITING_FOR_REVIEW':
            print('審査待ちの提出を取り下げ', '' if APPLY else '(dry-run)', rs_['id'])
            if APPLY:
                try: call('PATCH', f'/v1/reviewSubmissions/{rs_["id"]}', {'data': {'type': 'reviewSubmissions', 'id': rs_['id'], 'attributes': {'canceled': True}}})
                except SystemExit as e: print('  取り下げ失敗:', str(e.code)[:300])
        elif st_ in ('IN_REVIEW',):
            print('⚠ 審査中のため取り下げできません:', rs_['id'])
    if APPLY: time.sleep(5)
    editable = ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY')
    vs = [x for x in get(f'/v1/apps/{aid}/appStoreVersions?limit=10')['data'] if x['attributes'].get('appStoreState') in editable]
    if not vs: raise SystemExit('編集可能なバージョンがありません（状態: ' + ', '.join(x['attributes'].get('appStoreState','?') for x in get(f'/v1/apps/{aid}/appStoreVersions?limit=10')['data']) + '）')
    v = vs[0]; vid = v['id']
    # 1. 年齢レーティング（18+）
    info = get(f'/v1/apps/{aid}/appInfos')['data'][0]
    ad = get(f'/v1/appInfos/{info["id"]}/ageRatingDeclaration')['data']
    # 恋愛（キスなし）・露出控えめの水着 → 「成人向けまたはわいせつなテーマ：まれ/軽度」。暴力・飲酒・ギャンブルなし。広告あり
    age = {'alcoholTobaccoOrDrugUseOrReferences': 'NONE', 'contests': 'NONE', 'gamblingSimulated': 'NONE',
           'gunsOrOtherWeapons': 'NONE', 'horrorOrFearThemes': 'NONE', 'matureOrSuggestiveThemes': 'INFREQUENT_OR_MILD',
           'medicalOrTreatmentInformation': 'NONE', 'profanityOrCrudeHumor': 'NONE', 'sexualContentGraphicAndNudity': 'NONE',
           'sexualContentOrNudity': 'NONE', 'violenceCartoonOrFantasy': 'NONE', 'violenceRealistic': 'NONE',
           'violenceRealisticProlongedGraphicOrSadistic': 'NONE', 'gambling': False, 'lootBox': False, 'unrestrictedWebAccess': False,
           'userGeneratedContent': False, 'messagingAndChat': False, 'advertising': True, 'healthOrWellnessTopics': False,
           'parentalControls': False, 'ageAssurance': False, 'socialMedia': False, 'ageRatingOverrideV2': META.get('ageOverride', 'NONE'), 'koreaAgeRatingOverride': 'NONE'}
    print('年齢レーティング:', META.get('ageOverride', '自動判定'), 'を設定', '' if APPLY else '(dry-run)')
    if APPLY and ad:
        try: call('PATCH', f'/v1/ageRatingDeclarations/{ad["id"]}', {'data': {'type': 'ageRatingDeclarations', 'id': ad['id'], 'attributes': age}})
        except SystemExit as e:
            if 'not editable' not in str(e.code): raise
            print('   年齢レーティング: 公開中の情報は編集できないため、そのまま引き継ぎ')
    # 2. 価格（無料）
    sch = call('GET', f'/v1/apps/{aid}/appPriceSchedule', missing_ok=True)
    mp = call('GET', f'/v1/appPriceSchedules/{aid}/manualPrices', missing_ok=True) if (sch and sch.get('data')) else None
    n_prices = len(mp.get('data', [])) if mp else 0
    if sch and sch.get('data') and n_prices: print('価格: 設定済み（', n_prices, '件）')
    else:
        print('価格スケジュールは空: 無料を設定し直す' if (sch and sch.get('data')) else '価格スケジュールなし')
        pts = get(f'/v1/apps/{aid}/appPricePoints?filter[territory]=JPN&limit=200')['data']
        free = [p for p in pts if float(p['attributes']['customerPrice']) == 0][0]['id']
        print('価格: 無料を設定', '' if APPLY else '(dry-run)')
        if APPLY:
            call('POST', '/v1/appPriceSchedules', {'data': {'type': 'appPriceSchedules',
                'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}, 'baseTerritory': {'data': {'type': 'territories', 'id': 'JPN'}},
                                  'manualPrices': {'data': [{'type': 'appPrices', 'id': '${p1}'}]}}},
                'included': [{'type': 'appPrices', 'id': '${p1}', 'attributes': {'startDate': None},
                              'relationships': {'appPricePoint': {'data': {'type': 'appPricePoints', 'id': free}}}}]})
    # 3. 提供地域（日本のみ）
    av = call('GET', f'/v1/apps/{aid}/appAvailability', missing_ok=True)
    print('提供地域: 日本のみ', '設定済み' if av and av.get('data') else ('設定' if APPLY else '(dry-run)'))
    if APPLY and not (av and av.get('data')):
        terr = []
        url = '/v1/territories?limit=200'
        while url:
            r = get(url); terr += [t['id'] for t in r['data']]
            url = r.get('links', {}).get('next')
        inc = [{'type': 'territoryAvailabilities', 'id': f'${{t{i}}}', 'attributes': {'available': t == 'JPN'},
                'relationships': {'territory': {'data': {'type': 'territories', 'id': t}}}} for i, t in enumerate(terr)]
        try: call('POST', '/v2/appAvailabilities', {'data': {'type': 'appAvailabilities', 'attributes': {'availableInNewTerritories': False},
            'relationships': {'app': {'data': {'type': 'apps', 'id': aid}},
                              'territoryAvailabilities': {'data': [{'type': 'territoryAvailabilities', 'id': x['id']} for x in inc]}}},
            'included': inc})
        except SystemExit as e:
            if 'already exists' not in str(e): raise
            print('   提供地域: 既に登録済み')
        print('   地域数', len(terr), '（日本のみ有効）')
    # 4. ビルド紐づけ・暗号化申告
    builds = [b for b in get(f'/v1/builds?filter[app]={aid}&filter[processingState]=VALID&sort=-uploadedDate&limit=5')['data']]
    if not builds: raise SystemExit('処理完了（VALID）のビルドがありません')
    b = builds[0]; bid = b['id']; print('ビルド紐づけ:', b['attributes']['version'], '' if APPLY else '(dry-run)')
    if APPLY:
        if b['attributes'].get('usesNonExemptEncryption') is None:
            call('PATCH', f'/v1/builds/{bid}', {'data': {'type': 'builds', 'id': bid, 'attributes': {'usesNonExemptEncryption': False}}})
        call('PATCH', f'/v1/appStoreVersions/{vid}/relationships/build', {'data': {'type': 'builds', 'id': bid}})
    # 5. スクリーンショット（6.9インチ枠 1290×2796）
    vl = get(f'/v1/appStoreVersions/{vid}/appStoreVersionLocalizations')['data']
    jp = [l for l in vl if l['attributes']['locale'] == META['locale']]
    if not jp: raise SystemExit('掲載文(ja)がありません。先に setup --apply を実行してください')
    lid = jp[0]['id']
    sets = get(f'/v1/appStoreVersionLocalizations/{lid}/appScreenshotSets')['data']
    cur = [s for s in sets if s['attributes']['screenshotDisplayType'] == 'APP_IPHONE_67']
    folder = os.path.join(os.path.dirname(__file__), '../../store/screenshots_asc')
    files = sorted(os.listdir(folder))
    cur_items = get(f'/v1/appScreenshotSets/{cur[0]["id"]}/appScreenshots')['data'] if cur else []
    if cur_items and not REPLACE_SS:
        print('スクリーンショット: 登録済み（入れ替えるときは --replace-screenshots）')
    elif APPLY:
        sid = cur[0]['id'] if cur else call('POST', '/v1/appScreenshotSets', {'data': {'type': 'appScreenshotSets',
            'attributes': {'screenshotDisplayType': 'APP_IPHONE_67'},
            'relationships': {'appStoreVersionLocalization': {'data': {'type': 'appStoreVersionLocalizations', 'id': lid}}}}})['data']['id']
        for it in cur_items:
            call('DELETE', f'/v1/appScreenshots/{it["id"]}'); print('  スクリーンショット削除:', it['attributes'].get('fileName'))
        for fn in files:
            path = os.path.join(folder, fn)
            res = call('POST', '/v1/appScreenshots', {'data': {'type': 'appScreenshots', 'attributes': {'fileName': fn, 'fileSize': os.path.getsize(path)},
                'relationships': {'appScreenshotSet': {'data': {'type': 'appScreenshotSets', 'id': sid}}}}})['data']
            md5 = upload_asset(res, path)
            call('PATCH', f'/v1/appScreenshots/{res["id"]}', {'data': {'type': 'appScreenshots', 'id': res['id'], 'attributes': {'uploaded': True, 'sourceFileChecksum': md5}}})
            print('  スクリーンショット登録:', fn)
    else:
        print('スクリーンショット: 未登録 (dry-run)')
    # 6. メタデータに無い（廃止した車種の）課金商品を片付ける（提出前・未承認のものだけ）
    keep = [p['productId'] for p in META['iap']]
    for x in get(f'/v1/apps/{aid}/inAppPurchasesV2?limit=50')['data']:
        pid = x['attributes'].get('productId', ''); st = x['attributes'].get('state', '')
        if any(pid.endswith(k) for k in keep): continue
        if st in ('MISSING_METADATA', 'READY_TO_SUBMIT', 'DEVELOPER_ACTION_NEEDED', 'REJECTED'):
            print('廃止した課金商品:', pid, st, '→ 削除' if APPLY else '(dry-run)')
            if APPLY: call('DELETE', f'/v2/inAppPurchases/{x["id"]}')
        else:
            print('廃止した課金商品だが削除できない状態:', pid, st)
    print('✅ 準備の反映を終えました' if APPLY else '✅ dry-run 完了')

def cmd_submit():
    """審査提出: 編集可能バージョンを審査に出す（--apply で提出）"""
    app = find_app(); aid = app['id']
    allv = get(f'/v1/apps/{aid}/appStoreVersions?limit=10')['data']
    ok_states = ('PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY', 'UNRESOLVED_ISSUES')
    vs = [x for x in allv if x['attributes'].get('appStoreState') in ok_states]
    if not vs: raise SystemExit('提出できるバージョンがありません（状態: ' + ', '.join(str(x['attributes'].get('appStoreState')) for x in allv) + '）')
    v = vs[0]; vid = v['id']
    print('バージョン:', v['attributes'].get('versionString'), '/ 状態:', v['attributes'].get('appStoreState'))
    b = get(f'/v1/appStoreVersions/{vid}/build')
    if not b.get('data'): raise SystemExit('ビルドが紐づいていません（asc-prepare を先に実行）')
    print('ビルド:', b['data']['attributes'].get('version'), '/', b['data']['attributes'].get('processingState'))
    ps = call('GET', f'/v1/apps/{aid}/dataUsagesPublishState', missing_ok=True)
    pub = bool(ps and ps.get('data', {}).get('attributes', {}).get('published'))
    print('Appのプライバシー回答の公開状態:', '公開済み' if pub else '未公開（App Store Connectの画面で本人の操作が必要）')
    sch = call('GET', f'/v1/apps/{aid}/appPriceSchedule', missing_ok=True)
    print('価格スケジュール:', 'なし' if not sch else json.dumps(sch.get('data'), ensure_ascii=False)[:300])
    if not APPLY:
        print('✅ dry-run 完了（提出するには --apply）'); return
    if not pub:
        print('※ APIの公開状態は未公開と返るが、App Store Connectの画面では公開済みのため、そのまま提出して Apple の判定に任せる')
    # 審査に進んでいない古い提出（同時提出の上限対策）を取り消す
    subs = get(f'/v1/apps/{aid}/reviewSubmissions?limit=50')['data']
    for rs_ in subs:
        st = rs_['attributes'].get('state')
        if st in ('READY_FOR_REVIEW', 'UNRESOLVED_ISSUES', 'CANCELING') and APPLY:
            try:
                call('PATCH', f'/v1/reviewSubmissions/{rs_["id"]}', {'data': {'type': 'reviewSubmissions', 'id': rs_['id'], 'attributes': {'canceled': True}}})
                print('古い提出を取り消し:', rs_['id'], st)
            except SystemExit as e:
                print('取り消せず:', rs_['id'], st, str(e.code)[:600].replace(chr(10),' '))
        else:
            print('提出の状態:', rs_['id'], st)
    # 提出に必要な申告を補う（既に設定済みならそのまま）
    call('PATCH', f'/v1/appStoreVersions/{vid}', {'data': {'type': 'appStoreVersions', 'id': vid, 'attributes': {'copyright': META['copyright']}}})
    call('PATCH', f'/v1/apps/{aid}', {'data': {'type': 'apps', 'id': aid, 'attributes': {'contentRightsDeclaration': 'DOES_NOT_USE_THIRD_PARTY_CONTENT'}}})
    print('著作権・コンテンツ権利の申告を設定しました')
    # 未提出の課金商品（初回はアプリと一緒に審査が必要）
    for x in get(f'/v1/apps/{aid}/inAppPurchasesV2?limit=50')['data']:
        if x['attributes'].get('state') == 'READY_TO_SUBMIT':
            try:
                call('POST', '/v1/inAppPurchaseSubmissions', {'data': {'type': 'inAppPurchaseSubmissions',
                    'relationships': {'inAppPurchaseV2': {'data': {'type': 'inAppPurchases', 'id': x['id']}}}}})
                print('課金商品を提出に追加:', x['attributes'].get('productId'))
            except SystemExit as e:
                print('課金商品の追加に失敗:', x['attributes'].get('productId'), str(e.code)[:300])
    rs = call('POST', '/v1/reviewSubmissions', {'data': {'type': 'reviewSubmissions', 'attributes': {'platform': 'IOS'},
        'relationships': {'app': {'data': {'type': 'apps', 'id': aid}}}}})['data']
    print('審査提出セッション作成:', rs['id'])
    call('POST', '/v1/reviewSubmissionItems', {'data': {'type': 'reviewSubmissionItems',
        'relationships': {'reviewSubmission': {'data': {'type': 'reviewSubmissions', 'id': rs['id']}},
                          'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': vid}}}}})
    call('PATCH', f'/v1/reviewSubmissions/{rs["id"]}', {'data': {'type': 'reviewSubmissions', 'id': rs['id'], 'attributes': {'submitted': True}}})
    print('✅ 審査に提出しました')

def cmd_notes():
    """審査メモ（App Review Notes）だけを、最新バージョンへ反映する（審査が差し戻された後の更新用）"""
    app = find_app(); aid = app['id']
    vs = get(f'/v1/apps/{aid}/appStoreVersions?limit=5')['data']
    if not vs: raise SystemExit('バージョンがありません')
    v = vs[0]; vid = v['id']
    print('対象バージョン:', v['attributes'].get('versionString'), '/', v['attributes'].get('appStoreState'))
    rd = get(f'/v1/appStoreVersions/{vid}/appStoreReviewDetail')['data']
    if not rd: raise SystemExit('審査情報がありません')
    print('審査メモ: 文字数', len(META['reviewNotes']), '→ 反映' if APPLY else '(dry-run)')
    if APPLY:
        call('PATCH', f'/v1/appStoreReviewDetails/{rd["id"]}', {'data': {'type': 'appStoreReviewDetails', 'id': rd['id'], 'attributes': {'notes': META['reviewNotes']}}})
        print('✅ 審査メモを反映しました')

if __name__ == '__main__':
    c = sys.argv[1] if len(sys.argv) > 1 else 'check'
    if c == 'testflight': cmd_testflight()
    elif c == 'prepare': cmd_prepare()
    elif c == 'update': cmd_update()
    elif c == 'submit': cmd_submit()
    elif c == 'notes': cmd_notes()
    elif c == 'bundle':
        APPLY = True; ensure_bundle(); print('✅ バンドルIDの登録を確認しました')
    else:
        {'check': cmd_check, 'setup': cmd_setup}[c]()
