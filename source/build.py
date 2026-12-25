#!/usr/bin/env python3
"""Puts Himno together from its parts.
   python3 build.py web   -> ../app         the web version (iPhone, computer), which also works offline
   python3 build.py www   -> android/assets/www   the same pages for the Android app
   python3 build.py ios   -> ios/www      the same pages for the iPhone app
   python3 build.py site  -> ../            the download page around them (needs the finished APK in $APK)
The hymnal itself: its page is hymnal.html, its other files (app.js, hymns.json, photos/, piano/ ...) are the ones in ../app.
HYMNAL can name another folder that holds them all, with the page as index.html."""
import re,os,sys,json,shutil,hashlib,tempfile
HERE=os.path.dirname(os.path.abspath(__file__)); HYMNAL=os.environ.get('HYMNAL'); WEB=f'{HERE}/web'
OUT=os.environ.get('SITE_OUT',os.path.dirname(HERE)); FILES=HYMNAL or f'{OUT}/app'; PAGE=f'{HYMNAL}/index.html' if HYMNAL else f'{HERE}/hymnal.html'
VERSION=json.load(open(f'{HERE}/version.json'))['version']
def one(s,a,b): assert s.count(a)==1,(s.count(a),a[:80]); return s.replace(a,b)
def plain_colours(s):
    """light-dark() needs a recent browser. Writes the same colours the old way, so old phones show them too."""
    m=re.search(r':root\{color-scheme:light dark;([^}]*)\}\n:root\[data-theme=light\]\{color-scheme:light\}:root\[data-theme=dark\]\{color-scheme:dark\}',s); assert m
    pick=lambda i: re.sub(r'light-dark\(([^,]*),([^)]*)\)',lambda x:x[i],m[1])
    assert 'light-dark' not in s.replace(m[0],'')
    return s.replace(m[0],':root{color-scheme:light dark;'+pick(1)+'}\n@media (prefers-color-scheme:dark){:root{'+pick(2)+'}}')
def page(android):
    s=open(PAGE,encoding='utf8').read()
    s=re.sub(r'<meta name="claude:search"[^>]*>\n','<meta name="description" content="A free hymnal with words, real piano and church slides. Compiled by JC.">\n',s,count=1)
    s=one(s,'<meta name="viewport" content="width=device-width,initial-scale=1">','<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="theme-color" content="#1f3fd1">')
    s,n=re.subn(r'<link rel="stylesheet" href="https://fonts\.googleapis\.com[^>]*>','<link rel="stylesheet" href="fonts/font.css">',s); assert n==1
    if not android: s=one(s,'<link rel="stylesheet" href="fonts/font.css">','<link rel="stylesheet" href="fonts/font.css">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icons/icon.svg" type="image/svg+xml">\n<link rel="icon" href="icons/favicon-48.png" sizes="48x48" type="image/png">\n<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Himno">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">')
    s=plain_colours(s)
    s=one(s,'<script src="i18n.js"></script>','<link rel="stylesheet" href="shell.css">\n<script src="i18n.js"></script>')
    return one(s,'<script src="app.js"></script>','<script src="app.js"></script>\n<script src="shell.js"></script>').replace('<body>','<body>',1)
LIST=('app.js','i18n.js','piano.js','photos.js','strings.js','tunes.js','hymns.json','ph.json','tunes.json','harmony.json','photos','piano')
def make(out,android):
    keep=tempfile.mkdtemp()                                      # the web version is also the source of these files
    for f in LIST: (shutil.copytree if os.path.isdir(f'{FILES}/{f}') else shutil.copy)(f'{FILES}/{f}',f'{keep}/{f}')
    shutil.rmtree(out,ignore_errors=True); shutil.move(keep,out)
    os.chmod(out,0o755)
    shutil.copytree(f'{WEB}/fonts',f'{out}/fonts'); shutil.copy(f'{WEB}/shell.css',out)
    open(f'{out}/shell.js','w',encoding='utf8').write(open(f'{WEB}/shell.js',encoding='utf8').read().replace('%VERSION%',VERSION))
    open(f'{out}/index.html','w',encoding='utf8').write(page(android))
    if android: return
    shutil.copytree(f'{WEB}/icons',f'{out}/icons'); shutil.copy(f'{WEB}/manifest.webmanifest',out)
    allf=sorted(os.path.relpath(os.path.join(d,f),out) for d,_,fs in os.walk(out) for f in fs)
    media=[f for f in allf if f.split('/')[0] in('photos','piano')]; core=['./']+[f for f in allf if f not in media and f!='index.html' and not f.endswith('.txt')]
    h=lambda L: hashlib.sha256(b''.join(f.encode()+open(f'{out}/'+('index.html' if f=='./' else f),'rb').read() for f in L)).hexdigest()[:10]
    s=open(f'{WEB}/sw.js',encoding='utf8').read()
    for a,b in(('%HASH%',h(core)),('%MEDIAHASH%',h(media)),('%CORE%',json.dumps(core)),('%MEDIA%',json.dumps(media))): s=one(s,a,b)
    open(f'{out}/sw.js','w',encoding='utf8').write(s); print('web version',VERSION,len(core),'files first,',len(media),'photos and sounds')
SITE=os.environ.get('SITE_URL','https://ajcajandab-png.github.io/himno/'); APK_LINK=os.environ.get('APK_LINK','download/Himno.apk')
def site():
    import segno,io
    out=OUT; apk=os.environ.get('APK',f'{OUT}/download/Himno.apk'); os.makedirs(f'{out}/download',exist_ok=True); os.path.abspath(apk)==os.path.abspath(f'{out}/download/Himno.apk') or shutil.copy(apk,f'{out}/download/Himno.apk')
    H=json.load(open(f'{FILES}/hymns.json')); P=json.load(open(f'{FILES}/ph.json')); T=json.load(open(f'{FILES}/tunes.json')); alone=[r for r in P if not r['s']]
    nums=[len(H),2*len(P),sum(bool(h.get('v')) for h in H)+sum(bool(r.get('v')) for r in alone),len({i for r in T for i in r[0].split()})]
    n,name,k,b,s=next(r for r in T if '108' in r[0].split()); q=io.BytesIO(); segno.make(SITE,error='m').save(q,kind='svg',xmldecl=False,svgns=True,border=0,scale=1,dark='#131a3a',omitsize=True)
    s=open(f'{WEB}/site/index.html',encoding='utf8').read().replace('%TUNE%',json.dumps({'id':n.split()[0],'name':name,'k':k,'b':b,'s':s},ensure_ascii=False)).replace('%NUMS%',json.dumps(nums)).replace('%QR%',q.getvalue().decode().strip()).replace('%VERSION%',VERSION).replace('%MB%',f'{os.path.getsize(apk)/1e6:.0f}').replace('%SITE%',SITE).replace('%APK%',APK_LINK)
    assert not re.search(r'%[A-Z]+%',s); open(f'{out}/index.html','w',encoding='utf8').write(s); shutil.copy(f'{HERE}/version.json',out); open(f'{out}/.nojekyll','w').close(); print('download page',nums)
if __name__=='__main__':
    if 'web' in sys.argv: make(f'{OUT}/app',False)
    if 'www' in sys.argv: make(f'{HERE}/android/assets/www',True)
    if 'ios' in sys.argv: make(f'{HERE}/ios/www',True)
    if 'site' in sys.argv: site()
