
"use client";

import Link from "next/link";
import { SiteNavigation } from "@/features/catalog/components/site-navigation";
import { SiteFooter } from "@/features/catalog/components/site-footer";
import { useState } from "react";
import { DEFAULT_CATALOG_STATE } from "@/features/catalog/data/books";
import type {
  CatalogState,
  UpdateCatalogState,
} from "@/features/catalog/types";

export function PaymentResultPage() {
  const [footerState, setFooterState] =
    useState<CatalogState>(DEFAULT_CATALOG_STATE);

  const updateFooter: UpdateCatalogState = (key, value) => {
    setFooterState((current) => ({
      ...current,
      [key]: value,
    }));
  };

  return (
    <>
      <SiteNavigation />

      <main className="payment-page">
        <section className="payment-result">
          <div className="payment-result-icon">✓</div>

          <p className="payment-result-label">
            PAYMENT RESULT
          </p>

          <h1>Payment Confirmation</h1>

          <p>
            Your payment result will appear here after the
            backend verifies the transaction with the
            payment provider.
          </p>

          <div className="payment-result-warning">
            Payment has not been verified yet.
            Please do not treat this page as proof of payment.
          </div>

          <div className="payment-result-actions">
            <Link href="/payment" className="payment-primary">
              Return to Payment
            </Link>

            <Link href="/cart" className="payment-secondary">
              Return to Shopping
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter
        state={footerState}
        update={updateFooter}
      />
    </>
  );
}
