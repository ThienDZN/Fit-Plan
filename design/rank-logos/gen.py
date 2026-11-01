import math
H='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">'
def hexpts(cx,cy,r,rot=-90):
    return " ".join(f"{cx+r*math.cos(math.radians(rot+60*i)):.2f},{cy+r*math.sin(math.radians(rot+60*i)):.2f}" for i in range(6))
def star(cx,cy,r):
    # 4-point sparkle
    k=r*0.28
    return f'<path d="M{cx} {cy-r} L{cx+k} {cy-k} L{cx+r} {cy} L{cx+k} {cy+k} L{cx} {cy+r} L{cx-k} {cy+k} L{cx-r} {cy} L{cx-k} {cy-k} Z"/>'

# A — Mech Core: robot head
def A(t):
    s=[]
    head='M84 64 H172 A36 36 0 0 1 208 100 V170 A36 36 0 0 1 172 206 H84 A36 36 0 0 1 48 170 V100 A36 36 0 0 1 84 64 Z'
    visor='M92 100 H164 A22 22 0 0 1 164 144 H92 A22 22 0 0 1 92 100 Z'
    if t>=8:
        s.append('<ellipse cx="128" cy="150" rx="120" ry="30" transform="rotate(-14 128 150)" fill="none" stroke="#000" stroke-width="10"/>')
        s.append(f'<path d="{head}" fill="#fff" stroke="#fff" stroke-width="22"/>')
        s+= [star(44,50,18),star(214,36,12)]
    if t>=4:
        s.append('<rect x="123" y="34" width="10" height="34" rx="5"/><circle cx="128" cy="30" r="12"/>')
        s.append('<rect x="30" y="112" width="22" height="48" rx="8"/><rect x="204" y="112" width="22" height="48" rx="8"/>')
    grill='' if t<4 else ''.join(f'M{x} 166 H{x+20} V178 H{x} Z' for x in (94,118,142))
    s.append(f'<path fill-rule="evenodd" d="{head} {visor} {grill}"/>')
    if t<4: s.append('<circle cx="128" cy="122" r="13"/>')
    else: s.append('<circle cx="104" cy="122" r="11"/><circle cx="152" cy="122" r="11"/>')
    if t>=8:  # front arc of orbit crossing below the face
        s.append('<path d="M60 199 A120 30 -14 0 0 238 136" fill="none" stroke="#fff" stroke-width="22"/>')
        s.append('<path d="M60 199 A120 30 -14 0 0 238 136" fill="none" stroke="#000" stroke-width="10"/>')
    return s

# B — Orbit Reactor: hex frame + eye core + orbits
def B(t):
    s=[f'<path fill-rule="evenodd" d="M{hexpts(128,128,108).replace(" "," L")} Z M{hexpts(128,128,90).replace(" "," L")} Z"/>']
    s.append('<path fill-rule="evenodd" d="M128 92 A36 36 0 1 1 127.99 92 Z M128 108 A20 20 0 1 0 128.01 108 Z"/>')
    s.append('<circle cx="128" cy="128" r="10"/>')
    if t>=4:
        s.append('<ellipse cx="128" cy="128" rx="74" ry="24" transform="rotate(-30 128 128)" fill="none" stroke="#000" stroke-width="8"/>')
        s.append('<circle cx="192" cy="91" r="9"/>')
    if t>=8:
        s.append('<ellipse cx="128" cy="128" rx="74" ry="24" transform="rotate(30 128 128)" fill="none" stroke="#000" stroke-width="8"/>')
        s.append('<circle cx="64" cy="91" r="9"/>')
    n={1:0,4:3,8:6}[t]
    for i in range(n):
        a=math.radians(-90+60*i); s.append(f'<circle cx="{128+108*math.cos(a):.1f}" cy="{128+108*math.sin(a):.1f}" r="12"/>')
    return s

# C — Star-ship: delta ship pointing up
def C(t):
    s=[]
    if t>=8:
        s.append('<path d="M84 34 A104 104 0 1 0 172 34" fill="none" stroke="#000" stroke-width="10" stroke-linecap="round"/>')
        s+= [star(128,22,16)]
    if t>=4:
        s.append('<path d="M40 136 L28 206 L56 196 Z"/><path d="M216 136 L228 206 L200 196 Z"/>')
        s.append('<path d="M114 184 L128 222 L142 184 L128 192 Z"/>')
    s.append('<path fill-rule="evenodd" d="M128 40 L200 196 L128 166 L56 196 Z M128 90 L144 128 L128 142 L112 128 Z"/>')
    return s

for name,f in (('a',A),('b',B),('c',C)):
    for t in (1,4,8):
        open(f'{name}-t{t}.svg','w').write(H+''.join(f(t))+'</svg>')
    # ladder lockup
    g=''.join(f'<g transform="translate({i*256} 0)">{"".join(f(t))}</g>' for i,t in enumerate((1,4,8)))
    open(f'{name}-ladder.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 256">{g}</svg>')
