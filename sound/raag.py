"""Sounds of the page ध्यान (dhyan.js): python3 sound/raag.py && python3 sound/dhyan.py   (numpy, scipy, ffmpeg)
   alaap and gat: rules of the raga (where to begin, to rest, the king note, the way up and down), thousands of candidates, the best by measure; sung by a made voice."""
import numpy as np, subprocess, wave, json, sys, os
from scipy.signal import lfilter
R=32000; rng=np.random.default_rng(11)
J={'S':0,'r':112,'R':204,'g':316,'G':386,'m':498,'M':590,'P':702,'d':814,'D':884,'n':996,'N':1088}   # cents of the small ratios
def c(n): o=n.count("'")*1200-n.count(",")*1200; return J[n.strip("',")]+o
RAGA={'yaman':dict(ladder=["D,","N,","S","R","G","M","P","D","N","S'","R'","G'"],king="G",second="N",rest=["S","R","G","P","N"],avoid=[("S","R"),("P","S'")],begin="N,"),
 'bhupali':dict(ladder=["P,","D,","S","R","G","P","D","S'","R'","G'"],king="G",second="D",rest=["S","G","P","D"],avoid=[],begin="S"),
 'hamsadhwani':dict(ladder=["P,","N,","S","R","G","P","N","S'","R'","G'"],king="S",second="P",rest=["S","G","P","N"],avoid=[],begin="G"),
 'desh':dict(ladder=["P,","N,","S","R","G","m","P","D","n","N","S'","R'"],king="R",second="P",rest=["S","R","P","N"],avoid=[("n","N"),("N","n"),("G","S")],begin="R",only_down=["G","D","n"]),
 'durga':dict(ladder=["P,","D,","S","R","m","P","D","S'","R'"],king="m",second="S",rest=["S","R","m","P","D"],avoid=[],begin="S")}
def beta(x):      # slope of the spectrum of the melody's steps; about 1 to 1.5 is between chance and monotony
    x=np.array(x,float);x-=x.mean();P=np.abs(np.fft.rfft(x*np.hanning(len(x)),256))[2:100]**2+1e-9;f=np.arange(2,100);return -np.polyfit(np.log(f),np.log(P),1)[0]
def compose(r,slots,arc,rg):
    L=r['ladder'];i=L.index(r['begin']);o=[];n=len(slots)
    for k,(d,end) in enumerate(slots):
        aim=arc(k/n)*(len(L)-1);w=[]
        for s in (-3,-2,-1,0,1,2,3):
            j=i+s
            if not 0<=j<len(L): w.append(0);continue
            v={0:.12,1:1,2:.34,3:.10}[abs(s)]*np.exp(-abs(j-aim)/2.1);b=L[j].strip("',")
            if b==r['king']:v*=1.9
            elif b==r['second']:v*=1.4
            if end:v*=4 if b in r['rest'] else .05
            if (L[i],L[j]) in r.get('avoid',[]):v*=.02
            if b in r.get('only_down',[]):v=v*2.2 if s<0 else 0      # these belong to the way down alone
            if L[i].strip("',") in r.get('only_down',[]) and s>0:v=0
            w.append(v)
        w=np.array(w);i+=int(rg.choice(7,p=w/w.sum()))-3;o.append(L[i])
    return o
def score(r,o,slots):
    x=[c(n) for n in o];b=beta(x);dur=np.array([d for d,_ in slots]);king=sum(d for n,d in zip(o,dur) if n.strip("',")==r['king'])/dur.sum();st=np.abs(np.diff(x));jump=(st>500).mean();same=(st==0).mean();hi=max(x);tri=[tuple(o[i:i+3]) for i in range(len(o)-2)];rep=1-len(set(tri))/len(tri)
    return -abs(b-1.5)*1.6-abs(king-.24)*5-jump*2.5-same*3-abs(rep-.22)*2.5-(0 if o[-1]=='S' else 6)+(.5 if hi>=1200 else 0),dict(beta=round(float(b),2),king=round(float(king),2),repeat=round(float(rep),2),highest=hi)
