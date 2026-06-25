from flask import Blueprint, jsonify, request, session

from extensions import get_db
from models import review_to_dict
from utils import login_required

review_bp = Blueprint("review", __name__)


@review_bp.route("/review", methods=["POST"])
@login_required
def create_review():
    data = request.get_json(silent=True) or {}
    product_id = data.get("product_id")
    rating = data.get("rating")
    comment = (data.get("comment") or "").strip()
    order_id = data.get("order_id")

    try:
        rating = int(rating)
        if rating < 1 or rating > 5:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({"error": "rating harus 1-5"}), 400

    if not product_id:
        return jsonify({"error": "product_id wajib diisi"}), 400

    db = get_db()
    product = db.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
    if not product:
        return jsonify({"error": "Produk tidak ditemukan"}), 404

    db.execute(
        """INSERT INTO reviews (user_id, product_id, order_id, rating, comment)
           VALUES (?, ?, ?, ?, ?)""",
        (session["user_id"], product_id, order_id, rating, comment),
    )

    stats = db.execute(
        "SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM reviews WHERE product_id = ?",
        (product_id,),
    ).fetchone()
    db.execute(
        "UPDATE products SET rating = ?, review_count = ? WHERE id = ?",
        (round(stats["avg_rating"], 1), stats["cnt"], product_id),
    )
    db.commit()

    review = db.execute(
        """SELECT r.*, u.name AS user_name FROM reviews r
           JOIN users u ON r.user_id = u.id
           WHERE r.id = (SELECT MAX(id) FROM reviews WHERE user_id = ? AND product_id = ?)""",
        (session["user_id"], product_id),
    ).fetchone()

    return jsonify({"message": "Review berhasil dikirim", "review": review_to_dict(review)}), 201


@review_bp.route("/review/<int:product_id>")
def get_reviews(product_id):
    db = get_db()
    product = db.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
    if not product:
        return jsonify({"error": "Produk tidak ditemukan"}), 404

    rows = db.execute(
        """SELECT r.*, u.name AS user_name FROM reviews r
           JOIN users u ON r.user_id = u.id
           WHERE r.product_id = ? ORDER BY r.created_at DESC""",
        (product_id,),
    ).fetchall()
    return jsonify({"reviews": [review_to_dict(r) for r in rows]})
