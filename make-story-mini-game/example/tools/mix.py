# Lays music/*.wav and sounds/*.wav under the recording, at the times the game itself logged. Needs numpy and ffmpeg. A missing file is silence
import json,os,sys,wave,subprocess,numpy as np
SR=48000; FPS=int(sys.argv[1]) if len(sys.argv)>1 else 60; os.makedirs('out/web',exist_ok=True); os.makedirs('game/audio',exist_ok=True); missing=[]
def load(p):
    if not os.path.exists(p): missing.append(p); return np.zeros((SR//2,2))
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','2','-ar',str(SR),'-'],stdout=subprocess.PIPE,check=True).stdout,np.float32).reshape(-1,2).astype(float)
def save(p,x):
    with wave.open(p,'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes())
P=[json.load(open(f'out/part{i}.json')) for i in range(3)]; speed=np.array(sum((p['speed'] for p in P),[]),float); ev=P[2]['events']; N=int(len(speed)/FPS*SR); T=N/SR; out=np.zeros((N,2)); music=np.zeros((N,2)); at=lambda t:[e['t'] for e in ev if e['type']==t]
def rate(x,r): i=np.arange(int(len(x)/r))*r; return np.stack([np.interp(i,np.arange(len(x)),x[:,c]) for c in (0,1)],1)
def fade(x,a=0,b=0):
    x=x.copy(); a=min(int(a*SR),len(x)); b=min(int(b*SR),len(x))
    if a: x[:a]*=np.linspace(0,1,a)[:,None]
    if b: x[-b:]*=np.linspace(1,0,b)[:,None]
    return x
def put(x,t,db=0,bus=None):
    i=max(0,int(t*SR)); n=min(len(x),N-i)
    if n>0: (out if bus is None else bus)[i:i+n]+=x[:n]*10**(db/20)
def loop(x,sec): return np.concatenate([x]*(int(sec*SR/len(x))+1))[:int(sec*SR)]
S={}
for k in 'line swipe token near short over full boost rocket splash wade screech cheer bump jam route engine heavy'.split(): x=load(f'sounds/{k}.wav'); S[k]=x/max(1e-9,np.abs(x).max())
M={k:load(f'music/{k}.wav') for k in ('intro','race','finish')}; go=(at('go') or [T])[0]; fin=(at('finish') or [T])[0]; end=(at('end') or [T])[0]
put(fade(loop(M['intro'],go+.3),.2,.9),0,1,music); put(fade(loop(M['race'],max(.2,fin-go+.12)),.01,.12),go,3,music); put(M['finish'],fin+.05,3,music)
if T>fin+3.7: put(fade(loop(M['intro'],T-fin-3.2),1.2,.8),fin+3.2,1,music)
# engine: an idling car, turned up with the speed
e=S['engine']; e=e/max(1e-9,np.sqrt((e**2).mean()))*.12; k=int(.1*SR); w=np.linspace(0,1,k)[:,None]; lp=e[k:].copy(); lp[-k:]=lp[-k:]*np.sqrt(1-w)+e[:k]*np.sqrt(w)
v=np.interp(np.arange(N)/SR*FPS,np.arange(len(speed)),speed); ph=np.cumsum(.8+v/45)%len(lp); g=(.35+v/70)*np.clip((end-np.arange(N)/SR)/.8,0,1); out+=np.stack([np.interp(ph,np.arange(len(lp)+1),np.append(lp[:,c],lp[0,c])) for c in (0,1)],1)*g[:,None]*.8
put(S['heavy'],.05,-7); notes=[rate(S['token'],2**(s/12)) for s in (0,2,4,7,9)]
for q in ev:
    if q['type']=='token': put(notes[q['n']%5],q['t'],-14)
for k,db in dict(line=-9,swipe=-9,near=-9,short=-5,over=-6,full=-10,bump=-6,jam=-8,route=-8,boost=-4,splash=-3).items():
    for t in at(k): put(S[k][:int(.6*SR)] if k=='swipe' else S[k],t,db)
for t in at('boost'): put(fade(S['rocket'][int(.5*SR):int(3.7*SR)],.05,.9),t,-9)
for t in at('splash'): [put(rate(S['wade'],1+.1*i),t+.3+i*.33,-10-i) for i in range(5)]
put(S['screech'][:int(1.7*SR)],fin+.1,-10); put(S['cheer'],fin+.3,-9); put(S['near'],end,-6); save('out/mix.wav',np.tanh((out+music*.62)*1.05)*.89)
# the same sounds for the web page
web={k:S[k] for k in 'boost swipe token near short over full splash bump jam route line'.split()}; f=np.zeros((5*SR,2))
for x,a in ((M['finish'],.8),(S['cheer'],.28)): n=min(len(x),len(f)); f[:n]+=x[:n]*a
web.update(race=M['race'],engine=lp,finish=f); names={}
for k,x in web.items():
    if np.abs(x).max()<1e-4: continue
    save(f'out/web/{k}.wav',x*.8); subprocess.run(['ffmpeg','-v','error','-y','-i',f'out/web/{k}.wav','-t','60','-c:a','libvorbis','-q:a','4',f'game/audio/{k}.ogg'],check=True); names[k]=k+'.ogg'
json.dump(names,open('game/audio/list.json','w')); print('mixed',T,'s;','missing (silent): '+', '.join(missing) if missing else 'all sounds found')
