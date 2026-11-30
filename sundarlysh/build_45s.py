import subprocess,glob
S='/tmp/claude-0/-home-user-Claude-Public-/25c8af93-b997-511c-b661-2da7058ce868/scratchpad/src/'
def f(n): return glob.glob(S+f'*IMG_{n}.MOV')[0]
shots=[ # (clip, start, dur, extra crop)
 (6454,0,4.5,None),(6713,0,4.0,None),(6526,0,3.6,None),
 (6514,0,4.3,None),(6513,0,2.3,'crop=1080:608:0:760'),
 (6669,0,2.8,None),
 (6447,0,4.5,None),(6447,11,4.0,None),(6670,17.5,4.5,None),(6670,31,3.5,None),
 (6571,0,3.5,None),(6687,0,3.5,None)]
cmd=['ffmpeg','-loglevel','error','-y']; fc=[]; cat=''
for i,(n,ss,d,cr) in enumerate(shots):
    cmd+=['-ss',str(ss),'-t',str(d),'-i',f(n)]
    v=(cr+',' if cr else '')+'scale=1920:1080,fps=30,format=yuv420p,setsar=1'
    fc.append(f'[{i}:v]{v},trim=duration={d},setpts=PTS-STARTPTS[v{i}]')
    fc.append(f'[{i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration={d},asetpts=PTS-STARTPTS,afade=t=in:d=0.15,afade=t=out:st={d-0.15}:d=0.15[a{i}]')
    cat+=f'[v{i}][a{i}]'
T=sum(s[2] for s in shots)
fc.append(f'{cat}concat=n={len(shots)}:v=1:a=1[v][a]')
fc.append(f'[v]fade=t=in:d=0.5,fade=t=out:st={T-0.6}:d=0.6[vo]')
fc.append(f'[a]volume=0.35,afade=t=in:d=0.5,afade=t=out:st={T-0.8}:d=0.8[ao]')
out='/home/user/Claude-Public-/sundarlysh/sundarlysh_45s.mp4'
cmd+=['-filter_complex',';'.join(fc),'-map','[vo]','-map','[ao]','-c:v','libx264','-crf','20','-preset','medium','-c:a','aac','-b:a','128k','-movflags','+faststart',out]
subprocess.run(cmd,check=True); print('total',T)
