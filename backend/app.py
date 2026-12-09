import os
from collections import defaultdict
from datetime import date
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
    token = token_signer.dumps({
        "user_id": user["user_id"],
        "role": user.get("role", "customer"),
    })
    return jsonify({
        "token": token,
        "user": {
            "id": user["user_id"],
            "name": user["name"],
            "email": user["email"],
            "role": user.get("role", "customer"),
        },
    })


@app.get("/api/health")
def health_check():
    return jsonify({"status": "ok", "service": "slicesync-backend"})

@app.post("/api/employee/register")
def employee_register():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    role = str(data.get("role", "employee")).strip().lower()

    if not name or not email or len(password) < 6 or role not in ("employee", "manager"):
        return error("Enter a name, valid email, and password of at least 6 characters.", 400)

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            INSERT INTO users (name, email, password_hash, role)
            VALUES (%s, %s, %s, %s)
            """,
            (name, email, generate_password_hash(password), role),
        )
        connection.commit()
        user = {
            "user_id": cursor.lastrowid,
            "name": name,
            "email": email,
            "role": role,
        }
    except IntegrityError:
        connection.rollback()
        return error("An account with that email already exists.", 409)
    finally:
        cursor.close()
        connection.close()

    return auth_response(user), 201

@app.post("/api/register")
def register():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    if not name or not email or len(password) < 6:
        return error("Enter a name, valid email, and password of at least 6 characters.", 400)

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
            "SELECT user_id, name, email, password_hash, role FROM users WHERE email = %s",
            (email,),
        )
        user = cursor.fetchone()
    finally:
        cursor.close()
        connection.close()

    if (
        not user
        or user["role"] != "customer"
        or not check_password_hash(user["password_hash"], password)
    ):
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
        pizza["sizes"].append({
            "id": row["pizza_id"],
            "size": row["size"],
            "price": float(row["price"]),
        })

    return jsonify([
        {"id": item["sizes"][0]["id"], **item}
        for item in grouped.values()
    ])
# Get available pizza crusts and toppings
@app.get("/api/customization")
@require_auth
def get_customization():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT crust_id, name, extra_price
            FROM crusts
            ORDER BY crust_id
            """
        )
        crusts = cursor.fetchall()

        cursor.execute(
            """
            SELECT topping_id, name, extra_price
            FROM toppings
            ORDER BY topping_id
            """
        )
        toppings = cursor.fetchall()

    finally:
        cursor.close()
        connection.close()

    return jsonify({
        "crusts": [
            {
                "id": crust["crust_id"],
                "name": crust["name"],
                "price": float(crust["extra_price"])
            }
            for crust in crusts
        ],
        "toppings": [
            {
                "id": topping["topping_id"],
                "name": topping["name"],
                "price": float(topping["extra_price"])
            }
            for topping in toppings
        ]
    })
@app.get("/api/employee/orders")
@require_auth
def get_employee_order_list():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        # Get all orders
        cursor.execute(
            """
            SELECT
                orders.order_id,
                orders.status,
                orders.total_amount,
                orders.order_date,
                users.name AS customer_name
            FROM orders
            JOIN users ON users.user_id = orders.user_id
            ORDER BY orders.order_date DESC
            """
        )

        orders = cursor.fetchall()

        # Get all pizza items and their customizations
        cursor.execute(
            """
            SELECT
                oi.order_id,
                oi.order_item_id,
                oi.quantity,
                oi.item_price,
                p.name AS pizza_name,
                p.size AS pizza_size,
                c.name AS crust_name,
                oic.special_instructions
            FROM order_items AS oi
            JOIN pizzas AS p
                ON p.pizza_id = oi.pizza_id
            LEFT JOIN order_item_customizations AS oic
                ON oic.order_item_id = oi.order_item_id
            LEFT JOIN crusts AS c
                ON c.crust_id = oic.crust_id
            ORDER BY oi.order_item_id
            """
        )

        items = cursor.fetchall()

        # Get toppings for each pizza item
        cursor.execute(
            """
            SELECT
                oit.order_item_id,
                t.name AS topping_name
            FROM order_item_toppings AS oit
            JOIN toppings AS t
                ON t.topping_id = oit.topping_id
            ORDER BY oit.order_item_id, t.name
            """
        )

        toppings = cursor.fetchall()

        toppings_by_item = {}

        for topping in toppings:
            item_id = topping["order_item_id"]
            toppings_by_item.setdefault(item_id, []).append(
                topping["topping_name"]
            )

        items_by_order = {}

        for item in items:
            order_id = item["order_id"]

            items_by_order.setdefault(order_id, []).append({
                "order_item_id": item["order_item_id"],
                "pizza_name": item["pizza_name"],
                "pizza_size": item["pizza_size"],
                "quantity": item["quantity"],
                "item_price": float(item["item_price"]),
                "crust": item["crust_name"],
                "toppings": toppings_by_item.get(
                    item["order_item_id"], []
                ),
                "special_instructions": (
                    item["special_instructions"] or ""
                ),
            })

        result = []

        for order in orders:
            result.append({
                "order_id": order["order_id"],
                "status": order["status"],
                "total_amount": float(order["total_amount"]),
                "order_date": (
                    order["order_date"].isoformat()
                    if order["order_date"] else None
                ),
                "customer_name": order["customer_name"],
                "items": items_by_order.get(order["order_id"], []),
            })

        return jsonify(result)

    finally:
        cursor.close()
        connection.close()

