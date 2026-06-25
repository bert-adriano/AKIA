def row_to_dict(row):
    if row is None:
        return None
    return dict(row)


def product_to_dict(row):
    d = row_to_dict(row)
    if d:
        d["is_bestseller"] = bool(d.get("is_bestseller"))
    return d


def user_to_dict(row):
    if row is None:
        return None
    return {
        "id": row["id"],
        "google_id": row["google_id"],
        "name": row["name"],
        "email": row["email"],
        "picture": row["picture"],
    }


def cart_item_to_dict(row):
    return {
        "id": row["id"],
        "product_id": row["product_id"],
        "name": row["name"],
        "price": row["price"],
        "img": row["image"],
        "qty": row["qty"],
    }


def order_to_dict(row, items=None):
    d = row_to_dict(row)
    if items is not None:
        d["items"] = items
    return d


def worker_to_dict(row):
    return row_to_dict(row)


def review_to_dict(row):
    d = row_to_dict(row)
    if d and "user_name" in d.keys():
        d["user_name"] = d["user_name"]
    return d
