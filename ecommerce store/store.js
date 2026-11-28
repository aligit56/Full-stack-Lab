const cartStorageKey = "morrow-cart-id";
let cartId = localStorage.getItem(cartStorageKey);
if (!cartId) {
  cartId = crypto.randomUUID
    ? crypto.randomUUID()
    : `cart-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(cartStorageKey, cartId);
}

const productGrid = document.querySelector("#product-grid");
const cartLines = document.querySelector("#cart-lines");
const checkoutStatus = document.querySelector("#checkout-status");
const accountStatus = document.querySelector("#account-status");
let activeCategory = "";
let allLoadedProducts = [];
let toastTimer;

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

function applyTheme(theme) {
  const dark = theme === "dark";
  document.body.classList.toggle("dark-theme", dark);
  const toggle = document.querySelector("#theme-toggle");
  toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  toggle.querySelector(".theme-icon").textContent = dark ? "☀" : "◐";
  localStorage.setItem("morrow-theme", theme);
}

applyTheme(localStorage.getItem("morrow-theme") || "light");
document.querySelector("#theme-toggle").addEventListener("click", () => {
  applyTheme(document.body.classList.contains("dark-theme") ? "light" : "dark");
});

async function api(path, options = {}) {
  const headers = {
    "x-cart-id": cartId,
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...options.headers
  };
  const response = await fetch(path, { ...options, headers });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || `Request failed (${response.status})`);
  }
  return result.data;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

function setAccountUser(user) {
  const loginForm = document.querySelector("#login-form");
  const signupForm = document.querySelector("#signup-form");
  const accountSession = document.querySelector("#account-session");
  const accountLink = document.querySelector("#account-link");
  loginForm.parentElement.hidden = Boolean(user);
  signupForm.parentElement.hidden = Boolean(user);
  accountSession.hidden = !user;

  if (user) {
    document.querySelector("#account-welcome").textContent = `Welcome, ${user.name}`;
    document.querySelector("#account-email").textContent = user.email;
    accountLink.textContent = `Hi, ${user.name}`;
    accountStatus.textContent = "You are signed in.";
  } else {
    accountLink.textContent = "Sign in";
  }
}

async function loadAccount() {
  try {
    const result = await api("/api/auth/me");
    setAccountUser(result.user);
  } catch (error) {
    accountStatus.textContent = `Could not load your account: ${error.message}`;
  }
}

function bindAccountForm(formId, endpoint, getCredentials, pendingMessage, successMessage) {
  const form = document.querySelector(formId);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    accountStatus.textContent = pendingMessage;
    try {
      const result = await api(endpoint, {
        method: "POST",
        body: JSON.stringify(getCredentials())
      });
      setAccountUser(result.user);
      form.reset();
      accountStatus.textContent = successMessage;
    } catch (error) {
      accountStatus.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

bindAccountForm(
  "#signup-form",
  "/api/auth/signup",
  () => ({
    name: document.querySelector("#signup-name").value,
    email: document.querySelector("#signup-email").value,
    password: document.querySelector("#signup-password").value
  }),
  "Creating your account…",
  "Your account is ready. You are signed in."
);

bindAccountForm(
  "#login-form",
  "/api/auth/login",
  () => ({
    email: document.querySelector("#login-email").value,
    password: document.querySelector("#login-password").value
  }),
  "Signing you in…",
  "You are signed in."
);

document.querySelectorAll("[data-password-target]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = document.querySelector(`#${button.dataset.passwordTarget}`);
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.textContent = show ? "Hide" : "Show";
    button.setAttribute("aria-label", show ? "Hide password" : "Show password");
  });
});

const signupPassword = document.querySelector("#signup-password");
const passwordStrength = document.querySelector(".password-strength");
signupPassword.addEventListener("input", () => {
  const value = signupPassword.value;
  let level = 0;
  if (value.length >= 8) level++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) level++;
  if (/\d/.test(value)) level++;
  if (/[^A-Za-z0-9]/.test(value)) level++;
  passwordStrength.dataset.level = String(level);
});

