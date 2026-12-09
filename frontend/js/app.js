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

// Pizza customization options
let customizationOptions = {
  crusts: [],
  toppings: []
};

let selectedCrust = null;
let selectedToppings = [];
let specialInstructions = "";

const money = amount => "$" + Number(amount).toFixed(2);
const isEmployee = account =>
  account && String(account.role || "").toLowerCase() === "employee";
const isManager = account =>
  account && String(account.role || "").toLowerCase() === "manager";
function formatOrderDate(value) {
  if (!value) return "Unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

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

  if (isManager(user)) {
    document.querySelector("#nav").innerHTML = `
      <button onclick="page('salesReport')">Sales Reports</button>
      <button onclick="logout()">Log out</button>
    `;
    return;
  }

  document.querySelector("#nav").innerHTML = isEmployee(user)
    ? `<button onclick="page('currentorders')">Current Orders</button>
       <button onclick="logout()">Log out</button>`
    : `<button onclick="page('menu')">Menu</button>
       <button onclick="page('tracking')">Track Order</button>
       <button onclick="page('cart')">Cart <b>${cart.length}</b></button>
       <button onclick="logout()">Log out</button>`;
}

function page(name) {
  nav();
  const app = document.querySelector("#app");
  const pages = {
    login,
    employeelogin,
    employeeregister,
    currentorders,
    register,
    menu,
    cart: cartPage,
    checkout,
    confirmation,
    tracking,
    salesReport
  };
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
      <button class="secondary" onclick="page('employeelogin')">Employee Login</button>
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
    page(isManager(user) ? "salesReport" : (isEmployee(user) ? "currentorders" : "menu"));
  } catch (error) {
    alert(error.message);
  }
}

function employeeregister(app) {
    app.innerHTML = `
        <section class="auth"><div class="card">
            <div class="logo">🍕</div><small>EMPLOYEE REGISTRATION</small>
            <h1>Create an Employee Account</h1>
            <p>Register to manage orders.</p>
            <form onsubmit="doEmployeeRegister(event)">
                <label>Name<input id="name" required></label>
                <label>Email<input id="email" type="email" required></label>
                <label>Password<input id="password" type="password" minlength="6" required></label>
                <label>
                  <input id="manager" type="checkbox">
                  Register as manager
                </label>
                <button class="primary">Create Account</button>
                <button class="secondary" onclick="page('employeelogin')">Back to Employee Login</button>
            </form>
        </div></section>`;
}

async function doEmployeeRegister(event) {
    event.preventDefault();
    try {
        const result = await api("/employee/register", {
            method: "POST",
            body: JSON.stringify({
                name: document.querySelector("#name").value,
                email: document.querySelector("#email").value,
                password: document.querySelector("#password").value,
                role: document.querySelector("#manager").checked ? "manager" : "employee"
            })
        });
        token = result.token;
        user = result.user;
        save();
        page(user.role === "manager" ? "salesReport" : "currentorders");
    } catch (error) {
        alert(error.message);
    }
}

function employeelogin(app) {
    app.innerHTML = `
        <section class="auth"><div class="card">
            <div class="logo">🍕</div><small>EMPLOYEE LOGIN</small>
            <h1>Sign in to SliceSync</h1>
            <p>Access your employee account.</p>
            <form onsubmit="doEmployeeLogin(event)">
                <label>Email<input id="email" type="email" required></label>
                <label>Password<input id="password" type="password" required></label>
                <button class="primary">Sign In</button>
                <button class="secondary" onclick="page('employeeregister')">Create an Account</button>
                <button class="secondary" onclick="page('login')">Back to Customer Login</button>
            </form>
        </div></section>`;
}

