#!/usr/bin/env python3
"""Reverse-engineering pass over the 'Car Design Studio' Drive collection.

Walks an extracted archive root (default /tmp/cds/x), analyses every file it
finds and emits machine-readable JSON into car-design-studio-re/data/.

Analysers:
  inventory   sha256 + size + type + role for every file (including nested archives)
  glb         glTF container, scene graph, materials, animations, geometry stats
  blend       Blender 5.x container + SDNA datablock inventory (tools/blendfile.py)
  studio      single-file HTML studio: payload extraction, DOM surface, feature flags
  js          viewer.js / layout.html structural digest
  py          Blender build-script AST digest (the procedural geometry DSL)
  pdf         blueprint sheet text + page geometry
  image       PNG/JPEG metadata
  svg         vector mark structure
  text        README / licenses / checksums
"""
import argparse, base64, gzip, hashlib, io, json, os, re, struct, subprocess, sys, zipfile
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import blendfile  # noqa: E402

try:
    from PIL import Image
except Exception:  # pragma: no cover
    Image = None
try:
    import pypdf
except Exception:  # pragma: no cover
    pypdf = None

Audio_ext = {'.mp4', '.mov', '.webm'}
Image_ext = {'.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.tif', '.tiff'}
Text_ext = {'.txt', '.md', '.json', '.cjs', '.mjs', '.js', '.css', '.c', '.h', '.py',
            '.html', '.svg', '.tsv', '.csv', '.glsl', '.frag', '.vert', '.sh'}

# ----------------------------------------------------------------------------- utils

def sha256(path, limit=None):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        while True:
            chunk = fh.read(1 << 20)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()

def read_text(path, enc='utf-8'):
    try:
        return Path(path).read_text(encoding=enc, errors='replace')
    except Exception:
        return ''

def ms(x):
    return round(x / 1e6, 3)

# ----------------------------------------------------------------------------- glTF

COMP = {5120: ('BYTE', 1), 5121: ('UBYTE', 1), 5122: ('SHORT', 2), 5123: ('USHORT', 2),
        5125: ('UINT', 4), 5126: ('FLOAT', 4)}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}

