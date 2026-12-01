from PIL import Image
import numpy as np, sys
D='/Users/izabirov/Documents/MTravel/webview-search-loading/docs/train-seats/'
def load(path, scale_to=393):
    im=Image.open(path).convert('RGB')
    if im.width!=scale_to: im=im.resize((scale_to,round(im.height*scale_to/im.width)),Image.LANCZOS)
    return np.asarray(im).astype(int)
def bbox(m):
    ys,xs=np.where(m)
    if len(ys)==0: return None
    return (int(xs.min()),int(ys.min()),int(xs.max()),int(ys.max()))
def feats(a):
    R,G,B=a[...,0],a[...,1],a[...,2]
    out={}
    out['selected-blue']=bbox((abs(R-39)<25)&(abs(G-135)<25)&(abs(B-251)<15))
    # body pale blue ~ (196,219,248)
    out['body-blue']=bbox((abs(R-196)<10)&(abs(G-219)<10)&(abs(B-248)<8))
    out['yellow-btn']=bbox((R>245)&(abs(G-221)<12)&(B<90))
    out['note-pink']=bbox((R>248)&(abs(G-234)<8)&(abs(B-234)<8))
    return out
if __name__=='__main__':
    n=sys.argv[1]
    f=load(D+f'figma/{n}.png'); i=load(D+f'qa/shots/r3/{n}.png')
    print(n,'figma',f.shape[:2],feats(f)); print(n,'impl ',i.shape[:2],feats(i))
