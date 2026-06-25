from flask import Blueprint, jsonify, request, session, current_app

from extensions import get_db
from models import worker_to_dict
from utils import login_required

worker_bp = Blueprint("worker", __name__)


@worker_bp.route("/worker", methods=["POST"])
def create_worker_order():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    phone = (data.get("phone") or "").strip()
    address = (data.get("address") or "").strip()
    booking_date = (data.get("booking_date") or data.get("date") or "").strip()
    needs = (data.get("needs") or data.get("kebutuhan") or "").strip()

    if not all([name, phone, address, booking_date, needs]):
        return jsonify({"error": "Semua field wajib diisi"}), 400

    user_id = session.get("user_id")
    deposit = current_app.config["WORKER_DEPOSIT"]

    db = get_db()
    cur = db.execute(
        """INSERT INTO worker_orders (user_id, name, phone, address, booking_date, needs, deposit_amount)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        (user_id, name, phone, address, booking_date, needs, deposit),
    )
    db.commit()

    row = db.execute(
        "SELECT * FROM worker_orders WHERE id = ?", (cur.lastrowid,)
    ).fetchone()

    return jsonify({
        "message": "Booking berhasil dibuat",
        "worker_order": worker_to_dict(row),
        "whatsapp": f"https://wa.me/{current_app.config['WHATSAPP_NUMBER']}",
    }), 201


@worker_bp.route("/worker/history")
@login_required
def worker_history():
    db = get_db()
    rows = db.execute(
        "SELECT * FROM worker_orders WHERE user_id = ? ORDER BY created_at DESC",
        (session["user_id"],),
    ).fetchall()
    return jsonify({"bookings": [worker_to_dict(r) for r in rows]})


@worker_bp.route("/worker/<int:worker_id>", methods=["PUT"])
def update_worker(worker_id):
    token = request.headers.get("X-Admin-Key", "")
    if token != current_app.config["ADMIN_SECRET"]:
        return jsonify({"error": "Unauthorized"}), 403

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
    return jsonify({"message": "Status booking diperbarui", "worker_order": worker_to_dict(updated)})