# ── voice: pulses of the throat through the shape of an open "aa", with the ring near 2.9 kHz that carries a trained voice
def voice(cents,amp,sa,vow):
    f=sa*2**(cents/1200);f=f*(1+.0016*lfilter([.02],[1,-.98],rng.normal(size=len(f)))*3);ph=np.cumsum(f)/R;y=np.zeros(len(f));K=int(6500/f.min())
    env=lambda h: f*h
    A=np.array([[620,90,1],[1080,110,.52],[2750,170,.20],[3150,200,.17],[3900,260,.05]]);O=np.array([[480,80,1],[820,95,.45],[2700,170,.15],[3050,200,.13],[3800,260,.04]])
    for h in range(1,min(K,34)):
        q=f*h;g=0
        for a,o in zip(A,O):
            F=o[0]+(a[0]-o[0])*vow;B=a[1]*1.3;g=g+(o[2]+(a[2]-o[2])*vow)/(1+((q-F)/B)**2)
        g=g+.10*np.exp(-q/900);y+=g*h**-.55*np.sin(2*np.pi*h*ph+h*.7)*(q<R*.45)*(1+.06*np.sin(h))
    br=lfilter(*_bp(1800,2600),rng.normal(size=len(f)));return (y+.007*br)*amp
def _bp(f,b): r=np.exp(-np.pi*b/R);return [1-r],[1,-2*r*np.cos(2*np.pi*f/R),r*r]
def line(o,t,N,glide=.11):
    """pitch and loudness through time. o: [(start, length, note, last of its phrase)]"""
    x=np.zeros(N);a=np.zeros(N);prev=None
    for (s,d,n,end) in o:
        i=int(s*R);k=int((d+(.0 if not end else .25))*R);k=min(k,N-i);tt=np.arange(k)/R;y=c(n);z=np.full(k,float(y))
        if prev is not None and prev!=y:
            gl=min(.34*d,glide+abs(prev-y)/1200*.28);z=y+(prev-y)*(1-1/(1+np.exp(-(tt-gl*.5)/(gl*.11))));
        if d>.75:
            deep=np.clip((tt-.38)/.7,0,1);z=z+deep*26*np.sin(2*np.pi*5.3*tt)*(.55+.45*np.sin(2*np.pi*.31*tt+1))      # the live wave of a long note
        elif d>.28 and rng.random()<.45: z=z+np.exp(-((tt-.11)/.035)**2)*(150 if rng.random()<.5 else -130)            # a touch of the neighbour (kan)
        x[i:i+k]=z;e=np.minimum(1,tt/.05) if prev is not None else np.minimum(1,tt/.16);sw=.82+.18*np.sin(np.pi*np.minimum(1,tt/max(d,.01)))
        u=e*sw if prev is None else np.maximum(sw*.97,0)
        if end: u=u*np.clip((k/R-tt)/.5,0,1)
        a[i:i+k]=u;prev=None if end else y
    w=int(.012*R);a=np.convolve(a,np.ones(w)/w,'same');return x,a
def strg(f,d,br=.74):
    t=np.arange(int(d*R))/R;y=0
    for h in range(1,26):
        if f*h>7500:break
        y=y+br**h/h**.2*np.sin(2*np.pi*f*h*t*(1+.00002*h*h)+h*h*.3)*np.exp(-(.30+.035*h)*t)*(1+.5*np.sin(2*np.pi*.13*h*t+h))
    return y*np.minimum(1,t/.04)*np.minimum(1,(d-t)/.9)
def sitar(f,d=1.9):
    t=np.arange(int(d*R))/R;y=0
    for h in range(1,16):
        if f*h>9000:break
        y=y+.70**(h-1)*(1+.5*np.sin(h*2.1))*np.sin(2*np.pi*f*h*t*(1+.00007*h*h))*np.exp(-(1.25+.33*h)*t)
    return y*np.minimum(1,t/.003)*np.minimum(1,(d-t)/.2)
def drum(k,sa):
    t=np.arange(int(.9*R))/R;
    if k in'DG':b=sa*.25;y=np.sin(2*np.pi*(b*1.5*t+b*.28*np.exp(-5*t)*-1))*np.exp(-4.2*t)*1.1+.3*np.sin(2*np.pi*b*4*t)*np.exp(-16*t)
    else:y=0
    if k in'DNT':s=sa*2;w=.5 if k=='T' else 1;y=y+w*(.9*np.sin(2*np.pi*s*t)*np.exp(-(13 if k=='T' else 7)*t)+.45*np.sin(2*np.pi*2*s*t)*np.exp(-12*t)+.28*np.sin(2*np.pi*3*s*t)*np.exp(-18*t))
    n=rng.normal(size=len(t))*np.exp(-260*t)*.16;return (y+n)*np.minimum(1,t/.0015)*np.minimum(1,(.9-t)/.1)
