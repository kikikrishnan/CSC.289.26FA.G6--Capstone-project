
const API_BASE = "http://localhost:5000/api";

function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

let token = localStorage.getItem("token") || "";
let user = readStored("user", null);
let cart = readStored("cart", []);
let order = readStored("order", null);
let pizzas = [];
let selectedPizza = null;
let selectedSize = null;
let pizzaStyles = [];
let selectedStyle = null;
let selectedQuantity = 1;

const money = amount => "$" + Number(amount).toFixed(2);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function save() {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
  localStorage.setItem("cart", JSON.stringify(cart));
  localStorage.setItem("order", JSON.stringify(order));
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };

  if (options.body) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || "The request failed.");
    error.status = response.status;
    throw error;
  }
  return result;
}

function nav() {
  if (!user) {
    document.querySelector("#nav").innerHTML = "";
    return;
  }

  if (user.role === "manager") {
    document.querySelector("#nav").innerHTML = `
      <button onclick="page('employeeOrders')">Customer Orders</button>
      <button onclick="page('salesReport')">Sales Reports</button>
      <button onclick="logout()">Log out</button>`;
  } else if (user.role === "employee") {
    document.querySelector("#nav").innerHTML = `
      <button onclick="page('employeeOrders')">Customer Orders</button>
      <button onclick="logout()">Log out</button>`;
  } else {
    document.querySelector("#nav").innerHTML = `
      <button onclick="page('menu')">Menu</button>
      <button onclick="page('tracking')">Track Order</button>
      <button onclick="page('cart')">Cart <b>${cart.length}</b></button>
      <button onclick="logout()">Log out</button>`;
  }
}

function page(name) {
  nav();

  const pages = {
    login,
    register,
    menu,
    cart: cartPage,
    checkout,
    confirmation,
    tracking,
    employeeOrders,
    salesReport
  };
  const app = document.querySelector("#app");
  pages[name](app);
}

function login(app) {
  app.innerHTML = `
    <section class="auth"><div class="card">
      <div class="logo">🍕</div><small>WELCOME BACK</small>
      <h1>Sign in to SliceSync</h1>
      <p>Order your favorite pizza in just a few clicks.</p>
      <form onsubmit="doLogin(event)">
        <label>Email<input id="email" type="email" required></label>
        <label>Password<input id="password" type="password" required></label>
        <button class="primary">Sign In</button>
      </form>
      <hr>
      <button class="secondary" onclick="page('register')">Create an Account</button>
    </div></section>`;
}

async function doLogin(event) {
  event.preventDefault();

  try {
    const result = await api("/login", {
      method: "POST",
      body: JSON.stringify({
        email: document.querySelector("#email").value,
        password: document.querySelector("#password").value
      })
    });

    token = result.token;
    user = result.user;
    save();

    if (user.role === "manager") {
      page("salesReport");
    } else if (user.role === "employee") {
      page("employeeOrders");
    } else {
      page("menu");
    }

  } catch (error) {
    alert(error.message);
  }
}

function register(app) {
  app.innerHTML = `
    <section class="auth"><div class="card">
      <div class="logo">🍕</div><small>CREATE ACCOUNT</small>
      <h1>Join SliceSync</h1>
      <p>Create an account to start ordering.</p>
      <form onsubmit="doRegister(event)">
        <label>Full Name<input id="name" required></label>
        <label>Email<input id="email" type="email" required></label>
        <label>Password<input id="password" type="password" minlength="6" required></label>
        <button class="primary">Create Account</button>
      </form>
      <p>Already have an account?
        <button class="link" onclick="page('login')">Sign in</button>
      </p>
    </div></section>`;
}

async function doRegister(event) {
  event.preventDefault();
  try {
    const result = await api("/register", {
      method: "POST",
      body: JSON.stringify({
        name: document.querySelector("#name").value,
        email: document.querySelector("#email").value,
        password: document.querySelector("#password").value
      })
    });
    token = result.token;
    user = result.user;
    save();
    page("menu");
  } catch (error) {
    alert(error.message);
  }
}

function logout() {
  token = "";
  user = null;
  cart = [];
  order = null;
  save();
  page("login");
}

