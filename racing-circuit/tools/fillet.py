import numpy as np, math
from PIL import Image, ImageDraw

def fillet_path(V, R, step=2.5):
    """V: (n,2) polygon vertices; R: radius per vertex (0 = sharp/keep). Returns polyline + info."""
    n=len(V); pts=[]; corners=[]
    # unit vectors along each edge
    for i in range(n):
        p_prev=V[(i-1)%n]; p=V[i]; p_next=V[(i+1)%n]
        e1=p-p_prev; e2=p_next-p
        l1=np.linalg.norm(e1); l2=np.linalg.norm(e2)
        u1=e1/l1; u2=e2/l2
        cross=u1[0]*u2[1]-u1[1]*u2[0]; dot=float(np.clip(u1@u2,-1,1))
        turn=math.atan2(cross,dot)          # + = left turn (ccw)
        r=R[i]
        if r<=0 or abs(turn)<1e-4:
            corners.append(dict(i=i,r=0,turn=turn,t1=0,t2=0)); continue
        t=r*math.tan(abs(turn)/2)           # tangent length
        corners.append(dict(i=i,r=r,turn=turn,t1=t,t2=t, u1=u1,u2=u2,p=p))
    # trim edges by tangent lengths, then build: line -> arc -> line ...
    for i in range(n):
        c=corners[i]; cn=corners[(i+1)%n]
        p=V[i]; p_next=V[(i+1)%n]
        e=p_next-p; L=np.linalg.norm(e); u=e/L
        a=p+u*(c['t2'] if c['t2'] else 0)
        b=p_next-u*(cn['t1'] if cn['t1'] else 0)
        # straight
        seglen=np.linalg.norm(b-a)
        if seglen>1e-6:
            k=max(1,int(seglen/step))
            for s in range(k): pts.append(a+(b-a)*(s/k))
        # arc at vertex i+1
        if cn['r']>0 and abs(cn['turn'])>1e-4:
            ang=cn['turn']; r=cn['r']
            # center: perpendicular to incoming direction
            side=1 if ang>0 else -1
            nrm=np.array([-u[1],u[0]])*side
            C=b+nrm*r
            a0=math.atan2(b[1]-C[1], b[0]-C[0])
            steps=max(6,int(abs(ang)*r/step))
            for s in range(steps):
                th=a0+ang*(s/steps)
                pts.append(C+np.array([math.cos(th),math.sin(th)])*r)
    return np.array(pts), corners

def metrics(P):
    d=np.linalg.norm(np.diff(P,axis=0),axis=1); L=d.sum()
    seg=np.diff(P,axis=0); ang=np.unwrap(np.arctan2(seg[:,1],seg[:,0]))
    dd=np.abs(np.diff(ang)); rad=np.where(dd>1e-7, d[:-1]/np.maximum(dd,1e-7), 1e9)
    # self distance between far-apart samples
    idx=np.arange(0,len(P),4); n=len(P); best=(1e9,0,0)
    for a_ in idx:
        for b_ in idx:
            gap=abs(a_-b_); gap=min(gap, n-gap)
            if gap<80: continue
            v=np.linalg.norm(P[a_]-P[b_])
            if v<best[0]: best=(v,a_,b_)
    return L, rad, best

def preview(P,corners,name='/tmp/rc/layout.png', W=1500):
    lo=P.min(axis=0)-50; span=(P.max(axis=0)-P.min(axis=0))+100; S=W/max(span)
    H=int(span[1]*S)
    img=Image.new('RGB',(W,H),(14,16,20)); dr=ImageDraw.Draw(img)
    px=[( (p[0]-lo[0])*S, (p[1]-lo[1])*S) for p in P]
    dr.line(px+[px[0]], fill=(230,232,240), width=int(max(3,10*S/0.5)))
    L,rad,best=metrics(P)
    for c in corners:
        if c['r']>0:
            pass
    x,y=px[0]; dr.ellipse([x-7,y-7,x+7,y+7], fill=(90,220,130))
    dr.text((10,8), f"L={L:.0f} m  minR={rad.min():.0f}  clearance={best[0]:.0f} m  verts={len(corners)}", fill=(210,215,225))
    img.save(name); return L,rad,best

if __name__=='__main__':
    V=np.array([
      (-420, 560), ( 120, 560),      # main straight (540 m)
      ( 300, 520),                    # T1
      ( 420, 420),                    # T2
      ( 450, 300),                    # T3
      ( 420, 180),                    # T4
      ( 330, 120),                    # T5
      ( 350,  20),                    # T6
      ( 250, -40),                    # T7
      ( 120, -30),                    # T8 (hairpin out)
      (  40,  40),                    # T9 (hairpin in)
      ( -60,  60),                    # T10
      (-180,  30),                    # T11
      (-300,  90),                    # T12 fast left
      (-370, 220),                    # T13
      (-330, 330),                    # T14 chicane
      (-370, 430),                    # T15
    ], float)
    R=[70,0,45,120,160,70,80,55,30,30,90,120,170,90,60,80,70]
    P,c=fillet_path(V,R)
    L,rad,best=preview(P,c)
    print(f"length {L:.0f} m minR {rad.min():.0f} clearance {best[0]:.0f}")
    np.save('/tmp/rc/P.npy',P); np.save('/tmp/rc/V.npy',V); np.save('/tmp/rc/R.npy',np.array(R))
