import os
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, redirect, render_template, send_from_directory

from config import (
    ADMIN_SECRET,
    DATABASE,
    DISCOUNT,
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    SECRET_KEY,
    SHIPPING_COST,
    WHATSAPP_NUMBER,
    WORKER_DEPOSIT,
)
from extensions import close_db, get_db
from init_db import init_db
from routes.admin import admin_bp
from routes.auth import auth_bp, init_oauth
from routes.cart import cart_bp
from routes.order import order_bp
from routes.product import product_bp
from routes.review import review_bp
from routes.worker import worker_bp

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent


def create_app():
    app = Flask(__name__, static_folder="static", static_url_path="/static")
    from werkzeug.middleware.proxy_fix import ProxyFix
    app.wsgi_app = ProxyFix(app.wsgi_app, x_proto=1, x_host=1)
    app.config.update(
        SECRET_KEY=SECRET_KEY,
        DATABASE=DATABASE,
        GOOGLE_CLIENT_ID=GOOGLE_CLIENT_ID,
        GOOGLE_CLIENT_SECRET=GOOGLE_CLIENT_SECRET,
        ADMIN_SECRET=ADMIN_SECRET,
        SHIPPING_COST=SHIPPING_COST,
        DISCOUNT=DISCOUNT,
        WORKER_DEPOSIT=WORKER_DEPOSIT,
        WHATSAPP_NUMBER=WHATSAPP_NUMBER,
        SESSION_COOKIE_SAMESITE="Lax",
        SESSION_COOKIE_HTTPONLY=True,
    )

    if not Path(DATABASE).exists():
        init_db(DATABASE)

    app.teardown_appcontext(close_db)

    init_oauth(app)

    app.register_blueprint(auth_bp)
    app.register_blueprint(product_bp)
    app.register_blueprint(cart_bp)
    app.register_blueprint(order_bp)
    app.register_blueprint(review_bp)
    app.register_blueprint(worker_bp)
    app.register_blueprint(admin_bp)

    @app.route("/")
    def index():
        return redirect("/static/home.html")

    @app.route("/health")
    def health():
        return {"status": "ok"}, 200

    @app.route("/admin")
    def admin():
        return render_template("admin.html")

    @app.errorhandler(404)
    def not_found(e):
        return {"error": "Not found"}, 404

    @app.errorhandler(500)
    def server_error(e):
        return {"error": "Internal server error"}, 500

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