def glb_parse(raw: bytes, deep=True):
    out = {'bytes': len(raw)}
    magic, ver, length = struct.unpack_from('<4sII', raw, 0)
    out.update({'magic': magic.decode('latin1'), 'version': ver, 'declared_length': length})
    jlen, jtype = struct.unpack_from('<I4s', raw, 12)
    j = json.loads(raw[20:20 + jlen])
    bin_off = 20 + jlen
    bin_len = 0
    if bin_off + 8 <= len(raw):
        bin_len, btype = struct.unpack_from('<I4s', raw, bin_off)
        out['bin_chunk'] = {'type': btype.decode('latin1'), 'bytes': bin_len}
    out.update({
        'json_bytes': jlen, 'asset': j.get('asset', {}),
        'extensions_used': j.get('extensionsUsed', []),
        'extensions_required': j.get('extensionsRequired', []),
        'generator': j.get('asset', {}).get('generator'),
        'scenes': len(j.get('scenes', [])), 'nodes': len(j.get('nodes', [])),
        'meshes': len(j.get('meshes', [])), 'materials': len(j.get('materials', [])),
        'textures': len(j.get('textures', [])), 'images': len(j.get('images', [])),
        'animations': len(j.get('animations', [])), 'skins': len(j.get('skins', [])),
        'cameras': len(j.get('cameras', [])), 'accessors': len(j.get('accessors', [])),
        'bufferViews': len(j.get('bufferViews', [])),
        'extras_keys': sorted({k for n in j.get('nodes', []) for k in (n.get('extras') or {})})[:40],
    })
    # triangles / vertices
    tris = verts = 0
    prim_modes = Counter()
    for m in j.get('meshes', []):
        for p in m.get('primitives', []):
            prim_modes[p.get('mode', 4)] += 1
            acc = j['accessors'][p['indices']] if 'indices' in p else None
            if acc:
                tris += acc['count'] // 3
            elif 'attributes' in p and 'POSITION' in p['attributes']:
                tris += j['accessors'][p['attributes']['POSITION']]['count'] // 3
            for a in p.get('attributes', {}).values():
                verts += 0
    out['triangles'] = tris
    out['primitive_modes'] = {str(k): v for k, v in prim_modes.items()}
    # bounding box from POSITION accessor min/max
    lo = [1e9] * 3
    hi = [-1e9] * 3
    vtx = 0
    for m in j.get('meshes', []):
        for p in m.get('primitives', []):
            a = j['accessors'][p['attributes']['POSITION']]
            vtx += a['count']
            if 'min' in a and 'max' in a:
                for i in range(3):
                    lo[i] = min(lo[i], a['min'][i])
                    hi[i] = max(hi[i], a['max'][i])
    out['vertices'] = vtx
    if lo[0] < 1e9:
        out['bbox_min'] = [round(v, 4) for v in lo]
        out['bbox_max'] = [round(v, 4) for v in hi]
        out['bbox_size'] = [round(hi[i] - lo[i], 4) for i in range(3)]
    # materials
    mats = []
    for m in j.get('materials', []):
        pbr = m.get('pbrMetallicRoughness', {})
        mats.append({
            'name': m.get('name'),
            'baseColorFactor': [round(x, 4) for x in pbr.get('baseColorFactor', [1, 1, 1, 1])],
            'metallic': pbr.get('metallicFactor'), 'roughness': pbr.get('roughnessFactor'),
            'emissive': m.get('emissiveFactor'),
            'emissive_strength': (m.get('extensions', {}).get('KHR_materials_emissive_strength') or {}).get('emissiveStrength'),
            'clearcoat': (m.get('extensions', {}).get('KHR_materials_clearcoat') or {}).get('clearcoatFactor'),
            'alphaMode': m.get('alphaMode', 'OPAQUE'), 'doubleSided': m.get('doubleSided', False),
            'has_texture': 'baseColorTexture' in pbr, 'extras': m.get('extras'),
        })
    out['material_list'] = mats
    # node naming / hierarchy
    nodes = j.get('nodes', [])
    out['node_names'] = [n.get('name', '?') for n in nodes]
    roots = set(range(len(nodes)))
    for n in nodes:
        for c in n.get('children', []):
            roots.discard(c)
    out['root_nodes'] = [nodes[i].get('name', '?') for i in sorted(roots)]
    # mesh -> material usage
    mat_use = Counter()
    for n in nodes:
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']].get('primitives', []):
                if 'material' in p:
                    mat_use[j['materials'][p['material']].get('name', '?')] += 1
    out['material_usage'] = dict(mat_use.most_common())
    # animations
    anims = []
    for a in j.get('animations', []):
        tmax = 0
        targets = []
        for ch in a.get('channels', []):
            s = a['samplers'][ch['sampler']]
            acc = j['accessors'][s['input']]
            tmax = max(tmax, (acc.get('max') or [0])[0])
            node = nodes[ch['target'].get('node', 0)].get('name', '?') if ch['target'].get('node') is not None else '?'
            targets.append(f'{node}.{ch["target"].get("path")}')
        anims.append({'name': a.get('name'), 'channels': len(a.get('channels', [])),
                      'duration': round(tmax, 3), 'targets': targets})
    out['animation_list'] = anims
    if deep:
        # duplicate/most-used name stems (instancing evidence)
        stems = Counter(re.sub(r'\.\d{3}$', '', n) for n in out['node_names'])
        out['name_stems'] = dict(stems.most_common(25))
        out['distinct_stems'] = len(stems)
        # prefixes used by the studio runtime (first two chars)
        out['name_prefix_counts'] = dict(Counter(n[:2] for n in out['node_names']).most_common())
    return out

# ----------------------------------------------------------------------------- html studio

