PRODUCTS = [
    {"name": "Tang Kombi", "price": 33000, "image": "/static/images/tang.png", "category": "men", "rating": 4.5, "review_count": 120, "is_bestseller": 1},
    {"name": "Centong Nasi", "price": 3000, "image": "/static/images/centong.png", "category": "women", "rating": 4.8, "review_count": 100, "is_bestseller": 1},
    {"name": "Kemoceng Kuda", "price": 13000, "image": "/static/images/kemoceng.png", "category": "women", "rating": 4.6, "review_count": 110, "is_bestseller": 1},
    {"name": "Obeng ALFRIM + 12in", "price": 30000, "image": "/static/images/obeng.png", "category": "men", "rating": 4.5, "review_count": 122, "is_bestseller": 1},
    {"name": "Palu Kambing", "price": 38000, "image": "/static/images/palu.png", "category": "men", "rating": 4.7, "review_count": 56, "is_bestseller": 1},
    {"name": "Pel Dragon Besar", "price": 29000, "image": "/static/images/pel.png", "category": "women", "rating": 5.0, "review_count": 140, "is_bestseller": 1},
    {"name": "Lem Korea", "price": 8000, "image": "/static/images/lem.png", "category": "women", "rating": 4.5, "review_count": 69, "is_bestseller": 1},
    {"name": "Tespen Tekiro", "price": 66000, "image": "/static/images/tespen.png", "category": "men", "rating": 4.7, "review_count": 96, "is_bestseller": 1},
    {"name": "Sapu Ijuk", "price": 25000, "image": "/static/images/sapu.png", "category": "women", "rating": 4.7, "review_count": 200, "is_bestseller": 1},
    {"name": "Sodet", "price": 13000, "image": "/static/images/sodet.png", "category": "women", "rating": 4.5, "review_count": 70, "is_bestseller": 0},
]


def seed_products(db):
    existing = db.execute("SELECT COUNT(*) AS c FROM products").fetchone()["c"]
    if existing > 0:
        return
    for p in PRODUCTS:
        db.execute(
            """INSERT INTO products (name, price, image, category, rating, review_count, is_bestseller)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (p["name"], p["price"], p["image"], p["category"], p["rating"], p["review_count"], p["is_bestseller"]),
        )
    db.commit()
