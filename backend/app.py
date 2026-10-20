import os
from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal
from functools import wraps

from flask import Flask, g, jsonify, request
from flask_cors import CORS
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from mysql.connector.errors import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from database import get_db_connection

app = Flask(__name__)
CORS(app)

token_signer = URLSafeTimedSerializer(
    os.getenv("SECRET_KEY", "replace-this-development-secret"),
    salt="slicesync-auth",
)


def error(message, status):
    return jsonify({"error": message}), status


def money(value):
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def require_auth(handler):
    @wraps(handler)
    def wrapped(*args, **kwargs):
        authorization = request.headers.get("Authorization", "")

        if not authorization.startswith("Bearer "):
            return error("Authentication required.", 401)

        token = authorization.removeprefix("Bearer ").strip()

        try:
            payload = token_signer.loads(token, max_age=86400)
        except (BadSignature, SignatureExpired):
            return error("Session expired. Please sign in again.", 401)

        g.user_id = payload.get("user_id")
        g.role = payload.get("role")

        if not g.user_id:
            return error("Invalid session.", 401)

        return handler(*args, **kwargs)

    return wrapped


def require_role(*allowed_roles):
    def decorator(handler):
        @wraps(handler)
        @require_auth
        def wrapped(*args, **kwargs):
            if g.role not in allowed_roles:
                return error("Permission denied.", 403)

            return handler(*args, **kwargs)

        return wrapped

    return decorator


def auth_response(user):
    token = token_signer.dumps(
        {
            "user_id": user["user_id"],
            "role": user.get("role", "customer"),
        }
    )

    return jsonify(
        {
            "token": token,
            "user": {
                "id": user["user_id"],
                "name": user["name"],
                "email": user["email"],
                "role": user.get("role", "customer"),
            },
        }
    )


@app.get("/api/health")
def health_check():
    return jsonify({"status": "ok", "service": "slicesync-backend"})


@app.post("/api/register")
def register():
    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not name or "@" not in email or len(password) < 6:
        return error(
            "Enter a name, valid email, and password of at least 6 characters.", 400
        )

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

        user = {
            "user_id": cursor.lastrowid,
            "name": name,
            "email": email,
            "role": "customer",
        }

    except IntegrityError:
        connection.rollback()
        return error("An account with that email already exists.", 409)

    finally:
        cursor.close()
        connection.close()

    return auth_response(user), 201


@app.post("/api/login")
def login():
    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT user_id, name, email, password_hash, role
            FROM users
            WHERE email = %s
            """,
            (email,),
        )

        user = cursor.fetchone()

    finally:
        cursor.close()
        connection.close()

    if not user or not check_password_hash(user["password_hash"], password):
        return error("Email or password is incorrect.", 401)

    return auth_response(user)


@app.get("/api/pizzas")
@require_auth
def get_pizzas():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT pizza_id, name, size, price, description
            FROM pizzas
            ORDER BY name, price
            """
        )

        rows = cursor.fetchall()

    finally:
        cursor.close()
        connection.close()

    grouped = defaultdict(lambda: {"sizes": []})

    for row in rows:
        pizza = grouped[row["name"]]

        pizza["name"] = row["name"]
        pizza["description"] = row["description"] or ""

        pizza["sizes"].append(
            {
                "id": row["pizza_id"],
                "size": row["size"],
                "price": float(row["price"]),
            }
        )

    return jsonify(
        [{"id": item["sizes"][0]["id"], **item} for item in grouped.values()]
    )


