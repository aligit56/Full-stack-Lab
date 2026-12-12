import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";

const cartStorageKey = "morrow-cart-id";

function getCartId() {
  let cartId = localStorage.getItem(cartStorageKey);
  if (!cartId) {
    cartId = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `cart-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(cartStorageKey, cartId);
  }
  return cartId;
}

const cartId = getCartId();

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      "x-cart-id": cartId,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || `Request failed (${response.status})`);
  }
  return result.data;
}

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(value);
}

function ProductCard({ product, onQuickView, onAdd, adding }) {
  return (
    <article className="col">
      <div className="product-card">
        <button
          className="product-image-link"
          type="button"
          aria-label={`View ${product.name}`}
          onClick={() => onQuickView(product)}
        >
          {product.tag && (
            <span className={`product-tag ${product.tag === "NEW" ? "tag-new" : ""} ${product.tag === "LIMITED RUN" ? "tag-limited" : ""}`}>
              {product.tag}
            </span>
          )}
          <img src={product.image} alt={product.name} loading="lazy" />
        </button>
        <div className="product-details">
          <div className="product-title-row">
            <h3>{product.name}</h3>
            <span className="product-price">{money(product.price)}</span>
          </div>
          <p>{product.description}</p>
          {Number.isFinite(product.rating) && (
            <div className="rating-line">
              <span aria-label={`Rated ${product.rating} out of 5`}>★★★★★</span>
              {product.rating.toFixed(1)}{" "}
              <span className="review-count">({product.reviewCount || 0})</span>
            </div>
          )}
          <div className="product-action">
            <button
              className="btn btn-dark add-button"
              type="button"
              disabled={adding}
              onClick={() => onAdd(product)}
            >
              {adding ? "Adding…" : "Add to bag"}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function QuickView({ product, onClose, onAdd, adding }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!product) return undefined;
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, [product]);

  if (!product) return null;

  return (
    <dialog
      className="quick-view"
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button className="quick-view-close" type="button" aria-label="Close quick view" onClick={onClose}>×</button>
      <div className="quick-view-layout">
        <img src={product.image} alt={product.name} />
        <div className="quick-view-copy">
          <p className="eyebrow">{product.category}</p>
          <h2>{product.name}</h2>
          <p>{product.description}</p>
          <div className="quick-view-price">{money(product.price)}</div>
          <button
            className="btn btn-dark account-button"
            type="button"
            disabled={adding}
            onClick={() => onAdd(product, onClose)}
          >
            {adding ? "Adding…" : "Add to bag"}
          </button>
        </div>
      </div>
    </dialog>
  );
}

function ProductCatalog({ products, loading, error, onAdd, addingId }) {
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("featured");
  const [quickViewProduct, setQuickViewProduct] = useState(null);

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = products.filter((product) => {
      const matchesCategory = !category || product.category === category;
      const matchesSearch = !query ||
        `${product.name} ${product.description} ${product.category}`.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });

    return filtered.sort((first, second) => {
      if (sort === "price-low") return first.price - second.price;
      if (sort === "price-high") return second.price - first.price;
      if (sort === "rating") return (second.rating || 0) - (first.rating || 0);
      return first.id - second.id;
    });
  }, [category, products, search, sort]);

  const categories = ["", "Tableware", "Lighting", "Textiles", "Decor"];

  return (
    <>
      <nav className="category-nav" aria-label="Shop categories">
        {categories.map((item) => (
          <a
            className={category === item ? "category-active" : ""}
            href="#shop"
            key={item || "all"}
            aria-current={category === item ? "true" : undefined}
            onClick={(event) => {
              event.preventDefault();
              setCategory(item);
            }}
          >
            {item || "All objects"}
            {item === "" && <span>{String(visibleProducts.length).padStart(2, "0")}</span>}
          </a>
        ))}
      </nav>
      <div className="shop-toolbar">
        <label className="product-search" htmlFor="product-search">
          <span aria-hidden="true">⌕</span>
          <input
            id="product-search"
            type="search"
            placeholder="Search the collection"
            autoComplete="off"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="product-sort" htmlFor="product-sort">
          <span>Sort</span>
          <select id="product-sort" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="featured">Featured</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="rating">Highest rated</option>
          </select>
        </label>
      </div>
      <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-4 product-grid" aria-live="polite">
        {loading && <p className="api-status">Loading the collection…</p>}
        {!loading && error && <p className="api-status api-status-error">Could not load products: {error}</p>}
        {!loading && !error && visibleProducts.length === 0 && (
          <p className="api-status">No products found in this category.</p>
        )}
        {!loading && !error && visibleProducts.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onQuickView={setQuickViewProduct}
            onAdd={onAdd}
            adding={addingId === product.id}
          />
        ))}
      </div>
      <QuickView
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAdd={onAdd}
        adding={addingId === quickViewProduct?.id}
      />
    </>
  );
}

function Bag({ cart, loading, error, onQuantityChange, onRemove }) {
  const itemCount = cart?.items.reduce((count, item) => count + item.quantity, 0) || 0;
  const items = cart?.items || [];

  return (
    <div className="container-xl bag-layout">
      <div className="bag-main">
        <div className="section-heading bag-heading">
          <div><p className="eyebrow">Your selection</p><h2>Your bag<span className="heading-period">.</span></h2></div>
          <a className="quiet-link" href="#shop">Continue shopping <span aria-hidden="true">↗</span></a>
        </div>
        {loading && <p className="api-status">Loading your bag…</p>}
        {!loading && error && <p className="api-status api-status-error">{error}</p>}
        {!loading && cart && items.length === 0 && (
          <p className="empty-cart">Your bag is waiting for something lovely. <a href="#shop">Explore the collection →</a></p>
        )}
        {!loading && cart && items.length > 0 && (
          <div className="cart-lines" aria-label="Selected products">
            {items.map((item) => (
              <article className="cart-line" key={item.product.id}>
                <img src={item.product.image} alt={item.product.name} loading="lazy" />
                <div className="cart-item-copy">
                  <h3>{item.product.name}</h3>
                  <p>{item.product.description}</p>
                  <label htmlFor={`quantity-${item.product.id}`}>Quantity</label>
                  <input
                    className="cart-quantity"
                    id={`quantity-${item.product.id}`}
                    type="number"
                    min="1"
                    max="99"
                    value={item.quantity}
                    aria-label={`Quantity for ${item.product.name}`}
                    onChange={(event) => onQuantityChange(item.product.id, event.target.value)}
                  />
                </div>
                <strong>{money(item.lineTotal)}</strong>
                <div className="cart-item-actions">
                  <button className="remove-link" type="button" onClick={() => onRemove(item.product.id)}>Remove</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      <aside className="bag-summary">
        <p className="eyebrow">Next up</p>
        <h3>Make it yours.</h3>
        <p>Your bag is saved between visits.</p>
        <div className="checkout-total"><span>Subtotal</span><strong>{money(cart?.subtotal || 0)}</strong></div>
        <div className="checkout-total">
          <span>Shipping</span>
          <strong>{cart?.shipping === 0 ? "Complimentary" : cart ? money(cart.shipping) : "—"}</strong>
        </div>
        <a className="btn btn-dark checkout-button" href="#checkout">Continue to checkout <span aria-hidden="true">→</span></a>
        <div className="summary-perks"><span>Secure checkout</span><span>Free delivery over $75</span><span>30-day easy returns</span></div>
      </aside>
      <span className="visually-hidden" aria-live="polite">{itemCount} items in bag</span>
    </div>
  );
}

function StorefrontApp() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState(null);
  const [productsLoading, setProductsLoading] = useState(true);
  const [cartLoading, setCartLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [cartError, setCartError] = useState("");
  const [addingId, setAddingId] = useState(null);

  async function refreshCart() {
    setCart(await api("/api/cart"));
    setCartError("");
  }

  useEffect(() => {
    let active = true;
    api("/api/products")
      .then((items) => {
        if (active) setProducts(items);
      })
      .catch((error) => {
        if (active) setProductsError(error.message);
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });
    refreshCart()
      .catch((error) => {
        if (active) setCartError(error.message);
      })
      .finally(() => {
        if (active) setCartLoading(false);
      });

    const handleCartRefresh = () => {
      refreshCart().catch((error) => setCartError(error.message));
    };
    window.addEventListener("store:cart-refresh", handleCartRefresh);
    return () => {
      active = false;
      window.removeEventListener("store:cart-refresh", handleCartRefresh);
    };
  }, []);

  async function addToCart(product, onAdded) {
    setAddingId(product.id);
    try {
      setCart(await api("/api/cart", {
        method: "POST",
        body: JSON.stringify({ productId: product.id, quantity: 1 })
      }));
      setCartError("");
      window.dispatchEvent(new CustomEvent("store:toast", {
        detail: `${product.name} added to your bag`
      }));
      if (onAdded) onAdded();
    } catch (error) {
      setCartError(error.message);
    } finally {
      setAddingId(null);
    }
  }

  async function updateQuantity(productId, value) {
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return;
    try {
      setCart(await api(`/api/cart/items/${productId}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity })
      }));
      setCartError("");
    } catch (error) {
      setCartError(error.message);
    }
  }

  async function removeItem(productId) {
    try {
      setCart(await api(`/api/cart/items/${productId}`, { method: "DELETE" }));
      setCartError("");
    } catch (error) {
      setCartError(error.message);
    }
  }

  const shopRoot = document.getElementById("shop-app");
  const bagRoot = document.getElementById("bag-app");
  const countRoot = document.getElementById("bag-count");
  const checkoutTotalRoot = document.getElementById("checkout-total");
  const itemCount = cart?.items.reduce((count, item) => count + item.quantity, 0) || 0;

  return (
    <>
      {createPortal(
        <ProductCatalog
          products={products}
          loading={productsLoading}
          error={productsError}
          onAdd={addToCart}
          addingId={addingId}
        />,
        shopRoot
      )}
      {createPortal(
        <Bag
          cart={cart}
          loading={cartLoading}
          error={cartError}
          onQuantityChange={updateQuantity}
          onRemove={removeItem}
        />,
        bagRoot
      )}
      {createPortal(String(itemCount), countRoot)}
      {createPortal(money(cart?.total || 0), checkoutTotalRoot)}
    </>
  );
}

createRoot(document.getElementById("react-root")).render(<StorefrontApp />);
