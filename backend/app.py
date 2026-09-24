import os
from decimal import Decimal

from flask import Flask, jsonify, request
from flask_cors import CORS
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from mysql.connector import Error
from werkzeug.security import check_password_hash, generate_password_hash

from database import get_db_connection

app = Flask(__name__)
CORS(app)
serializer = URLSafeTimedSerializer(os.getenv("SECRET_KEY", "change-this-development-key"))


def user_response(user):
    return {
        "id": user["user_id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"],
    }


def get_token_user_id():
    token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    if not token:
        return None
    try:
        return serializer.loads(token, max_age=86400)
    except (BadSignature, SignatureExpired):
        return None


@app.get("/api/health")
def health_check():
    return jsonify({"status": "ok", "service": "slicesync-backend"})


@app.post("/api/register")
def register():
    data = request.get_json(silent=True) or {}
    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    if not name or not email or not password:
        return jsonify({"error": "Name, email, and password are required."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            INSERT INTO users (name, email, password_hash, role)
            VALUES (%s, %s, %s, %s)
            """,
            (name, email, generate_password_hash(password), "customer"),
        )
        connection.commit()
        cursor.execute(
            "SELECT user_id, name, email, role FROM users WHERE user_id = %s",
            (cursor.lastrowid,),
        )
        user = cursor.fetchone()
    except Error as error:
        connection.rollback()
        if getattr(error, "errno", None) == 1062:
            return jsonify({"error": "An account with that email already exists."}), 409
        raise
    finally:
        cursor.close()
        connection.close()
    return jsonify({"user": user_response(user)}), 201


@app.post("/api/login")
def login():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()
    finally:
        cursor.close()
        connection.close()

    if user is None or not check_password_hash(user["password_hash"], password):
        return jsonify({"error": "Invalid email or password."}), 401
    token = serializer.dumps(user["user_id"])
    return jsonify({"token": token, "user": user_response(user)})


@app.get("/api/me")
def current_user():
    user_id = get_token_user_id()
    if user_id is None:
        return jsonify({"error": "You are not logged in."}), 401

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT user_id, name, email, role FROM users WHERE user_id = %s",
            (user_id,),
        )
        user = cursor.fetchone()
    finally:
        cursor.close()
        connection.close()
    if user is None:
        return jsonify({"error": "You are not logged in."}), 401
    return jsonify({"user": user_response(user)})


@app.post("/api/logout")
def logout():
    return jsonify({"message": "Logged out."})


@app.get("/api/pizzas")
def pizzas():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute("SELECT pizza_id, name, size, price, description FROM pizzas ORDER BY pizza_id")
        records = cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

    return jsonify(
        {
            "pizzas": [
                {
                    "id": pizza["pizza_id"],
                    "name": pizza["name"],
                    "size": pizza["size"],
                    "price": f"${Decimal(pizza['price']):.2f}",
                    "description": pizza["description"],
                }
                for pizza in records
            ]
        }
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
