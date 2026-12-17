import subprocess, numpy as np, sys
W,H=108,192
def load(path, vf=""):
    f=f"scale={W}:{H},format=gray" if not vf else vf+f",scale={W}:{H},format=gray"
    raw=subprocess.run(["ffmpeg","-v","error","-i",path,"-vf",f,"-f","rawvideo","-"],capture_output=True).stdout
    a=np.frombuffer(raw,np.uint8).reshape(-1,H,W).astype(np.float32)
    return a
