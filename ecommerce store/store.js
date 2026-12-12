const cartStorageKey = "morrow-cart-id";
let cartId = localStorage.getItem(cartStorageKey);
if (!cartId) {
  cartId = crypto.randomUUID
    ? crypto.randomUUID()
    : `cart-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(cartStorageKey, cartId);
}

const checkoutStatus = document.querySelector("#checkout-status");
const accountStatus = document.querySelector("#account-status");
let toastTimer;

function fallbackImage(image, label = "Morrow Supply") {
  if (image.dataset.fallbackApplied) return;
  image.dataset.fallbackApplied = "true";
  const safeLabel = String(label).replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1000" viewBox="0 0 900 1000">
    <rect width="900" height="1000" fill="#dce9df"/>
    <rect x="85" y="95" width="730" height="810" rx="8" fill="#f5f4ef" stroke="#315e4b" stroke-width="6"/>
    <circle cx="450" cy="390" r="150" fill="#e4f080"/>
    <path d="M350 390h200v180H350z" fill="#315e4b" opacity=".18"/>
    <text x="450" y="690" text-anchor="middle" fill="#202c27" font-family="Arial,sans-serif" font-size="38" font-weight="700">${safeLabel}</text>
  </svg>`;
  image.src = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

document.addEventListener("error", (event) => {
  if (event.target instanceof HTMLImageElement) {
    fallbackImage(event.target, event.target.alt || "Morrow Supply");
  }
}, true);

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

window.addEventListener("store:toast", (event) => showToast(event.detail));

function applyTheme(theme) {
  const dark = theme === "dark";
  document.body.classList.toggle("dark-theme", dark);
  const toggle = document.querySelector("#theme-toggle");
  toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  toggle.querySelector(".theme-icon").textContent = dark ? "☀" : "◐";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#171d19" : "#f5f4ef");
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

function renderOrderHistory(orders) {
  const container = document.querySelector("#order-history");
  const count = document.querySelector("#order-count");
  container.replaceChildren();
  count.textContent = `${orders.length} ${orders.length === 1 ? "order" : "orders"}`;
  if (!orders.length) {
    container.append(element("p", "order-empty", "Your first order will appear here."));
    return;
  }

  const cards = orders
    .slice()
    .sort((first, second) => new Date(second.createdAt) - new Date(first.createdAt))
    .map((order) => {
      const card = element("article", "order-card");
      const heading = element("div", "order-card-heading");
      heading.append(element("strong", "", `Order #${order.id}`));
      heading.append(element("span", "order-status", order.status));
      const meta = element("p", "order-card-meta");
      const date = new Date(order.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric"
      });
      meta.append(element("span", "", date), element("strong", "", money(order.total)));
      const products = element("p", "order-card-products");
      products.textContent = order.items.map((item) => `${item.quantity}× ${item.name}`).join(" · ");
      card.append(heading, meta, products);
      card.addEventListener("click", () => {
        checkoutStatus.textContent =
          `Order #${order.id} is ${order.status}. Total ${money(order.total)}.`;
        document.querySelector("#checkout").scrollIntoView({ behavior: "smooth" });
      });
      return card;
    });
  container.append(...cards);
}

async function loadOrderHistory() {
  const container = document.querySelector("#order-history");
  container.replaceChildren(element("p", "order-empty", "Loading your orders…"));
  try {
    renderOrderHistory(await api("/api/orders"));
  } catch (error) {
    container.replaceChildren(element("p", "order-empty", error.message));
  }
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
    loadOrderHistory();
  } else {
    accountLink.textContent = "Sign in";
    renderOrderHistory([]);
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

document.querySelector("#signup-password").addEventListener("input", (event) => {
  const value = event.currentTarget.value;
  let level = 0;
  if (value.length >= 8) level++;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) level++;
  if (/\d/.test(value)) level++;
  if (/[^A-Za-z0-9]/.test(value)) level++;
  document.querySelector(".password-strength").dataset.level = String(level);
});

document.querySelector("#signout-button").addEventListener("click", async (event) => {
  const button = event.currentTarget;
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

document.querySelector(".newsletter-form button").addEventListener("click", () => {
  const email = document.querySelector("#newsletter-email");
  if (!email.checkValidity()) {
    email.reportValidity();
    return;
  }
  showToast("Welcome to the Morrow notes");
  email.value = "";
});

document.querySelector("#place-order").addEventListener("click", async (event) => {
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
  const button = event.currentTarget;
  button.disabled = true;
  checkoutStatus.textContent = "Saving your order…";
  try {
    const order = await api("/api/orders", {
      method: "POST",
      body: JSON.stringify(customer)
    });
    checkoutStatus.textContent = `Order #${order.id} received. Payment is not processed in this demo.`;
    window.dispatchEvent(new Event("store:cart-refresh"));
    if (!document.querySelector("#account-session").hidden) {
      await loadOrderHistory();
    }
  } catch (error) {
    checkoutStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

loadAccount();

const revealTargets = document.querySelectorAll(
  ".section-heading, .review-card, .story-image-wrap, .story-copy, .checkout-form, .account-form, .bag-summary"
);
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -40px 0px" });
  revealTargets.forEach((target) => {
    target.classList.add("reveal");
    revealObserver.observe(target);
  });
}
