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
INSERT INTO users (
    name,
    email,
    password_hash,
    role
)
VALUES
(
    'Test Employee',
    'employee@slicesync.com',
    'scrypt:32768:8:1$7JfNJp07GW0DCTJz$aba1bb08ec317d89a29150564e09b975454ab9a8cf27086fb0c38eb69d901baa9b2bc70e4281fa3d05a87c4e19bb8f529ac756a886f25c3387b74d15504ff8c7',
    'employee'
),
(
    'Test Manager',
    'manager@slicesync.com',
    'scrypt:32768:8:1$7JfNJp07GW0DCTJz$aba1bb08ec317d89a29150564e09b975454ab9a8cf27086fb0c38eb69d901baa9b2bc70e4281fa3d05a87c4e19bb8f529ac756a886f25c3387b74d15504ff8c7',
    'manager'
);