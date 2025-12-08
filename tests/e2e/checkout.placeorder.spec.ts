import { test, expect } from '@playwright/test';

// E2E flow: search -> open PDP -> add to cart -> proceed to checkout
// Safety: This test will NOT submit a real order by default. To actually place an order
// you MUST provide sandbox/test credentials and set PLACE_ORDER=true in the environment.

const EMAIL = process.env.AMAZON_TEST_EMAIL;
const PASSWORD = process.env.AMAZON_TEST_PASSWORD;
const SEARCH_QUERY = process.env.SEARCH_QUERY || 'wireless mouse';
const PLACE_ORDER = process.env.PLACE_ORDER === 'true';

// Increase timeout for slow pages
test.setTimeout(2 * 60 * 1000);

// Small helper to click resiliently: dismiss overlays, retry, and fallback to JS click
async function resilientClick(page: import('@playwright/test').Page, locator: import('@playwright/test').Locator, opts?: { attempts?: number; clickTimeout?: number }) {
  const attempts = opts?.attempts ?? 3;
  const clickTimeout = opts?.clickTimeout ?? 5000;
  for (let i = 0; i < attempts; i++) {
    try {
      // try to close possible overlays/modals
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(250);
      await locator.scrollIntoViewIfNeeded();
      await locator.click({ timeout: clickTimeout });
      return;

      
  
    } catch (err) {
      // fallback: attempt a JS click via element handle
      const handle = await locator.elementHandle();
      if (handle) {
        try {
          // use a loose any cast to avoid strict DOM type mismatches in test runtime
          await page.evaluate((el: any) => el.click(), handle as any);
          return;
        } catch (e) {
          // continue to retry
        }
      }
      if (i === attempts - 1) throw err;
      await page.waitForTimeout(500 + i * 300);
    }
  }
}

test('E2E: search -> add to cart -> proceed to checkout (stops before payment)', async ({ page }) => {
  // Go to Amazon India
  await page.goto('https://www.amazon.in/ref=nav_logo', { waitUntil: 'domcontentloaded' });

  // Ensure search box exists
  await expect(page.locator('#twotabsearchtextbox')).toBeVisible({ timeout: 20000 });

  // Search
  await page.fill('#twotabsearchtextbox', SEARCH_QUERY);
  await page.keyboard.press('Enter');

  // Wait for results slot
  await page.waitForSelector('div.s-main-slot div[data-component-type="s-search-result"]', { timeout: 30000 });
  const results = page.locator('div.s-main-slot div[data-component-type="s-search-result"]');
  await expect(results.first()).toBeVisible({ timeout: 30000 });

  // Open first result (use resilient click to reduce flaky timeouts)
  const firstLink = results.first().locator('h2 a').first();
  await resilientClick(page, firstLink, { attempts: 4, clickTimeout: 8000 });

  // Wait for PDP title
  await page.waitForSelector('#productTitle', { timeout: 20000 });
  await expect(page.locator('#productTitle')).toBeVisible();

  // Add to cart
  if (await page.locator('#add-to-cart-button').count() > 0) {
    await page.click('#add-to-cart-button');
  } else if (await page.locator('input[name="submit.addToCart"]').count() > 0) {
    await page.click('input[name="submit.addToCart"]');
  } else {
    // capture screenshot for debugging
    await page.screenshot({ path: 'tests/e2e/failure-no-add-to-cart.png', fullPage: true });
    throw new Error('Add-to-cart button not found on PDP');
  }

  // Wait a bit and verify cart count incremented
  await page.waitForTimeout(3000);
  const navCartCount = await page.locator('#nav-cart-count').textContent();
  const cartCount = Number((navCartCount || '').trim()) || 0;
  expect(cartCount).toBeGreaterThan(0);

  // Go to cart and proceed to checkout
  await page.goto('https://www.amazon.in/gp/cart/view.html?ref_=nav_cart', { waitUntil: 'domcontentloaded' });

  // Try multiple selectors for proceed-to-checkout
  const proceedSelectors = [
    'input[name="proceedToCheckout"]',
    'input#hlb-ptc-btn-native',
    'a[href*="proceedToCheckout"]',
    'text=Proceed to Buy',
    'text=Proceed to Checkout',
    'text=Proceed to checkout'
  ];

  let proceeded = false;
  for (const sel of proceedSelectors) {
    const el = page.locator(sel);
    if (await el.count() > 0) {
      try {
        await el.first().click({ timeout: 10000 });
        proceeded = true;
        break;
      } catch (e) {
        // continue trying other selectors
      }
    }
  }

  if (!proceeded) {
    // capture screenshot for debugging
    await page.screenshot({ path: 'tests/e2e/failure-no-proceed-to-checkout.png', fullPage: true });
    throw new Error('Proceed to checkout button not found on Cart page');
  }

  // If login is required and credentials provided, sign in
  if (EMAIL && PASSWORD) {
    // Amazon sign-in uses #ap_email then continue, then #ap_password
    if (await page.locator('#ap_email').count() > 0) {
      await page.fill('#ap_email', EMAIL);
      // click continue if present
      if (await page.locator('#continue').count() > 0) await page.click('#continue');
      // wait for password
      await page.waitForSelector('#ap_password', { timeout: 15000 });
      await page.fill('#ap_password', PASSWORD);
      await page.click('#signInSubmit');
    }
  }

  // Now we should be on address selection or checkout flow
  // Wait for typical checkout markers (address, payment) but stop before actual payment placement
  const addressMarker = page.locator('text=Choose a delivery address').first();
  const paymentMarker = page.locator('text=Select a payment method').first();

  // Wait up to 30s for either address or payment
  await Promise.race([
    addressMarker.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {}),
    paymentMarker.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {}),
  ]);

  // If address page appears, attempt to select the default address or add new (best-effort)
  if (await addressMarker.count() > 0 && await addressMarker.isVisible()) {
    // Try clicking "Deliver to this address" or similar
    const deliverButtons = ["text=Deliver to this address", 'text=Ship to this address', 'text=Use this address'];
    for (const sel of deliverButtons) {
      const btn = page.locator(sel);
      if (await btn.count() > 0) {
        try {
          await btn.first().click({ timeout: 10000 });
          break;
        } catch (e) {
          // ignore and continue
        }
      }
    }
  }

  // Wait for payment selection to appear
  await page.waitForTimeout(2000);
  const reachedPayment = (await page.locator('text=Select a payment method').count()) > 0 || (await page.locator('text=Add a new payment method').count()) > 0 || (await page.locator('text=Choose a payment method').count()) > 0;

  // Final safety: do not place a real order unless explicitly enabled
  if (PLACE_ORDER) {
    // WARNING: attempt to place order ONLY if sandbox credentials and guardrails exist in your environment
    // This test doesn't implement real payment submission; placing an order on production is dangerous.
    console.warn('PLACE_ORDER is enabled, but this suite intentionally does not submit payments.');
  }

  expect(reachedPayment).toBeTruthy();
});
