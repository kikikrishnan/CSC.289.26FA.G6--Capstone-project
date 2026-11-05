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
-- Pizza customization: available crust options
CREATE TABLE IF NOT EXISTS crusts (
    crust_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    extra_price DECIMAL(6,2) NOT NULL DEFAULT 0.00
);

-- Pizza customization: available toppings
CREATE TABLE IF NOT EXISTS toppings (
    topping_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    extra_price DECIMAL(6,2) NOT NULL DEFAULT 0.00
);

-- Customization selections for each ordered pizza
CREATE TABLE IF NOT EXISTS order_item_customizations (
    customization_id INT AUTO_INCREMENT PRIMARY KEY,
    order_item_id INT NOT NULL UNIQUE,
    crust_id INT,
    special_instructions VARCHAR(500),
    FOREIGN KEY (order_item_id)
        REFERENCES order_items(order_item_id),
    FOREIGN KEY (crust_id)
        REFERENCES crusts(crust_id)
);

-- Toppings selected for each ordered pizza
CREATE TABLE IF NOT EXISTS order_item_toppings (
    order_item_id INT NOT NULL,
    topping_id INT NOT NULL,
    PRIMARY KEY (order_item_id, topping_id),
    FOREIGN KEY (order_item_id)
        REFERENCES order_items(order_item_id),
    FOREIGN KEY (topping_id)
        REFERENCES toppings(topping_id)
);