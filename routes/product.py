from flask import Blueprint, jsonify, request

from extensions import get_db
from models import product_to_dict

product_bp = Blueprint("product", __name__)


@product_bp.route("/products")
def list_products():
    db = get_db()
    category = request.args.get("category")
    bestseller = request.args.get("bestseller")

    query = "SELECT * FROM products"
    params = []
    conditions = []

    if category and category != "all":
        conditions.append("category = ?")
        params.append(category)

    if bestseller == "1":
        conditions.append("is_bestseller = 1")

    if conditions:
        query += " WHERE " + " AND ".join(conditions)

    query += " ORDER BY id"
    rows = db.execute(query, params).fetchall()
    return jsonify({"products": [product_to_dict(r) for r in rows]})


@product_bp.route("/products/<int:product_id>")
def get_product(product_id):
    db = get_db()
    row = db.execute("SELECT * FROM products WHERE id = ?", (product_id,)).fetchone()
    if not row:
        return jsonify({"error": "Product not found"}), 404
    return jsonify({"product": product_to_dict(row)})
