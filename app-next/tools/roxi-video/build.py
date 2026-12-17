import subprocess, numpy as np, sys
U="/root/.claude/uploads/fcb89dcf-cd0e-508d-abd0-8aba4b4f8fad/"
A=U+"bc73362a-1000199546.mp4"; D=U+"d1f7822d-1000199551.mp4"
I1=U+"4ba56fd7-1000199560.mp4"; I2=U+"8e2f779f-1000199561.mp4"
W,H=1080,1920; FS=W*H*3//2
def frames(path, start=0, end=None):
    p=subprocess.Popen(["ffmpeg","-v","error","-i",path,"-vf","scale=1080:1920:flags=lanczos","-f","rawvideo","-pix_fmt","yuv420p","-"],stdout=subprocess.PIPE)
    i=0
    while True:
        b=p.stdout.read(FS)
        if len(b)<FS or (end is not None and i>=end): break
        if i>=start: yield np.frombuffer(b,np.uint8).copy()
        i+=1
    p.kill()
def writer(out):
    return subprocess.Popen(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","yuv420p","-s",f"{W}x{H}","-r","30","-i","-",
      "-c:v","libx264","-preset","slow","-crf","19","-pix_fmt","yuv420p","-color_range","tv","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-movflags","+faststart",out],stdin=subprocess.PIPE)
def blend(a,b,t):  # t: 0 -> a, 1 -> b ; smoothstep easing
    t=t*t*(3-2*t)
    return (a.astype(np.float32)*(1-t)+b.astype(np.float32)*t+0.5).astype(np.uint8)
def chain(segs, N):
    """segs: list of frame lists/generators; consecutive segments overlap by N frames (blend)."""
    prev_tail=None
    for si,seg in enumerate(segs):
        seg=list(seg) if not isinstance(seg,list) else seg
        if prev_tail is not None:
            for k in range(N):
                yield blend(prev_tail[k], seg[k], (k+1)/(N+1))
            seg=seg[N:]
        if si<len(segs)-1:
            prev_tail=seg[-N:]; seg=seg[:-N]
        for f in seg: yield f
def run(out, gen):
    w=writer(out); n=0
    for f in gen: w.stdin.write(f.tobytes()); n+=1
    w.stdin.close(); w.wait(); print(out, n, "frames")
N=12
which=sys.argv[1]
if which=="appear":
    # appear frames 34..719, then blend into idle-A frames 0..N-1 (the idle loop starts at idle-A frame N)
    run("out/v-appear.mp4", chain([frames(A,34), frames(I1,0,N)], N))
elif which=="idle":
    # idle-A N..342 | idle-B 3..359 | idle-A 0..N-1  (ends exactly before the loop's first frame, idle-A N)
    run("out/roxi-idle-loop.mp4", chain([frames(I1,N,343+N//2), frames(I2,3-0,360), frames(I1,0,N)], N))
