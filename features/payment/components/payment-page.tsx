
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { SiteNavigation } from "@/features/catalog/components/site-navigation";
import { SiteFooter } from "@/features/catalog/components/site-footer";
import { DEFAULT_CATALOG_STATE } from "@/features/catalog/data/books";
import type {
  CatalogState,
  UpdateCatalogState,
} from "@/features/catalog/types";

type CheckoutItem = {
  bookId: string;
  title: string;
  price: number;
  quantity: number;
};

type CheckoutData = {
  customer: Record<string, string>;
  deliveryMethod?: string;
  items: CheckoutItem[];
};

type Order = {
  id: string;
  status: string;
  payment_request_status: string;
  currency: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  reservation_expires_at: string;
  items: {
    book_id: string;
    book_title: string;
    quantity: number;
    unit_price: number;
    line_total: number;
  }[];
};

type PaymentResponse = {
  order_id: string;
  reference: string;
  amount: number;
  currency: string;
  method: string;
  payment_request_status: string;
  gateway?: Record<string, unknown>;
};

type PaymentState =
  | "ready"
  | "creating"
  | "waiting"
  | "error";

function money(amount: number, currency = "KHR") {
  if (currency === "USD") {
    return `$${(amount / 100).toFixed(2)}`;
  }

  return `៛${Math.round(amount).toLocaleString("en-US")}`;
}

function findQrImage(value: unknown): string | null {
  if (typeof value === "string") {
    if (
      value.startsWith("data:image/") ||
      value.startsWith("https://") ||
      value.startsWith("http://")
    ) {
      return value;
    }

    if (/^[A-Za-z0-9+/]+=*$/.test(value) && value.length > 100) {
      return `data:image/png;base64,${value}`;
    }

    return null;
  }

  if (value && typeof value === "object") {
    const data = value as Record<string, unknown>;

    for (const key of [
      "qr_image",
      "qrImage",
      "qr_url",
      "qrUrl",
      "qr_image_url",
      "image",
    ]) {
      const result = findQrImage(data[key]);
      if (result) return result;
    }
  }

  return null;
}

function responseError(data: Record<string, unknown>) {
  if (typeof data.detail === "string") return data.detail;
  if (typeof data.message === "string") return data.message;
  return "Unable to process your payment request.";
}

