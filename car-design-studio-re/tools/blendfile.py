"""Minimal Blender .blend reader (Blender 5.x containers, zstd frames).

Reads the compressed container, parses the embedded SDNA (self-describing
schema), then recovers ID datablocks by validating block headers against the
schema instead of walking the file linearly (Blender 5 headers differ from the
classic 4.x BHead this tool does not assume).
"""
import io, json, struct
import zstandard

ZSTD_MAGIC = b'\x28\xb5\x2f\xfd'

def decompress(data: bytes) -> bytes:
    if data[:4] != ZSTD_MAGIC:
        return data
    with zstandard.ZstdDecompressor().stream_reader(io.BytesIO(data)) as r:
        return r.read()

def parse_sdna(u: bytes, start: int):
    p = start + 4  # skip 'SDNA'
    base = start
    def align(newp, b=base):
        return b + ((newp - b + 3) // 4) * 4
    assert u[p:p+4] == b'NAME'
    p += 4
    n_names = struct.unpack_from('<I', u, p)[0]; p += 4
    names = []
    for _ in range(n_names):
        e = u.index(b'\x00', p); names.append(u[p:e].decode('utf8', 'replace')); p = e + 1
    p = align(p)
    assert u[p:p+4] == b'TYPE', u[p:p+4]
    p += 4
    n_types = struct.unpack_from('<I', u, p)[0]; p += 4
    types = []
    for _ in range(n_types):
        e = u.index(b'\x00', p); types.append(u[p:e].decode('utf8', 'replace')); p = e + 1
    p = align(p)
    assert u[p:p+4] == b'TLEN', u[p:p+4]
    p += 4
    tlens = struct.unpack_from('<%dH' % n_types, u, p); p += 2 * n_types
    p = align(p)
    assert u[p:p+4] == b'STRC', u[p:p+4]
    p += 4
    n_str = struct.unpack_from('<I', u, p)[0]; p += 4
    structs = []
    for _ in range(n_str):
        t, nf = struct.unpack_from('<HH', u, p); p += 4
        fields = []
        for _ in range(nf):
            ft, fn = struct.unpack_from('<HH', u, p); p += 4
            fields.append((types[ft], names[fn]))
        structs.append({'type': types[t], 'type_idx': t, 'fields': fields})
    return {'names': names, 'types': list(types), 'tlens': list(tlens),
            'structs': structs, 'end': p, 'start': start}

TYPE_SIZE_PTR = 8

def field_offsets(sdna, sname, _seen=None):
    """Flatten a struct into (name, offset, type) leaf fields (pointer arrays collapsed)."""
    idx = {s['type']: i for i, s in enumerate(sdna['structs'])}
    if sname not in idx:
        return None, None
    seen = set() if _seen is None else _seen
    if sname in seen:
        return None, None
    seen = seen | {sname}
    out = []
    off = 0
    st = sdna['structs'][idx[sname]]
    for ftype, fname in st['fields']:
        if ftype.startswith('*'):
            out.append((fname, off, ftype)); off += TYPE_SIZE_PTR
        elif ftype in idx:
            sub, sz = field_offsets(sdna, ftype, seen)
            if sub is None:
                return None, None
            for n, o, t in sub:
                out.append((fname + '.' + n, off + o, t))
            off += sz
        else:
            base = ftype.split('[')[0].strip()
            if base in idx:
                continue
            sz = {'char': 1, 'uchar': 1, 'short': 2, 'ushort': 2, 'int': 4, 'uint': 4,
                  'float': 4, 'double': 8, 'int64_t': 8, 'uint64_t': 8, 'long': 8,
                  'ulong': 8, 'int8_t': 1, 'uint8_t': 1, 'int16_t': 2, 'uint16_t': 2,
                  'int32_t': 4, 'uint32_t': 4}.get(base, 4)
            import re
            m = re.search(r'\[(\d+)\]', ftype)
            sz *= int(m.group(1)) if m else 1
            out.append((fname, off, ftype)); off += sz
    return out, off

ID_CODES = ['OB', 'ME', 'MA', 'IM', 'AC', 'SC', 'GR', 'NT', 'TX', 'CA', 'LA', 'WO',
            'AR', 'CU', 'TE', 'LI', 'WS', 'PA', 'KE', 'PC', 'CF', 'SN', 'VN', 'BR',
            'LS', 'MS', 'MB', 'HA', 'PT', 'IP', 'SP', 'GD', 'WM', 'PAL', 'MC', 'SO']
CODES = [c.encode().ljust(4, b'\x00') for c in ID_CODES] + [b'DATA', b'GLOB', b'REND', b'TEST']

HEADER_LEN = 32   # Blender 5.x block header: code, len, hash, sdna_nr, nr, pad

def id_name_offset(sdna):
    """Offset of ID.name inside an ID-derived datablock."""
    idx = {x['type']: k for k, x in enumerate(sdna['structs'])}
    if 'ID' not in idx:
        return None
    off = 0
    for ftype, fname in sdna['structs'][idx['ID']]['fields']:
        if fname.startswith('name'):
            return off
        if fname.startswith('*'):
            off += TYPE_SIZE_PTR
        elif ftype in idx:
            off += sdna['tlens'][sdna['structs'][idx[ftype]]['type_idx']]
        else:
            off += primitive_size(ftype[:] if not ftype.startswith('struct ') else ftype[7:])
    return None

PRIM = {'char': 1, 'uchar': 1, 'short': 2, 'ushort': 2, 'int': 4, 'uint': 4,
        'float': 4, 'double': 8, 'int64_t': 8, 'uint64_t': 8, 'long': 8, 'ulong': 8,
        'int8_t': 1, 'uint8_t': 1, 'int16_t': 2, 'uint16_t': 2, 'int32_t': 4, 'uint32_t': 4}

def primitive_size(ftype):
    import re
    base = ftype.split('[')[0].strip()
    sz = PRIM.get(base, 4)
    m = re.search(r'\[(\d+)\]', ftype)
    return sz * (int(m.group(1)) if m else 1)

CODE_STRUCT = {'OB': 'Object', 'ME': 'Mesh', 'MA': 'Material', 'IM': 'Image',
               'AC': 'Action', 'SC': 'Scene', 'GR': 'Collection', 'NT': 'NodeTree',
               'TX': 'Text', 'CA': 'Camera', 'LA': 'Light', 'WO': 'World',
               'AR': 'Armature', 'CU': 'Curve', 'TE': 'Texture', 'LI': 'Library'}

def looks_like_code(b):
    c = b.rstrip(b'\x00')
    return 2 <= len(c) <= 4 and all(32 <= x < 127 for x in c)

def read_blend(path_or_bytes, id_codes=None):
    """Recover ID datablocks from a Blender 5.x .blend.

    Blender 5 block header observed (32 bytes):
        0  char code[4]
        4  uint32  (block checksum / flags, not the byte length)
        8  uint64  block hash (replaces the classic raw pointer)
       16  uint32  payload length in bytes  (== sizeof(struct) for ID blocks)
       20  uint32  struct count
       24  uint64  sequence/index
       32  payload ...
    Each ID payload starts with struct ID, whose `name` field is at +40 here.
    """
    raw = path_or_bytes if isinstance(path_or_bytes, bytes) else open(path_or_bytes, 'rb').read()
    container = 'zstd' if raw[:4] == ZSTD_MAGIC else 'raw'
    u = decompress(raw)
    info = {'container': container, 'compressed_bytes': len(raw), 'uncompressed_bytes': len(u)}
    if u[:7] != b'BLENDER':
        info['error'] = 'no BLENDER magic'
        return info
    info['header'] = u[:17].decode('latin1')
    i = u.find(b'SDNA')
    if i <= 0:
        info['error'] = 'no SDNA'
        return info
    sdna = parse_sdna(u, i)
    sizes = {}
    for x in sdna['structs']:
        sizes.setdefault(x['type'], sdna['tlens'][x['type_idx']])
    info['sdna'] = {'names': len(sdna['names']), 'types': len(sdna['types']),
                    'structs': len(sdna['structs']), 'bytes': sdna['end'] - i}
    noff = id_name_offset(sdna)
    info['id_name_offset'] = noff
    known_sizes = set(sizes.values())
    blocks = []
    for code in (id_codes or list(CODE_STRUCT)):
        needle = code.encode().ljust(4, b'\x00')
        pos = 0
        while True:
            pos = u.find(needle, pos)
            if pos < 0:
                break
            ok = False
            if pos + HEADER_LEN + noff + 4 <= len(u):
                paylen = struct.unpack_from('<I', u, pos + 16)[0]
                count = struct.unpack_from('<I', u, pos + 20)[0]
                nm = u[pos + HEADER_LEN + noff:pos + HEADER_LEN + noff + 258].split(b'\x00')[0]
                nxt = pos + HEADER_LEN + paylen
                if (count == 0 and 0 < paylen < 4_000_000 and nm[:2] == code.encode()
                        and all(32 <= ch < 127 for ch in nm[2:]) and len(nm) > 2
                        and nxt + 4 <= len(u) and looks_like_code(u[nxt:nxt + 4])):
                    ok = True
            if ok:
                blocks.append({'code': code, 'struct': CODE_STRUCT.get(code, code),
                               'payload': paylen, 'offset': pos,
                               'id_name': nm[2:].decode('utf8', 'replace')})
                pos += HEADER_LEN + paylen
            else:
                pos += 1
    blocks.sort(key=lambda b: b['offset'])
    info['blocks'] = blocks
    counts = {}
    for b in blocks:
        counts[b['code']] = counts.get(b['code'], 0) + 1
    info['counts'] = counts
    return info

if __name__ == '__main__':
    import sys
    r = read_blend(sys.argv[1])
    for b in r.pop('blocks', []):
        print(b['code'], b['struct'], repr(b['id_name']), b['payload'])
    print(json.dumps(r, indent=1))
