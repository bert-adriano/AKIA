from functools import wraps

from flask import jsonify, session, request

from extensions import get_db
from models import user_to_dict


def get_session_id():
    if "session_id" not in session:
        import uuid
        session["session_id"] = str(uuid.uuid4())
    return session["session_id"]


def get_current_user():
    user_id = session.get("user_id")
    if not user_id:
        return None
    db = get_db()
    row = db.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return user_to_dict(row)


def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get("user_id"):
            return jsonify({"error": "Login required"}), 401
        return f(*args, **kwargs)
    return decorated


def admin_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        from flask import current_app
        token = request.headers.get("X-Admin-Key", "")
        if token != current_app.config["ADMIN_SECRET"]:
            return jsonify({"error": "Unauthorized admin access"}), 403
        return f(*args, **kwargs)
    return decorated


def get_cart_owner():
    user_id = session.get("user_id")
    session_id = get_session_id() if not user_id else None
    return user_id, session_id


def merge_session_cart_to_user(user_id, session_id):
    db = get_db()
    session_items = db.execute(
        "SELECT * FROM cart WHERE session_id = ?", (session_id,)
    ).fetchall()
    for item in session_items:
        existing = db.execute(
            "SELECT id, qty FROM cart WHERE user_id = ? AND product_id = ?",
            (user_id, item["product_id"]),
        ).fetchone()
        if existing:
            db.execute(
                "UPDATE cart SET qty = qty + ? WHERE id = ?",
                (item["qty"], existing["id"]),
            )
            db.execute("DELETE FROM cart WHERE id = ?", (item["id"],))
        else:
            db.execute(
                "UPDATE cart SET user_id = ?, session_id = NULL WHERE id = ?",
                (user_id, item["id"]),
            )
    db.commit()