@app.get("/api/pizza-styles")
@require_auth
def get_pizza_styles():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                style_id,
                style_name,
                description,
                extra_price
            FROM pizza_styles
            ORDER BY style_id
            """
        )

        styles = cursor.fetchall()

    finally:
        cursor.close()
        connection.close()

    return jsonify(
        [
            {
                "id": style["style_id"],
                "name": style["style_name"],
                "description": style["description"] or "",
                "extra_price": float(style["extra_price"]),
            }
            for style in styles
        ]
    )


@app.post("/api/orders")
@require_auth
def create_order():
    data = request.get_json(silent=True) or {}
    items = data.get("items")

    if not isinstance(items, list) or not items:
        return error("Add at least one pizza to the order.", 400)

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        order_items = []
        subtotal = Decimal("0.00")

        for item in items:
            if not isinstance(item, dict):
                return error("Invalid order item.", 400)

            try:
                pizza_id = int(item.get("pizza_id"))
                quantity = int(item.get("quantity"))
                style_id = int(item.get("style_id"))
            except (TypeError, ValueError):
                return error("Each order item needs a pizza, quantity, and style.", 400)

            if quantity < 1 or quantity > 50:
                return error("Quantity must be between 1 and 50.", 400)

            cursor.execute(
                """
                SELECT pizza_id, price
                FROM pizzas
                WHERE pizza_id = %s
                """,
                (pizza_id,),
            )

            pizza = cursor.fetchone()

            if not pizza:
                return error("A selected pizza is no longer available.", 400)

            cursor.execute(
                """
                SELECT style_id, style_name, extra_price
                FROM pizza_styles
                WHERE style_id = %s
                """,
                (style_id,),
            )

            style = cursor.fetchone()

            if not style:
                return error("The selected pizza style is not available.", 400)

            base_price = money(pizza["price"])
            style_price = money(style["extra_price"])
            unit_price = base_price + style_price

            subtotal += unit_price * quantity

            order_items.append((pizza_id, style_id, quantity, unit_price))

        subtotal = money(subtotal)
        tax = money(subtotal * Decimal("0.07"))
        total = subtotal + tax

        cursor.execute(
            """
            INSERT INTO orders (
                user_id,
                status,
                total_amount
            )
            VALUES (%s, %s, %s)
            """,
            (g.user_id, "Placed", total),
        )

        order_id = cursor.lastrowid

        for pizza_id, style_id, quantity, unit_price in order_items:
            cursor.execute(
                """
                INSERT INTO order_items (
                    order_id,
                    pizza_id,
                    style_id,
                    quantity,
                    item_price
                )
                VALUES (%s, %s, %s, %s, %s)
                """,
                (order_id, pizza_id, style_id, quantity, unit_price),
            )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

    return jsonify(
        {
            "order_id": order_id,
            "subtotal": float(subtotal),
            "tax": float(tax),
            "total_amount": float(total),
            "status": "Placed",
        }
    ), 201


@app.get("/api/orders/<int:order_id>")
@require_auth
def get_order(order_id):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                order_id,
                status,
                total_amount,
                order_date
            FROM orders
            WHERE order_id = %s
              AND user_id = %s
            """,
            (order_id, g.user_id),
        )

        order = cursor.fetchone()

        if not order:
            return error("Order not found.", 404)

        cursor.execute(
            """
            SELECT
                pizzas.name,
                pizzas.size,
                pizza_styles.style_name,
                order_items.quantity,
                order_items.item_price
            FROM order_items
            JOIN pizzas
                ON pizzas.pizza_id = order_items.pizza_id
            LEFT JOIN pizza_styles
                ON pizza_styles.style_id = order_items.style_id
            WHERE order_items.order_id = %s
            """,
            (order_id,),
        )

        items = cursor.fetchall()

    finally:
        cursor.close()
        connection.close()

    return jsonify(
        {
            "order_id": order["order_id"],
            "status": order["status"],
            "total_amount": float(order["total_amount"]),
            "order_date": (
                order["order_date"].isoformat() if order["order_date"] else None
            ),
            "items": [
                {
                    "name": item["name"],
                    "size": item["size"],
                    "style": item["style_name"],
                    "quantity": item["quantity"],
                    "item_price": float(item["item_price"]),
                }
                for item in items
            ],
        }
    )


@app.get("/api/employee/orders")
@require_role("employee", "manager")
def employee_get_orders():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                orders.order_id,
                users.name AS customer_name,
                orders.status,
                orders.total_amount,
                orders.order_date
            FROM orders
            JOIN users
                ON users.user_id = orders.user_id
            ORDER BY orders.order_date DESC
            """
        )

        orders = cursor.fetchall()

    finally:
        cursor.close()
        connection.close()

    return jsonify(
        [
            {
                "order_id": order["order_id"],
                "customer_name": order["customer_name"],
                "status": order["status"],
                "total_amount": float(order["total_amount"]),
                "order_date": (
                    order["order_date"].isoformat() if order["order_date"] else None
                ),
            }
            for order in orders
        ]
    )


@app.patch("/api/employee/orders/<int:order_id>/status")
@require_role("employee", "manager")
def employee_update_order_status(order_id):
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip()

    allowed_statuses = {"Preparing", "Ready", "Completed"}

    if status not in allowed_statuses:
        return error("Status must be Preparing, Ready, or Completed.", 400)

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT order_id
            FROM orders
            WHERE order_id = %s
            """,
            (order_id,),
        )

        order = cursor.fetchone()

        if not order:
            return error("Order not found.", 404)

        cursor.execute(
            """
            UPDATE orders
            SET status = %s
            WHERE order_id = %s
            """,
            (status, order_id),
        )

        connection.commit()

    finally:
        cursor.close()
        connection.close()

    return jsonify(
        {
            "order_id": order_id,
            "status": status,
            "message": "Order status updated successfully.",
        }
    )


@app.get("/api/reports/sales")
@require_role("manager")
def sales_report():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_orders,
                COALESCE(SUM(total_amount), 0) AS total_sales,
                COALESCE(AVG(total_amount), 0) AS average_order
            FROM orders
            WHERE status = 'Completed'
            """
        )

        summary = cursor.fetchone()

        cursor.execute(
            """
            SELECT
                orders.order_id,
                users.name AS customer_name,
                orders.total_amount,
                orders.status,
                orders.order_date
            FROM orders
            JOIN users
                ON users.user_id = orders.user_id
            WHERE orders.status = 'Completed'
            ORDER BY orders.order_date DESC
            """
        )

        completed_orders = cursor.fetchall()

    finally:
        cursor.close()
        connection.close()

    return jsonify(
        {
            "summary": {
                "total_orders": summary["total_orders"],
                "total_sales": float(summary["total_sales"]),
                "average_order": float(summary["average_order"]),
            },
            "orders": [
                {
                    "order_id": order["order_id"],
                    "customer_name": order["customer_name"],
                    "total_amount": float(order["total_amount"]),
                    "status": order["status"],
                    "order_date": (
                        order["order_date"].isoformat() if order["order_date"] else None
                    ),
                }
                for order in completed_orders
            ],
        }
    )


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