def analyse_studio(path):
    txt = read_text(path)
    out = {'path': str(path), 'bytes': len(txt)}
    scripts = re.findall(r'<script([^>]*)>', txt)
    out['script_tags'] = len(scripts)
    out['script_types'] = Counter(re.sub(r'\s+', ' ', s).strip() for s in scripts).most_common(8)
    # payload
    m = re.search(r'<script type="text/plain" id="data">([A-Za-z0-9+/=\s]+)</script>', txt)
    payload = None
    if m:
        b64 = re.sub(r'\s+', '', m.group(1))
        out['payload'] = {'base64_chars': len(b64), 'base64_bytes': ms(len(b64) * 3 / 4)}
        try:
            packed = base64.b64decode(b64)
            out['payload']['compressed_bytes'] = len(packed)
            out['payload']['compression_magic'] = packed[:2].hex()
            raw = gzip.decompress(packed) if packed[:2] == b'\x1f\x8b' else packed
            out['payload']['interleaved_bytes'] = len(raw)
            # de-interleave 4 lanes (pack.py: b''.join(raw[i::4] for i in range(4)))
            n = len(raw) // 4
            le = bytearray(len(raw))
            for lane in range(4):
                le[lane::4] = raw[lane * n:(lane + 1) * n]
            payload = bytes(le)
            out['payload']['glb_magic'] = payload[:4].decode('latin1')
            out['payload']['glb_sha256'] = hashlib.sha256(payload).hexdigest()
            if payload[:4] == b'glTF':
                g = glb_parse(payload, deep=False)
                out['payload']['glb'] = {k: g[k] for k in
                                         ('version', 'nodes', 'meshes', 'materials', 'animations',
                                          'triangles', 'vertices', 'json_bytes', 'generator',
                                          'bbox_size') if k in g}
        except Exception as exc:  # pragma: no cover
            out['payload']['error'] = repr(exc)
    # inline art
    out['embedded_images'] = len(re.findall(r'data:image/(png|jpeg);base64,', txt))
    out['embedded_image_bytes'] = sum(ms(len(b) * 3 / 4) for b in
                                      re.findall(r'data:image/(?:png|jpeg);base64,([A-Za-z0-9+/=]+)', txt))
    # DOM surface
    out['ids'] = sorted(set(re.findall(r'id="([A-Za-z0-9_\-]+)"', txt)))
    out['classes'] = sorted(set(re.findall(r'class="([A-Za-z0-9_\- ]+)"', txt)))
    out['presets'] = len(re.findall(r'class="preset', txt))
    out['swatches'] = len(re.findall(r'class="swatch', txt))
    out['levels'] = len(re.findall(r'class="level', txt))
    out['buttons'] = len(re.findall(r'<button', txt))
    out['keyboard_hints'] = sorted(set(re.findall(r'data-key="([^"]+)"', txt)))
    out['css_bytes'] = sum(len(c) for c in re.findall(r'<style[^>]*>(.*?)</style>', txt, re.S))
    out['inline_js_bytes'] = sum(len(c) for c in re.findall(r'<script(?![^>]*text/plain)[^>]*>(.*?)</script>', txt, re.S))
    # licenses blob appended by pack.py
    out['has_licenses_block'] = 'THIRD' in txt or 'licenses' in txt.lower()
    # three.js revision if visible in the bundle
    rev = re.findall(r'REVISION\s*=\s*"(\d+)"', txt)
    out['three_revision'] = sorted(set(rev))
    # feature flags detected in the minified bundle
    feats = {
        'livery_shader': 'livery' in txt,
        'paint_swatches': 'swatch' in txt,
        'ride_height': 'WingLift' in txt or 'ride' in txt,
        'clamshell': 'Clamshell' in txt,
        'airflow_paths': 'FLOW' in txt or 'TubeGeometry' in txt,
        'xray_mechanical': 'wireframe' in txt,
        'steering': 'steer' in txt,
        'wheel_spin': 'spin' in txt,
        'glb_export': 'exportRace' in txt or 'gltf-binary' in txt,
        'blueprint_modal': 'blueprint' in txt,
        'spec_sheet': 'sheet' in txt,
        'orbit_controls': 'OrbitControls' in txt or 'autoRotate' in txt,
        'decompression_stream': 'DecompressionStream' in txt,
        'pmrem_env': 'PMREMGenerator' in txt or 'pmrem' in txt.lower(),
        'contact_shadow': 'CanvasTexture' in txt,
        'reduced_motion': 'prefers-reduced-motion' in txt,
        'aria_live': 'aria-pressed' in txt,
    }
    out['features'] = {k: bool(v) for k, v in feats.items()}
    return out

