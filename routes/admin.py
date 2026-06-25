from flask import Blueprint, jsonify, request, current_app

from extensions import get_db
from models import order_to_dict, worker_to_dict
from utils import admin_required

admin_bp = Blueprint("admin", __name__)


def _order_items(db, order_id):
    rows = db.execute(
        "SELECT * FROM order_items WHERE order_id = ?", (order_id,)
    ).fetchall()
    return [
        {
            "product_id": r["product_id"],
            "name": r["product_name"],
            "price": r["price"],
            "qty": r["qty"],
            "img": r["image"],
        }
        for r in rows
    ]


@admin_bp.route("/admin/orders")
@admin_required
def list_orders():
    db = get_db()
    rows = db.execute("SELECT * FROM orders ORDER BY created_at DESC").fetchall()
    orders = [order_to_dict(r, _order_items(db, r["id"])) for r in rows]
    return jsonify({"orders": orders})


@admin_bp.route("/admin/orders/<int:order_id>/payment", methods=["PUT"])
@admin_required
def update_order_payment(order_id):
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
    return jsonify({"message": "Status diperbarui", "payment_status": status})


@admin_bp.route("/admin/worker")
@admin_required
def list_worker_orders():
    db = get_db()
    rows = db.execute("SELECT * FROM worker_orders ORDER BY created_at DESC").fetchall()
    return jsonify({"bookings": [worker_to_dict(r) for r in rows]})


@admin_bp.route("/admin/worker/<int:worker_id>", methods=["PUT"])
@admin_required
def update_worker_status(worker_id):
    data = request.get_json(silent=True) or {}
    status = (data.get("status") or "").strip().lower()
    if status not in ("pending", "lunas", "verified", "cancelled"):
        return jsonify({"error": "status tidak valid"}), 400

    db = get_db()
    row = db.execute("SELECT id FROM worker_orders WHERE id = ?", (worker_id,)).fetchone()
    if not row:
        return jsonify({"error": "Booking tidak ditemukan"}), 404

    db.execute("UPDATE worker_orders SET status = ? WHERE id = ?", (status, worker_id))
    db.commit()
    updated = db.execute("SELECT * FROM worker_orders WHERE id = ?", (worker_id,)).fetchone()
    return jsonify({"message": "Status diperbarui", "worker_order": worker_to_dict(updated)})