export function PaymentPage() {
  const [checkout, setCheckout] = useState<CheckoutData | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [payment, setPayment] = useState<PaymentResponse | null>(null);

  const [state, setState] = useState<PaymentState>("ready");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [footerState, setFooterState] =
    useState<CatalogState>(DEFAULT_CATALOG_STATE);

  const updateFooter: UpdateCatalogState = (key, value) => {
    setFooterState((current) => ({
      ...current,
      [key]: value,
    }));
  };

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("shine-checkout");

      if (saved) {
        setCheckout(JSON.parse(saved) as CheckoutData);
      }
    } catch {
      setCheckout(null);
    }
  }, []);

  async function readJson(response: Response) {
    return (await response.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
  }

  async function createPayment() {
    if (!checkout || state === "creating" || payment) return;

    setState("creating");
    setError("");

    try {
      // Step 1: Create the order.
      // Prices and totals are calculated by the backend.
  
      let createdOrder = order;
  
      // Otherwise, create a new order.
      if (!createdOrder) {
        const orderResponse = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            items: checkout.items.map((item) => ({
              book_id: item.bookId,
              quantity: item.quantity,
            })),
            recipient_name: checkout.customer.fullName || "",
            recipient_phone: checkout.customer.phone || "",
            delivery_city: "Phnom Penh",
            delivery_district: checkout.customer.district || "",
            delivery_commune: checkout.customer.commune || "",
            delivery_address: [
              checkout.customer.address,
              checkout.customer.village,
            ].filter(Boolean).join(", "),
            delivery_note: checkout.customer.deliveryNotes || null,
          }),
        });
  
        const orderData = await readJson(orderResponse);
  
        if (!orderResponse.ok) {
          throw new Error(responseError(orderData));
        }
  
        createdOrder = orderData as unknown as Order;
        setOrder(createdOrder);
      }
  
      // Step 2: Request KHQR payment.
      const paymentResponse = await fetch(
        `/api/orders/${encodeURIComponent(createdOrder.id)}/payment`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        },
      );
  
      const paymentData = await readJson(paymentResponse);
  
      if (!paymentResponse.ok) {
        throw new Error(responseError(paymentData));
      }
  
      const result = paymentData as unknown as PaymentResponse;
  
      setPayment(result);
      setState("waiting");
  
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong.",
      );
  
      setState("error");
    }


      const orderResponse = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          items: checkout.items.map((item) => ({
            book_id: item.bookId,
            quantity: item.quantity,
          })),

          recipient_name: checkout.customer.fullName || "",
          recipient_phone: checkout.customer.phone || "",
          delivery_city: "Phnom Penh",
          delivery_district: checkout.customer.district || "",
          delivery_commune: checkout.customer.commune || "",
          delivery_address: [
            checkout.customer.address,
            checkout.customer.village,
          ]
            .filter(Boolean)
            .join(", "),
          delivery_note: checkout.customer.deliveryNotes || null,
        }),
      });

      const orderData = await readJson(orderResponse);

      if (!orderResponse.ok) {
        throw new Error(responseError(orderData));
      }

      const createdOrder = orderData as unknown as Order;
      setOrder(createdOrder);

      // Step 2: Request the actual KHQR payment.
      const paymentResponse = await fetch(
        `/api/orders/${encodeURIComponent(createdOrder.id)}/payment`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
        },
      );

      const paymentData = await readJson(paymentResponse);

      if (!paymentResponse.ok) {
        throw new Error(responseError(paymentData));
      }

      const result = paymentData as unknown as PaymentResponse;

      setPayment(result);
      setState("waiting");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong.",
      );

      setState("error");
    }
  }

  async function copyReference() {
    if (!payment?.reference) return;

    try {
      await navigator.clipboard.writeText(payment.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Unable to copy the payment reference.");
    }
  }

  const qrImage = payment
    ? findQrImage(payment.gateway)
    : null;

  const customer = checkout?.customer ?? {};

  if (!checkout) {
    return (
      <>
        <SiteNavigation />

        <main className="payment-page">
          <section className="payment-empty">
            <h1>Checkout information not found</h1>
            <p>
              Your checkout session may have expired.
              Please return to your cart.
            </p>
            <Link href="/cart" className="payment-primary">
              Return to Cart
            </Link>
          </section>
        </main>

        <SiteFooter
          state={footerState}
          update={updateFooter}
        />
      </>
    );
  }

  return (
    <>
      <SiteNavigation />

      <main className="payment-page">

        {/* Checkout progress */}

        <nav className="payment-stepper">
          <Link href="/cart" className="payment-step complete">
            <span>✓</span>
            Cart
          </Link>

          <i />

          <span className="payment-step complete">
            <span>✓</span>
            Shipping
          </span>

          <i />

          <span className="payment-step active">
            <span>3</span>
            KHQR Pay
          </span>
        </nav>

        {/* Order reference */}

        <section className="payment-order-banner">
          <div className="payment-order-icon">▣</div>

          <div>
            <small>ORDER REFERENCE</small>
            <strong>
              #{payment?.reference || order?.id || "Not created"}
            </strong>
            <p>Merchant: Shine Book Shop · Phnom Penh</p>
          </div>

          <div className="payment-due">
            <small>TOTAL AMOUNT DUE</small>
            <strong>
              {order ? money(order.total, order.currency) : "—"}
            </strong>
          </div>
        </section>

        <div className="payment-layout">

          {/* Main payment section */}

          <div className="payment-main">

            <section className="payment-panel">

              <div className="payment-provider-bar">
                <strong>
                  <span>▦ KHQR</span>
                  National Bank of Cambodia · Bakong Network
                </strong>
                <small>Secure Payment</small>
              </div>

              <div className="payment-instructions">
                <h1>Scan to Pay with Bakong KHQR</h1>
                <p>
                  Open your preferred Cambodian mobile banking
                  application (ABA, ACLEDA, Wing, Canadia, etc.)
                  and scan the dynamic KHQR code below.
                </p>
              </div>

              <div className="payment-status-tabs">
                <span className={state === "waiting" ? "selected" : ""}>
                  Waiting
                </span>
                <span>Verifying</span>
                <span>Success</span>
                <span>Expired</span>
              </div>

              {/* QR code */}

              <div className="payment-qr-container">

                {state === "creating" && (
                  <div className="payment-placeholder">
                    <div className="payment-spinner" />
                    <strong>Generating payment request...</strong>
                    <p>Please wait.</p>
                  </div>
                )}

                {state === "ready" && (
                  <div className="payment-placeholder">
                    <div className="payment-qr-symbol">▦</div>
                    <strong>Ready to generate KHQR</strong>
                    <p>
                      Click the button below to create your order
                      and payment request.
                    </p>
                  </div>
                )}

                {state === "error" && (
                  <div className="payment-placeholder">
                    <div className="payment-error-icon">!</div>
                    <strong>Payment request unavailable</strong>
                    <p>{error}</p>
                  </div>
                )}

                {state === "waiting" && (
                  <>
                    {qrImage ? (
                      <img
                        src={qrImage}
                        alt="Bakong KHQR payment code"
                        className="payment-qr-image"
                      />
                    ) : (
                      <div className="payment-placeholder">
                        <div className="payment-qr-symbol">▦</div>
                        <strong>Payment request created</strong>
                        <p>
                          The gateway did not return a recognized
                          QR image URL or image data.
                        </p>
                      </div>
                    )}
                  </>
                )}

              </div>

              {payment && (
                <div className="payment-reference">
                  <small>PAYMENT REFERENCE</small>
                  <strong>{payment.reference}</strong>
                </div>
              )}

              <div className="payment-waiting">
                <span className="payment-status-dot" />

                <div>
                  <strong>
                    {state === "waiting"
                      ? "Waiting for payment..."
                      : state === "creating"
                        ? "Creating your payment..."
                        : state === "error"
                          ? "Payment request failed"
                          : "Ready to pay"}
                  </strong>

                  <p>
                    {state === "waiting"
                      ? "Your payment request has been created. Final payment confirmation must come from the backend."
                      : "Use the button below to continue."}
                  </p>
                </div>
              </div>

              <div className="payment-actions">

                <button
                  type="button"
                  onClick={copyReference}
                  disabled={!payment}
                >
                  {copied ? "✓ Copied" : "▣ Copy Payment Reference"}
                </button>

                <button
                  type="button"
                  className="payment-primary-button"
                  onClick={createPayment}
                  disabled={state === "creating" || !!payment}
                >
                  {state === "creating"
                    ? "Processing..."
                    : payment
                      ? "Payment Request Created"
                      : state === "error"
                        ? "Try Again"
                        : "Generate KHQR Payment"}
                </button>

              </div>

              <Link href="/cart" className="payment-cancel">
                ← Return to Cart
              </Link>

            </section>

            {/* Payment instructions */}

            <section className="payment-howto">
              <h2>ⓘ How to Complete Your Payment</h2>

              <div className="payment-steps-grid">

                <article>
                  <b>1</b>
                  <div>
                    <strong>Open Banking App</strong>
                    <p>
                      Launch ABA Mobile, ACLEDA, Wing,
                      Canadia, or Bakong.
                    </p>
                  </div>
                </article>

                <article>
                  <b>2</b>
                  <div>
                    <strong>Scan KHQR</strong>
                    <p>
                      Tap the QR Pay or Scan camera icon
                      on your home screen.
                    </p>
                  </div>
                </article>

                <article>
                  <b>3</b>
                  <div>
                    <strong>Verify Recipient</strong>
                    <p>
                      Confirm the merchant and amount
                      before paying.
                    </p>
                  </div>
                </article>

                <article>
                  <b>4</b>
                  <div>
                    <strong>Authorize &amp; Done</strong>
                    <p>
                      Authenticate with your banking
                      application.
                    </p>
                  </div>
                </article>

              </div>

              <h3>
                ACCEPTED NBC BAKONG MEMBER INSTITUTIONS
              </h3>

              <div className="payment-bank-list">
                {[
                  "ABA Bank",
                  "ACLEDA mobile",
                  "Wing Bank",
                  "Canadia Bank",
                  "Sathapana",
                  "Bakong App",
                  "Prince Bank",
                  "TrueMoney",
                ].map((bank) => (
                  <span key={bank}>{bank}</span>
                ))}
              </div>
            </section>

          </div>

          {/* Right sidebar */}

          <aside className="payment-sidebar">

            <section className="payment-summary">

              <div className="payment-summary-heading">
                <h2>Order Summary</h2>
                <span>{checkout.items.length} Items</span>
              </div>

              {checkout.items.map((item) => (
                <div className="payment-item" key={item.bookId}>
                  <div className="payment-book-cover">
                    BOOK
                  </div>

                  <div>
                    <strong>{item.title}</strong>
                    <small>Qty: {item.quantity}</small>
                  </div>

                  <b>
                    {money(
                      order?.items.find(
                        (line) => line.book_id === item.bookId,
                      )?.line_total ?? item.price * item.quantity,
                      order?.currency ?? "KHR",
                    )}
                  </b>
                </div>
              ))}

              <div className="payment-totals">

                <div>
                  <span>Subtotal</span>
                  <b>
                    {order ? money(order.subtotal) : "Calculated by backend"}
                  </b>
                </div>

                <div>
                  <span>Delivery</span>
                  <b>
                    {order ? money(order.delivery_fee) : "Calculated by backend"}
                  </b>
                </div>

                <div className="payment-total">
                  <strong>Total Amount</strong>
                  <b>
                    {order ? money(order.total) : "—"}
                    <small>KHR</small>
                  </b>
                </div>

              </div>
            </section>

            <section className="payment-delivery">
              <h2>♧ Delivery Details</h2>

              <strong>{customer.fullName || "Customer"}</strong>

              <p>
                +855 {customer.phone || ""}
              </p>

              <p>
                {[
                  customer.address,
                  customer.commune,
                  customer.district,
                  customer.province,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </p>

              <small>
                Delivery: {checkout.deliveryMethod || "Selected at checkout"}
              </small>
            </section>

            <section className="payment-security">
              <h2>♢ Bakong Payment Security</h2>

              <p>
                Payment requests are handled by the configured
                payment gateway. Never share your banking PIN
                or OTP with anyone.
              </p>

              <div>
                <small>Need assistance?</small>
                <strong>Shine Book Shop Customer Support</strong>
              </div>
            </section>

          </aside>

        </div>
      </main>

      <SiteFooter
        state={footerState}
        update={updateFooter}
      />
    </>
  );
}
