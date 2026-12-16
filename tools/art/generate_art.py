#!/usr/bin/env python3
"""Generates the store artwork (assets/thumb.svg 640x360 + assets/banner.svg 1600x700) for the built-in games
and the Vortigate Motion logo. Run from the repository root:  python3 tools/art/generate_art.py
Replace any SVG with real key art (PNG/JPG/WebP) later — just update thumbnail/banner in the game's config.json."""
import math, os, random

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'app')

def defs(extra=''):
    return f'''<defs>
<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="soft"><feGaussianBlur stdDeviation="18"/></filter>
<radialGradient id="vig" cx="50%" cy="45%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".55"/></radialGradient>
{extra}</defs>'''

def lg(id_, stops, x2='0', y2='1'):
    s = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="{id_}" x1="0" y1="0" x2="{x2}" y2="{y2}">{s}</linearGradient>'

def star(cx, cy, R, r, fill, extra=''):
    pts = []
    for i in range(10):
        a = i * math.pi / 5 - math.pi / 2
        rr = r if i % 2 else R
        pts.append(f'{cx + math.cos(a) * rr:.1f},{cy + math.sin(a) * rr:.1f}')
    return f'<polygon points="{" ".join(pts)}" fill="{fill}" {extra}/>'

def stick(cx, cy, s, color, arms, legs=0.25, width=None, glow=True):
    """Neon stick figure. arms = ((lx,ly),(rx,ry)) wrist offsets from shoulder centre in units of s."""
    w = width or s * 0.09
    sh = cy - 0.7 * s; hip = cy + 0.1 * s
    (lx, ly), (rx, ry) = arms
    g = 'filter="url(#glow)"' if glow else ''
    return f'''<g stroke="{color}" stroke-width="{w:.1f}" stroke-linecap="round" fill="none" {g}>
<line x1="{cx}" y1="{sh}" x2="{cx}" y2="{hip}"/>
<line x1="{cx - .28*s}" y1="{sh}" x2="{cx + .28*s}" y2="{sh}"/>
<polyline points="{cx - .28*s},{sh} {cx + (lx*s - .28*s)/2},{(sh + cy + ly*s)/2} {cx + lx*s},{cy + ly*s}"/>
<polyline points="{cx + .28*s},{sh} {cx + (rx*s + .28*s)/2},{(sh + cy + ry*s)/2} {cx + rx*s},{cy + ry*s}"/>
<line x1="{cx}" y1="{hip}" x2="{cx - legs*s}" y2="{hip + .9*s}"/><line x1="{cx}" y1="{hip}" x2="{cx + legs*s}" y2="{hip + .9*s}"/>
<circle cx="{cx}" cy="{sh - .32*s}" r="{.17*s}" fill="{color}"/></g>'''

rnd = random.Random(7)

# ----------------------------------------------------------------- scenes: f(W, H) -> (defs, body)
def scene_star(W, H):
    d = lg('bg', [(0, '#050a1f'), (.6, '#16245a'), (1, '#3b1d5e')])
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    for i in range(3):
        b += f'<path d="M0 {H*.3} Q {W*.3} {H*(.1+i*.05)} {W*.6} {H*.25} T {W} {H*.2} L {W} 0 L 0 0Z" fill="hsl({165+i*25},80%,55%)" opacity=".12"/>'
    for _ in range(int(W / 6)):
        b += f'<circle cx="{rnd.random()*W:.0f}" cy="{rnd.random()*H*.8:.0f}" r="{rnd.random()*1.8+.4:.1f}" fill="#fff" opacity="{rnd.random()*.8+.2:.2f}"/>'
    cx = W * .62
    b += f'<path d="M{W*.82} {-H*.05} L{W*.95} {H*.32}" stroke="#fb923c" stroke-width="{H*.05}" opacity=".5" stroke-linecap="round" filter="url(#soft)"/>'
    b += f'<circle cx="{W*.94}" cy="{H*.33}" r="{H*.06}" fill="#991b1b" filter="url(#glow)"/>'
    for (x, y, R, col) in [(cx, H*.45, H*.2, '#FCD34D'), (W*.4, H*.3, H*.08, '#93C5FD'), (W*.8, H*.62, H*.07, '#93C5FD'), (W*.5, H*.72, H*.05, '#BFDBFE'), (W*.28, H*.62, H*.06, '#93C5FD')]:
        b += star(x, y, R, R*.45, col, 'filter="url(#glow)"')
    b += f'<path d="M0 {H} L0 {H*.86} Q {W*.25} {H*.78} {W*.5} {H*.88} T {W} {H*.84} L {W} {H}Z" fill="#0b1230"/>'
    hx, hy, s = W*.45, H*.95, H*.5
    b += f'<g fill="#fde68a" opacity=".95" transform="translate({hx} {hy}) scale({s/100})"><path d="M-20 0 L-24 -45 Q-24 -52 -18 -52 Q-12 -52 -12 -45 L-12 -60 Q-12 -67 -6 -67 Q0 -67 0 -60 L0 -64 Q0 -71 6 -71 Q12 -71 12 -64 L12 -58 Q12 -65 18 -65 Q24 -65 24 -58 L24 -20 Q24 0 4 0Z"/></g>'
    return d, b

