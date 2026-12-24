import subprocess, os, glob, re
bpy = '/usr/local/lib/python3.11/dist-packages/bpy'
bins = [f'{bpy}/__init__.so'] + [f for f in glob.glob(f'{bpy}/lib/*.so*') if os.path.isfile(f)]
def syms(files, want_defined):
    out = set()
    for f in files:
        r = subprocess.run(['nm', '-D', f], capture_output=True, text=True)
        for line in r.stdout.splitlines():
            parts = line.split()
            if len(parts) < 2: continue
            sym = parts[-1].split('@')[0]
            typ = parts[-2]
            if want_defined and typ in 'TtDdBbRrWwVvAaSsIiCcGg':
                out.add(sym)
            elif not want_defined and typ in ('U', 'w', 'v'):
                out.add(sym)
    return out
undef = syms(bins, False)
defined_bpy = syms(bins, True)
syslibs = set()
for f in [f'{bpy}/__init__.so'] + glob.glob(f'{bpy}/lib/libbf_*.so'):
    r = subprocess.run(['ldd', f], capture_output=True, text=True)
    for line in r.stdout.splitlines():
        m = re.search(r'=>\s+(\S+)', line)
        if m and os.path.exists(m.group(1)): syslibs.add(m.group(1))
defined_sys = syms(sorted(syslibs), True)
need = undef - defined_bpy - defined_sys
keep = sorted(s for s in need if re.match(r'^(X[A-Z]|X11|X|_X|_GL|xkb_|glX|gl[A-Z]|ICE|SM)', s) and re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', s))
print('total undefined:', len(undef), '| stub symbols:', len(keep))
os.makedirs('/tmp/xlibs', exist_ok=True)
with open('/tmp/xlibs/stub.c', 'w') as fh:
    for s in keep:
        fh.write(f'long {s}(void){{return 0;}}\n')
missing = ['libGL.so.1', 'libICE.so.6', 'libSM.so.6', 'libXfixes.so.3', 'libXi.so.6', 'libXrender.so.1', 'libXxf86vm.so.1', 'libxkbcommon.so.0']
for lib in missing:
    out = f'/tmp/xlibs/{lib}'
    r = subprocess.run(['gcc', '-shared', '-fPIC', '-o', out, '/tmp/xlibs/stub.c', f'-Wl,-soname,{lib}'], capture_output=True, text=True)
    print(lib, 'OK' if r.returncode == 0 else r.stderr[:200])