def analyse_viewer(path):
    txt = read_text(path)
    out = {'path': os.path.basename(str(path)), 'bytes': len(txt), 'lines': txt.count('\n') + 1}
    out['imports'] = re.findall(r"from '([^']+)'", txt)
    out['functions'] = re.findall(r'\bfunction\s+([A-Za-z_$][\w$]*)', txt)
    out['arrow_defs'] = re.findall(r'\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*\(?[^=;]{0,40}=>', txt)
    out['dom_ids'] = sorted(set(re.findall(r"\$\('([A-Za-z0-9_\-]+)'\)", txt)))
    out['selectors'] = sorted(set(re.findall(r"all\('([^']+)'\)|querySelector(?:All)?\('([^']+)'\)", txt) and
                                  [a or b for a, b in re.findall(r"all\('([^']+)'\)|querySelector(?:All)?\('([^']+)'\)", txt)]))
    out['name_regexes'] = sorted(set(re.findall(r'/\^?\(?[^/\n]{0,120}?/', txt)))
    out['hex_colors'] = sorted(set(re.findall(r'0x[0-9a-fA-F]{6}', txt)))
    out['numeric_constants'] = sorted({float(x) for x in re.findall(r'(?<![\w.])(\d+\.\d{2,6})(?![\w])', txt)})
    out['keydown_keys'] = sorted(set(re.findall(r"e\.key(?:\.toLowerCase\(\))?===?'([^']+)'", txt) +
                                     re.findall(r"e\.key\.toLowerCase\(\)===?'([^']+)'", txt)))
    out['three_symbols'] = sorted(set(re.findall(r'\bT\.([A-Z][A-Za-z]+)', txt)))
    return out

# ----------------------------------------------------------------------------- python DSL

PY_KEY = ('mesh', 'grid', 'line', 'tube', 'surface', 'patch', 'ring', 'profile', 'arch', 'cap',
          'duct', 'grille', 'cut', 'case', 'child', 'empty', 'group', 'shift', 'side', 'top',
          'trace', 'wp', 'C(', 'X(')

def analyse_py(path):
    src = read_text(path)
    out = {'path': os.path.basename(str(path)), 'bytes': len(src), 'lines': src.count('\n') + 1}
    out['imports'] = re.findall(r'^\s*(?:from\s+([\w\.]+)\s+import|import\s+([\w\., ]+))', src, re.M)
    out['imports'] = sorted({a or b for a, b in out['imports']})
    out['defs'] = re.findall(r'^def\s+([\w]+)\s*\(([^)]*)\)', src, re.M)
    out['classes'] = re.findall(r'^class\s+(\w+)', src, re.M)
    out['calls'] = {k: len(re.findall(r'\b%s\s*\(' % re.escape(k.rstrip('(')), src)) for k in PY_KEY}
    out['collections'] = sorted(set(re.findall(r"group\('([^']+)'\)", src)))
    out['object_names'] = len(re.findall(r"(?:mesh|grid|line|tube|patch|surface)\('([^']+)'", src))
    out['material_refs'] = dict(Counter(re.findall(
        r'\b(paint|black|rub|carbon|glass|steel|gun|ice|red|lime|rotor|chrome|alu|visor|led|titanium)\b', src)).most_common(16))
    out['numbers'] = sorted({float(x) for x in re.findall(r'(?<![\w.])(\d+\.\d{3,6})(?![\w])', src)})
    out['blend_inputs'] = re.findall(r"open_mainfile\(filepath=os\.path\.abspath\('([^']+)'\)", src)
    out['writes'] = re.findall(r"open\(['\"]([^'\"]+)['\"]\s*,\s*['\"]w", src)
    out['subprocess'] = re.findall(r"(?:subprocess\.run|os\.system)\(([^\n]{0,120})", src)
    return out

