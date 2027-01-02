"""The bowls, the music to sit with and the music to get going (see raag.py)."""
import numpy as np, os, sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import raag
R=raag.R;N=60*R;rng=np.random.default_rng(7)
def put(a,t,x,g=1):      # what rings past the end is heard again at the beginning: the loop has no seam
    i=int(round(t*R))%N
    while len(x): k=min(len(x),N-i);a[i:i+k]+=g*x[:k];x=x[k:];i=0
fade=lambda n,a,b:np.minimum(1,np.arange(n)/R/a)*np.minimum(1,(n-np.arange(n))/R/b)
def bowl(f,d=24,hit=1):
    t=np.arange(int(d*R))/R;x=0
    for r,g,dec,beat in((1,1,.13,.42),(2.76,.55*hit,.24,.9),(5.25,.22*hit,.5,1.5),(8.3,.07*hit,1.1,2.1)):x=x+g*np.exp(-dec*t)*(np.sin(2*np.pi*(f*r-beat/2)*t)+.8*np.sin(2*np.pi*(f*r+beat/2)*t+.6))
    return x*fade(len(t),.012,2)
def string(f,d=7,br=.75):
    t=np.arange(int(d*R))/R;x=0
    for h in range(1,24):
        if f*h>7000:break
        x=x+br**h/h**.25*np.sin(2*np.pi*f*h*t+h*h*.3)*np.exp(-(.32+.035*h)*t)*(1+.5*np.sin(2*np.pi*(.14*h)*t+h))
    return x*fade(len(t),.05,1)
def flute(f,d,f2=None):
    n=int((d+.35)*R);t=np.arange(n)/R;fr=np.full(n,f) if f2 is None else f2+(f-f2)*(1/(1+np.exp(-(t-.16)*26)));v=1+.0055*np.sin(2*np.pi*5*t)*np.clip((t-.35)/.5,0,1);ph=2*np.pi*np.cumsum(fr*v)/R;br=np.convolve(rng.normal(size=n),np.ones(24)/24,'same');return (np.sin(ph)+.22*np.sin(2*ph)+.07*np.sin(3*ph)+.10*br)*fade(n,.12,.38)
def pluck(f,d=2.2):
    t=np.arange(int(d*R))/R;x=0
    for h in range(1,12):x=x+.62**(h-1)*np.sin(2*np.pi*f*h*t*(1+.00006*h*h))*np.exp(-(1.5+.45*h)*t)
    return x*fade(len(t),.005,.2)
def tabla(k):
    t=np.arange(int(.6*R))/R
    if k=='d':return (np.sin(2*np.pi*(98*t-8*t*t))*np.exp(-6*t)+.5*np.sin(2*np.pi*196*t)*np.exp(-12*t)+.4*np.sin(2*np.pi*400*t)*np.exp(-20*t))*fade(len(t),.003,.1)
    f=392;return (np.sin(2*np.pi*f*t)*np.exp(-11*t)+.5*np.sin(2*np.pi*2*f*t)*np.exp(-15*t)+.25*np.sin(2*np.pi*3*f*t)*np.exp(-22*t))*fade(len(t),.002,.1)
def tan(a,sa,g,pa=.75,step=1.25):
    k=0;t=0
    while t<60-1e-6:put(a,t,string(sa*(pa*2 if k%4==0 else 2 if k%4<3 else 1)),g*(.8 if k%4==0 else .7 if k%4<3 else 1));k+=1;t+=step
def room(a,g=.22):      # a soft hall, round the loop too
    n=int(2.2*R);h=rng.normal(size=n)*np.exp(-np.arange(n)/R*2.6);h=np.convolve(h,np.ones(9)/9,'same');h/=np.sqrt((h**2).sum());w=np.fft.irfft(np.fft.rfft(a)*np.fft.rfft(h,N),N);return a+g*w*np.sqrt((a**2).mean()/((w**2).mean()+1e-12))*2
def save(n,a,rms):
    q=np.fft.rfft(a);f=np.fft.rfftfreq(N,1/R);a=np.fft.irfft(q*(1/(1+(45/np.maximum(f,1))**6)),N);a=a/np.sqrt((a**2).mean())*rms;a=np.tanh(a*1.1)/1.1;a=a*min(1,.89/np.abs(a).max());y=raag.hall(a,.10);raag.write(n,y/max(1,np.abs(y).max()/.92))
sa=260.
# 1 bowls: six breaths a minute — a stroke every ten seconds
a=np.zeros(N)
for i,(r,h) in enumerate([(1,1),(1.5,.7),(1,.8),(9/8,.7),(1,1),(.75,.8)]):put(a,i*10,bowl(sa*r,26,h),.9 if r!=1 else 1)
save('bowl',room(a,.18),.13)
# 2 music to sit with: 60 a minute
a=np.zeros(N)
mel=[(0,1,5),(6,1.25,3),(9,1.125,5),(15,.8333,3),(18,1,6),(25,1.5,5),(31,1.25,3),(34,1.125,5),(40,1.25,2),(42,1,7),(50,.75,3),(53,.8333,2),(55,1,4)]
for i,(t,r,d) in enumerate(mel):put(a,t,flute(sa*2*r,d,sa*2*mel[i-1][1]),.30)
for t in(0,15,30,45):put(a,t,bowl(sa,20,.5),.30)
save('dhyan',room(a,.35),.12)
# 3 music to get going: 120 a minute
a=np.zeros(N);b=.5;S={'s':1,'r':9/8,'g':5/4,'p':3/2,'d':5/3,'S':2,'R':9/4,'G':5/2,'P':.75,'D':5/6}
A="s.gpd.pgr.gpd.S.S.dpg.prg.r.s...";B_="S.RSd.pgp.d.S.R.G.RSd.Spd.pgr.s.";pat=(A+B_+A.replace('d.S','S.d')+B_)[:120];pat=pat.ljust(120,'.')
mainl=''.join((A+A+B_+A)[i%128] for i in range(240))
for i in range(240):
    c=mainl[i]
    if c!='.':put(a,i*b/2,pluck(sa*2*S[c],1.8),.42)
    if c!='.' and i>=64 and i%4==0:put(a,i*b/2,flute(sa*2*S[c],.42),.16)
for i in range(240):
    q=i%16
    if q in(0,6,8):put(a,i*b/2,tabla('d'),.55 if q==0 else .42)
    if q in(4,12,2,10,14,15):put(a,i*b/2,tabla('t'),.34 if q in(4,12) else .18)
for i in range(0,120,4):put(a,i*b,string(sa*(1 if i%16<8 else .75),2.2,.6),.22)
save('urja',room(a,.12),.16)