async function menu(app) {
  app.innerHTML = `<section class="content"><p>Loading menu...</p></section>`;

  try {
    [pizzas, pizzaStyles] = await Promise.all([
      api("/pizzas"),
      api("/pizza-styles")
    ]);
    if (!pizzaStyles.length) {
      throw new Error("No pizza styles are configured in the database.");
    }
  } catch (error) {
    if (error.status === 401) {
      logout();
      return;
    }
    app.innerHTML = `
      <section class="content">
        <p>${escapeHtml(error.message)}</p>
        <button class="primary" onclick="page('menu')">Try again</button>
      </section>`;
    return;
  }

  app.innerHTML = `
    <section class="content">
      <div class="hero"><div>
        <small>SLICE IT YOUR WAY</small>
        <h1>Good pizza.<br><span>Simple ordering.</span></h1>
        <p>Hi ${escapeHtml(user.name)}! Choose a pizza and place your order.</p>
        <button class="primary" onclick="document.querySelector('#products').scrollIntoView()">
          Browse Menu
        </button>
      </div><div class="heroPizza">🍕</div></div>
      <div class="heading" id="products">
        <div><small>OUR MENU</small><h2>Choose your pizza</h2></div>
        <button class="secondary" onclick="page('cart')">View Cart</button>
      </div>
      <div class="grid">
        ${pizzas.map(pizza => `
          <article class="pizza">
            <div class="pizzaImg">🍕</div>
            <div>
              <div class="title">
                <h3>${escapeHtml(pizza.name)}</h3>
                <b>From ${money(Math.min(...pizza.sizes.map(size => size.price)))}</b>
              </div>
              <p>${escapeHtml(pizza.description)}</p>
              <button class="primary full" onclick="customize(${pizza.id})">Customize pizza</button>
            </div>
          </article>`).join("")}
      </div>
    </section>`;
}

function customize(pizzaId) {
  selectedPizza = pizzas.find(pizza => pizza.id === pizzaId);
  if (!selectedPizza || !selectedPizza.sizes.length || !pizzaStyles.length) {
    alert("This pizza is currently unavailable.");
    return;
  }
  selectedSize = selectedPizza.sizes[0];
  selectedStyle = pizzaStyles[0];
  selectedQuantity = 1;
  showCustomizeModal();
}

function customizationUnitPrice() {
  return Number(selectedSize.price) + Number(selectedStyle.extra_price);
}

