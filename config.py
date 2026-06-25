import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret-key-akia-change-in-production")
DATABASE = os.environ.get("DATABASE", str(BASE_DIR / "database.db"))

GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET", "")

ADMIN_SECRET = os.environ.get("ADMIN_SECRET", "admin-akia-secret")

SHIPPING_COST = 5000
DISCOUNT = 5000
WORKER_DEPOSIT = 50000

WHATSAPP_NUMBER = "628811313737"