# ----------------------------------------------------------------------------- media / docs

def analyse_image(path):
    out = {'path': os.path.basename(str(path))}
    try:
        with Image.open(path) as im:
            out.update({'format': im.format, 'size': list(im.size), 'mode': im.mode})
            dpi = im.info.get('dpi')
            if dpi:
                out['dpi'] = [round(float(d), 1) for d in dpi]
            out['megapixels'] = round(im.size[0] * im.size[1] / 1e6, 2)
            exif = getattr(im, 'getexif', lambda: {})()
            if exif:
                out['exif_tags'] = len(exif)
    except Exception as exc:
        out['error'] = repr(exc)
    return out

def analyse_svg(path):
    t = read_text(path)
    out = {'path': os.path.basename(str(path)), 'bytes': len(t)}
    vb = re.search(r'viewBox="([^"]+)"', t)
    out['viewBox'] = vb.group(1) if vb else None
    out['paths'] = len(re.findall(r'<path', t))
    out['circles'] = len(re.findall(r'<circle', t))
    out['ellipses'] = len(re.findall(r'<ellipse', t))
    out['groups'] = len(re.findall(r'<g\b', t))
    out['texts'] = re.findall(r'<text[^>]*>([^<]{1,60})</text>', t)[:12]
    out['fill_colors'] = sorted(set(re.findall(r'fill="(#[0-9a-fA-F]{3,8})"', t)))
    out['filters'] = sorted(set(re.findall(r'<filter[^>]*id="([^"]+)"', t)))
    out['title'] = (re.search(r'<title>([^<]*)</title>', t) or [None, None])[1]
    return out

def analyse_pdf(path):
    out = {'path': os.path.basename(str(path)), 'bytes': os.path.getsize(path)}
    if not pypdf:
        return out
    try:
        r = pypdf.PdfReader(str(path))
        out['pages'] = len(r.pages)
        out['producer'] = str(r.metadata.get('/Producer')) if r.metadata else None
        out['creator'] = str(r.metadata.get('/Creator')) if r.metadata else None
        box = r.pages[0].mediabox
        out['page_size_pt'] = [round(float(box.width), 1), round(float(box.height), 1)]
        out['page_size_mm'] = [round(float(box.width) * 25.4 / 72, 1), round(float(box.height) * 25.4 / 72, 1)]
        texts = []
        for p in r.pages:
            try:
                texts.append(p.extract_text() or '')
            except Exception:
                texts.append('')
        full = '\n'.join(texts)
        out['text_chars'] = len(full)
        out['text'] = full[:6000]
        out['dimensions_mm'] = sorted(set(re.findall(r'(\d{3,4})\s*mm', full)))[:20]
    except Exception as exc:
        out['error'] = repr(exc)
    return out

# ----------------------------------------------------------------------------- driver

