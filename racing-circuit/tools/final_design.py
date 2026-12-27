import numpy as np, math, json
from PIL import Image, ImageDraw

# ---- base polygon (from design5), stretched for length
V=np.array([
  (-420, 560), ( 120, 560), ( 300, 520), ( 420, 420), ( 450, 300), ( 420, 180),
  ( 330, 120), ( 350,  20), ( 250, -40), ( 120, -30), (  40,  40), ( -60,  60),
  (-180,  30), (-300,  90), (-370, 220), (-330, 330), (-370, 430),
],float)
c=V.mean(axis=0); V=(V-c)*1.44+c
# lengthen main straight (edge 0 close: between last vertex and first) by pushing T1 west and last corner west
V[0][0]-=90; V[-1][0]-=90
# lengthen the top/back section (vertices 7..9) north
V[7][1]-=70; V[8][1]-=60; V[9][1]-=40
Rdes=np.array([60,220,42,130,170,70,85,58,32,32,95,120,175,95,62,85,75],float)

def corners(V,R):
    n=len(V); turns=[]
    for i in range(n):
        pp=V[(i-1)%n]; p=V[i]; pn=V[(i+1)%n]
        e1=p-pp; e2=pn-p
        u1=e1/np.linalg.norm(e1); u2=e2/np.linalg.norm(e2)
        turns.append(math.degrees(math.atan2(u1[0]*u2[1]-u1[1]*u2[0], float(np.clip(u1@u2,-1,1)))))
    turns=np.array(turns); R=R.copy(); edges=[]
    for i in range(n):
        pp=V[(i-1)%n]; p=V[i]; pn=V[(i+1)%n]
        edges.append(min(np.linalg.norm(p-pp), np.linalg.norm(pn-p)))
    for i in range(n):
        t=math.tan(math.radians(abs(turns[i]))/2)
        R[i]=min(R[i], 0.42*edges[i]/max(t,1e-6)) if abs(turns[i])>0.5 else 0.0
        R[i]=max(R[i],0.0)
    return turns,R,np.array(edges)

turns,R,edges=corners(V,Rdes)
def build(V,R,turns,step=2.0):
    n=len(V); pts=[]; corner_at=[]
    for i in range(n):
        j=(i+1)%n; p=V[i]; pn=V[j]; u=(pn-p)/np.linalg.norm(pn-p)
        ti=abs(R[i]*math.tan(math.radians(abs(turns[i]))/2))
        tj=abs(R[j]*math.tan(math.radians(abs(turns[j]))/2))
        a=p+u*ti; b=pn-u*tj
        seg=np.linalg.norm(b-a); k=max(1,int(seg/step))
        for t in range(k): pts.append(a+(b-a)*(t/k))
        corner_at.append(len(pts))
        if R[j]>0 and abs(turns[j])>0.5:
            ang=math.radians(turns[j]); side=1 if ang>0 else -1
            nrm=np.array([-u[1],u[0]])*side
            C=b+nrm*R[j]; a0=math.atan2(b[1]-C[1],b[0]-C[0])
            steps=max(10,int(abs(ang)*R[j]/step))
            for t in range(steps):
                aa=a0+ang*(t/steps); pts.append(C+np.array([math.cos(aa),math.sin(aa)])*R[j])
    return np.array(pts), corner_at
P,corner_idx=build(V,R,turns)

# ---- resample at uniform 2 m arc length, starting at the start/finish line
d=np.linalg.norm(np.diff(P,axis=0),axis=1); s=np.concatenate([[0],np.cumsum(d)])
L=s[-1]; N=int(L/2.0)
su=np.linspace(0,L,N,endpoint=False)
X=np.interp(su,s,P[:,0]); Z=np.interp(su,s,P[:,1])
# heading (smooth)
dx=np.gradient(X); dz=np.gradient(Z); hdg=np.unwrap(np.arctan2(dz,dx))
# curvature via heading derivative
kappa=np.gradient(hdg)/2.0
kappa=np.convolve(kappa, np.ones(9)/9, mode='same')

