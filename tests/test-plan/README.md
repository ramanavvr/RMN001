This folder contains test plans and supporting documents for the Playwright test suite.

Files:
- amazon-in.operations.testplan.md — Comprehensive test plan for Amazon India storefront.

Run the smoke/e2e tests with Playwright (make sure to configure test credentials via environment variables):

```powershell
# Run the specific e2e file (Chromium)
npx playwright test tests/e2e/checkout.placeorder.spec.ts --project=chromium --workers=1

# If you have test account credentials set in env, export them first (PowerShell):
$env:AMAZON_TEST_EMAIL = "your-test-email@example.com"; $env:AMAZON_TEST_PASSWORD = "your-password"

# To actually attempt order placement (NOT recommended on production), set PLACE_ORDER=true
$env:PLACE_ORDER = "true"
```