async function doEmployeeLogin(event) {
    event.preventDefault();
    try {
        const result = await api("/employee/login", {
            method: "POST",
            body: JSON.stringify({
                email: document.querySelector("#email").value,
                password: document.querySelector("#password").value
            })
        });
        token = result.token;
        user = result.user;
        save();
        page(user.role === "manager" ? "salesReport" : "currentorders");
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
    pizzas = await api("/pizzas");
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
        
      </div><div class="heroPizza">🍕</div></div>
      <div class="heading" id="products">
        <div><small>OUR MENU</small><h2>Choose your pizza</h2></div>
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
              <button class="primary full" onclick="customize(${pizza.id})">Choose size</button>
            </div>
          </article>`).join("")}
      </div>
    </section>`;
}

async function customize(pizzaId) {
  selectedPizza = pizzas.find(pizza => pizza.id === pizzaId);

  if (!selectedPizza || !selectedPizza.sizes.length) {
    alert("This pizza is unavailable.");
    return;
  }

  selectedSize = selectedPizza.sizes[0];

  try {
    customizationOptions = await api("/customization");

    selectedCrust = customizationOptions.crusts[0] || null;
    selectedToppings = [];
    specialInstructions = "";

    showCustomizeModal();
  } catch (error) {
    alert("Unable to load customization options: " + error.message);
  }
}

function showCustomizeModal() {
    const instructionsField = document.querySelector("#pizzaInstructions");

  if (instructionsField) {
    specialInstructions = instructionsField.value;
  }
  document.querySelector("#modal")?.remove();

  const modal = document.createElement("div");
  modal.id = "modal";
  modal.className = "backdrop";

  const totalPrice =
    Number(selectedSize.price) +
    Number(selectedCrust?.price || 0) +
    selectedToppings.reduce(
      (sum, topping) => sum + Number(topping.price), 0
    );

  modal.innerHTML = `
    <div class="modal" style="max-height:90vh;overflow-y:auto;">
      <button class="close" onclick="closeModal()">×</button>
      <div class="modalPizza">🍕</div>

      <h2>${escapeHtml(selectedPizza.name)}</h2>
      <p>${escapeHtml(selectedPizza.description)}</p>

      <h3>Choose Your Size</h3>
      <div class="choices">
        ${selectedPizza.sizes.map(size => `
          <button class="${size.id === selectedSize.id ? "selected" : ""}"
            onclick="selectSize(${size.id})">
            ${escapeHtml(size.size)}
            <small>${money(size.price)}</small>
          </button>
        `).join("")}
      </div>

      <h3>Choose Your Crust</h3>
      <div class="choices">
        ${customizationOptions.crusts.map(crust => `
          <button class="${selectedCrust?.id === crust.id ? "selected" : ""}"
            onclick="selectCrust(${crust.id})">
            ${escapeHtml(crust.name)}
            <small>+${money(crust.price)}</small>
          </button>
        `).join("")}
      </div>

      <h3>Add Toppings</h3>
      <div class="choices">
        ${customizationOptions.toppings.map(topping => `
          <button class="${
            selectedToppings.some(t => t.id === topping.id) ? "selected" : ""
          }" onclick="toggleTopping(${topping.id})">
            ${escapeHtml(topping.name)}
            <small>+${money(topping.price)}</small>
          </button>
        `).join("")}
      </div>

      <h3>Special Instructions</h3>
      <textarea id="pizzaInstructions"
        maxlength="500"
        placeholder="Example: Light sauce, well done..."
        oninput="specialInstructions = this.value"
        style="width:100%;min-height:75px;"
      >${escapeHtml(specialInstructions)}</textarea>

      <div class="modalFoot">
        <button class="primary" onclick="addToCart()">
          Add to Cart · ${money(totalPrice)}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}
function selectCrust(crustId) {
  selectedCrust = customizationOptions.crusts.find(
    crust => crust.id === crustId
  );

  showCustomizeModal();
}

function toggleTopping(toppingId) {
  const topping = customizationOptions.toppings.find(
    topping => topping.id === toppingId
  );

  if (!topping) return;

  const alreadySelected = selectedToppings.some(
    selected => selected.id === toppingId
  );

  if (alreadySelected) {
    selectedToppings = selectedToppings.filter(
      selected => selected.id !== toppingId
    );
  } else {
    selectedToppings.push(topping);
  }

  showCustomizeModal();
}
function selectSize(sizeId) {
  selectedSize = selectedPizza.sizes.find(size => size.id === sizeId);
  showCustomizeModal();
}

function closeModal() {
  document.querySelector("#modal")?.remove();
}

function addToCart() {
  const totalPrice =
    Number(selectedSize.price) +
    Number(selectedCrust?.price || 0) +
    selectedToppings.reduce(
      (sum, topping) => sum + Number(topping.price), 0
    );

  cart.push({
    id: Date.now(),
    pizza_id: selectedSize.id,
    name: selectedPizza.name,
    size: selectedSize.size,
    price: Number(totalPrice.toFixed(2)),
    quantity: 1,

    crust_id: selectedCrust?.id || null,
    crust: selectedCrust?.name || null,
    topping_ids: selectedToppings.map(topping => topping.id),
    toppings: selectedToppings.map(topping => topping.name),
    special_instructions: specialInstructions.trim()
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
  app.innerHTML = `
    <section class="content narrow">
      <div class="heading"><small>YOUR ORDER</small><h1>Shopping Cart</h1></div>
      <div>
        ${cart.map(item => `
          <div class="cart">
            <div class="icon">🍕</div>
            <div>
              <h3>${escapeHtml(item.name)}</h3>
              <p><strong>Size:</strong> ${escapeHtml(item.size)}</p>
              <p><strong>Quantity:</strong> ${item.quantity}</p>
              <p>
                <strong>Crust:</strong>
                ${escapeHtml(item.crust || "Standard")}
              </p>
              <p>
                <strong>Toppings:</strong>
                ${item.toppings && item.toppings.length
                  ? item.toppings.map(t => escapeHtml(t)).join(", ")
                  : "None"}
              </p>
              <p>
                <strong>Special Instructions:</strong>
                ${escapeHtml(item.special_instructions || "None")}
              </p>
            </div>
            <b>${money(item.price * item.quantity)}</b>
            <button class="link" onclick="removeItem(${item.id})">
              Remove
            </button>
          </div>
        `).join("")}

      </div>
      <div class="summary">
        <div>Subtotal <b>${money(subtotal())}</b></div>
        <div>Tax <b>${money(tax)}</b></div>
        <h3>Total <b>${money(subtotal() + tax)}</b></h3>
        <button class="primary full" onclick="page('checkout')">Continue to Checkout</button>
      </div>
    </section>`;
}

function removeItem(itemId) {
  cart = cart.filter(item => item.id !== itemId);
  save();
  page("cart");
}

function checkout(app) {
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
  try {
    order = await api("/orders/create", {
      method: "POST",
      body: JSON.stringify({
        items: cart.map(item => ({
          pizza_id: item.pizza_id,
          quantity: item.quantity,
          crust_id: item.crust_id,
          topping_ids: item.topping_ids || [],
          special_instructions: item.special_instructions || ""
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

async function currentorders(app) {
  app.innerHTML = `<section class="content narrow"><p>Loading current orders...</p></section>`;

  try {
    const orders = await api("/employee/orders");
    const groupedOrders = ["Placed", "Preparing", "Ready", "Completed"].map(status => ({
      status,
      orders: orders
        .filter(currentOrder => currentOrder.status === status)
        .sort((a, b) => {
          const dateDifference =
            Date.parse(b.order_date || "") - Date.parse(a.order_date || "");
          return dateDifference || b.order_id - a.order_id;
        })
    }));

    app.innerHTML = `
      <section class="content narrow">
        <div class="heading"><small>CURRENT ORDERS</small><h1>Manage Orders</h1></div>
        ${orders.length === 0 ? `<p>No current orders.</p>` : ""}
        ${groupedOrders.map(({ status, orders: statusOrders }) => statusOrders.length ? `
          <div class="order-group">
            <h2>${status}</h2>
            ${statusOrders.map(currentOrder => `
          <div class="card">
            <div class="row"><span>Order ID</span><b>${currentOrder.order_id}</b></div>
            <div class="row"><span>Customer</span><b>${escapeHtml(currentOrder.customer_name)}</b></div>
            <div class="row"><span>Status</span><b>${escapeHtml(currentOrder.status)}</b></div>
            <div class="row"><span>Order Date</span><b>${formatOrderDate(currentOrder.order_date)}</b></div>
            <div class="row"><span>Total</span><b>${money(currentOrder.total_amount)}</b></div>
            <div class="row"><span>Order Details</span></div>
            ${(currentOrder.items || []).map(item => `
              <div class="card">
                <p>
                  <strong>Pizza:</strong>
                  ${escapeHtml(item.pizza_name)}
                </p>

                <p>
                  <strong>Size:</strong>
                  ${escapeHtml(item.pizza_size)}
                </p>

                <p>
                  <strong>Quantity:</strong>
                  ${item.quantity}
                </p>

                <p>
                  <strong>Crust:</strong>
                  ${escapeHtml(item.crust || "Standard")}
                </p>

                <p>
                  <strong>Toppings:</strong>
                  ${item.toppings && item.toppings.length
                    ? item.toppings.map(t => escapeHtml(t)).join(", ")
                    : "None"}
                </p>

                <p>
                  <strong>Special Instructions:</strong>
                  ${escapeHtml(item.special_instructions || "None")}
                </p>

                <p>
                  <strong>Item Price:</strong>
                  ${money(item.item_price)}
                </p>
              </div>
            `).join("")}
            ${currentOrder.status !== "Completed" ? `
              <button class="primary" onclick="toggleStatusOptions(${currentOrder.order_id})">
                Update Status
              </button>
            ` : ""}

           <div id="status-options-${currentOrder.order_id}" class="status-options" style="display:none;">
           <button class="secondary" onclick="updateOrderStatus(${currentOrder.order_id}, 'Placed')">Placed</button>
           <button class="secondary" onclick="updateOrderStatus(${currentOrder.order_id}, 'Preparing')">Preparing</button>
           <button class="secondary" onclick="updateOrderStatus(${currentOrder.order_id}, 'Ready')">Ready</button>
           <button class="secondary" onclick="updateOrderStatus(${currentOrder.order_id}, 'Completed')">Completed</button>
            </div>
          </div>`).join("")}
          </div>
        ` : "").join("")}
      </section>`;
  } catch (error) {
    if (error.status === 401) {
      logout();
      return;
    }
    app.innerHTML = `
      <section class="content narrow">
        <p>${escapeHtml(error.message)}</p>
        <button class="primary" onclick="page('currentorders')">Try again</button>
      </section>`;
  }
}

function toggleStatusOptions(orderId) {
  const options = document.querySelector(`#status-options-${orderId}`);

  if (!options) return;

    options.style.display =
    options.style.display === "none" ? "flex" : "none";
   }

