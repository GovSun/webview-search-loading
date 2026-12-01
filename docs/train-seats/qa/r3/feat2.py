import sys
sys.path.insert(0,'/Users/izabirov/Documents/MTravel/webview-search-loading/docs/train-seats/qa/r3')
from feat import *
OFF=54
def masks(a, y0):
    R,G,B=a[...,0],a[...,1],a[...,2]
    a2=a.copy()
    m={}
    m['body-blue']=(abs(R-196)<12)&(abs(G-219)<12)&(abs(B-248)<8)
    m['selected']=(abs(R-39)<25)&(abs(G-135)<25)&(abs(B-251)<15)
    m['note']=(R>248)&(abs(G-234)<8)&(abs(B-234)<8)
    m['skeleton-card']=(R==255)&(G==255)&(B==255)
    for k in m: m[k]=m[k].copy(); m[k][:y0]=False
    return m
for n in sys.argv[1:]:
    f=load(D+f'figma/{n}.png'); i=load(D+f'qa/shots/r3/{n}.png')
    fm=masks(f,246); im=masks(i,246-OFF)
    print('==',n)
    for k in ['body-blue','selected','note']:
        bf=bbox(fm[k]); bi=bbox(im[k])
        if bf is None and bi is None: continue
        bi2=None if bi is None else (bi[0],bi[1]+OFF,bi[2],bi[3]+OFF)
        d=None if (bf is None or bi is None) else tuple(a-b for a,b in zip(bi2,bf))
        print(f'  {k}: figma {bf}  impl(+54) {bi2}  delta(impl-figma) {d}')
