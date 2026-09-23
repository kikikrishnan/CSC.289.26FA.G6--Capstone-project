import secrets
import sqlite3
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
CORS(app)
DATABASE = Path(__file__).with_name("slicesync.db")


def get_db():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_db() as connection:
        connection.execute(
            """CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL
            )"""
        )
        connection.execute(
            """CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id)
            )"""
        )


def user_response(user):
    return {"id": user["id"], "name": user["name"], "email": user["email"]}


initialize_database()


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
    try:
        with get_db() as connection:
            cursor = connection.execute(
                "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                (name, email, generate_password_hash(password)),
            )
            user = connection.execute(
                "SELECT id, name, email FROM users WHERE id = ?", (cursor.lastrowid,)
            ).fetchone()
    except sqlite3.IntegrityError:
        return jsonify({"error": "An account with that email already exists."}), 409
    return jsonify({"user": user_response(user)}), 201


@app.post("/api/login")
def login():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    with get_db() as connection:
        user = connection.execute(
            "SELECT * FROM users WHERE email = ?", (email,)
        ).fetchone()
        if user is None or not check_password_hash(user["password_hash"], password):
            return jsonify({"error": "Invalid email or password."}), 401
        token = secrets.token_urlsafe(32)
        connection.execute(
            "INSERT INTO sessions (token, user_id) VALUES (?, ?)",
            (token, user["id"]),
        )
    return jsonify({"token": token, "user": user_response(user)})


@app.get("/api/me")
def current_user():
    token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    with get_db() as connection:
        user = connection.execute(
            """SELECT users.id, users.name, users.email
            FROM users JOIN sessions ON sessions.user_id = users.id
            WHERE sessions.token = ?""",
            (token,),
        ).fetchone()
    if user is None:
        return jsonify({"error": "You are not logged in."}), 401
    return jsonify({"user": user_response(user)})


@app.post("/api/logout")
def logout():
    token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    with get_db() as connection:
        connection.execute("DELETE FROM sessions WHERE token = ?", (token,))
    return jsonify({"message": "Logged out."})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