# ---- elevation profile (m) vs fraction of lap, smooth, |grade| < 7%
KEY=[(0.00,0.8),(0.06,0.9),(0.14,3.5),(0.22,9.0),(0.30,15.5),(0.38,18.0),(0.46,16.0),
     (0.54,11.0),(0.62,7.0),(0.70,8.5),(0.78,13.0),(0.86,14.5),(0.93,8.0),(1.00,0.8)]
fr=su/L
Y=np.interp(fr,[k[0] for k in KEY],[k[1] for k in KEY])
# smoothstep interpolation between keys for a curvy profile
def smooth_profile(fr,KEY):
    xs=[k[0] for k in KEY]; ys=[k[1] for k in KEY]; out=np.zeros_like(fr)
    for i,f in enumerate(fr):
        j=np.searchsorted(xs,f)-1; j=min(max(j,0),len(xs)-2)
        t=(f-xs[j])/(xs[j+1]-xs[j]); t=t*t*(3-2*t)
        out[i]=ys[j]*(1-t)+ys[j+1]*t
    return out
Y=smooth_profile(fr,KEY)
Y=np.convolve(np.concatenate([Y[-40:],Y,Y[:40]]),np.ones(81)/81,mode='same')[40:-40]
grade=np.gradient(Y)/2.0
# banking: proportional to curvature, capped, plus flat straights
bank=np.clip(-kappa*38.0,-6.5,6.5)*180/math.pi*0.0 + np.clip(kappa*22.0,-330,330)  # placeholder
bank_deg=np.clip(np.degrees(np.abs(kappa))*0.16*np.sign(kappa)* -1,-6.0,6.0)
bank_deg[abs(kappa)<1/300]=0.0

# ---- kerb / runoff classification
kerb=np.abs(kappa)>1/220
# ---- corner naming / sectors
sector_idx=[0, N//3, 2*N//3]
data=dict(
  name="Villa Regalia Circuit", length=float(L), samples=N, step=2.0,
  points=[[round(float(X[i]),2),round(float(Z[i]),2),round(float(Y[i]),2),
           round(float(hdg[i]),5),round(float(kappa[i]),6),round(float(bank_deg[i]),3),
           int(kerb[i])] for i in range(N)],
  corners=[dict(turn=round(float(turns[i]),1), radius=round(float(R[i]),1),
                at=float(su[min(corner_idx[i],N-1)]/L), xz=[round(float(V[i][0]),1),round(float(V[i][1]),1)])
           for i in range(len(V))],
  sectors=[float(x/L) for x in sector_idx],
  max_grade=float(np.abs(grade).max()*100),
  elev=[float(Y.min()),float(Y.max())],
)
json.dump(data,open('/home/user/rea/racing-circuit/src/track.json','w'),separators=(',',':'))
print(f"L={L:.0f} m  N={N}  elev {Y.min():.1f}..{Y.max():.1f}  max grade {np.abs(grade).max()*100:.1f}%  kerb samples {kerb.sum()}")
print("extent", round(X.max()-X.min()), "x", round(Z.max()-Z.min()))
print("corners:", [(c['turn'],c['radius']) for c in data['corners']])

# ---- preview with elevation tint + kerbs
lo=np.array([X.min(),Z.min()])-60; span=(np.array([X.max(),Z.max()])-lo)+60
W=1500; S=W/span.max(); H=int(span[1]*S)
img=Image.new('RGB',(W,H),(12,14,18)); dr=ImageDraw.Draw(img)
for i in range(N):
    x0=(X[i]-lo[0])*S; y0=(Z[i]-lo[1])*S
    x1=(X[(i+1)%N]-lo[0])*S; y1=(Z[(i+1)%N]-lo[1])*S
    t=(Y[i]-Y.min())/max(1e-6,(Y.max()-Y.min()))
    col=(int(40+180*t),int(90+120*t),int(150-60*t))
    dr.line([x0,y0,x1,y1], fill=col, width=7 if kerb[i] else 5)
dr.ellipse([(X[0]-lo[0])*S-8,(Z[0]-lo[1])*S-8,(X[0]-lo[0])*S+8,(Z[0]-lo[1])*S+8],fill=(120,255,150))
dr.text((12,10),f"{L:.0f} m | {len(V)} corners | minR {R.min():.0f} | grade {np.abs(grade).max()*100:.1f}%",fill=(210,215,225))
img.save('/tmp/rc/final_layout.png')
