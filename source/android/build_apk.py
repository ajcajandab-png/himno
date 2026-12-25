#!/usr/bin/env python3
"""Builds and signs Himno.apk without Android Studio.
Needs Java and, in $TOOLS: aapt2, bundletool.jar (github.com/google/bundletool), android.jar (API 35) and android-res.jar (the newest API that this aapt2 can read).
The signing key is NOT in this folder. KEY = the .p12 file, KEYPASS = a text file that holds its password."""
import os,sys,json,subprocess,shutil,zipfile,struct
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); T=os.environ.get('TOOLS',f'{HERE}/tools'); B=os.environ.get('OUT',f'{HERE}/build')
KEY=os.environ.get('KEY',f'{HERE}/key/himno-signing-key.p12'); PASS=os.environ.get('KEYPASS',f'{HERE}/key/password.txt')
V=json.load(open(f'{ROOT}/version.json'))
def run(*a,**k):
    r=subprocess.run(a,capture_output=True,text=True,**k); out='\n'.join(l for l in (r.stdout+r.stderr).splitlines() if 'Picked up' not in l and l.strip())
    if r.returncode: print(out); sys.exit(f'stopped at {a[0]} {a[1] if len(a)>1 else ""}')
    return out
def no_parameter_notes(path):
    """Java 21 writes a MethodParameters note with empty names into inner classes, and this version of D8 stops at it. Takes the note out."""
    b=open(path,'rb').read(); u2=lambda i:struct.unpack('>H',b[i:i+2])[0]; u4=lambda i:struct.unpack('>I',b[i:i+4])[0]
    n=u2(8); i=10; k=1; name={}
    while k<n:
        t=b[i]
        if t==1: l=u2(i+1); name[k]=b[i+3:i+3+l]; i+=3+l
        else: i+={3:5,4:5,5:9,6:9,7:3,8:3,9:5,10:5,11:5,12:5,15:4,16:3,17:5,18:5,19:3,20:3}[t]
        k+=2 if t in(5,6) else 1
    i+=6; i+=2+2*u2(i); out=[]
    def members(i,drop):
        o=[b[i:i+2]]; c=u2(i); i+=2
        for _ in range(c):
            h=b[i:i+6]; a=u2(i+6); i+=8; keep=[]
            for _ in range(a):
                l=6+u4(i+2)
                if not(drop and name.get(u2(i))==b'MethodParameters'): keep.append(b[i:i+l])
                i+=l
            o+=[h,struct.pack('>H',len(keep)),*keep]
        return b''.join(o),i
    start=i; f,i=members(i,False); m,j=members(i,True); open(path,'wb').write(b[:start]+f+m+b[j:])
shutil.rmtree(B,ignore_errors=True); os.makedirs(f'{B}/gen'); os.makedirs(f'{B}/classes'); os.makedirs(f'{B}/dex')
run('python3',f'{ROOT}/build.py','www')
print(run(f'{T}/aapt2','compile','--dir',f'{HERE}/res','-o',f'{B}/res.zip'))
print(run(f'{T}/aapt2','link','-I',f'{T}/android-res.jar','--manifest',f'{HERE}/AndroidManifest.xml','--min-sdk-version','26','--target-sdk-version','35','--version-code',str(V['code']),'--version-name',V['version'],'-A',f'{HERE}/assets','-0','jpg','-0','mp3','-0','woff2','--java',f'{B}/gen','-o',f'{B}/base.apk',f'{B}/res.zip'))
src=[os.path.join(d,f) for top in(f'{HERE}/src',f'{B}/gen') for d,_,fs in os.walk(top) for f in fs if f.endswith('.java')]
print(run('javac','--release','8','-Xlint:-options','-encoding','UTF-8','-classpath',f'{T}/android.jar','-d',f'{B}/classes',*src))
cls=[os.path.join(d,f) for d,_,fs in os.walk(f'{B}/classes') for f in fs]
for c in cls: no_parameter_notes(c)
print(run('java','-cp',f'{T}/bundletool.jar','com.android.tools.r8.D8','--release','--min-api','26','--lib',f'{T}/android.jar','--output',f'{B}/dex',*cls))
# one zip, with every stored file starting on a multiple of 4 bytes (Android 11 and newer ask for that)
with zipfile.ZipFile(f'{B}/base.apk') as a, open(f'{B}/aligned.apk','wb') as f:
    items=[(i.filename,a.read(i),i.compress_type) for i in a.infolist()]+[('classes.dex',open(f'{B}/dex/classes.dex','rb').read(),zipfile.ZIP_DEFLATED)]
    with zipfile.ZipFile(f,'w') as z:
        for n,data,how in items:
            zi=zipfile.ZipInfo(n,(2026,1,1,0,0,0)); zi.compress_type=how; zi.external_attr=0o644<<16
            if how==zipfile.ZIP_STORED:
                at=f.tell()+30+len(n.encode()); pad=(4-at%4)%4
                if pad: zi.extra=b'\0'*pad
            z.writestr(zi,data,compress_type=how,compresslevel=9)
open(f'{B}/Sign.java','w').write('''import com.android.apksig.*;import java.io.*;import java.nio.file.*;import java.security.*;import java.security.cert.*;import java.util.*;
public class Sign{public static void main(String[] a)throws Exception{char[] p=new String(Files.readAllBytes(Paths.get(a[3]))).trim().toCharArray();KeyStore k=KeyStore.getInstance("PKCS12");try(InputStream i=new FileInputStream(a[2])){k.load(i,p);}
X509Certificate c=(X509Certificate)k.getCertificate("himno");ApkSigner.SignerConfig s=new ApkSigner.SignerConfig.Builder("HIMNO",(PrivateKey)k.getKey("himno",p),Collections.singletonList(c)).build();
new ApkSigner.Builder(Collections.singletonList(s)).setInputApk(new File(a[0])).setOutputApk(new File(a[1])).setMinSdkVersion(26).setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true).build().sign();
ApkVerifier.Result r=new ApkVerifier.Builder(new File(a[1])).build().verify();System.out.println("signature ok: "+r.isVerified()+", v2 "+r.isVerifiedUsingV2Scheme()+", v3 "+r.isVerifiedUsingV3Scheme()+", errors "+r.getErrors()+", warnings "+r.getWarnings().size());
StringBuilder h=new StringBuilder();for(byte b:MessageDigest.getInstance("SHA-256").digest(c.getEncoded()))h.append(String.format("%02X:",b));System.out.println("certificate SHA-256 "+h.substring(0,h.length()-1));if(!r.isVerified())System.exit(1);}}''')
run('javac','-cp',f'{T}/bundletool.jar','-d',B,f'{B}/Sign.java')
print(run('java','-cp',f'{T}/bundletool.jar:{B}','Sign',f'{B}/aligned.apk',f'{B}/Himno.apk',KEY,PASS))
print('Himno.apk',V['version'],round(os.path.getsize(f'{B}/Himno.apk')/1e6,2),'MB')
