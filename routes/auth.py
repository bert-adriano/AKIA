from authlib.integrations.flask_client import OAuth
from flask import Blueprint, redirect, session, url_for, jsonify, current_app, request

from extensions import get_db
from models import user_to_dict
from utils import get_current_user, get_session_id, merge_session_cart_to_user

auth_bp = Blueprint("auth", __name__)
oauth = OAuth()


def init_oauth(app):
    oauth.init_app(app)
    oauth.register(
        name="google",
        client_id=app.config["GOOGLE_CLIENT_ID"],
        client_secret=app.config["GOOGLE_CLIENT_SECRET"],
        server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
        client_kwargs={"scope": "openid email profile"},
    )


@auth_bp.route("/login/google")
def login_google():
    if not current_app.config["GOOGLE_CLIENT_ID"]:
        return jsonify({
            "error": "Google OAuth belum dikonfigurasi",
            "hint": "Set GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di .env",
        }), 503
    redirect_uri = url_for("auth.auth_callback", _external=True)
    return oauth.google.authorize_redirect(redirect_uri)


@auth_bp.route("/login/google/callback")
def auth_callback():
    token = oauth.google.authorize_access_token()
    user_info = token.get("userinfo")
    if not user_info:
        return redirect("/static/home.html?login=failed")

    db = get_db()
    existing = db.execute(
        "SELECT * FROM users WHERE google_id = ?", (user_info["sub"],)
    ).fetchone()

    if existing:
        user_id = existing["id"]
        db.execute(
            "UPDATE users SET name = ?, email = ?, picture = ? WHERE id = ?",
            (user_info.get("name"), user_info.get("email"), user_info.get("picture"), user_id),
        )
    else:
        cur = db.execute(
            "INSERT INTO users (google_id, name, email, picture) VALUES (?, ?, ?, ?)",
            (user_info["sub"], user_info.get("name"), user_info.get("email"), user_info.get("picture")),
        )
        user_id = cur.lastrowid
    db.commit()

    session_id = get_session_id()
    session["user_id"] = user_id
    merge_session_cart_to_user(user_id, session_id)

    return redirect("/static/home.html?login=success")


@auth_bp.route("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out"})


@auth_bp.route("/me")
def me():
    user = get_current_user()
    if not user:
        return jsonify({"user": None}), 200
    return jsonify({"user": user})
