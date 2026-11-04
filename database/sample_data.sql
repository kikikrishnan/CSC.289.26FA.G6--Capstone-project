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
-- Additional pizza sizes for SliceSync
-- Added by Ronald Louis
-- Preserve existing pizzas and prevent duplicate size entries.
INSERT INTO pizzas (name, size, price, description)
SELECT new_pizzas.name,
       new_pizzas.size,
       new_pizzas.price,
       new_pizzas.description
FROM (
    SELECT 'Margherita' AS name, 'Small' AS size, 10.99 AS price,
           'Tomato sauce, mozzarella, and fresh basil' AS description
    UNION ALL
    SELECT 'Margherita', 'Large', 16.99,
           'Tomato sauce, mozzarella, and fresh basil'
    UNION ALL
    SELECT 'Margherita', 'Extra Large', 19.99,
           'Tomato sauce, mozzarella, and fresh basil'
    UNION ALL
    SELECT 'Pepperoni', 'Small', 9.99,
           'Pepperoni and cheese'
    UNION ALL
    SELECT 'Pepperoni', 'Medium', 12.99,
           'Pepperoni and cheese'
    UNION ALL
    SELECT 'Pepperoni', 'Extra Large', 18.99,
           'Pepperoni and cheese'
    UNION ALL
    SELECT 'Veggie', 'Small', 8.99,
           'Vegetables and cheese'
    UNION ALL
    SELECT 'Veggie', 'Large', 13.99,
           'Vegetables and cheese'
    UNION ALL
    SELECT 'Veggie', 'Extra Large', 16.99,
           'Vegetables and cheese'
) AS new_pizzas
WHERE NOT EXISTS (
    SELECT 1
    FROM pizzas AS existing
    WHERE existing.name = new_pizzas.name
      AND existing.size = new_pizzas.size
);