document.querySelector("#signout-button").addEventListener("click", async () => {
  const button = document.querySelector("#signout-button");
  button.disabled = true;
  try {
    await api("/api/auth/logout", { method: "POST" });
    setAccountUser(null);
    accountStatus.textContent = "You have signed out.";
  } catch (error) {
    accountStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

function showProductError(error) {
  productGrid.replaceChildren(element("p", "api-status api-status-error", `Could not load products: ${error.message}`));
}

async function openQuickView(product) {
  const dialog = document.querySelector("#quick-view");
  const content = document.querySelector("#quick-view-content");
  content.replaceChildren();

  const layout = element("div", "quick-view-layout");
  const image = document.createElement("img");
  image.src = product.image;
  image.alt = product.name;
  const copy = element("div", "quick-view-copy");
  copy.append(element("p", "eyebrow", product.category));
  copy.append(element("h2", "", product.name));
  copy.append(element("p", "", product.description));
  copy.append(element("div", "quick-view-price", money(product.price)));
  const button = element("button", "btn btn-dark account-button", "Add to bag");
  button.type = "button";
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await api("/api/cart", {
        method: "POST",
        body: JSON.stringify({ productId: product.id, quantity: 1 })
      });
      await refreshCart();
      showToast(`${product.name} added to your bag`);
      dialog.close();
    } catch (error) {
      showToast(error.message);
    } finally {
      button.disabled = false;
    }
  });
  copy.append(button);
  layout.append(image, copy);
  content.append(layout);
  dialog.showModal();
}

function renderProduct(product) {
  const article = element("article", "col");
  article.id = `product-${product.id}`;
  const card = element("div", "product-card");
  const link = element("a", "product-image-link");
  link.href = `#product-details-${product.id}`;
  link.setAttribute("aria-label", `View ${product.name}`);
  link.addEventListener("click", (event) => {
    event.preventDefault();
    openQuickView(product);
  });

  if (product.tag) {
    const tag = element("span", "product-tag", product.tag);
    if (product.tag === "NEW") tag.classList.add("tag-new");
    if (product.tag === "LIMITED RUN") tag.classList.add("tag-limited");
    link.append(tag);
  }

  const image = document.createElement("img");
  image.src = product.image;
  image.alt = product.name;
  image.loading = "lazy";
  link.append(image);

  const details = element("div", "product-details");
  details.id = `product-details-${product.id}`;
  const titleRow = element("div", "product-title-row");
  titleRow.append(element("h3", "", product.name));
  titleRow.append(element("span", "product-price", money(product.price)));
  details.append(titleRow);
  details.append(element("p", "", product.description));

  if (Number.isFinite(product.rating)) {
    const rating = element("div", "rating-line");
    const stars = element("span", "", "★★★★★");
    stars.setAttribute("aria-label", `Rated ${product.rating} out of 5`);
    rating.append(stars, document.createTextNode(` ${product.rating.toFixed(1)} `));
    rating.append(element("span", "review-count", `(${product.reviewCount || 0})`));
    details.append(rating);
  }

  const action = element("div", "product-action");
  const button = element("button", "btn btn-dark add-button", "Add to bag");
  button.type = "button";
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await api("/api/cart", {
        method: "POST",
        body: JSON.stringify({ productId: product.id, quantity: 1 })
      });
      button.textContent = "Added ✓";
      await refreshCart();
      showToast(`${product.name} added to your bag`);
    } catch (error) {
      button.textContent = error.message;
    } finally {
      window.setTimeout(() => {
        button.textContent = "Add to bag";
        button.disabled = false;
      }, 1400);
    }
  });
  action.append(button);
  details.append(action);
  card.append(link, details);
  article.append(card);
  return article;
}

