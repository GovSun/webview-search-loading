from PIL import Image
import numpy as np, sys
sys.path.insert(0,'/Users/izabirov/Documents/MTravel/webview-search-loading/docs/train-seats/qa/r3')
from feat import load, D
def trans(a,x,minrun=2):
    col=a[:,x,:]; out=[]; prev=tuple(col[0]); start=0
    for y in range(1,len(col)):
        c=tuple(col[y])
        if sum(abs(c[k]-prev[k]) for k in range(3))>10:
            out.append((y,'%02x%02x%02x'%prev+'>'+'%02x%02x%02x'%c)); prev=c
    return out
n=sys.argv[1]; x=int(sys.argv[2])
f=load(D+f'figma/{n}.png'); i=load(D+f'qa/shots/r3/{n}.png')
print('FIGMA x=%d'%x, [t for t in trans(f,x)][:40])
print('IMPL  x=%d'%x, [t for t in trans(i,x)][:40])