ROLE_RULES = [
    ('studio-html', r'Studio\.html$|^[a-z\-]+\.html$'),
    ('glb-model', r'\.glb$'),
    ('blend-source', r'\.blend$'),
    ('source-zip', r'-Source\.zip$|Original\.zip$'),
    ('blueprint-pdf', r'Blueprints?\.pdf$|Guide\.pdf$'),
    ('blueprint-sheet', r'^0[12]\.png$|Elevation\.png$'),
    ('render', r'\.(jpg|jpeg)$'),
    ('vector-mark', r'\.svg$'),
    ('build-script', r'^(model|export|probes|sections|drawings|pack|clear|inspectmodel)\.py$|\.py$'),
    ('validator', r'^(validate|check|verify)\.(cjs|mjs)$'),
    ('readme', r'README\.txt$'),
    ('checksums', r'SHA256SUMS\.txt$'),
    ('licenses', r'licenses?\.txt$'),
    ('package', r'package(-lock)?\.json$'),
    ('viewer-src', r'^viewer\.js$|^layout\.html$|^paths\.json$'),
    ('shader-source', r'\.c$'),
    ('flight-paths', r'paths\.json$'),
]

def role_of(rel, name):
    for role, pat in ROLE_RULES:
        if re.search(pat, name):
            return role
    ext = Path(name).suffix.lower()
    if ext in Audio_ext:
        return 'video'
    if ext in Image_ext:
        return 'image'
    return 'other'

def extracted(path):
    return any('__src_' in part for part in Path(path).parts)