async function loadProducts(category = "") {
  productGrid.replaceChildren(element("p", "api-status", "Loading the collection…"));
  try {
    const query = category ? `?category=${encodeURIComponent(category)}` : "";
    let products = await api(`/api/products${query}`);
    allLoadedProducts = products;
    const search = document.querySelector("#product-search").value.trim().toLowerCase();
    if (search) {
      products = products.filter((product) =>
        `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(search)
      );
    }
    const sort = document.querySelector("#product-sort").value;
    products = [...products].sort((first, second) => {
      if (sort === "price-low") return first.price - second.price;
      if (sort === "price-high") return second.price - first.price;
      if (sort === "rating") return (second.rating || 0) - (first.rating || 0);
      return first.id - second.id;
    });
    productGrid.replaceChildren(
      ...(products.length
        ? products.map(renderProduct)
        : [element("p", "api-status", "No products found in this category.")])
    );
    const count = document.querySelector("#product-count");
    count.textContent = String(products.length).padStart(2, "0");
  } catch (error) {
    showProductError(error);
  }
}

function renderCart(cart) {
  cartLines.replaceChildren();
  const empty = document.querySelector("#empty-cart");
  empty.hidden = cart.items.length > 0;

  let itemCount = 0;
  for (const item of cart.items) {
    const product = item.product;
    itemCount += item.quantity;
    const line = element("article", "cart-line");
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.name;
    image.loading = "lazy";

    const copy = element("div", "cart-item-copy");
    copy.append(element("h3", "", product.name));
    copy.append(element("p", "", product.description));
    const quantityLabel = element("label", "", "Quantity");
    const quantity = element("input", "cart-quantity");
    quantity.type = "number";
    quantity.min = "1";
    quantity.max = "99";
    quantity.value = String(item.quantity);
    quantity.setAttribute("aria-label", `Quantity for ${product.name}`);
    quantity.addEventListener("change", async () => {
      const nextQuantity = Number(quantity.value);
      if (!Number.isInteger(nextQuantity) || nextQuantity < 1 || nextQuantity > 99) {
        await refreshCart();
        return;
      }
      try {
        await api(`/api/cart/items/${product.id}`, {
          method: "PATCH",
          body: JSON.stringify({ quantity: nextQuantity })
        });
        await refreshCart();
      } catch (error) {
        checkoutStatus.textContent = error.message;
      }
    });
    copy.append(quantityLabel, quantity);

    const total = element("strong", "", money(item.lineTotal));
    const actions = element("div", "cart-item-actions");
    const remove = element("button", "remove-link", "Remove");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      try {
        await api(`/api/cart/items/${product.id}`, { method: "DELETE" });
        await refreshCart();
      } catch (error) {
        checkoutStatus.textContent = error.message;
      }
    });
    actions.append(remove);
    line.append(image, copy, total, actions);
    cartLines.append(line);
  }

  document.querySelector("#bag-count").textContent = String(itemCount);
  document.querySelector("#cart-subtotal").textContent = money(cart.subtotal);
  document.querySelector("#cart-shipping").textContent =
    cart.shipping === 0 ? "Complimentary" : money(cart.shipping);
  document.querySelector("#checkout-total").textContent = money(cart.total);
}

async function refreshCart() {
  renderCart(await api("/api/cart"));
}

document.querySelectorAll(".category-nav a[data-category]").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    activeCategory = link.dataset.category;
    document.querySelectorAll(".category-nav a").forEach((item) => {
      item.classList.toggle("category-active", item === link);
    });
    loadProducts(activeCategory);
  });
});

let searchTimer;
document.querySelector("#product-search").addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => loadProducts(activeCategory), 180);
});
document.querySelector("#product-sort").addEventListener("change", () => {
  loadProducts(activeCategory);
});
document.querySelector("#quick-view-close").addEventListener("click", () => {
  document.querySelector("#quick-view").close();
});
document.querySelector("#quick-view").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

const newsletterButton = document.querySelector(".newsletter-form button");
newsletterButton.addEventListener("click", () => {
  const email = document.querySelector("#newsletter-email");
  if (!email.checkValidity()) {
    email.reportValidity();
    return;
  }
  showToast("Welcome to the Morrow notes");
  email.value = "";
});

document.querySelector("#place-order").addEventListener("click", async () => {
  const fieldIds = ["first-name", "last-name", "email", "address", "city", "postal-code"];
  const fields = fieldIds.map((id) => document.querySelector(`#${id}`));
  const invalid = fields.find((field) => !field.value.trim() || !field.checkValidity());
  if (invalid) {
    invalid.reportValidity();
    return;
  }

  const customer = {
    firstName: document.querySelector("#first-name").value,
    lastName: document.querySelector("#last-name").value,
    email: document.querySelector("#email").value,
    address: document.querySelector("#address").value,
    city: document.querySelector("#city").value,
    postalCode: document.querySelector("#postal-code").value,
    payment: document.querySelector("#payment").value
  };
  const button = document.querySelector("#place-order");
  button.disabled = true;
  checkoutStatus.textContent = "Saving your order…";
  try {
    const order = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify(customer)
    });
    checkoutStatus.textContent = `Order #${order.id} received. Payment is not processed in this demo.`;
    await refreshCart();
  } catch (error) {
    checkoutStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

Promise.all([loadProducts(), refreshCart()]).catch((error) => {
  checkoutStatus.textContent = `Store API error: ${error.message}`;
});
loadAccount();
