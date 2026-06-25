from flask import Blueprint, jsonify, request, current_app

from extensions import get_db
from models import order_to_dict
from utils import login_required, get_cart_owner

order_bp = Blueprint("order", __name__)


def _order_items(db, order_id):
    rows = db.execute(
        """SELECT oi.*, p.image AS product_image
           FROM order_items oi
           LEFT JOIN products p ON oi.product_id = p.id
           WHERE oi.order_id = ?""",
        (order_id,),
    ).fetchall()
    return [
        {
            "id": r["id"],
            "product_id": r["product_id"],
            "name": r["product_name"],
            "price": r["price"],
            "qty": r["qty"],
            "img": r["image"] or r["product_image"],
        }
        for r in rows
    ]


@order_bp.route("/orders", methods=["POST"])
@login_required
def create_order():
    from flask import session

    data = request.get_json(silent=True) or {}
    shipping_name = (data.get("shipping_name") or "").strip()
    shipping_address = (data.get("shipping_address") or "").strip()
    items = data.get("items") or []
    cart_ids = data.get("cart_ids") or []

    if not shipping_name or not shipping_address:
        return jsonify({"error": "Nama dan alamat pengiriman wajib diisi"}), 400

    db = get_db()
    user_id = session["user_id"]
    order_items = []

    if items:
        for item in items:
            product_id = item.get("product_id")
            qty = int(item.get("qty", 1))
            if not product_id or qty < 1:
                return jsonify({"error": "Data item tidak valid"}), 400
            product = db.execute(
                "SELECT * FROM products WHERE id = ?", (product_id,)
            ).fetchone()
            if not product:
                return jsonify({"error": f"Produk id {product_id} tidak ditemukan"}), 404
            order_items.append({
                "product_id": product["id"],
                "product_name": product["name"],
                "price": product["price"],
                "qty": qty,
                "image": product["image"],
            })
    elif cart_ids:
        user_id_cart, session_id = get_cart_owner()
        placeholders = ",".join("?" * len(cart_ids))
        if user_id_cart:
            rows = db.execute(
                f"""SELECT c.id, c.qty, p.id AS product_id, p.name, p.price, p.image
                    FROM cart c JOIN products p ON c.product_id = p.id
                    WHERE c.id IN ({placeholders}) AND c.user_id = ?""",
                (*cart_ids, user_id_cart),
            ).fetchall()
        else:
            rows = db.execute(
                f"""SELECT c.id, c.qty, p.id AS product_id, p.name, p.price, p.image
                    FROM cart c JOIN products p ON c.product_id = p.id
                    WHERE c.id IN ({placeholders}) AND c.session_id = ?""",
                (*cart_ids, session_id),
            ).fetchall()
        if not rows:
            return jsonify({"error": "Item keranjang tidak ditemukan"}), 400
        for r in rows:
            order_items.append({
                "product_id": r["product_id"],
                "product_name": r["name"],
                "price": r["price"],
                "qty": r["qty"],
                "image": r["image"],
                "cart_id": r["id"],
            })
    else:
        return jsonify({"error": "items atau cart_ids wajib diisi"}), 400

    subtotal = sum(i["price"] * i["qty"] for i in order_items)
    shipping = current_app.config["SHIPPING_COST"]
    discount = current_app.config["DISCOUNT"]
    total = subtotal + shipping - discount

    cur = db.execute(
        """INSERT INTO orders (user_id, shipping_name, shipping_address, subtotal, shipping_cost, discount, total)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (user_id, shipping_name, shipping_address, subtotal, shipping, discount, total),
    )
    order_id = cur.lastrowid

    for item in order_items:
        db.execute(
            """INSERT INTO order_items (order_id, product_id, product_name, price, qty, image)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (order_id, item["product_id"], item["product_name"], item["price"], item["qty"], item["image"]),
        )

    if cart_ids:
        for cid in cart_ids:
            db.execute("DELETE FROM cart WHERE id = ? AND user_id = ?", (cid, user_id))

    db.commit()

    order = db.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
    return jsonify({
        "message": "Pesanan berhasil dibuat",
        "order": order_to_dict(order, _order_items(db, order_id)),
        "whatsapp": f"https://wa.me/{current_app.config['WHATSAPP_NUMBER']}",
    }), 201


@order_bp.route("/orders/history")
@login_required
def order_history():
    from flask import session

    db = get_db()
    rows = db.execute(
        "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC",
        (session["user_id"],),
    ).fetchall()

    orders = []
    for row in rows:
        items = _order_items(db, row["id"])
        orders.append(order_to_dict(row, items))

    return jsonify({"orders": orders})


@order_bp.route("/orders/<int:order_id>")
@login_required
def get_order(order_id):
    from flask import session

    db = get_db()
    row = db.execute(
        "SELECT * FROM orders WHERE id = ? AND user_id = ?",
        (order_id, session["user_id"]),
    ).fetchone()
    if not row:
        return jsonify({"error": "Pesanan tidak ditemukan"}), 404
    return jsonify({"order": order_to_dict(row, _order_items(db, order_id))})


@order_bp.route("/orders/<int:order_id>/payment", methods=["PUT"])
def update_payment(order_id):
    """Admin endpoint alias – also available via /admin/orders/<id>/payment"""
    from utils import admin_required
    return _update_payment_status(order_id)


def _update_payment_status(order_id):
    from utils import admin_required as _admin
    token = request.headers.get("X-Admin-Key", "")
    if token != current_app.config["ADMIN_SECRET"]:
        return jsonify({"error": "Unauthorized"}), 403

    data = request.get_json(silent=True) or {}
    status = (data.get("payment_status") or "").strip().lower()
    if status not in ("pending", "lunas"):
        return jsonify({"error": "payment_status harus 'pending' atau 'lunas'"}), 400

    db = get_db()
    row = db.execute("SELECT id FROM orders WHERE id = ?", (order_id,)).fetchone()
    if not row:
        return jsonify({"error": "Pesanan tidak ditemukan"}), 404

    db.execute("UPDATE orders SET payment_status = ? WHERE id = ?", (status, order_id))
    db.commit()
    return jsonify({"message": "Status pembayaran diperbarui", "payment_status": status})
