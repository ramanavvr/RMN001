# Amazon.in (https://www.amazon.in/ref=nav_logo) — Comprehensive Test Plan

## Executive summary
This document contains a comprehensive test plan for the Amazon India public storefront reachable via https://www.amazon.in/ref=nav_logo. It covers critical user journeys (search, browse, PDP, cart, checkout, account, orders, wishlist), negative and edge cases, accessibility and responsive checks, cross-browser coverage, and mapping to Playwright test files.

Target audience: QA engineers, product owners, and automation engineers.

Assumptions:
- Tests run against the production public site unless a staging endpoint and test accounts are provided.
- When payments are involved, test/sandbox credentials or stubs are used to avoid real charges.
- Each test assumes a clean browser state by default (private session) unless explicitly stated.

Success criteria for overall test plan:
- All P0 (critical) scenarios pass reliably across Chromium/Firefox/WebKit.
- Automated smoke suite runs fast (< 5 minutes) and reliably on CI.
- E2E purchase flows are exercised with sandboxed/mocked payment flows.

## Test coverage matrix (high-level)
- Smoke: Page load, search, open PDP, add to cart.
- End-to-end (P0): Logged-in and guest checkout (up to order confirmation using sandboxed payment or mocked success).
- Functional: Cart operations, filter & sorting, wishlist, account actions, returns flow stub.
- Security & Auth: Redirects, session expiry handling for protected pages.
- Accessibility: Basic axe checks for key pages.
- Responsive/Cross-browser: Desktop + mobile viewport checks on Chromium/Firefox/WebKit.
- Negative & edge: Payment failures, OOS, item price change, network interruptions.

## Test execution rules
- Run each scenario in isolation wherever possible.
- Clean up persistent changes made by the test (e.g., remove items from cart, sign out) or use disposable test accounts.
- Prefer data-test attributes or stable ARIA selectors. Avoid brittle CSS that changes often.

## Test data & environment
- Provide at least one test account (email/password) with addresses pre-saved for logged-in E2E flows.
- Provide sandbox payment credentials or API mocks for payment flows.
- Use environment variables or `.env.test` to store credentials. Do not commit secrets.

---

## Scenario index (clickable mapping in repo)
- Smoke: SMOKE-001 to SMOKE-005
- E2E: E2E-001 (guest partial), E2E-002 (guest full - sandbox payment), E2E-003 (logged-in full)
- Functional: CART-001..CART-005, SEARCH-001..SEARCH-004, FILTER-001
- Auth: AUTH-001..AUTH-003
- A11Y: A11Y-001..A11Y-003
- Negative: NEG-001..NEG-006

---

## Detailed scenarios

### SMOKE-001 — Home page loads
Assumptions: No auth required; blank browser state.
Steps:
1. Open URL: https://www.amazon.in/ref=nav_logo
2. Wait for DOM ready and key nav elements to be visible (search box, "Hello, sign in", cart link).
Expected results:
- Page loads (HTTP 200) and page title contains "Amazon.in".
- Search box `#twotabsearchtextbox` visible and enabled.
- No script errors displayed in console (critical obvious errors).
Success criteria: Test passes when selectors are visible and title assertion succeeds.
Failure conditions: Page load timeouts, missing main selectors.

### SMOKE-002 — Search -> results -> open first product
Assumptions: Home page is reachable.
Steps:
1. From home, type `wireless mouse` into `#twotabsearchtextbox` and submit (Enter or Search button).
2. Wait for `div.s-main-slot` and ensure at least one `div[data-component-type="s-search-result"]` is visible.
3. Click the first result title link (prefer data/role-based selector: `h2 a`).
4. Wait for PDP `#productTitle`.
Expected results:
- Search returns results.
- PDP loads with visible product title.
Success criteria: PDP title visible and URL path contains `/dp/` or `/gp/`.
Failure conditions: No results, rate-limiting responses, dynamic overlays blocking clicks.

