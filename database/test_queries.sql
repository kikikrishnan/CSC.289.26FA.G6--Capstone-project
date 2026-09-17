USE slicesync;

SELECT * FROM users;

SELECT * FROM pizzas;

SELECT * FROM orders;

SELECT * FROM order_items;

SELECT
    users.name AS customer,
    orders.order_id,
    pizzas.name AS pizza,
    order_items.quantity,
    order_items.item_price,
    orders.status
FROM orders
JOIN users
    ON orders.user_id = users.user_id
JOIN order_items
    ON orders.order_id = order_items.order_id
JOIN pizzas
    ON order_items.pizza_id = pizzas.pizza_id;