@app.put("/api/orders/<int:order_id>/status")
@require_auth
def update_order_status(order_id):
    data = request.get_json(silent=True) or {}
    new_status = str(data.get("status", "")).strip()

    if new_status not in ["Placed", "Preparing", "Ready", "Completed"]:
        return error("Invalid status value.", 400)

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT order_id FROM orders WHERE order_id = %s",
            (order_id,),
        )
        order = cursor.fetchone()

        if not order:
            return error("Order not found.", 404)

        cursor.execute(
            "UPDATE orders SET status = %s WHERE order_id = %s",
            (new_status, order_id),
        )
        connection.commit()
    finally:
        cursor.close()
        connection.close()

    return jsonify({"message": f"Order {order_id} status updated to {new_status}."})

@app.post("/api/employee/login")
def employee_login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))

    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            "SELECT user_id, name, email, password_hash, role FROM users WHERE email = %s",
            (email,),
        )
        user = cursor.fetchone()
    finally:
        cursor.close()
        connection.close()

    if (
        not user
        or user["role"] not in ("employee", "manager")
        or not check_password_hash(user["password_hash"], password)
    ):
        return error("Email or password is incorrect.", 401)

    return auth_response(user)

@app.get("/api/customer/orders")
@require_auth
def get_order_list():
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT order_id, status, total_amount, order_date
            FROM orders
            WHERE user_id = %s
            ORDER BY order_date DESC
            """,
            (g.user_id,),
        )
        orders = cursor.fetchall()
    finally:
        cursor.close()
        connection.close()

    return jsonify([
        {
            "order_id": order["order_id"],
            "status": order["status"],
            "total_amount": float(order["total_amount"]),
            "order_date": order["order_date"].isoformat() if order["order_date"] else None,
        }
        for order in orders
    ])


@app.post("/api/orders/create")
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
        subtotal = 0

        for item in items:
            try:
                pizza_id = int(item.get("pizza_id"))
                quantity = int(item.get("quantity"))
            except (TypeError, ValueError, AttributeError):
                return error("Each order item needs a pizza and quantity.", 400)

            if quantity < 1 or quantity > 50:
                return error("Quantity must be between 1 and 50.", 400)

            cursor.execute(
                "SELECT pizza_id, price FROM pizzas WHERE pizza_id = %s",
                (pizza_id,),
            )
            pizza = cursor.fetchone()

            if not pizza:
                return error("A selected pizza is no longer available.", 400)

            price = float(pizza["price"])

            # Validate and price the selected crust
            crust_id = item.get("crust_id")
            if crust_id is not None:
                try:
                    crust_id = int(crust_id)
                except (TypeError, ValueError):
                    return error("Invalid crust selection.", 400)

                cursor.execute(
                    "SELECT crust_id, extra_price FROM crusts WHERE crust_id = %s",
                    (crust_id,),
                )
                crust = cursor.fetchone()

                if not crust:
                    return error("Selected crust is unavailable.", 400)

                price += float(crust["extra_price"])

            # Validate and price selected toppings
            topping_ids = item.get("topping_ids", [])

            if not isinstance(topping_ids, list):
                return error("Invalid toppings selection.", 400)

            try:
                topping_ids = [int(tid) for tid in topping_ids]
            except (TypeError, ValueError):
                return error("Invalid topping ID.", 400)

            if len(topping_ids) != len(set(topping_ids)):
                return error("Duplicate toppings are not allowed.", 400)

            if len(topping_ids) > 20:
                return error("Too many toppings selected.", 400)

            for topping_id in topping_ids:
                cursor.execute(
                    "SELECT topping_id, extra_price FROM toppings WHERE topping_id = %s",
                    (topping_id,),
                )
                topping = cursor.fetchone()

                if not topping:
                    return error("A selected topping is unavailable.", 400)

                price += float(topping["extra_price"])

            instructions = item.get("special_instructions", "")

            if not isinstance(instructions, str) or len(instructions) > 500:
                return error("Invalid special instructions.", 400)

            price = round(price, 2)
            subtotal += price * quantity

            order_items.append({
                "pizza_id": pizza_id,
                "quantity": quantity,
                "price": price,
                "crust_id": crust_id,
                "topping_ids": topping_ids,
                "instructions": instructions.strip(),
            })

        subtotal = round(subtotal, 2)
        tax = round(subtotal * 0.07, 2)
        total = round(subtotal + tax, 2)

        cursor.execute(
            """
            INSERT INTO orders (user_id, status, total_amount)
            VALUES (%s, %s, %s)
            """,
            (g.user_id, "Placed", total),
        )
        order_id = cursor.lastrowid

        for item in order_items:
            cursor.execute(
                """
                INSERT INTO order_items
                    (order_id, pizza_id, quantity, item_price)
                VALUES (%s, %s, %s, %s)
                """,
                (
                    order_id,
                    item["pizza_id"],
                    item["quantity"],
                    item["price"],
                ),
            )

            order_item_id = cursor.lastrowid

            if (
                item["crust_id"] is not None
                or item["topping_ids"]
                or item["instructions"]
            ):
                cursor.execute(
                    """
                    INSERT INTO order_item_customizations
                        (order_item_id, crust_id, special_instructions)
                    VALUES (%s, %s, %s)
                    """,
                    (
                        order_item_id,
                        item["crust_id"],
                        item["instructions"],
                    ),
                )

            for topping_id in item["topping_ids"]:
                cursor.execute(
                    """
                    INSERT INTO order_item_toppings
                        (order_item_id, topping_id)
                    VALUES (%s, %s)
                    """,
                    (order_item_id, topping_id),
                )

        connection.commit()

    except Exception:
        connection.rollback()
        raise

    finally:
        cursor.close()
        connection.close()

    return jsonify({
        "order_id": order_id,
        "subtotal": subtotal,
        "tax": tax,
        "total_amount": total,
        "status": "Placed",
    }), 201

@app.get("/api/orders/<int:order_id>")
@require_auth
def get_order(order_id):
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            """
            SELECT order_id, status, total_amount, order_date
            FROM orders
            WHERE order_id = %s AND user_id = %s
            """,
            (order_id, g.user_id),
        )
        order = cursor.fetchone()

        if not order:
            return error("Order not found.", 404)

        cursor.execute(
            """
            SELECT
                oi.order_item_id,
                p.name,
                p.size,
                oi.quantity,
                oi.item_price,
                c.name AS crust,
                oic.special_instructions
            FROM order_items AS oi
            JOIN pizzas AS p
                ON p.pizza_id = oi.pizza_id
            LEFT JOIN order_item_customizations AS oic
                ON oic.order_item_id = oi.order_item_id
            LEFT JOIN crusts AS c
                ON c.crust_id = oic.crust_id
            WHERE oi.order_id = %s
            ORDER BY oi.order_item_id
            """,
            (order_id,),
        )
        items = cursor.fetchall()

        item_ids = [item["order_item_id"] for item in items]
        toppings_by_item = {}

        if item_ids:
            placeholders = ", ".join(["%s"] * len(item_ids))

            cursor.execute(
                f"""
                SELECT
                    oit.order_item_id,
                    t.name AS topping_name
                FROM order_item_toppings AS oit
                JOIN toppings AS t
                    ON t.topping_id = oit.topping_id
                WHERE oit.order_item_id IN ({placeholders})
                ORDER BY oit.order_item_id, t.name
                """,
                tuple(item_ids),
            )

            for topping in cursor.fetchall():
                item_id = topping["order_item_id"]
                toppings_by_item.setdefault(item_id, []).append(
                    topping["topping_name"]
                )

        return jsonify({
            "order_id": order["order_id"],
            "status": order["status"],
            "total_amount": float(order["total_amount"]),
            "order_date": (
                order["order_date"].isoformat()
                if order["order_date"] else None
            ),
            "items": [
                {
                    "name": item["name"],
                    "size": item["size"],
                    "quantity": item["quantity"],
                    "item_price": float(item["item_price"]),
                    "crust": item["crust"],
                    "toppings": toppings_by_item.get(
                        item["order_item_id"], []
                    ),
                    "special_instructions": (
                        item["special_instructions"] or ""
                    ),
                }
                for item in items
            ],
        })

    finally:
        cursor.close()
        connection.close()


@app.get("/api/reports/sales")
@require_role("manager")
def sales_report():
    start_date = request.args.get("start_date", "").strip()
    end_date = request.args.get("end_date", "").strip()
    status = request.args.get("status", "Completed").strip()
    allowed_statuses = {"all", "Placed", "Preparing", "Ready", "Completed"}

    try:
        if start_date:
            if date.fromisoformat(start_date).isoformat() != start_date:
                raise ValueError
        if end_date:
            if date.fromisoformat(end_date).isoformat() != end_date:
                raise ValueError
    except ValueError:
        return error("Dates must use YYYY-MM-DD format.", 400)

    if start_date and end_date and start_date > end_date:
        return error("Start date must be on or before end date.", 400)
    if status not in allowed_statuses:
        return error("Invalid order status.", 400)

    conditions = []
    parameters = []
    if start_date:
        conditions.append("orders.order_date >= %s")
        parameters.append(start_date)
    if end_date:
        conditions.append("orders.order_date < DATE_ADD(%s, INTERVAL 1 DAY)")
        parameters.append(end_date)
    if status != "all":
        conditions.append("orders.status = %s")
        parameters.append(status)

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    connection = get_db_connection()
    cursor = connection.cursor(dictionary=True)

    try:
        cursor.execute(
            f"""
            SELECT
                COUNT(*) AS total_orders,
                COALESCE(SUM(total_amount), 0) AS total_sales,
                COALESCE(AVG(total_amount), 0) AS average_order
            FROM orders
            {where_clause}
            """,
            tuple(parameters),
        )
        summary = cursor.fetchone()

        cursor.execute(
            f"""
            SELECT
                DATE(orders.order_date) AS report_date,
                COUNT(*) AS total_orders,
                COALESCE(SUM(orders.total_amount), 0) AS total_sales,
                COALESCE(AVG(orders.total_amount), 0) AS average_order
            FROM orders
            {where_clause}
            GROUP BY DATE(orders.order_date)
            ORDER BY report_date DESC
            """,
            tuple(parameters),
        )
        daily_sales = cursor.fetchall()

        cursor.execute(
            f"""
            SELECT
                orders.order_id,
                users.name AS customer_name,
                orders.total_amount,
                orders.status,
                orders.order_date
            FROM orders
            JOIN users ON users.user_id = orders.user_id
            {where_clause}
            ORDER BY orders.order_date DESC
            """,
            tuple(parameters),
        )
        orders = cursor.fetchall()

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
            "daily_sales": [
                {
                    "date": report["report_date"].isoformat(),
                    "total_orders": report["total_orders"],
                    "total_sales": float(report["total_sales"]),
                    "average_order": float(report["average_order"]),
                }
                for report in daily_sales
            ],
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
                for order in orders
            ],
        }
    )

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)