def walk_files(root):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames.sort()
        for fn in sorted(filenames):
            yield Path(dirpath) / fn

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('root', nargs='?', default='/tmp/cds/x')
    ap.add_argument('--out', default=str(HERE.parent / 'data'))
    ap.add_argument('--skip-hash', action='store_true')
    args = ap.parse_args()
    root = Path(args.root)
    outdir = Path(args.out)
    outdir.mkdir(parents=True, exist_ok=True)

    archives = sorted([p for p in root.iterdir() if p.is_dir()])
    inventory, glbs, blends, studios, viewers, pys, pdfs, images, svgs, texts = [], {}, {}, {}, {}, {}, {}, {}, {}, {}
    checksum_report = {}
    glb_hashes = {}

    for arch in archives:
        for path in walk_files(arch):
            if extracted(path):
                continue  # nested source zip contents handled below
            rel = path.relative_to(root)
            size = path.stat().st_size
            rec = {'archive': arch.name, 'path': str(rel), 'name': path.name, 'bytes': size,
                   'ext': path.suffix.lower(), 'role': role_of(rel, path.name)}
            if not args.skip_hash and size < 64 * 1024 * 1024:
                rec['sha256'] = sha256(path)
            inventory.append(rec)

        # nested source zips
        for zp in arch.rglob('*-Source.zip'):
            try:
                with zipfile.ZipFile(zp) as z:
                    for zi in z.infolist():
                        if zi.is_dir():
                            continue
                        inventory.append({'archive': arch.name, 'path': f'{zp.relative_to(root)}!{zi.filename}',
                                          'name': os.path.basename(zi.filename), 'bytes': zi.file_size,
                                          'ext': Path(zi.filename).suffix.lower(),
                                          'role': 'source-zip-member', 'sha256': None,
                                          'member_crc': format(zi.CRC, '08x')})
            except Exception as exc:
                inventory.append({'archive': arch.name, 'path': str(zp.relative_to(root)),
                                  'role': 'source-zip', 'error': repr(exc), 'bytes': zp.stat().st_size})

        # checksum verification
        sums = next(iter(arch.glob('SHA256SUMS.txt')), None)
        if sums:
            ok = bad = missing = 0
            for line in read_text(sums).splitlines():
                parts = line.split()
                if len(parts) != 2:
                    continue
                want, relp = parts
                fp = arch / relp
                if not fp.exists():
                    missing += 1
                elif sha256(fp) == want:
                    ok += 1
                else:
                    bad += 1
            checksum_report[arch.name] = {'ok': ok, 'mismatch': bad, 'missing': missing,
                                          'entries': ok + bad + missing}

        for path in walk_files(arch):
            if extracted(path):
                continue
            name = path.name
            low = name.lower()
            try:
                if low.endswith('.glb'):
                    raw = path.read_bytes()
                    g = glb_parse(raw)
                    g['sha256'] = hashlib.sha256(raw).hexdigest()
                    glb_hashes.setdefault(g['sha256'], []).append(str(path.relative_to(root)))
                    glbs[str(path.relative_to(root))] = g
                elif low.endswith('.blend'):
                    b = blendfile.read_blend(path)
                    b.pop('blocks', None) if not b.get('blocks') else None
                    blocks = b.get('blocks', [])
                    b['datablocks'] = {'objects': [x['id_name'] for x in blocks if x['code'] == 'OB'],
                                       'meshes': [x['id_name'] for x in blocks if x['code'] == 'ME'],
                                       'materials': [x['id_name'] for x in blocks if x['code'] == 'MA'],
                                       'collections': [x['id_name'] for x in blocks if x['code'] == 'GR'],
                                       'actions': [x['id_name'] for x in blocks if x['code'] == 'AC'],
                                       'images': [x['id_name'] for x in blocks if x['code'] == 'IM'],
                                       'texts': [x['id_name'] for x in blocks if x['code'] == 'TX'],
                                       'curves': [x['id_name'] for x in blocks if x['code'] == 'CU'],
                                       'worlds': [x['id_name'] for x in blocks if x['code'] == 'WO'],
                                       'cameras': [x['id_name'] for x in blocks if x['code'] == 'CA'],
                                       'lights': [x['id_name'] for x in blocks if x['code'] == 'LA']}
                    b.pop('blocks', None)
                    blends[str(path.relative_to(root))] = b
                elif low.endswith('.html') and 'studio' in low or low in ('regalia_grand_tour.html', 'nine-districts.html'):
                    studios[str(path.relative_to(root))] = analyse_studio(path)
                elif low == 'viewer.js':
                    viewers[str(path.relative_to(root))] = analyse_viewer(path)
                elif low.endswith('.py'):
                    pys[str(path.relative_to(root))] = analyse_py(path)
                elif low.endswith('.pdf'):
                    pdfs[str(path.relative_to(root))] = analyse_pdf(path)
                elif path.suffix.lower() in Image_ext:
                    images[str(path.relative_to(root))] = analyse_image(path)
                elif low.endswith('.svg'):
                    svgs[str(path.relative_to(root))] = analyse_svg(path)
                elif path.suffix.lower() in Text_ext and path.stat().st_size < 2_000_000:
                    t = read_text(path)
                    texts[str(path.relative_to(root))] = {
                        'bytes': len(t), 'lines': t.count('\n') + 1,
                        'head': t[:900], 'headings': re.findall(r'^\s*#+\s*(.+)$', t, re.M)[:20]}
            except Exception as exc:
                inventory.append({'archive': arch.name, 'path': str(path.relative_to(root)),
                                  'name': name, 'error': repr(exc), 'role': 'error'})

    # cross-archive lineage for the shared runtime files
    lineage = {}
    for kind, data in (('viewer.js', viewers), ('layout.html', texts)):
        pass
    def similar(a, b):
        return round(SequenceMatcher(None, a, b, autojunk=False).quick_ratio(), 4)

    write = lambda name, obj: (outdir / name).write_text(json.dumps(obj, indent=1, default=str))
    write('inventory.json', inventory)
    write('glb.json', glbs)
    write('blend.json', blends)
    write('studio.json', studios)
    write('viewer.json', viewers)
    write('python.json', pys)
    write('pdf.json', pdfs)
    write('images.json', images)
    write('svg.json', svgs)
    write('texts.json', texts)
    write('checksums.json', checksum_report)
    write('glb_hashes.json', glb_hashes)
    print(json.dumps({'archives': len(archives), 'files': len(inventory), 'glb': len(glbs),
                      'blend': len(blends), 'studio': len(studios), 'viewer': len(viewers),
                      'py': len(pys), 'pdf': len(pdfs), 'images': len(images), 'svg': len(svgs),
                      'texts': len(texts), 'checksums': checksum_report}, indent=1))

if __name__ == '__main__':
    main()