### E2E-001 — Guest add-to-cart (partial)
Assumptions: Use public site; no login.
Steps:
1. Perform SMOKE-002.
2. On PDP click `#add-to-cart-button` (or alternate selector) to add to cart.
3. Assert nav cart count (`#nav-cart-count`) increments to > 0.
Expected results:
- Item added to cart and cart count reflects the addition.
Success criteria: Cart count increments and cart page lists added item.
Failure: OOS message; no add-to-cart button present.

### E2E-002 — Guest checkout to order confirmation (sandboxed payment)
Assumptions: A sandbox payment option or mocked endpoint is available; addresses entered on checkout screen.
Steps:
1. Complete E2E-001 to get an item in cart.
2. Open cart `/gp/cart/view.html` and proceed to checkout.
3. Fill shipping details (name, phone, pin code, address) when prompted.
4. Choose delivery option and proceed to payment.
5. Choose sandbox payment method, enter test payment details, and confirm.
6. Wait for order confirmation page and capture order id.
Expected results:
- Order confirmation page with an order id visible.
- Order appears in `Your Orders` for logged-in path (if created with test account) or confirmation shows success for guest.
Success criteria: Order id present and non-empty; cart state updated accordingly.
Failure conditions: Real payment attempted (block and fail test), payment gateway error unhandled.

### E2E-003 — Logged-in purchase and order history
Assumptions: A test user is provisioned and credentials available in environment.
Steps:
1. Sign in via `/ap/signin` using test credentials (do not reuse personal accounts).
2. Perform a search, pick PDP, add to cart, checkout, and complete with sandboxed payment.
3. After order confirmation, navigate to `Your Orders` and verify the order is listed.
Expected results:
- Order listed with matching order id & status.
Success criteria: Order appears within 60s and contains the expected SKU.
Failure conditions: Authentication failure, 2FA prompt (mark test as blocked and require alternative test account without 2FA).

---

## Functional scenarios (representative, expand per product/team needs)

### CART-001 — Update quantity & remove item
Assumptions: Item exists in cart.
Steps:
1. Navigate to cart.
2. Update quantity to 2 for the item.
3. Verify line price updates accordingly.
4. Remove the item and verify cart count decrements to 0.
Expected:
- Quantity update accepted and reflected in cart totals.
- Remove operation clears item from cart.

### CART-002 — Add out-of-stock item
Steps:
1. Find a product currently marked "Out of stock" on PDP.
2. Attempt to add to cart.
Expected:
- Add-to-cart disabled or user sees an out-of-stock error/toast.
- No addition to cart.

### SEARCH-001 — Autocomplete suggestions
Steps:
1. Focus on search box.
2. Type partial query (e.g., "wire") and wait for suggestions dropdown.
Expected:
- Suggestions appear and are selectable.

### FILTER-001 — Apply price filter & sort
Steps:
1. Search for `laptop`.
2. Apply price filter (₹30,000-₹50,000) and sort by "Price: High to Low".
3. Verify every visible result price is within applied filter and ordering is descending.
Expected:
- Filters applied and reflected in UI, sorting is correct.

---

## Authentication & account scenarios

### AUTH-001 — Protected page redirect
Steps:
1. Open `/gp/css/order-history` while logged out.
Expected:
- Redirect to sign-in page with return URL parameter.

### AUTH-002 — Signup and validation (basic)
Steps:
1. Start new account flow, provide required fields with an invalid email or phone.
2. Verify validation messages.
Expected:
- Appropriate inline validation and blocked progression.

---

## Payment & Orders
(Important: never run with real card data in automated tests without clear consent/setup.)

### PAY-001 — Invalid card — error handling
Steps:
1. Proceed to payment using intentionally invalid card or sandboxed failing transaction.
Expected:
- Payment gateway returns decline and UI surfaces clear error with retry options.

### ORD-001 — Order cancellation (pre-shipment)
Steps:
1. Create an order using a test account or sandbox environment.
2. From `Your Orders`, cancel the order while status is "Order placed".
Expected:
- Cancellation accepted and status updates to "Cancelled".

---

