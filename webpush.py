"""
Minimal Web Push sender (RFC 8030 + RFC 8291 aes128gcm encryption + RFC 8292 VAPID).
Only depends on the `cryptography` package. Used by server.py to send phone/desktop push
notifications to browsers that subscribed via the service worker.
"""
import base64, hashlib, hmac, json, os, struct, time, urllib.parse, urllib.request

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives import hashes


def b64u(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def unb64u(s):
    s = s.strip()
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _hkdf(salt, ikm, info, length):
    prk = hmac.new(salt, ikm, hashlib.sha256).digest()
    return hmac.new(prk, info + b"\x01", hashlib.sha256).digest()[:length]


def _pub_bytes(pub):
    return pub.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)


def new_vapid_keys():
    """Returns (private_pem_text, public_key_b64url) for VAPID."""
    k = ec.generate_private_key(ec.SECP256R1())
    pem = k.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()).decode()
    return pem, b64u(_pub_bytes(k.public_key()))


def encrypt(payload, p256dh, auth, _as_key=None, _salt=None):
    """aes128gcm content encoding for one push message."""
    ua_pub_raw = unb64u(p256dh)
    auth_secret = unb64u(auth)
    ua_pub = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), ua_pub_raw)
    as_key = _as_key or ec.generate_private_key(ec.SECP256R1())
    as_pub_raw = _pub_bytes(as_key.public_key())
    shared = as_key.exchange(ec.ECDH(), ua_pub)
    ikm = _hkdf(auth_secret, shared, b"WebPush: info\x00" + ua_pub_raw + as_pub_raw, 32)
    salt = _salt or os.urandom(16)
    cek = _hkdf(salt, ikm, b"Content-Encoding: aes128gcm\x00", 16)
    nonce = _hkdf(salt, ikm, b"Content-Encoding: nonce\x00", 12)
    body = AESGCM(cek).encrypt(nonce, payload + b"\x02", None)
    return salt + struct.pack("!IB", 4096, len(as_pub_raw)) + as_pub_raw + body


def vapid_header(endpoint, private_pem, public_b64, subject):
    key = serialization.load_pem_private_key(private_pem.encode(), password=None)
    u = urllib.parse.urlparse(endpoint)
    head = b64u(json.dumps({"typ": "JWT", "alg": "ES256"}, separators=(",", ":")).encode())
    claims = b64u(json.dumps({"aud": f"{u.scheme}://{u.netloc}", "exp": int(time.time()) + 12 * 3600, "sub": subject},
                             separators=(",", ":")).encode())
    signing_input = f"{head}.{claims}".encode()
    r, s = decode_dss_signature(key.sign(signing_input, ec.ECDSA(hashes.SHA256())))
    sig = b64u(r.to_bytes(32, "big") + s.to_bytes(32, "big"))
    return f"vapid t={head}.{claims}.{sig}, k={public_b64}"


class PushGone(Exception):
    """The browser unsubscribed or the subscription expired: delete it."""


def send(sub, data, private_pem, public_b64, subject, ttl=86400, urgency="normal"):
    """sub = {"endpoint": ..., "keys": {"p256dh": ..., "auth": ...}}; data = dict (sent as JSON)."""
    endpoint = sub["endpoint"]
    if urllib.parse.urlparse(endpoint).scheme != "https":
        raise PushGone("endpoint must be https")
    body = encrypt(json.dumps(data).encode()[:3000], sub["keys"]["p256dh"], sub["keys"]["auth"])
    req = urllib.request.Request(endpoint, data=body, method="POST", headers={
        "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": str(ttl), "Urgency": urgency,
        "Authorization": vapid_header(endpoint, private_pem, public_b64, subject)})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status
    except urllib.error.HTTPError as e:
        if e.code in (404, 410):
            raise PushGone(str(e.code))
        raise


def _selftest():
    """Decrypt our own message the way a browser would, to prove the encryption is right."""
    ua = ec.generate_private_key(ec.SECP256R1())
    auth = os.urandom(16)
    msg = b'{"title":"hello"}'
    blob = encrypt(msg, b64u(_pub_bytes(ua.public_key())), b64u(auth))
    salt, rs, idlen = blob[:16], struct.unpack("!I", blob[16:20])[0], blob[20]
    as_pub_raw = blob[21:21 + idlen]
    ct = blob[21 + idlen:]
    as_pub = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), as_pub_raw)
    shared = ua.exchange(ec.ECDH(), as_pub)
    ikm = _hkdf(auth, shared, b"WebPush: info\x00" + _pub_bytes(ua.public_key()) + as_pub_raw, 32)
    cek = _hkdf(salt, ikm, b"Content-Encoding: aes128gcm\x00", 16)
    nonce = _hkdf(salt, ikm, b"Content-Encoding: nonce\x00", 12)
    pt = AESGCM(cek).decrypt(nonce, ct, None)
    assert rs == 4096 and pt == msg + b"\x02", pt
    pem, pub = new_vapid_keys()
    h = vapid_header("https://fcm.googleapis.com/fcm/send/abc", pem, pub, "https://example.com")
    # verify the JWT signature with the public key
    tok = h.split("t=")[1].split(",")[0]
    a, b, c = tok.split(".")
    from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature
    raw = unb64u(c)
    pubk = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), unb64u(pub))
    pubk.verify(encode_dss_signature(int.from_bytes(raw[:32], "big"), int.from_bytes(raw[32:], "big")), f"{a}.{b}".encode(),
                ec.ECDSA(hashes.SHA256()))
    return "ok"


if __name__ == "__main__":
    print(_selftest())