function showCustomizeModal() {
  document.querySelector("#modal")?.remove();

  const modal = document.createElement("div");
  modal.id = "modal";
  modal.className = "backdrop";
  modal.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="Customize pizza">
      <button class="close" onclick="closeModal()" aria-label="Close">×</button>
      <div class="modalPizza">🍕</div>
      <small>MAKE IT YOURS</small>
      <h2>${escapeHtml(selectedPizza.name)}</h2>
      <p>${escapeHtml(selectedPizza.description)}</p>

      <h3>1. Choose your crust</h3>
      <div class="choices">
        ${pizzaStyles.map(style => `
          <button type="button" class="${style.id === selectedStyle.id ? "selected" : ""}"
            onclick="selectStyle(${style.id})">
            ${escapeHtml(style.name)}
            <small>${escapeHtml(style.description)}</small>
            <small>${Number(style.extra_price) ? "+" + money(style.extra_price) : "Included"}</small>
          </button>`).join("")}
      </div>

      <h3>2. Choose your size</h3>
      <div class="choices">
        ${selectedPizza.sizes.map(size => `
          <button type="button" class="${size.id === selectedSize.id ? "selected" : ""}"
            onclick="selectSize(${size.id})">
            ${escapeHtml(size.size)}
            <small>${money(size.price)}</small>
          </button>`).join("")}
      </div>

      <h3>3. Quantity</h3>
      <div class="choices">
        <button type="button" onclick="changeQuantity(-1)" aria-label="Decrease quantity">−</button>
        <button type="button" disabled>${selectedQuantity}</button>
        <button type="button" onclick="changeQuantity(1)" aria-label="Increase quantity">+</button>
      </div>

      <div class="modalFoot">
        <strong>Total: ${money(customizationUnitPrice() * selectedQuantity)}</strong>
        <button class="primary" onclick="addToCart()">Add to Cart</button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

function selectSize(sizeId) {
  selectedSize = selectedPizza.sizes.find(size => size.id === sizeId);
  showCustomizeModal();
}

function selectStyle(styleId) {
  selectedStyle = pizzaStyles.find(style => style.id === styleId);
  showCustomizeModal();
}

function changeQuantity(change) {
  selectedQuantity = Math.max(1, Math.min(50, selectedQuantity + change));
  showCustomizeModal();
}

function closeModal() {
  document.querySelector("#modal")?.remove();
}

function addToCart() {
  if (!selectedPizza || !selectedSize || !selectedStyle) return;
  cart.push({
    id: Date.now() + Math.random(),
    pizza_id: selectedSize.id,
    style_id: selectedStyle.id,
    style: selectedStyle.name,
    name: selectedPizza.name,
    size: selectedSize.size,
    price: customizationUnitPrice(),
    quantity: selectedQuantity
  });
  save();
  closeModal();
  page("cart");
}

function subtotal() {
  return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

function cartPage(app) {
  if (!cart.length) {
    app.innerHTML = `
      <section class="content narrow">
        <div class="heading"><small>YOUR ORDER</small><h1>Shopping Cart</h1></div>
        <div class="empty">🛒<h2>Your cart is empty</h2>
          <p>Add a pizza from the menu to get started.</p>
          <button class="primary" onclick="page('menu')">Browse Menu</button>
        </div>
      </section>`;
    return;
  }

  const tax = subtotal() * 0.07;
  const hasLegacyItems = cart.some(item => !item.style_id);
  app.innerHTML = `
    <section class="content narrow">
      <div class="heading"><small>YOUR ORDER</small><h1>Shopping Cart</h1></div>
      <div>
        ${cart.map(item => `
          <div class="cart">
            <div class="icon">🍕</div>
            <div><h3>${escapeHtml(item.name)}</h3>
              <p>${escapeHtml(item.size)} · ${escapeHtml(item.style || "Style not selected")} · Qty: ${item.quantity}</p>
            </div>
            <b>${money(item.price * item.quantity)}</b>
            <button class="link" onclick="removeItem(${item.id})">Remove</button>
          </div>`).join("")}
      </div>
      <div class="summary">
        <div>Subtotal <b>${money(subtotal())}</b></div>
        <div>Tax <b>${money(tax)}</b></div>
        <h3>Total <b>${money(subtotal() + tax)}</b></h3>
        ${hasLegacyItems ? `<p>Some items were added before pizza styles were available. Remove and re-add those pizzas.</p>` : ""}
        <button class="primary full" ${hasLegacyItems ? "disabled" : ""} onclick="page('checkout')">Continue to Checkout</button>
      </div>
    </section>`;
}

function removeItem(itemId) {
  cart = cart.filter(item => item.id !== itemId);
  save();
  page("cart");
}

function checkout(app) {
  if (!cart.length || cart.some(item => !item.style_id)) {
    page("cart");
    return;
  }
  app.innerHTML = `
    <section class="content narrow">
      <div class="heading"><small>CHECKOUT</small><h1>Place Your Order</h1></div>
      <div class="form card">
        <h2>Order Summary</h2>
        <p>${cart.length} item(s)</p>
        <div class="row"><span>Total including tax</span>
          <b>${money(subtotal() * 1.07)}</b>
        </div>
        <div class="actions">
          <button class="secondary" onclick="page('cart')">Back to Cart</button>
          <button class="primary" onclick="placeOrder()">Place Order</button>
        </div>
      </div>
    </section>`;
}

async function placeOrder() {
  if (!cart.length || cart.some(item => !item.style_id)) {
    alert("Please re-add pizzas that do not have a selected crust style.");
    page("cart");
    return;
  }
  try {
    order = await api("/orders", {
      method: "POST",
      body: JSON.stringify({
        items: cart.map(item => ({
          pizza_id: item.pizza_id,
          style_id: item.style_id,
          quantity: item.quantity
        }))
      })
    });
    cart = [];
    save();
    page("confirmation");
  } catch (error) {
    alert(error.message);
  }
}

function confirmation(app) {
  if (!order) {
    page("menu");
    return;
  }

  app.innerHTML = `
    <section class="auth"><div class="card center">
      <div class="success">✓</div><small>ORDER CONFIRMED</small>
      <h1>Thank you for your order!</h1>
      <p>Your SliceSync order has been placed successfully.</p>
      <div class="row"><span>Order Number</span><b>${order.order_id}</b></div>
      <div class="row"><span>Total</span><b>${money(order.total_amount)}</b></div>
      <button class="primary" onclick="page('tracking')">Track Order</button>
      <button class="secondary" onclick="page('menu')">Back to Menu</button>
    </div></section>`;
}

async function tracking(app) {
  if (!order?.order_id) {
    app.innerHTML = `
      <section class="content narrow">
        <div class="heading"><small>ORDER TRACKING</small><h1>Track Your Order</h1></div>
        <div class="empty">📦<h2>No active order</h2>
          <button class="primary" onclick="page('menu')">Browse Menu</button>
        </div>
      </section>`;
    return;
  }

  app.innerHTML = `<section class="content narrow"><p>Loading order...</p></section>`;

  try {
    const currentOrder = await api(`/orders/${order.order_id}`);
    order = currentOrder;
    save();

    const statuses = ["Placed", "Preparing", "Ready", "Completed"];
    const currentStep = statuses.indexOf(currentOrder.status);

    app.innerHTML = `
      <section class="content narrow">
        <div class="heading"><small>ORDER TRACKING</small><h1>Track Your Order</h1></div>
        <div class="card">
          <div class="row"><span>Order</span><b>${currentOrder.order_id}</b></div>
          <div class="steps">
            ${statuses.map((status, index) => `
              <div class="${index <= currentStep ? "active" : ""}">
                <span>${index <= currentStep ? "✓" : index + 1}</span>
                <b>${escapeHtml(status)}</b>
              </div>`).join("")}
          </div>
          <p class="center">Current status: <b>${escapeHtml(currentOrder.status)}</b></p>
          <p>${currentOrder.items.map(item =>
            `${escapeHtml(item.quantity)} × ${escapeHtml(item.size)} ${escapeHtml(item.name)}${item.style ? " · " + escapeHtml(item.style) : ""}`
          ).join("<br>")}</p>
          <button class="secondary" onclick="page('menu')">Order More Pizza</button>
        </div>
      </section>`;
  } catch (error) {
    if (error.status === 401) {
      logout();
      return;
    }
    app.innerHTML = `
      <section class="content narrow">
        <p>${escapeHtml(error.message)}</p>
        <button class="primary" onclick="page('tracking')">Try again</button>
      </section>`;
  }
}

async function employeeOrders(app) {
  app.innerHTML = `
    <section class="content narrow">
      <p>Loading customer orders...</p>
    </section>`;

  try {
    const orders = await api("/employee/orders");

    app.innerHTML = `
      <section class="content narrow">
        <div class="heading">
          <div>
            <small>EMPLOYEE DASHBOARD</small>
            <h1>Customer Orders</h1>
          </div>
        </div>

        ${orders.length ? orders.map(order => `
          <div class="card">
            <div class="row">
              <span>Order #${order.order_id}</span>
              <b>${escapeHtml(order.status)}</b>
            </div>

            <p>Customer: <b>${escapeHtml(order.customer_name)}</b></p>
            <p>Total: <b>${money(order.total_amount)}</b></p>

            <div class="actions">
              <button class="secondary"
                onclick="updateOrderStatus(${order.order_id}, 'Preparing')">
                Preparing
              </button>

              <button class="secondary"
                onclick="updateOrderStatus(${order.order_id}, 'Ready')">
                Ready
              </button>

              <button class="primary"
                onclick="updateOrderStatus(${order.order_id}, 'Completed')">
                Completed
              </button>
            </div>
          </div>
        `).join("") : `
          <div class="empty">
            <h2>No customer orders</h2>
            <p>New orders will appear here.</p>
          </div>
        `}
      </section>`;
  } catch (error) {
    if (error.status === 401) {
      logout();
      return;
    }

    app.innerHTML = `
      <section class="content narrow">
        <p>${escapeHtml(error.message)}</p>
      </section>`;
  }
}

async function updateOrderStatus(orderId, status) {
  try {
    await api(`/employee/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });

    page("employeeOrders");
  } catch (error) {
    alert(error.message);
  }
}

async function salesReport(app) {
  app.innerHTML = `
    <section class="content narrow">
      <p>Loading sales report...</p>
    </section>`;

  try {
    const report = await api("/reports/sales");

    app.innerHTML = `
      <section class="content narrow">
        <div class="heading">
          <div>
            <small>MANAGER DASHBOARD</small>
            <h1>Sales Reports</h1>
          </div>
        </div>

        <div class="card">
          <h2>Sales Summary</h2>

          <div class="row">
            <span>Total Orders</span>
            <b>${report.summary.total_orders}</b>
          </div>

          <div class="row">
            <span>Total Sales</span>
            <b>${money(report.summary.total_sales)}</b>
          </div>

          <div class="row">
            <span>Average Order</span>
            <b>${money(report.summary.average_order)}</b>
          </div>
        </div>

        <div class="heading">
          <div>
            <small>COMPLETED ORDERS</small>
            <h2>Order Details</h2>
          </div>
        </div>

        ${report.orders.length ? report.orders.map(order => `
          <div class="card">
            <div class="row">
              <span>Order #${order.order_id}</span>
              <b>${escapeHtml(order.status)}</b>
            </div>

            <p>Customer: <b>${escapeHtml(order.customer_name)}</b></p>
            <p>Total: <b>${money(order.total_amount)}</b></p>
          </div>
        `).join("") : `
          <div class="empty">
            <h2>No completed orders</h2>
            <p>Completed orders will appear in the sales report.</p>
          </div>
        `}
      </section>`;
  } catch (error) {
    if (error.status === 401) {
      logout();
      return;
    }

    app.innerHTML = `
      <section class="content narrow">
        <p>${escapeHtml(error.message)}</p>
      </section>`;
  }
}

function goHome() {
  if (user?.role === "manager") {
    page("salesReport");
  } else if (user?.role === "employee") {
    page("employeeOrders");
  } else {
    page("menu");
  }
}

if (user && token) {
  if (user.role === "manager") {
    page("salesReport");
  } else if (user.role === "employee") {
    page("employeeOrders");
  } else {
    page("menu");
  }
} else {
  page("login");
}
