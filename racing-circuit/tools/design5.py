import numpy as np, math, json
from PIL import Image, ImageDraw

V=np.array([
  (-420, 560), ( 120, 560), ( 300, 520), ( 420, 420), ( 450, 300), ( 420, 180),
  ( 330, 120), ( 350,  20), ( 250, -40), ( 120, -30), (  40,  40), ( -60,  60),
  (-180,  30), (-300,  90), (-370, 220), (-330, 330), (-370, 430),
],float)
Rdes=np.array([70,0,45,120,160,70,80,55,30,30,90,120,170,90,60,80,70],float)

# stretch around centroid: longer straights, same corner radii -> a faster, bigger circuit
c=V.mean(axis=0); V=(V-c)*1.32+c

def analyse(V,R):
    n=len(V); turns=[]; tang=[]; edges=[]
    for i in range(n):
        pp=V[(i-1)%n]; p=V[i]; pn=V[(i+1)%n]
        e1=p-pp; e2=pn-p; edges.append([np.linalg.norm(e1),np.linalg.norm(e2)])
        u1=e1/np.linalg.norm(e1); u2=e2/np.linalg.norm(e2)
        turns.append(math.degrees(math.atan2(u1[0]*u2[1]-u1[1]*u2[0], float(np.clip(u1@u2,-1,1)))))
    turns=np.array(turns)
    # clamp radii to what the adjacent straights allow
    R=R.copy()
    for i in range(n):
        e=min(edges[i]); tanh=math.tan(math.radians(abs(turns[i]))/2)
        if abs(turns[i])>1e-3: R[i]=min(R[i], 0.42*e/max(tanh,1e-6))
        else: R[i]=0
    return turns, R, np.array([min(e) for e in edges])

turns,R,edges=analyse(V,Rdes)
def build(V,R,turns,step=2.0):
    n=len(V); pts=[]
    for i in range(n):
        j=(i+1)%n; p=V[i]; pn=V[j]; u=(pn-p)/np.linalg.norm(pn-p)
        ti=abs(R[i]*math.tan(math.radians(abs(turns[i]))/2))
        tj=abs(R[j]*math.tan(math.radians(abs(turns[j]))/2))
        a=p+u*ti; b=pn-u*tj
        if np.dot(b-a,u)<=0: a,b=p+u*0.5*np.linalg.norm(pn-p), pn-u*0.5*np.linalg.norm(pn-p)
        seg=np.linalg.norm(b-a); k=max(1,int(seg/step))
        for t in range(k): pts.append(a+(b-a)*(t/k))
        if R[j]>0 and abs(turns[j])>1e-3:
            ang=math.radians(turns[j]); side=1 if ang>0 else -1
            nrm=np.array([-u[1],u[0]])*side
            C=b+nrm*R[j]; a0=math.atan2(b[1]-C[1],b[0]-C[0])
            steps=max(10,int(abs(ang)*R[j]/step))
            for t in range(steps):
                aa=a0+ang*(t/steps); pts.append(C+np.array([math.cos(aa),math.sin(aa)])*R[j])
    return np.array(pts)
P=build(V,R,turns)
d=np.linalg.norm(np.diff(P,axis=0),axis=1); L=d.sum()
seg=np.diff(P,axis=0); hh=np.unwrap(np.arctan2(seg[:,1],seg[:,0]))
dd=np.abs(np.diff(hh)); rad=np.where(dd>1e-7,d[:-1]/np.maximum(dd,1e-7),1e9)
n2=len(P); best=(1e9,0,0)
for a_ in range(0,n2,4):
    for b_ in range(0,n2,4):
        gap=min(abs(a_-b_), n2-abs(a_-b_))
        if gap<150: continue
        v=np.linalg.norm(P[a_]-P[b_])
        if v<best[0]: best=(v,a_,b_)
print(f"length {L:.0f} m | min radius {rad.min():.0f} m | clearance {best[0]:.0f} m")
for i in range(len(V)):
    print(f"  T{i+1:<2} turn {turns[i]:+6.1f}°  R {R[i]:5.1f}  straight_min {edges[i]:6.1f}")
print('extent', np.round(P.max(0)-P.min(0)))
lo=P.min(axis=0)-80; span=(P.max(axis=0)-P.min(axis=0))+160; W=1500; S=W/max(span); H=int(span[1]*S)
img=Image.new('RGB',(W,H),(13,15,19)); dr=ImageDraw.Draw(img)
px=[((p[0]-lo[0])*S,(p[1]-lo[1])*S) for p in P]
dr.line(px+[px[0]],fill=(230,232,240),width=6,joint='curve')
for i,p in enumerate(V):
    x,y=(p[0]-lo[0])*S,(p[1]-lo[1])*S
    dr.ellipse([x-3,y-3,x+3,y+3],fill=(255,110,60)); dr.text((x+5,y-9),f"T{i+1}",fill=(170,175,185))
x,y=px[0]; dr.ellipse([x-8,y-8,x+8,y+8],fill=(90,220,130))
dr.text((12,10),f"{L:.0f} m | minR {rad.min():.0f} | clearance {best[0]:.0f}",fill=(205,210,220))
img.save('/tmp/rc/layout.png')
json.dump({'V':[[float(a),float(b)] for a,b in V],'R':[float(x) for x in R],'turns':[float(x) for x in turns]},open('/tmp/rc/design.json','w'),indent=1)
np.save('/tmp/rc/P.npy',P)
