CREATE DATABASE IF NOT EXISTS slicesync;

USE slicesync;

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL
);

CREATE TABLE IF NOT EXISTS pizzas (
    pizza_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    size VARCHAR(50) NOT NULL,
    price DECIMAL(6,2) NOT NULL,
    description VARCHAR(255)
);

CREATE TABLE IF NOT EXISTS pizza_styles (
    style_id INT AUTO_INCREMENT PRIMARY KEY,
    style_name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255),
    extra_price DECIMAL(6,2) NOT NULL DEFAULT 0.00
);

INSERT IGNORE INTO pizza_styles
    (style_name, description, extra_price)
VALUES
    (
        'Pan Pizza',
        'Thick and fluffy crust with a crispy golden bottom.',
        0.00
    ),
    (
        'New York Style',
        'Large, thin, foldable pizza crust.',
        0.00
    ),
    (
        'Thin Crust',
        'Light, thin, and extra crispy pizza crust.',
        0.00
    ),
    (
        'Hand-Tossed',
        'Traditional pizza with a soft and chewy crust.',
        0.00
    ),
    (
        'Stuffed Crust',
        'Pizza crust filled with melted cheese.',
        0.00
    );

CREATE TABLE IF NOT EXISTS orders (
    order_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    order_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'Placed',
    total_amount DECIMAL(8,2) NOT NULL,

    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS order_items (
    order_item_id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    pizza_id INT NOT NULL,
    quantity INT NOT NULL,
    item_price DECIMAL(6,2) NOT NULL,

    FOREIGN KEY (order_id)
        REFERENCES orders(order_id),

    FOREIGN KEY (pizza_id)
        REFERENCES pizzas(pizza_id)
);

ALTER TABLE order_items
ADD COLUMN style_id INT NULL,
ADD CONSTRAINT fk_order_item_style
    FOREIGN KEY (style_id)
    REFERENCES pizza_styles(style_id);

SELECT * FROM pizza_styles;