## Accessibility (A11Y)
Use axe-core or Playwright + axe integration. Run on Home, PDP, Cart, Checkout (critical pages).

### A11Y-001 — Run axe on PDP
Steps:
1. Open a representative PDP.
2. Run axe.
Expected:
- No critical/serious violations. Any major violation listed as a bug to fix.

---

## Responsive & cross-browser
- Run smoke & core E2E on Desktop Chromium/Firefox/WebKit.
- Run critical smoke on mobile viewports (iPhone 12 / Pixel 5) to validate navigation and cart interactions.

## Negative & edge cases (representative)
- Network drop during payment (force offline mid-flow) — app should show error and offer retry.
- Price change between add-to-cart and checkout — verify price displayed at checkout and alerting to user.
- Duplicate clicks on Buy Now — protect against duplicate order submissions.
- Concurrent cart updates from two tabs — verify eventual consistency or explain expected behavior.

---

## Test artifacts, mapping & Playwright skeletons
Recommended folders and sample mapping:
- tests/
  - smoke/
    - smoke.home.spec.ts  (SMOKE-001)
    - smoke.search.spec.ts (SMOKE-002)
  - e2e/
    - checkout.guest.partial.spec.ts (E2E-001)
    - checkout.guest.full.spec.ts (E2E-002)
    - checkout.loggedin.spec.ts (E2E-003)
  - functional/
    - cart.spec.ts (CART-001..)
    - filters.spec.ts (FILTER-001)
  - auth/
    - login.spec.ts
  - accessibility/
    - a11y.pdp.spec.ts
  - fixtures/
    - accounts.ts (export test credentials via env)
  - helpers/
    - pageObjects/
      - HomePage.ts, SearchPage.ts, PDP.ts, CartPage.ts, CheckoutPage.ts

Sample Playwright skeleton (copy into a test file):

```typescript
import { test, expect } from '@playwright/test';

test('SMOKE: Home loads and search visible', async ({ page }) => {
  await page.goto('https://www.amazon.in/ref=nav_logo');
  await expect(page.locator('#twotabsearchtextbox')).toBeVisible();
  await expect(page.getByText('Hello, sign in')).toBeVisible();
});
```

Selectors guidance:
- Prefer `#twotabsearchtextbox`, `#nav-cart-count`, and `#productTitle` where available.
- For search results use `div.s-main-slot div[data-component-type="s-search-result"] h2 a`.
- If a stable `data-testid` exists, prefer it; otherwise use ARIA roles or semantic selectors.

---

## How to run (PowerShell commands)
Add these scripts to `package.json` (recommended):
- "test": "npx playwright test"
- "test:headed": "npx playwright test --headed"
- "test:report": "npx playwright show-report"

Run sample commands in PowerShell:

```powershell
# Run all tests
npx playwright test

# Run the guest partial checkout test file
npx playwright test tests/e2e/checkout.guest.partial.spec.ts --project=chromium --workers=1

# Generate and view HTML report
npx playwright test --reporter=html
npx playwright show-report
```

---

## Flakiness & reliability practices
- Use explicit waits for key elements rather than arbitrary timeouts.
- Use `test.info().attach()` or Playwright traces for failed runs (trace is enabled on first retry by default in project config).
- Keep network-sensitive assertions tolerant: for example allow some retries for networked APIs, but not for UI correctness.

## Prioritization & next steps
1. Implement Smoke tests (SMOKE-001..SMOKE-003) and run them locally — immediate.
2. Implement E2E guest partial (search->PDP->add-to-cart) then expand to full guest checkout with sandboxed payments.
3. Add fixtures for test accounts and helper Page Objects.
4. Add CI integration (GitHub Actions) to run smoke suite on PRs and nightly regression for full suite.

---

## Notes & known constraints
- Running end-to-end purchase in production requires careful handling of payments—prefer sandbox or mocks.
- Amazon's UI is dynamic and A/B tested, so selectors may change; maintain a selector registry and update tests frequently.

---

Prepared by: QA Automation — generated test plan
Date: 2025-11-07
