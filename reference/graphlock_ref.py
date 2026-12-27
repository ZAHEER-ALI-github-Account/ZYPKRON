"""GraphLock v1 reference implementation. Source of truth for the TypeScript port."""
import base64, hashlib, hmac, itertools, unicodedata

NODES = "VKPHRO"
FORBIDDEN = [{"R", "O"}, {"K", "P"}]
# itertools.permutations order: lexicographic by index in NODES
PATHS = [p for p in itertools.permutations(NODES)
         if all({a, b} not in FORBIDDEN for a, b in zip(p, p[1:]))]
ROUNDS = 4
MAGIC = b"ZPK1"

def prf(key, label, n):
    out, i = b"", 0
    while len(out) < n:
        out += hmac.new(key, label.encode() + b"|" + i.to_bytes(4, "big"), hashlib.sha256).digest()
        i += 1
    return out[:n]

def shuffle(key, label, n):
    a, s = list(range(n)), prf(key, label, 4 * n)
    for i in range(n - 1, 0, -1):
        j = int.from_bytes(s[4 * i:4 * i + 4], "big") % (i + 1)
        a[i], a[j] = a[j], a[i]
    return a

def invert(p):
    out = [0] * len(p)
    for i, v in enumerate(p):
        out[v] = i
    return out

def rail_order(n, rails):
    rows, cyc = [[] for _ in range(rails)], 2 * rails - 2
    for i in range(n):
        m = i % cyc
        rows[min(m, cyc - m)].append(i)
    return sum(rows, [])

def spiral_order(n, width):
    """Fill row by row, read clockwise inward from top-left, skip empty cells."""
    height = -(-n // width)
    top, left, bottom, right, out = 0, 0, height - 1, width - 1, []
    while top <= bottom and left <= right:
        out += [(top, c) for c in range(left, right + 1)]
        out += [(r, right) for r in range(top + 1, bottom + 1)]
        if top < bottom:
            out += [(bottom, c) for c in range(right - 1, left - 1, -1)]
        if left < right:
            out += [(r, left) for r in range(bottom - 1, top, -1)]
        top, left, bottom, right = top + 1, left + 1, bottom - 1, right - 1
    return [i for i in (r * width + c for r, c in out) if i < n]

def node(name, d, key, label, dec):
    n, s = len(d), -1 if dec else 1
    if name == "V":
        ks = prf(key, label, 32)
        return [(b + s * ks[i % 32]) % 256 for i, b in enumerate(d)]
    if name == "K":
        t = shuffle(key, label, 256)
        if dec:
            t = invert(t)
        return [t[b] for b in d]
    if name == "P":
        g = shuffle(key, label, 256)
        pos, out = invert(g), []
        for i in range(0, n, 2):
            r1, c1 = divmod(pos[d[i]], 16)
            r2, c2 = divmod(pos[d[i + 1]], 16)
            if (r1, c1) == (r2, c2):
                r1 = r2 = (r1 + s) % 16
                c1 = c2 = (c1 + s) % 16
            elif r1 == r2:
                c1, c2 = (c1 + s) % 16, (c2 + s) % 16
            elif c1 == c2:
                r1, r2 = (r1 + s) % 16, (r2 + s) % 16
            else:
                c1, c2 = c2, c1
            out += [g[16 * r1 + c1], g[16 * r2 + c2]]
        return out
    if name == "H":
        a, b, c, e = prf(key, label, 4)
        a, b, c, e = a | 1, b | 1, c & 254, e | 1      # determinant is always odd
        if dec:
            v = pow((a * e - b * c) % 256, -1, 256)
            a, b, c, e = e * v % 256, -b * v % 256, -c * v % 256, a * v % 256
        out = []
        for i in range(0, n, 2):
            x, y = d[i], d[i + 1]
            out += [(a * x + b * y) % 256, (c * x + e * y) % 256]
        return out
    q = prf(key, label, 1)[0]
    order = rail_order(n, 2 + q % 6) if name == "R" else spiral_order(n, 3 + q % 6)
    if not dec:
        return [d[i] for i in order]
    out = [0] * n
    for a, i in enumerate(order):
        out[i] = d[a]
    return out

def vic(d, iv, dec):
    """Chain addition: forward pass with iv[0], then backward pass with iv[1]."""
    def add(x, v):
        out = []
        for b in x:
            v = (b + v) % 256
            out.append(v)
        return out
    def sub(x, v):
        out = []
        for b in x:
            out.append((b - v) % 256)
            v = b
        return out
    if not dec:
        return add(add(d, iv[0])[::-1], iv[1])[::-1]
    return sub(sub(d[::-1], iv[1])[::-1], iv[0])

def path(key, r):
    return PATHS[int.from_bytes(prf(key, f"path{r}", 8), "big") % len(PATHS)]

def derive(password, salt):
    pw = unicodedata.normalize("NFKC", password).encode()
    m = hashlib.pbkdf2_hmac("sha256", pw, salt, 600_000, 96)
    return m[:32], m[32:64], m[64:]                     # core, mac, aes

def core_encrypt(msg, key, trace=None):
    p = 16 - len(msg) % 16
    d = list(msg) + [p] * p
    for r in range(ROUNDS):
        d = vic(d, prf(key, f"vic{r}", 2), False)
        if trace is not None: trace.append((r, "VIC", bytes(d).hex()))
        for x in path(key, r):
            d = node(x, d, key, f"{r}{x}", False)
            if trace is not None: trace.append((r, x, bytes(d).hex()))
    d = bytes(a ^ b for a, b in zip(d, prf(key, "vernam", len(d))))
    if trace is not None: trace.append((ROUNDS, "VERNAM", d.hex()))
    return d

def core_decrypt(ct, key):
    d = [a ^ b for a, b in zip(ct, prf(key, "vernam", len(ct)))]
    for r in range(ROUNDS - 1, -1, -1):
        for x in reversed(path(key, r)):
            d = node(x, d, key, f"{r}{x}", True)
        d = vic(d, prf(key, f"vic{r}", 2), True)
    p = d[-1]
    if not 1 <= p <= 16 or d[-p:] != [p] * p:
        raise ValueError("bad padding")
    return bytes(d[:-p])

def seal(text, password, salt, iv=None):
    """iv=None: GraphLock only. 12-byte iv: AES-256-GCM layer on top."""
    core, mac, aes = derive(password, salt)
    body = core_encrypt(text.encode(), core)
    header = MAGIC + bytes([1 if iv else 0]) + salt + (iv or b"")
    if iv:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        body = AESGCM(aes).encrypt(iv, body, header)
    blob = header + body
    blob += hmac.new(mac, blob, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(blob).rstrip(b"=").decode()

def open_(token, password):
    blob = base64.urlsafe_b64decode(token + "=" * (-len(token) % 4))
    if len(blob) < 69 or blob[:4] != MAGIC or blob[4] not in (0, 1):
        raise ValueError("not a ZYPKRON message")
    core, mac, aes = derive(password, blob[5:21])
    if not hmac.compare_digest(hmac.new(mac, blob[:-32], hashlib.sha256).digest(), blob[-32:]):
        raise ValueError("wrong password or altered message")
    h = 33 if blob[4] else 21
    body = blob[h:-32]
    if blob[4]:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        body = AESGCM(aes).decrypt(blob[21:33], body, blob[:h])
    return core_decrypt(body, core).decode()
