from flask import Blueprint, jsonify, request

from extensions import get_db
from models import cart_item_to_dict
from utils import get_cart_owner

cart_bp = Blueprint("cart", __name__)


def _fetch_cart_items(db, user_id, session_id):
    if user_id:
        rows = db.execute(
            """SELECT c.id, c.product_id, c.qty, p.name, p.price, p.image
               FROM cart c JOIN products p ON c.product_id = p.id
               WHERE c.user_id = ? ORDER BY c.id""",
            (user_id,),
        ).fetchall()
    else:
        rows = db.execute(
            """SELECT c.id, c.product_id, c.qty, p.name, p.price, p.image
               FROM cart c JOIN products p ON c.product_id = p.id
               WHERE c.session_id = ? ORDER BY c.id""",
            (session_id,),
        ).fetchall()
    return [cart_item_to_dict(r) for r in rows]


@cart_bp.route("/cart")
def get_cart():
    user_id, session_id = get_cart_owner()
    db = get_db()
    items = _fetch_cart_items(db, user_id, session_id)
    total_qty = sum(i["qty"] for i in items)
    return jsonify({"items": items, "total_qty": total_qty})


@cart_bp.route("/cart", methods=["POST"])
def add_to_cart():
    data = request.get_json(silent=True) or {}
    product_id = data.get("product_id")
    qty = data.get("qty", 1)

    if not product_id:
        return jsonify({"error": "product_id wajib diisi"}), 400
    try:
        qty = int(qty)
        if qty < 1:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({"error": "qty harus bilangan bulat positif"}), 400

    db = get_db()
    product = db.execute("SELECT id FROM products WHERE id = ?", (product_id,)).fetchone()
    if not product:
        return jsonify({"error": "Produk tidak ditemukan"}), 404

    user_id, session_id = get_cart_owner()

    if user_id:
        existing = db.execute(
            "SELECT id, qty FROM cart WHERE user_id = ? AND product_id = ?",
            (user_id, product_id),
        ).fetchone()
    else:
        existing = db.execute(
            "SELECT id, qty FROM cart WHERE session_id = ? AND product_id = ?",
            (session_id, product_id),
        ).fetchone()

    if existing:
        db.execute(
            "UPDATE cart SET qty = qty + ? WHERE id = ?",
            (qty, existing["id"]),
        )
    else:
        db.execute(
            "INSERT INTO cart (user_id, session_id, product_id, qty) VALUES (?, ?, ?, ?)",
            (user_id, session_id if not user_id else None, product_id, qty),
        )
    db.commit()

    items = _fetch_cart_items(db, user_id, session_id)
    return jsonify({"message": "Added to cart", "items": items}), 201


@cart_bp.route("/cart/<int:cart_id>", methods=["PUT"])
def update_cart(cart_id):
    data = request.get_json(silent=True) or {}
    qty = data.get("qty")

    try:
        qty = int(qty)
        if qty < 1:
            raise ValueError
    except (TypeError, ValueError):
        return jsonify({"error": "qty harus bilangan bulat positif"}), 400

    user_id, session_id = get_cart_owner()
    db = get_db()

    if user_id:
        item = db.execute(
            "SELECT id FROM cart WHERE id = ? AND user_id = ?", (cart_id, user_id)
        ).fetchone()
    else:
        item = db.execute(
            "SELECT id FROM cart WHERE id = ? AND session_id = ?", (cart_id, session_id)
        ).fetchone()

    if not item:
        return jsonify({"error": "Item keranjang tidak ditemukan"}), 404

    db.execute("UPDATE cart SET qty = ? WHERE id = ?", (qty, cart_id))
    db.commit()

    items = _fetch_cart_items(db, user_id, session_id)
    return jsonify({"message": "Cart updated", "items": items})


@cart_bp.route("/cart/<int:cart_id>", methods=["DELETE"])
def delete_cart(cart_id):
    user_id, session_id = get_cart_owner()
    db = get_db()

    if user_id:
        item = db.execute(
            "SELECT id FROM cart WHERE id = ? AND user_id = ?", (cart_id, user_id)
        ).fetchone()
    else:
        item = db.execute(
            "SELECT id FROM cart WHERE id = ? AND session_id = ?", (cart_id, session_id)
        ).fetchone()

    if not item:
        return jsonify({"error": "Item keranjang tidak ditemukan"}), 404

    db.execute("DELETE FROM cart WHERE id = ?", (cart_id,))
    db.commit()

    items = _fetch_cart_items(db, user_id, session_id)
    return jsonify({"message": "Item removed", "items": items})
