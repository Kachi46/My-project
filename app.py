"""
VeriEstate - Verified Real Estate Web Platform
Single-file full-stack implementation (Python stdlib + SQLite, no external deps)

Implements PRD v2.0 core features:
- Role-based auth (seeker, owner, admin) with session cookies
- Property listing (owner upload, photo via base64/URL, status lifecycle)
- Admin approval queue (approve/reject with notes)
- Seeker discovery (map view, filters)
- Inspection requests (mediated)
- Email notification stubs (logged, Resend-ready)
- Stats/reporting for admin

Run: python3 app.py
Visit: http://localhost:8000
"""

import sqlite3
import json
import hashlib
import hmac
import secrets
import time
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse
from http.cookies import SimpleCookie

DB_PATH = os.path.join(os.path.dirname(__file__), "veriestate.db")
SECRET = "veriestate-dev-secret-change-in-production"
SESSIONS = {}  # token -> {user_id, role, email, exp}

# ---------------------------------------------------------------------------
# Database
# ---------------------------------------------------------------------------

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_db()
    c = conn.cursor()
    c.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        full_name TEXT,
        role TEXT CHECK(role IN ('seeker','owner','admin')) NOT NULL DEFAULT 'seeker',
        is_active INTEGER DEFAULT 1,
        is_staff INTEGER DEFAULT 0,
        date_joined TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS properties (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        owner_id INTEGER NOT NULL REFERENCES users(id),
        title TEXT NOT NULL,
        description TEXT,
        price REAL NOT NULL,
        address TEXT,
        latitude REAL,
        longitude REAL,
        property_type TEXT DEFAULT 'apartment',
        status TEXT CHECK(status IN ('pending','approved','rejected','sold')) DEFAULT 'pending',
        photos TEXT DEFAULT '[]',
        proof_url TEXT,
        admin_note TEXT,
        created_at TEXT DEFAULT (datetime('now')),
        updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inspection_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        property_id INTEGER NOT NULL REFERENCES properties(id),
        seeker_id INTEGER NOT NULL REFERENCES users(id),
        owner_id INTEGER NOT NULL REFERENCES users(id),
        status TEXT CHECK(status IN ('new','assigned','completed','cancelled')) DEFAULT 'new',
        notes TEXT,
        created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recipient TEXT,
        subject TEXT,
        body TEXT,
        sent_at TEXT DEFAULT (datetime('now'))
    );
    """)
    conn.commit()

    # Seed an admin + demo data if empty
    c.execute("SELECT COUNT(*) AS n FROM users")
    if c.fetchone()["n"] == 0:
        seed(conn)
    conn.close()


def seed(conn):
    c = conn.cursor()
    users = [
        ("admin@veriestate.com", "admin123", "Admin User", "admin", 1),
        ("owner@veriestate.com", "owner123", "Chinwe Okafor", "owner", 0),
        ("seeker@veriestate.com", "seeker123", "Tunde Bakare", "seeker", 0),
    ]
    for email, pw, name, role, staff in users:
        c.execute(
            "INSERT INTO users (email, password_hash, full_name, role, is_staff) VALUES (?,?,?,?,?)",
            (email, hash_password(pw), name, role, staff)
        )
    conn.commit()

    owner_id = c.execute("SELECT id FROM users WHERE email='owner@veriestate.com'").fetchone()["id"]

    props = [
        ("3-Bedroom Flat in Lekki Phase 1", "Spacious modern flat with 24/7 power, close to the beach.",
         45000000, "Lekki Phase 1, Lagos", 6.4474, 3.4734, "apartment", "approved",
         '["https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800"]'),
        ("Self-Contained Studio, Yaba", "Cozy studio apartment near Yabatech, ideal for students.",
         3500000, "Yaba, Lagos", 6.5095, 3.3711, "studio", "approved",
         '["https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800"]'),
        ("4-Bedroom Duplex, Ikoyi", "Luxury duplex with BQ, swimming pool and gated estate.",
         180000000, "Ikoyi, Lagos", 6.4541, 3.4316, "duplex", "pending",
         '["https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800"]'),
        ("2-Bedroom Bungalow, Ajah", "Newly built bungalow in a serene estate.",
         28000000, "Ajah, Lagos", 6.4698, 3.5852, "bungalow", "approved",
         '["https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800"]'),
    ]
    for title, desc, price, addr, lat, lng, ptype, status, photos in props:
        c.execute("""INSERT INTO properties
            (owner_id, title, description, price, address, latitude, longitude, property_type, status, photos)
            VALUES (?,?,?,?,?,?,?,?,?,?)""",
            (owner_id, title, desc, price, addr, lat, lng, ptype, status, photos))
    conn.commit()


# ---------------------------------------------------------------------------
# Auth helpers
# ---------------------------------------------------------------------------

def hash_password(pw):
    salt = "veriestate_salt"
    return hmac.new(SECRET.encode(), (salt + pw).encode(), hashlib.sha256).hexdigest()


def create_session(user_row):
    token = secrets.token_hex(32)
    SESSIONS[token] = {
        "user_id": user_row["id"],
        "email": user_row["email"],
        "role": user_row["role"],
        "full_name": user_row["full_name"],
        "exp": time.time() + 60 * 60 * 24 * 7
    }
    return token


def get_session(token):
    s = SESSIONS.get(token)
    if not s:
        return None
    if s["exp"] < time.time():
        del SESSIONS[token]
        return None
    return s


def send_notification(recipient, subject, body):
    """Stub for Resend SDK - logs to DB and console."""
    conn = get_db()
    conn.execute("INSERT INTO notifications_log (recipient, subject, body) VALUES (?,?,?)",
                  (recipient, subject, body))
    conn.commit()
    conn.close()
    print(f"[EMAIL] To: {recipient} | Subject: {subject}")


# ---------------------------------------------------------------------------
# HTTP Handler
# ---------------------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass  # quiet

    # ---------- helpers ----------
    def _get_session(self):
        cookie = SimpleCookie(self.headers.get("Cookie", ""))
        token = cookie["session"].value if "session" in cookie else None
        return get_session(token) if token else None

    def _send_json(self, data, status=200, set_cookie=None):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        if set_cookie:
            self.send_header("Set-Cookie", set_cookie)
        self.end_headers()
        self.wfile.write(body)

    def _send_html(self, html, status=200):
        body = html.encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        raw = self.rfile.read(length) if length else b"{}"
        try:
            return json.loads(raw)
        except Exception:
            return {}

    # ---------- routing ----------
    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/"):
            return self.handle_api_get(path, parsed)

        if path in ("/styles.css", "/app.js"):
            return self._send_static(path)

        # serve the SPA shell for all other GET routes (client-side router handles them)
        return self._send_html(INDEX_HTML)

    def _send_static(self, path):
        filename = os.path.basename(path)
        filepath = os.path.join(os.path.dirname(__file__), filename)
        if not os.path.isfile(filepath):
            return self._send_html("Not found", 404)

        content_types = {
            ".css": "text/css",
            ".js": "application/javascript",
        }
        ext = os.path.splitext(filename)[1]
        content_type = content_types.get(ext, "application/octet-stream")

        with open(filepath, "rb") as f:
            body = f.read()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        parsed = urlparse(self.path)
        return self.handle_api_post(parsed.path)

    def do_PATCH(self):
        parsed = urlparse(self.path)
        return self.handle_api_patch(parsed.path)

    # ---------- API: GET ----------
    def handle_api_get(self, path, parsed):
        qs = parse_qs(parsed.query)
        conn = get_db()
        sess = self._get_session()

        try:
            # current user
            if path == "/api/auth/me":
                if not sess:
                    return self._send_json({"detail": "Not authenticated"}, 401)
                return self._send_json({"id": sess["user_id"], "email": sess["email"],
                                         "role": sess["role"], "full_name": sess["full_name"]})

            # approved properties (seeker browse / map)
            if path == "/api/properties/approved":
                ptype = qs.get("type", [None])[0]
                min_price = qs.get("min_price", [None])[0]
                max_price = qs.get("max_price", [None])[0]
                location = qs.get("location", [None])[0]

                sql = "SELECT p.*, u.full_name as owner_name FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.status='approved'"
                params = []
                if ptype:
                    sql += " AND p.property_type=?"
                    params.append(ptype)
                if min_price:
                    sql += " AND p.price >= ?"
                    params.append(float(min_price))
                if max_price:
                    sql += " AND p.price <= ?"
                    params.append(float(max_price))
                if location:
                    sql += " AND p.address LIKE ?"
                    params.append(f"%{location}%")
                sql += " ORDER BY p.created_at DESC"

                rows = conn.execute(sql, params).fetchall()
                return self._send_json({"results": [dict_property(r) for r in rows]})

            # single property detail
            if path.startswith("/api/properties/") and path.count("/") == 3 and not path.endswith("/approved"):
                pid = path.split("/")[3]
                row = conn.execute("""SELECT p.*, u.full_name as owner_name, u.email as owner_email
                    FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.id=?""", (pid,)).fetchone()
                if not row:
                    return self._send_json({"detail": "Not found"}, 404)
                return self._send_json(dict_property(row))

            # owner's own properties
            if path == "/api/properties":
                if not sess:
                    return self._send_json({"detail": "Not authenticated"}, 401)
                if sess["role"] == "admin":
                    rows = conn.execute("""SELECT p.*, u.full_name as owner_name FROM properties p
                        JOIN users u ON u.id=p.owner_id ORDER BY p.created_at DESC""").fetchall()
                else:
                    rows = conn.execute("""SELECT p.*, u.full_name as owner_name FROM properties p
                        JOIN users u ON u.id=p.owner_id WHERE p.owner_id=? ORDER BY p.created_at DESC""",
                        (sess["user_id"],)).fetchall()
                return self._send_json({"results": [dict_property(r) for r in rows]})

            # admin: approval queue (pending properties)
            if path == "/api/admin/approvals":
                if not sess or sess["role"] != "admin":
                    return self._send_json({"detail": "Forbidden"}, 403)
                rows = conn.execute("""SELECT p.*, u.full_name as owner_name, u.email as owner_email
                    FROM properties p JOIN users u ON u.id=p.owner_id
                    WHERE p.status='pending' ORDER BY p.created_at ASC""").fetchall()
                return self._send_json({"results": [dict_property(r) for r in rows]})

            # admin: all users
            if path == "/api/admin/users":
                if not sess or sess["role"] != "admin":
                    return self._send_json({"detail": "Forbidden"}, 403)
                rows = conn.execute("SELECT id, email, full_name, role, is_active, date_joined FROM users ORDER BY id").fetchall()
                return self._send_json({"results": [dict(r) for r in rows]})

            # admin: stats
            if path == "/api/admin/stats":
                if not sess or sess["role"] != "admin":
                    return self._send_json({"detail": "Forbidden"}, 403)
                total = conn.execute("SELECT COUNT(*) n FROM properties").fetchone()["n"]
                pending = conn.execute("SELECT COUNT(*) n FROM properties WHERE status='pending'").fetchone()["n"]
                approved = conn.execute("SELECT COUNT(*) n FROM properties WHERE status='approved'").fetchone()["n"]
                rejected = conn.execute("SELECT COUNT(*) n FROM properties WHERE status='rejected'").fetchone()["n"]
                sold = conn.execute("SELECT COUNT(*) n FROM properties WHERE status='sold'").fetchone()["n"]
                requests_total = conn.execute("SELECT COUNT(*) n FROM inspection_requests").fetchone()["n"]
                users_total = conn.execute("SELECT COUNT(*) n FROM users").fetchone()["n"]
                by_status = [
                    {"name": "Pending", "value": pending},
                    {"name": "Approved", "value": approved},
                    {"name": "Rejected", "value": rejected},
                    {"name": "Sold", "value": sold},
                ]
                return self._send_json({
                    "total_listings": total, "pending": pending, "approved": approved,
                    "rejected": rejected, "sold": sold, "requests_total": requests_total,
                    "users_total": users_total, "by_status": by_status
                })

            # inspection requests
            if path == "/api/requests":
                if not sess:
                    return self._send_json({"detail": "Not authenticated"}, 401)
                if sess["role"] == "admin":
                    rows = conn.execute("""SELECT r.*, p.title as property_title, s.full_name as seeker_name,
                        o.full_name as owner_name FROM inspection_requests r
                        JOIN properties p ON p.id=r.property_id
                        JOIN users s ON s.id=r.seeker_id
                        JOIN users o ON o.id=r.owner_id
                        ORDER BY r.created_at DESC""").fetchall()
                elif sess["role"] == "owner":
                    rows = conn.execute("""SELECT r.*, p.title as property_title, s.full_name as seeker_name,
                        o.full_name as owner_name FROM inspection_requests r
                        JOIN properties p ON p.id=r.property_id
                        JOIN users s ON s.id=r.seeker_id
                        JOIN users o ON o.id=r.owner_id
                        WHERE r.owner_id=? ORDER BY r.created_at DESC""", (sess["user_id"],)).fetchall()
                else:
                    rows = conn.execute("""SELECT r.*, p.title as property_title, s.full_name as seeker_name,
                        o.full_name as owner_name FROM inspection_requests r
                        JOIN properties p ON p.id=r.property_id
                        JOIN users s ON s.id=r.seeker_id
                        JOIN users o ON o.id=r.owner_id
                        WHERE r.seeker_id=? ORDER BY r.created_at DESC""", (sess["user_id"],)).fetchall()
                return self._send_json({"results": [dict(r) for r in rows]})

            return self._send_json({"detail": "Not found"}, 404)
        finally:
            conn.close()

    # ---------- API: POST ----------
    def handle_api_post(self, path):
        data = self._read_json()
        conn = get_db()
        sess = self._get_session()
        try:
            if path == "/api/auth/register":
                email = data.get("email", "").strip().lower()
                password = data.get("password", "")
                full_name = data.get("full_name", "")
                role = data.get("role", "seeker")
                if role not in ("seeker", "owner"):
                    role = "seeker"
                if not email or not password:
                    return self._send_json({"detail": "Email and password required"}, 400)
                existing = conn.execute("SELECT id FROM users WHERE email=?", (email,)).fetchone()
                if existing:
                    return self._send_json({"detail": "Email already registered"}, 400)
                conn.execute("INSERT INTO users (email, password_hash, full_name, role) VALUES (?,?,?,?)",
                              (email, hash_password(password), full_name, role))
                conn.commit()
                user = conn.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
                send_notification(email, "Welcome to VeriEstate — confirm your email",
                                   f"Hi {full_name}, thanks for signing up as a {role}!")
                token = create_session(user)
                cookie = f"session={token}; Path=/; HttpOnly; Max-Age=604800"
                return self._send_json({"id": user["id"], "email": user["email"], "role": user["role"],
                                         "full_name": user["full_name"]}, 201, set_cookie=cookie)

            if path == "/api/auth/login":
                email = data.get("email", "").strip().lower()
                password = data.get("password", "")
                user = conn.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
                if not user or user["password_hash"] != hash_password(password):
                    return self._send_json({"detail": "Invalid credentials"}, 401)
                if not user["is_active"]:
                    return self._send_json({"detail": "Account deactivated"}, 403)
                token = create_session(user)
                cookie = f"session={token}; Path=/; HttpOnly; Max-Age=604800"
                return self._send_json({"id": user["id"], "email": user["email"], "role": user["role"],
                                         "full_name": user["full_name"]}, 200, set_cookie=cookie)

            if path == "/api/auth/logout":
                cookie_obj = SimpleCookie(self.headers.get("Cookie", ""))
                token = cookie_obj["session"].value if "session" in cookie_obj else None
                if token and token in SESSIONS:
                    del SESSIONS[token]
                cookie = "session=; Path=/; HttpOnly; Max-Age=0"
                return self._send_json({"detail": "Logged out"}, 200, set_cookie=cookie)

            # create property (owner)
            if path == "/api/properties":
                if not sess or sess["role"] not in ("owner", "admin"):
                    return self._send_json({"detail": "Forbidden"}, 403)
                title = data.get("title", "").strip()
                price = data.get("price", 0)
                if not title or not price:
                    return self._send_json({"detail": "Title and price required"}, 400)
                photos = json.dumps(data.get("photos", []))
                conn.execute("""INSERT INTO properties
                    (owner_id, title, description, price, address, latitude, longitude, property_type, photos, proof_url)
                    VALUES (?,?,?,?,?,?,?,?,?,?)""",
                    (sess["user_id"], title, data.get("description", ""), price,
                     data.get("address", ""), data.get("latitude"), data.get("longitude"),
                     data.get("property_type", "apartment"), photos, data.get("proof_url", "")))
                conn.commit()
                pid = conn.execute("SELECT last_insert_rowid() id").fetchone()["id"]
                row = conn.execute("SELECT p.*, u.full_name as owner_name FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.id=?", (pid,)).fetchone()
                return self._send_json(dict_property(row), 201)

            # create inspection request (seeker)
            if path == "/api/requests":
                if not sess or sess["role"] != "seeker":
                    return self._send_json({"detail": "Forbidden"}, 403)
                pid = data.get("property_id")
                prop = conn.execute("SELECT * FROM properties WHERE id=? AND status='approved'", (pid,)).fetchone()
                if not prop:
                    return self._send_json({"detail": "Property not found or not approved"}, 404)
                conn.execute("""INSERT INTO inspection_requests (property_id, seeker_id, owner_id, notes)
                    VALUES (?,?,?,?)""", (pid, sess["user_id"], prop["owner_id"], data.get("notes", "")))
                conn.commit()
                send_notification("admin@veriestate.com", "New inspection request submitted",
                                   f"{sess['full_name']} requested an inspection for '{prop['title']}'.")
                return self._send_json({"detail": "Inspection request created"}, 201)

            return self._send_json({"detail": "Not found"}, 404)
        finally:
            conn.close()

    # ---------- API: PATCH ----------
    def handle_api_patch(self, path):
        data = self._read_json()
        conn = get_db()
        sess = self._get_session()
        try:
            if not sess:
                return self._send_json({"detail": "Not authenticated"}, 401)

            # approve / reject property
            if path.startswith("/api/properties/") and (path.endswith("/approve") or path.endswith("/reject")):
                if sess["role"] != "admin":
                    return self._send_json({"detail": "Forbidden"}, 403)
                pid = path.split("/")[3]
                action = "approved" if path.endswith("/approve") else "rejected"
                note = data.get("admin_note", "")
                prop = conn.execute("SELECT * FROM properties WHERE id=?", (pid,)).fetchone()
                if not prop:
                    return self._send_json({"detail": "Not found"}, 404)
                conn.execute("UPDATE properties SET status=?, admin_note=?, updated_at=datetime('now') WHERE id=?",
                              (action, note, pid))
                conn.commit()
                owner = conn.execute("SELECT * FROM users WHERE id=?", (prop["owner_id"],)).fetchone()
                if action == "approved":
                    send_notification(owner["email"], "Your listing has been approved!",
                                       f"Great news! '{prop['title']}' is now live on VeriEstate.")
                else:
                    send_notification(owner["email"], "Update required on your listing",
                                       f"Your listing '{prop['title']}' was rejected. Note: {note}")
                row = conn.execute("SELECT p.*, u.full_name as owner_name FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.id=?", (pid,)).fetchone()
                return self._send_json(dict_property(row))

            # mark sold (owner)
            if path.startswith("/api/properties/") and path.endswith("/sold"):
                pid = path.split("/")[3]
                prop = conn.execute("SELECT * FROM properties WHERE id=?", (pid,)).fetchone()
                if not prop or (sess["role"] != "admin" and prop["owner_id"] != sess["user_id"]):
                    return self._send_json({"detail": "Forbidden"}, 403)
                conn.execute("UPDATE properties SET status='sold', updated_at=datetime('now') WHERE id=?", (pid,))
                conn.commit()
                row = conn.execute("SELECT p.*, u.full_name as owner_name FROM properties p JOIN users u ON u.id=p.owner_id WHERE p.id=?", (pid,)).fetchone()
                return self._send_json(dict_property(row))

            # update inspection request status
            if path.startswith("/api/requests/"):
                rid = path.split("/")[3]
                if sess["role"] not in ("admin", "owner"):
                    return self._send_json({"detail": "Forbidden"}, 403)
                new_status = data.get("status")
                if new_status not in ("new", "assigned", "completed", "cancelled"):
                    return self._send_json({"detail": "Invalid status"}, 400)
                conn.execute("UPDATE inspection_requests SET status=? WHERE id=?", (new_status, rid))
                conn.commit()
                if new_status == "assigned":
                    req = conn.execute("""SELECT r.*, p.title as ptitle, s.email as semail, o.email as oemail
                        FROM inspection_requests r JOIN properties p ON p.id=r.property_id
                        JOIN users s ON s.id=r.seeker_id JOIN users o ON o.id=r.owner_id WHERE r.id=?""", (rid,)).fetchone()
                    send_notification(req["semail"], "Your inspection has been scheduled",
                                       f"Your inspection for '{req['ptitle']}' has been assigned.")
                    send_notification(req["oemail"], "Your inspection has been scheduled",
                                       f"Inspection for '{req['ptitle']}' has been assigned.")
                return self._send_json({"detail": "Updated"})

            # admin: update user role / deactivate
            if path.startswith("/api/admin/users/"):
                if sess["role"] != "admin":
                    return self._send_json({"detail": "Forbidden"}, 403)
                uid = path.split("/")[4]
                fields, params = [], []
                if "role" in data and data["role"] in ("seeker", "owner", "admin"):
                    fields.append("role=?")
                    params.append(data["role"])
                if "is_active" in data:
                    fields.append("is_active=?")
                    params.append(1 if data["is_active"] else 0)
                if not fields:
                    return self._send_json({"detail": "Nothing to update"}, 400)
                params.append(uid)
                conn.execute(f"UPDATE users SET {','.join(fields)} WHERE id=?", params)
                conn.commit()
                return self._send_json({"detail": "Updated"})

            return self._send_json({"detail": "Not found"}, 404)
        finally:
            conn.close()


def dict_property(row):
    d = dict(row)
    try:
        d["photos"] = json.loads(d.get("photos") or "[]")
    except Exception:
        d["photos"] = []
    return d


# ---------------------------------------------------------------------------
# Frontend (single-page app, embedded)
# ---------------------------------------------------------------------------

INDEX_HTML = open(os.path.join(os.path.dirname(__file__), "index.html")).read()


if __name__ == "__main__":
    init_db()
    port = 8000
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    print(f"VeriEstate running on http://localhost:{port}")
    print("Demo logins:")
    print("  Admin:  admin@veriestate.com / admin123")
    print("  Owner:  owner@veriestate.com / owner123")
    print("  Seeker: seeker@veriestate.com / seeker123")
    server.serve_forever()