async function updateOrderStatus(orderId, newStatus) {
  try {
    await api(`/orders/${orderId}/status`, {
      method: "PUT",
      body: JSON.stringify({ status: newStatus })
    });

    page("currentorders");
  } catch (error) {
    alert(error.message);
  }
}

async function tracking(app) {
  const orders = await api("/customer/orders").catch(() => null);
  if (!orders || !Array.isArray(orders) || orders.length === 0) {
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
    const sortedOrders = [...orders].sort((a, b) => b.order_date - a.order_date);
    const currentOrders = await Promise.all(
      sortedOrders.map(summary => api(`/orders/${summary.order_id}`))
    );
    order = currentOrders[currentOrders.length - 1];
    save();

    const statuses = ["Placed", "Preparing", "Ready", "Completed"];

    app.innerHTML = `
      <section class="content narrow">
        <div class="heading"><small>ORDER TRACKING</small><h1>Track Your Order</h1></div>
        ${currentOrders.map(currentOrder => {
          const currentStep = statuses.indexOf(currentOrder.status);
          return `<div class="card">
            <div class="row"><span>Order</span><b>${formatOrderDate(currentOrder.order_date)}</b></div>
            <div class="steps">
              ${statuses.map((status, index) => `
                <div class="${index <= currentStep ? "active" : ""}">
                  <span>${index <= currentStep ? "✓" : index + 1}</span>
                  <b>${escapeHtml(status)}</b>
                </div>`).join("")}
            </div>
            <p class="center">Current status: <b>${escapeHtml(currentOrder.status)}</b></p>
            <div class="order-items">
              ${currentOrder.items.map(item => `
                <div class="order-item">
                  <p>
                    <b>${escapeHtml(item.quantity)} ×
                    ${escapeHtml(item.size)}
                    ${escapeHtml(item.name)}</b>
                  </p>
                  <p>
                    <b>Crust:</b>
                    ${escapeHtml(item.crust || "Not specified")}
                  </p>
                  <p>
                    <b>Toppings:</b>
                    ${item.toppings && item.toppings.length
                      ? item.toppings.map(t => escapeHtml(t)).join(", ")
                      : "None"}
                  </p>

                  ${item.special_instructions ? `
                    <p>
                      <b>Special Instructions:</b>
                      ${escapeHtml(item.special_instructions)}
                    </p>
                  ` : ""}
                </div>
              `).join("")}
            </div>

          </div>
        `}).join("")}
        <button class="secondary" onclick="page('menu')">Order More Pizza</button>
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

async function salesReport(app) {
  const startDate = document.querySelector("#sales-start-date")?.value || "";
  const endDate = document.querySelector("#sales-end-date")?.value || "";
  const status = document.querySelector("#sales-status")?.value || "Completed";

  app.innerHTML = `
    <section class="content narrow">
      <p>Loading sales report...</p>
    </section>
  `;

  try {
    const reportFilters = new URLSearchParams();
    if (startDate) reportFilters.set("start_date", startDate);
    if (endDate) reportFilters.set("end_date", endDate);
    reportFilters.set("status", status);

    const report = await api(`/reports/sales?${reportFilters.toString()}`);

    app.innerHTML = `
      <section class="content narrow">
        <div class="heading">
          <div>
            <small>MANAGER DASHBOARD</small>
            <h1>Sales Reports</h1>
          </div>
        </div>

        <form class="card report-filters" onsubmit="filterSalesReport(event)">
          <label>
            From date
            <input id="sales-start-date" type="date" value="${escapeHtml(startDate)}">
          </label>
          <label>
            To date
            <input id="sales-end-date" type="date" value="${escapeHtml(endDate)}">
          </label>
          <label>
            Order status
            <select id="sales-status">
              <option value="Completed" ${status === "Completed" ? "selected" : ""}>Completed</option>
              <option value="Placed" ${status === "Placed" ? "selected" : ""}>Placed</option>
              <option value="Preparing" ${status === "Preparing" ? "selected" : ""}>Preparing</option>
              <option value="Ready" ${status === "Ready" ? "selected" : ""}>Ready</option>
              <option value="all" ${status === "all" ? "selected" : ""}>All statuses</option>
            </select>
          </label>
          <button class="primary" type="submit">Apply Filters</button>
        </form>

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
            <small>DAILY BREAKDOWN</small>
            <h2>Daily Sales</h2>
          </div>
        </div>

        ${
          report.daily_sales.length
            ? `<div class="daily-sales-list">
                ${report.daily_sales.map(day => `
                  <div class="card">
                    <h3>${formatReportDate(day.date)}</h3>
                    <div class="row">
                      <span>Orders</span>
                      <b>${day.total_orders}</b>
                    </div>
                    <div class="row">
                      <span>Sales</span>
                      <b>${money(day.total_sales)}</b>
                    </div>
                    <div class="row">
                      <span>Average Order</span>
                      <b>${money(day.average_order)}</b>
                    </div>
                  </div>
                `).join("")}
              </div>`
            : `<div class="empty">
                <h2>No sales for these filters</h2>
                <p>Try a different date range or order status.</p>
              </div>`
        }

        <div class="heading">
          <div>
            <small>FILTERED ORDERS</small>
            <h2>Order Details</h2>
          </div>
        </div>

        ${
          report.orders.length
            ? report.orders.map(order => `
                <div class="card">
                  <div class="row">
                    <span>Order #${order.order_id}</span>
                    <b>${escapeHtml(order.status)}</b>
                  </div>

                  <p>
                    Date:
                    <b>${formatOrderDate(order.order_date)}</b>
                  </p>

                  <p>
                    Customer:
                    <b>${escapeHtml(order.customer_name)}</b>
                  </p>

                  <p>
                    Total:
                    <b>${money(order.total_amount)}</b>
                  </p>
                </div>
              `).join("")
            : `
                <div class="empty">
                  <h2>No orders found</h2>
                  <p>Try a different date range or order status.</p>
                </div>
              `
        }
      </section>
    `;
  } catch (error) {
    if (error.status === 401) {
      logout();
      return;
    }

    app.innerHTML = `
      <section class="content narrow">
        <p>${escapeHtml(error.message)}</p>
      </section>
    `;
  }
}

function filterSalesReport(event) {
  event.preventDefault();
  salesReport(document.querySelector("#app"));
}

function formatReportDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

page(
  user && token
    ? (isManager(user) ? "salesReport" : (isEmployee(user) ? "currentorders" : "menu"))
    : "login"
);