def scene_jungle(W, H):
    d = lg('sky', [(0, '#7dd3fc'), (1, '#d9f99d')]) + lg('trk', [(0, '#a16207'), (1, '#d6a565')])
    b = f'<rect width="{W}" height="{H}" fill="url(#sky)"/><circle cx="{W*.82}" cy="{H*.2}" r="{H*.11}" fill="#fff7c2"/>'
    for i in range(7):
        b += f'<ellipse cx="{W*(i/6)}" cy="{H*.62}" rx="{W*.16}" ry="{H*.2}" fill="#2f8f46"/>'
    b += f'<rect y="{H*.6}" width="{W}" height="{H*.4}" fill="#4caf50"/>'
    b += f'<polygon points="{W*.44},{H*.6} {W*.56},{H*.6} {W*.86},{H} {W*.14},{H}" fill="url(#trk)"/>'
    for k in (-1, 1):
        b += f'<line x1="{W*.5+k*W*.02}" y1="{H*.6}" x2="{W*.5+k*W*.12}" y2="{H}" stroke="#f1d39c" stroke-width="{W*.004}" stroke-dasharray="{H*.04} {H*.04}"/>'
    for i in range(10):
        side = -1 if i % 2 else 1
        x = W*.5 + side*(W*.12 + (i//2)*W*.08); y = H*.62 + (i//2)*H*.07; s = H*(.12 + (i//2)*.05)
        b += f'<rect x="{x-s*.06}" y="{y-s*.5}" width="{s*.12}" height="{s*.55}" fill="#7a4b25"/>'
        b += f'<polygon points="{x-s*.4},{y-s*.4} {x},{y-s*1.3} {x+s*.4},{y-s*.4}" fill="#1e7d32"/><polygon points="{x-s*.32},{y-s*.8} {x},{y-s*1.55} {x+s*.32},{y-s*.8}" fill="#3fb34f"/>'
    for i in range(4):
        b += f'<ellipse cx="{W*.6}" cy="{H*(.62+i*.06)}" rx="{H*.025*(1+i*.4)}" ry="{H*.03*(1+i*.4)}" fill="#facc15" stroke="#a16207" stroke-width="3"/>'
    fx, fy, s = W*.5, H*.86, H*.32
    b += f'''<g transform="translate({fx} {fy})">
<ellipse cx="0" cy="{s*.02}" rx="{s*.35}" ry="{s*.06}" fill="#000" opacity=".25"/>
<path d="M{-s*.05} {-s*.4} Q {s*.55} {-s*.5} {s*.45} {-s*.95}" stroke="#f97316" stroke-width="{s*.16}" fill="none" stroke-linecap="round"/>
<ellipse cx="0" cy="{-s*.45}" rx="{s*.24}" ry="{s*.32}" fill="#f97316"/><ellipse cx="0" cy="{-s*.4}" rx="{s*.14}" ry="{s*.2}" fill="#fff7ed"/>
<rect x="{-s*.16}" y="{-s*.18}" width="{s*.1}" height="{s*.2}" rx="{s*.05}" fill="#1f2937"/><rect x="{s*.06}" y="{-s*.2}" width="{s*.1}" height="{s*.2}" rx="{s*.05}" fill="#1f2937"/>
<circle cx="0" cy="{-s*.88}" r="{s*.24}" fill="#f97316"/>
<polygon points="{-s*.2},{-s*1.0} {-s*.12},{-s*1.25} {-s*.03},{-s*1.05}" fill="#f97316"/><polygon points="{s*.2},{-s*1.0} {s*.12},{-s*1.25} {s*.03},{-s*1.05}" fill="#f97316"/>
<circle cx="{-s*.08}" cy="{-s*.9}" r="{s*.035}" fill="#111"/><circle cx="{s*.08}" cy="{-s*.9}" r="{s*.035}" fill="#111"/>
<ellipse cx="0" cy="{-s*.8}" rx="{s*.09}" ry="{s*.06}" fill="#fff7ed"/><circle cx="0" cy="{-s*.82}" r="{s*.025}" fill="#111"/></g>'''
    b += f'<rect x="{W*.2}" y="{H*.8}" width="{W*.16}" height="{H*.06}" rx="{H*.03}" fill="#8b5a2b" transform="rotate(-4 {W*.28} {H*.83})"/>'
    return d, b

def scene_stage(W, H, color='#E879F9', bg=('#12062b', '#3b0d5e'), arms=((-.8, -1.2), (.8, -1.2)), legs=.55):
    d = lg('bg', [(0, bg[0]), (1, bg[1])])
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    for i in range(5):
        x = W*(.1+i*.2)
        b += f'<polygon points="{x-20},0 {x+20},0 {x+W*.12},{H} {x-W*.12},{H}" fill="hsl({270+i*25},90%,65%)" opacity=".13"/>'
    for i in range(12):
        y = H*.78 + H*.22*(i/12)**1.6
        b += f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="{color}" stroke-opacity=".18"/>'
    b += stick(W*.62, H*.58, H*.42, color, arms, legs)
    b += f'<circle cx="{W*.62}" cy="{H*.3}" r="{H*.36}" fill="none" stroke="{color}" stroke-opacity=".25" stroke-width="6" stroke-dasharray="20 14"/>'
    return d, b

def scene_fruit(W, H):
    d = f'<radialGradient id="bg" cx="50%" cy="40%" r="80%"><stop offset="0" stop-color="#8a5329"/><stop offset="1" stop-color="#2b160a"/></radialGradient>'
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    for x in range(0, int(W), 110):
        b += f'<line x1="{x}" y1="0" x2="{x}" y2="{H}" stroke="#000" stroke-opacity=".25" stroke-width="3"/>'
    b += f'<path d="M{W*.18} {H*.82} Q {W*.55} {H*.35} {W*.92} {H*.12}" stroke="#fff" stroke-width="{H*.03}" fill="none" stroke-linecap="round" filter="url(#glow)" opacity=".9"/>'
    def half(cx, cy, r, skin, flesh, rot):
        return f'<g transform="rotate({rot} {cx} {cy})"><path d="M{cx-r} {cy} A {r} {r} 0 0 0 {cx+r} {cy}Z" fill="{skin}"/><path d="M{cx-r*.85} {cy} A {r*.85} {r*.85} 0 0 0 {cx+r*.85} {cy}Z" fill="{flesh}"/></g>'
    b += half(W*.5, H*.45, H*.2, '#15803d', '#ef4444', -25) + half(W*.56, H*.52, H*.2, '#15803d', '#ef4444', 155)
    for i in range(6):
        b += f'<ellipse cx="{W*.5+i*H*.03-H*.07}" cy="{H*.5+(i%2)*10}" rx="4" ry="7" fill="#111" transform="rotate(-25 {W*.5} {H*.45})"/>'
    for (x, y, r, c) in [(W*.25, H*.35, H*.12, '#f97316'), (W*.78, H*.6, H*.13, '#dc2626'), (W*.83, H*.25, H*.09, '#84cc16'), (W*.32, H*.72, H*.1, '#eab308')]:
        b += f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/><ellipse cx="{x-r*.35}" cy="{y-r*.4}" rx="{r*.25}" ry="{r*.14}" fill="#fff" opacity=".4"/>'
    for _ in range(30):
        b += f'<circle cx="{W*.5+rnd.uniform(-1,1)*W*.2:.0f}" cy="{H*.5+rnd.uniform(-1,1)*H*.3:.0f}" r="{rnd.uniform(2,8):.1f}" fill="#fca5a5" opacity=".8"/>'
    b += f'<circle cx="{W*.12}" cy="{H*.22}" r="{H*.08}" fill="#111827" stroke="#ef4444" stroke-width="5"/>'
    return d, b

def scene_bubbles(W, H):
    d = lg('bg', [(0, '#22d3ee'), (.55, '#0e7490'), (1, '#083344')])
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    for i in range(5):
        x = W*(.05+i*.22)
        b += f'<polygon points="{x},0 {x+W*.05},0 {x+W*.15},{H} {x+W*.07},{H}" fill="#fff" opacity=".06"/>'
    b += f'<path d="M0 {H} L0 {H*.92} Q {W*.5} {H*.85} {W} {H*.93} L{W} {H}Z" fill="#d6b77a"/>'
    for i in range(10):
        x = W*i/9
        b += f'<path d="M{x} {H} q 15 -{H*.1} -5 -{H*.2} t 5 -{H*.15}" stroke="{"#16a34a" if i%2 else "#22c55e"}" stroke-width="{H*.025}" fill="none" stroke-linecap="round"/>'
    bub = [(W*.32, H*.42, H*.17, '#f472b6', 'A'), (W*.58, H*.32, H*.2, '#a78bfa', 'ب'), (W*.82, H*.52, H*.15, '#fbbf24', '3'), (W*.15, H*.7, H*.1, '#34d399', 'ك'), (W*.66, H*.72, H*.11, '#60a5fa', 'B')]
    for x, y, r, c, ch in bub:
        b += f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" fill-opacity=".55" stroke="#fff" stroke-opacity=".8" stroke-width="4"/>'
        b += f'<ellipse cx="{x-r*.35}" cy="{y-r*.45}" rx="{r*.25}" ry="{r*.14}" fill="#fff" opacity=".8" transform="rotate(-30 {x-r*.35} {y-r*.45})"/>'
        b += f'<text x="{x}" y="{y+r*.35}" text-anchor="middle" font-family="Segoe UI, Tahoma, Arial, sans-serif" font-weight="900" font-size="{r*1.05:.0f}" fill="#fff">{ch}</text>'
    return d, b

def scene_boxing(W, H):
    d = f'<radialGradient id="bg" cx="50%" cy="35%" r="80%"><stop offset="0" stop-color="#4c0d0d"/><stop offset="1" stop-color="#0a0405"/></radialGradient>'
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    for i in range(int(W/12)):
        b += f'<circle cx="{rnd.random()*W:.0f}" cy="{H*.05+rnd.random()*H*.25:.0f}" r="2" fill="#fff" opacity="{rnd.random()*.6:.2f}"/>'
    b += f'<polygon points="0,{H} {W*.08},{H*.7} {W*.92},{H*.7} {W},{H}" fill="#1d4ed8"/>'
    for k, c in enumerate(['#ef4444', '#f8fafc', '#3b82f6']):
        b += f'<line x1="0" y1="{H*(.48+k*.08)}" x2="{W}" y2="{H*(.48+k*.08)}" stroke="{c}" stroke-width="{H*.015}"/>'
    for (x, y, r) in [(W*.3, H*.32, H*.12), (W*.86, H*.55, H*.1)]:
        b += f'<circle cx="{x}" cy="{y}" r="{r}" fill="#dc2626" filter="url(#glow)"/><circle cx="{x}" cy="{y}" r="{r*.45}" fill="#fef2f2"/><circle cx="{x}" cy="{y}" r="{r*1.5}" fill="none" stroke="#fde047" stroke-width="6"/>'
    gx, gy, s = W*.6, H*.48, H*.3
    b += f'''<g transform="translate({gx} {gy}) rotate(-15)" filter="url(#glow)">
<rect x="{-s*.55}" y="{-s*.6}" width="{s*1.1}" height="{s*1.05}" rx="{s*.45}" fill="#dc2626"/>
<rect x="{-s*.75}" y="{-s*.3}" width="{s*.45}" height="{s*.6}" rx="{s*.22}" fill="#b91c1c"/>
<rect x="{-s*.45}" y="{s*.38}" width="{s*.9}" height="{s*.45}" rx="{s*.08}" fill="#f8fafc"/>
<path d="M{-s*.3} {-s*.35} Q 0 {-s*.5} {s*.3} {-s*.35}" stroke="#fca5a5" stroke-width="{s*.06}" fill="none"/></g>'''
    for i in range(6):
        a = -0.4 + i*0.16
        b += f'<line x1="{gx-s*.9*math.cos(a)}" y1="{gy-s*.9*math.sin(a)}" x2="{gx-s*1.5*math.cos(a)}" y2="{gy-s*1.5*math.sin(a)}" stroke="#fde047" stroke-width="5" stroke-linecap="round"/>'
    return d, b

def scene_goal(W, H):
    d = lg('sky', [(0, '#0b1a3a'), (1, '#1e3a8a')]) + lg('pitch', [(0, '#16a34a'), (1, '#14532d')])
    b = f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
    for i in range(int(W/5)):
        b += f'<rect x="{rnd.random()*W:.0f}" y="{H*.02+rnd.random()*H*.18:.0f}" width="5" height="7" fill="{rnd.choice(["#ef4444","#f8fafc","#facc15","#22c55e"])}" opacity=".5"/>'
    b += f'<rect y="{H*.22}" width="{W}" height="{H*.78}" fill="url(#pitch)"/>'
    gx, gy, gw, gh = W*.14, H*.16, W*.72, H*.6
    for x in range(int(gx), int(gx+gw), 22):
        b += f'<line x1="{x}" y1="{gy}" x2="{x}" y2="{gy+gh}" stroke="#fff" stroke-opacity=".2"/>'
    for y in range(int(gy), int(gy+gh), 22):
        b += f'<line x1="{gx}" y1="{y}" x2="{gx+gw}" y2="{y}" stroke="#fff" stroke-opacity=".2"/>'
    b += f'<path d="M{gx} {gy+gh} V{gy} H{gx+gw} V{gy+gh}" stroke="#fff" stroke-width="{H*.025}" fill="none"/>'
    b += stick(W*.42, H*.62, H*.38, '#FACC15', ((-1.0, -1.1), (.9, -1.0)), .4)
    bx, by, r = W*.66, H*.34, H*.09
    b += f'<circle cx="{bx}" cy="{by}" r="{r}" fill="#fff" filter="url(#glow)"/>'
    for i in range(5):
        a = i/5*2*math.pi
        b += f'<circle cx="{bx+math.cos(a)*r*.6}" cy="{by+math.sin(a)*r*.6}" r="{r*.22}" fill="#111"/>'
    b += f'<circle cx="{bx}" cy="{by}" r="{r*.24}" fill="#111"/>'
    for i in range(3):
        b += f'<line x1="{bx+r*1.3+i*12}" y1="{by+r*.8+i*20}" x2="{bx+r*3+i*20}" y2="{by+r*2+i*30}" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>'
    return d, b

def scene_dance(W, H):
    d, b = scene_stage(W, H, '#E879F9', ('#0f0524', '#3b0764'), ((-.9, -1.25), (.6, -.1)), .45)
    bars = ''
    n = 40
    for i in range(n):
        h = H*.35*(.3+.7*abs(math.sin(i*.7)))
        bars += f'<rect x="{i*W/n+2}" y="{H-h}" width="{W/n-4}" height="{h}" fill="hsl({270+i*2},90%,60%)" opacity=".35"/>'
    for (x, y, r) in [(W*.42, H*.25, H*.08), (W*.86, H*.55, H*.07), (W*.32, H*.6, H*.06)]:
        bars += f'<circle cx="{x}" cy="{y}" r="{r}" fill="#d946ef" fill-opacity=".45"/><circle cx="{x}" cy="{y}" r="{r*1.6}" fill="none" stroke="#fde047" stroke-width="5"/>'
    bars += f'<text x="{W*.2}" y="{H*.3}" font-size="{H*.18}" fill="#f0abfc" opacity=".7" filter="url(#glow)">♪</text><text x="{W*.88}" y="{H*.28}" font-size="{H*.14}" fill="#a5b4fc" opacity=".7">♫</text>'
    return d, b.replace('</svg>', '') + bars

def scene_ski(W, H):
    d = lg('sky', [(0, '#38bdf8'), (1, '#e0f2fe')]) + lg('snow', [(0, '#f8fafc'), (1, '#dbeafe')])
    b = f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'
    pts = ' '.join(f'{W*i/8},{H*(.08 if i%2 else .28)}' for i in range(9))
    b += f'<polygon points="0,{H*.36} {pts} {W},{H*.36}" fill="#94a3b8"/>'
    for i in range(1, 9, 2):
        x = W*i/8
        b += f'<polygon points="{x-W*.035},{H*.14} {x},{H*.08} {x+W*.035},{H*.14}" fill="#fff"/>'
    b += f'<rect y="{H*.34}" width="{W}" height="{H*.66}" fill="url(#snow)"/>'
    for i in range(6):
        y = H*.4 + i*H*.1
        b += f'<path d="M{W*.1} {y} Q {W*.5} {y+H*.05} {W*.9} {y}" stroke="#94a3b8" stroke-opacity=".3" fill="none" stroke-width="3"/>'
    for (x, y, c) in [(W*.42, H*.55, '#ef4444'), (W*.62, H*.55, '#ef4444'), (W*.3, H*.8, '#2563eb'), (W*.5, H*.8, '#2563eb')]:
        b += f'<line x1="{x}" y1="{y}" x2="{x}" y2="{y-H*.12}" stroke="#334155" stroke-width="5"/><polygon points="{x},{y-H*.12} {x+H*.07},{y-H*.1} {x},{y-H*.07}" fill="{c}"/>'
    for (x, y, s) in [(W*.15, H*.6, H*.18), (W*.85, H*.7, H*.22), (W*.78, H*.45, H*.12)]:
        b += f'<polygon points="{x-s*.4},{y} {x},{y-s} {x+s*.4},{y}" fill="#166534"/><polygon points="{x-s*.2},{y-s*.6} {x},{y-s} {x+s*.2},{y-s*.6}" fill="#fff"/>'
    sx, sy, s = W*.55, H*.62, H*.3
    b += f'''<g transform="translate({sx} {sy}) rotate(-18)">
<path d="M{-s*.25} {s*.42} L{s*.45} {s*.5}" stroke="#1f2937" stroke-width="{s*.05}" stroke-linecap="round"/><path d="M{-s*.3} {s*.3} L{s*.4} {s*.38}" stroke="#1f2937" stroke-width="{s*.05}" stroke-linecap="round"/>
<rect x="{-s*.16}" y="{-s*.25}" width="{s*.32}" height="{s*.4}" rx="{s*.08}" fill="#dc2626"/>
<line x1="{-s*.05}" y1="{s*.15}" x2="{-s*.1}" y2="{s*.35}" stroke="#1e3a8a" stroke-width="{s*.09}"/><line x1="{s*.08}" y1="{s*.15}" x2="{s*.05}" y2="{s*.33}" stroke="#1e3a8a" stroke-width="{s*.09}"/>
<circle cx="0" cy="{-s*.37}" r="{s*.13}" fill="#fde68a"/><path d="M{-s*.13} {-s*.38} A {s*.13} {s*.13} 0 0 1 {s*.13} {-s*.38}Z" fill="#2563eb"/>
<line x1="{-s*.16}" y1="{-s*.1}" x2="{-s*.4}" y2="{s*.3}" stroke="#64748b" stroke-width="{s*.03}"/><line x1="{s*.16}" y1="{-s*.1}" x2="{s*.35}" y2="{s*.32}" stroke="#64748b" stroke-width="{s*.03}"/></g>'''
    for _ in range(int(W/8)):
        b += f'<circle cx="{rnd.random()*W:.0f}" cy="{rnd.random()*H:.0f}" r="{rnd.uniform(1,3):.1f}" fill="#fff" opacity=".9"/>'
    return d, b

def scene_simple(icon_fn, bg1, bg2, accent):
    def f(W, H):
        d = lg('bg', [(0, bg1), (1, bg2)], '1', '1')
        b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
        for i in range(8):
            b += f'<circle cx="{rnd.random()*W:.0f}" cy="{rnd.random()*H:.0f}" r="{rnd.uniform(H*.05,H*.2):.0f}" fill="{accent}" opacity=".08"/>'
        b += icon_fn(W, H, accent)
        return d, b
    return f

def ic_pingpong(W, H, a):
    cx, cy, r = W*.58, H*.5, H*.24
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#dc2626" filter="url(#glow)"/><rect x="{cx-r*.15}" y="{cy+r*.8}" width="{r*.3}" height="{r*.9}" rx="8" fill="#92400e" transform="rotate(30 {cx} {cy})"/><circle cx="{W*.78}" cy="{H*.28}" r="{H*.05}" fill="#fff"/><path d="M{W*.15} {H*.85} H{W*.95}" stroke="#fff" stroke-width="6"/>'
def ic_bowling(W, H, a):
    s = ''
    for i, (x, y) in enumerate([(.62, .3), (.68, .3), (.74, .3), (.65, .42), (.71, .42), (.68, .54)]):
        s += f'<ellipse cx="{W*x}" cy="{H*y}" rx="{H*.035}" ry="{H*.09}" fill="#f8fafc"/><rect x="{W*x-H*.035}" y="{H*y-H*.03}" width="{H*.07}" height="{H*.012}" fill="#dc2626"/>'
    return s + f'<circle cx="{W*.38}" cy="{H*.62}" r="{H*.16}" fill="{a}" filter="url(#glow)"/><circle cx="{W*.36}" cy="{H*.56}" r="{H*.02}" fill="#111"/><circle cx="{W*.4}" cy="{H*.55}" r="{H*.02}" fill="#111"/><circle cx="{W*.38}" cy="{H*.6}" r="{H*.02}" fill="#111"/>'
def ic_rope(W, H, a):
    return stick(W*.55, H*.52, H*.38, '#fff', ((-.7, .1), (.7, .1)), .2) + f'<ellipse cx="{W*.55}" cy="{H*.45}" rx="{H*.36}" ry="{H*.48}" fill="none" stroke="{a}" stroke-width="7" filter="url(#glow)"/>'
def ic_tennis(W, H, a):
    cx, cy = W*.55, H*.5
    return f'<ellipse cx="{cx}" cy="{cy-H*.1}" rx="{H*.18}" ry="{H*.24}" fill="none" stroke="#fff" stroke-width="10"/><line x1="{cx}" y1="{cy+H*.14}" x2="{cx}" y2="{cy+H*.45}" stroke="#fff" stroke-width="16" stroke-linecap="round"/><circle cx="{W*.8}" cy="{H*.3}" r="{H*.07}" fill="#d9f99d" filter="url(#glow)"/>'
def ic_kart(W, H, a):
    x, y = W*.55, H*.6
    return f'<rect x="{x-H*.3}" y="{y-H*.12}" width="{H*.6}" height="{H*.16}" rx="{H*.05}" fill="{a}"/><circle cx="{x-H*.2}" cy="{y+H*.06}" r="{H*.08}" fill="#111"/><circle cx="{x+H*.2}" cy="{y+H*.06}" r="{H*.08}" fill="#111"/><circle cx="{x}" cy="{y-H*.22}" r="{H*.09}" fill="#fde68a"/><path d="M{W*.1} {H*.85} H{W*.9}" stroke="#fff" stroke-dasharray="30 20" stroke-width="8"/>'
def ic_wall(W, H, a):
    s = ''
    for r in range(6):
        for c in range(10):
            s += f'<rect x="{W*.15+c*W*.07+(r%2)*W*.035}" y="{H*.15+r*H*.12}" width="{W*.065}" height="{H*.11}" fill="{a}" opacity=".85"/>'
    return s + stick(W*.5, H*.52, H*.36, '#0b0d12', ((-.9, -1.1), (.9, -1.1)), .5, glow=False)

def scene_bowling(W, H):
    d = lg('bg', [(0, '#090418'), (1, '#24104f')]) + lg('lane', [(0, '#8a5a2b'), (1, '#e0a96a')])
    b = f'<rect width="{W}" height="{H}" fill="url(#bg)"/>'
    for i, c in enumerate(['#22d3ee', '#a855f7', '#ec4899', '#f59e0b']):
        r = H * (0.9 - i * 0.17)
        b += f'<path d="M{W*.5-r*1.3} {H} A {r*1.3} {r} 0 0 1 {W*.5+r*1.3} {H}" fill="none" stroke="{c}" stroke-width="5" opacity=".8" filter="url(#glow)"/>'
    b += f'<polygon points="{W*.45},{H*.32} {W*.55},{H*.32} {W*.8},{H} {W*.2},{H}" fill="url(#lane)"/>'
    b += f'<polygon points="{W*.43},{H*.32} {W*.45},{H*.32} {W*.2},{H} {W*.15},{H}" fill="#1f1b2e"/><polygon points="{W*.55},{H*.32} {W*.57},{H*.32} {W*.85},{H} {W*.8},{H}" fill="#1f1b2e"/>'
    b += f'<line x1="{W*.43}" y1="{H*.32}" x2="{W*.14}" y2="{H}" stroke="#22d3ee" stroke-width="4" filter="url(#glow)"/><line x1="{W*.57}" y1="{H*.32}" x2="{W*.86}" y2="{H}" stroke="#e879f9" stroke-width="4" filter="url(#glow)"/>'
    for row in range(4):
        for k in range(row + 1):
            x = W*.5 + (k - row/2) * H*.045; y = H*.33 - row*H*.025; s = H*(.07 - row*.004)
            b += f'<ellipse cx="{x}" cy="{y}" rx="{s*.22}" ry="{s*.5}" fill="#fafafa"/><rect x="{x-s*.17}" y="{y-s*.32}" width="{s*.34}" height="{s*.06}" fill="#dc2626"/>'
    b += f'<circle cx="{W*.53}" cy="{H*.74}" r="{H*.13}" fill="#2563eb" filter="url(#glow)"/><circle cx="{W*.51}" cy="{H*.7}" r="{H*.015}" fill="#0b1230"/><circle cx="{W*.55}" cy="{H*.69}" r="{H*.015}" fill="#0b1230"/><circle cx="{W*.53}" cy="{H*.74}" r="{H*.015}" fill="#0b1230"/>'
    b += f'<ellipse cx="{W*.53}" cy="{H*.68}" rx="{H*.05}" ry="{H*.025}" fill="#fff" opacity=".35"/>'
    for _ in range(40):
        b += f'<circle cx="{rnd.random()*W:.0f}" cy="{rnd.random()*H*.3:.0f}" r="1.5" fill="#c4b5fd" opacity=".7"/>'
    return d, b

SCENES = {
    'hand-challenge': scene_star, 'motion-adventure': scene_jungle,
    'body-challenge': lambda W, H: scene_stage(W, H), 'fruit-slice': scene_fruit, 'bubble-pop': scene_bubbles,
    'boxing-fit': scene_boxing, 'goalkeeper': scene_goal, 'rhythm-dance': scene_dance, 'ski-slalom': scene_ski,
    'table-tennis': scene_simple(ic_pingpong, '#78350f', '#1c1917', '#F59E0B'),
    'bowling': scene_bowling,
    'jump-rope': scene_simple(ic_rope, '#7f1d1d', '#0b0d12', '#F87171'),
    'tennis-smash': scene_simple(ic_tennis, '#365314', '#0b0d12', '#84CC16'),
    'kart-racer': scene_simple(ic_kart, '#7c2d12', '#0b0d12', '#F97316'),
    'wall-breaker': scene_simple(ic_wall, '#831843', '#0b0d12', '#EC4899'),
}

def svg(W, H, scene):
    d, b = scene(W, H)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">{defs(d)}{b}<rect width="{W}" height="{H}" fill="url(#vig)"/></svg>'

def main():
    for gid, scene in SCENES.items():
        out = os.path.join(ROOT, 'games', gid, 'assets'); os.makedirs(out, exist_ok=True)
        open(os.path.join(out, 'thumb.svg'), 'w').write(svg(640, 360, scene))
        open(os.path.join(out, 'banner.svg'), 'w').write(svg(1600, 700, scene))
    # logo
    br = os.path.join(ROOT, 'assets', 'branding'); os.makedirs(br, exist_ok=True)
    mark = '''<g><path d="M8 10 L28 50 L48 10" fill="none" stroke="#17A49C" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="28" cy="10" r="6" fill="#FFFFFF"/><path d="M14 30 Q28 40 42 30" fill="none" stroke="#7CE6DF" stroke-width="3" stroke-linecap="round" opacity=".8"/></g>'''
    open(os.path.join(br, 'vortigate-motion-mark.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 60" width="56" height="60">{mark}</svg>')
    open(os.path.join(br, 'vortigate-motion-logo.svg'), 'w').write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 60" width="300" height="60">{mark}
<text x="62" y="31" font-family="Segoe UI, Tahoma, Arial, sans-serif" font-weight="800" font-size="25" letter-spacing="1" fill="#FFFFFF">VORTIGATE</text>
<text x="63" y="52" font-family="Segoe UI, Tahoma, Arial, sans-serif" font-weight="600" font-size="15" letter-spacing="8.2" fill="#17A49C">MOTION</text></svg>''')
    print('art generated')

if __name__ == '__main__':
    main()
