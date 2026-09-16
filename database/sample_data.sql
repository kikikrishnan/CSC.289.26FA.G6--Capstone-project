USE slicesync;

INSERT INTO users (
    name,
    email,
    password_hash,
    role
)
VALUES (
    'Test Customer',
    'customer@test.com',
    'test_hash',
    'customer'
);

INSERT INTO pizzas (
    name,
    size,
    price,
    description
)
VALUES
(
    'Margherita',
    'Medium',
    13.99,
    'Tomato sauce, mozzarella, and fresh basil'
),
(
    'Pepperoni',
    'Large',
    15.99,
    'Pepperoni and cheese'
),
(
    'Veggie',
    'Medium',
    10.99,
    'Vegetables and cheese'
);

INSERT INTO orders (
    user_id,
    status,
    total_amount
)
VALUES (
    1,
    'Placed',
    29.98
);

INSERT INTO order_items (
    order_id,
    pizza_id,
    quantity,
    item_price
)
VALUES
(
    1,
    1,
    1,
    13.99
),
(
    1,
    2,
    1,
    15.99
);