def put(a,s,x,g=1):
    N=len(a);i=int(round(s*R))%N
    while len(x):k=min(len(x),N-i);a[i:i+k]+=g*x[:k];x=x[k:];i=0
def hall(a,g,tail=2.4):
    N=len(a);n=int(tail*R);l=[]
    for s in(1,2):
        q=np.random.default_rng(s);h=q.normal(size=n)*np.exp(-np.arange(n)/R*2.7);h=np.convolve(h,np.ones(5)/5,'same');h[:int(.018*R)]=0;h/=np.sqrt((h**2).sum());w=np.fft.irfft(np.fft.rfft(a)*np.fft.rfft(h,N),N);l.append(w)
    k=np.sqrt((a**2).mean()/((l[0]**2).mean()+1e-12));return np.stack([a+g*k*w for w in l],1)
OUT=os.path.dirname(os.path.abspath(__file__))
def write(n,y):
    """The sound is a ring: half a second more than one round is written, so that the page can choose its own two ends inside it and no seam is heard, whatever the coder adds."""
    y=np.concatenate([y,y[:R//2]]);w=f'/tmp/{n}.wav';q=wave.open(w,'wb');q.setparams((2,2,R,0,'NONE',''));q.writeframes((y*32700).astype('<i2').tobytes());q.close();subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-c:a','libmp3lame','-b:a','72k','-joint_stereo','1',f'{OUT}/{n}.mp3'],check=True);os.remove(w)
def save(n,v,b,rms):
    N=len(v);y=hall(v,.34)+hall(b,.22);f=np.fft.rfftfreq(N,1/R);H=1/(1+(60/np.maximum(f,1))**6);y=np.stack([np.fft.irfft(np.fft.rfft(y[:,i])*H,N) for i in(0,1)],1);y=y/np.sqrt((y**2).mean())*rms;y=np.tanh(y*1.05)/1.05;y*=min(1,.9/np.abs(y).max());write(n,y);return y
def tanpura(a,sa,pa,g,step=1.15):
    T=len(a)/R;k=round(T/step/4)*4;s=T/k
    for i in range(k):put(a,i*s,strg(sa*[.75 if pa else .9375,1,1,.5][i%4],7),g*[.8,.65,.65,1][i%4])
def best(r,slots,arc,tries=6000,tail=None):
    b=None
    for s in range(tries):
        rg=np.random.default_rng(s);o=compose(r,slots,arc,rg)
        if tail:o=o[:-len(tail)]+tail
        v,m=score(r,o,slots)
        if b is None or v>b[0]:b=(v,o,m)
    return b
def alaap(name,out,sa,T=64):
    r=RAGA[name];rg=np.random.default_rng(3);ph=[];
    # eight phrases that grow: each a few quick notes and a long rest; lengths in the golden ratio from short to long
    sizes=[4,5,6,7,8,7,6,5];slots=[];starts=[];t=0.6
    for z in sizes:
        d=[float(x) for x in rg.choice([.34,.55,.89],size=z-1,p=[.42,.36,.22])]+[float(rg.choice([2.33,2.9,3.4]))]
        for i,x in enumerate(d):slots.append((x,i==z-1));starts.append(t);t+=x
        t+=1.25
    k=(T-.5)/t;arc=lambda u:.18+.62*np.sin(np.pi*min(1,u*1.02))**1.3
    v,o,m=best(r,slots,arc);ev=[(s*k,d*k*(1 if not e else 1),n,e) for s,(d,e),n in zip(starts,slots,o)]
    N=int(T*R);x,a=line(ev,0,N);vow=.5+.5*np.sin(2*np.pi*np.arange(N)/R/9.1);vo=voice(x,a,sa,vow);vo/=np.abs(vo).max();save(out,vo,np.zeros(N),.11);m['notes_per_s']=round(len(o)/T,2);print(out,m,' '.join(n+('|' if e else '') for n,(d,e) in zip(o,slots)));return dict(sa=sa,T=T,ev=[[round(s,2),round(d,2),c(n),int(e)] for s,d,n,e in ev],beta=m['beta'],king=m['king'])
def gat(name,out,sa,bpm=112,cycles=8):
    r=RAGA[name];B=60/bpm;T=16*cycles*B;N=int(round(T*R))
    # one line of sixteen beats that returns (sthayi), one that climbs (antara), and a tihai: 3 × 5 halves + 2 × 1 rest... the last stroke falls on the first beat
    rh=[1,.5,.5,1,1, 1,.5,.5,1,1, .5,.5,1,.5,.5,1, 1,.5,.5,1,1];tot=sum(rh);slots=[(x,i in(4,9,15,20)) for i,x in enumerate(rh)]
    a1=best(r,slots,lambda u:.32+.30*np.sin(np.pi*u),4000);a2=best(r,slots,lambda u:.50+.38*np.sin(np.pi*u),4000)
    mel=np.zeros(N);bg=np.zeros(N);vo=[]
    def play(o,beat,g=1,oct=1):
        t=beat
        for n,(x,e) in zip(o,slots):put(mel,t*B,sitar(sa*oct*2**(c(n)/1200),2.1),g);t+=x*16/tot
    cyc=['a','a','b','a','a','b','b','a'][:cycles]
    for i,z in enumerate(cyc):play((a1 if z=='a' else a2)[1],i*16,.9)
    # tihai: a figure of 5 strokes said three times. 3·L + 2·g = 11 with L = 3, g = 1: begun on beat 6, it ends where the round begins
    i0=(cycles-1)*16+5;mel[int(i0*B*R):]*=np.linspace(1,0,int(.12*R)).tolist()+[0]*(N-int(i0*B*R)-int(.12*R)) if N-int(i0*B*R)>int(.12*R) else 1
    K=[n for n in r['ladder'] if n.strip("',") not in r.get('only_down',[])];j=K.index('S');fig=[K[j+2],K[j+1],K[j+2],K[j+1],'S']
    for rep in range(3):
        for s,n in enumerate(fig):
            b=i0+rep*4+[0,.5,1,1.5,3][s] if False else i0+rep*(11/3)+[0,.5,1,1.5,11/3][s] if s==4 else i0+rep*(11/3)+[0,.5,1,1.5][s]
            put(mel,b*B,sitar(sa*2**(c(n)/1200),2.2),1.0)
    th="DNNDDNNDDTTNNDDD" if False else ['D','N','N','D','D','N','N','D','D','T','T','N','N','D','D','D']
    for i in range(cycles*16):
        k=i%16;g=(1 if k==0 else .72 if k in(4,12) else .6 if k!=8 else .5);put(bg,i*B,drum(th[k],sa),g*.8)
        if k in(3,7,11,14,15):put(bg,(i+.5)*B,drum('T',sa),.28)
        if i>=32 and k%4==2:put(bg,(i+.75)*B,drum('T',sa),.16)
    # the voice joins the line that climbs
    va=np.zeros(N)
    for i,z in enumerate(cyc):
        if z!='b':continue
        t=i*16;ev=[]
        for n,(x,e) in zip(a2[1],slots):q=x*16/tot;ev.append((t*B,q*B*(.96 if not e else .82),n,e));t+=q
        x,a=line(ev,0,N,.05);va+=voice(np.where(a>0,x,0),a,sa,np.full(N,.7))
    mel/=np.abs(mel).max();bg/=np.abs(bg).max();va=va/np.abs(va).max() if np.abs(va).max()>0 else va
    save(out,mel*.8+va*.42,bg*.55,.15);m=a1[2];m['notes_per_s']=round(len(rh)/(16*B),2);print(out,round(T,1),'s',m,a1[1],a2[1],a2[2]);t=0;ev=[]
    for o_ in(a1[1],a2[1]):
        for n,(x,e) in zip(o_,slots):q=x*16/tot;ev.append([round(t*B,2),round(q*B,2),c(n),int(e)]);t+=q
    return dict(sa=sa,T=T,bpm=bpm,ev=ev,beta=m['beta'],king=m['king'])
if __name__=='__main__':
    A={'yaman':220,'bhupali':196,'hamsadhwani':220,'desh':207.65,'durga':220};G={'yaman':(233.08,100),'bhupali':(246.94,108),'hamsadhwani':(246.94,112),'desh':(233.08,104),'durga':(233.08,108)};o={}
    for n in A:o[n]={'alaap':alaap(n,'alaap-'+n,A[n]),'gat':gat(n,'gat-'+n,*G[n])}
    N=int(60*R);t=np.zeros(N);tanpura(t,220,True,.5);save('tanpura',np.zeros(N),t,.11);json.dump(o,open(OUT+'/raag.json','w'),separators=(',',':'))
