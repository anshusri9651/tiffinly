# Tiffinly · Vegetarian tiffins in Lucknow

Private test build with a React storefront, Vite, Node 22, Netlify Functions and Netlify Database (PostgreSQL). PGlite runs PostgreSQL locally. The same server code and SQL migration run in both environments.

## Choose the right package

**Quick test by folder upload** — Unzip Tiffinly-Drop-Demo.zip. Drag the netlify-drop folder containing index.html, _redirects and assets to Netlify Drop. Use a separate demo site. No environment variables are required. Use one tab in a normal browser with local storage enabled. The database downloads on first load. The demo saves data on this device, so log out and back in on the same browser to switch roles. Clearing the site's browser storage erases its demo records.

The demo uses the codes in the table below. Register a fictional name the first time a customer number is used. All demo codes are public and the app is editable by the browser user. Never enter real personal, payment or business information. There are no external payments, SMS or scheduled background jobs in this version. Opening the app while signed in runs the current day's schedule.

**Shared backend** — Tiffinly-Netlify.zip contains the source for the complete project. Follow the Git deployment steps below. Its standard build omits the browser database and embedded demo codes. Use different private test codes for the deployed backend. Neither local nor demo data is copied to the server.

To rebuild the separate upload folder, run `npm run demo` followed by `npm run preview-demo` to preview it at http://127.0.0.1:4173. Use `node browser-test.js --demo` for the mobile workflow on this build.

## Vegetarian release

The menu starts with Everyday Veg Thali at ₹89, Rajma Chawal Thali at ₹109 and Paneer Special Thali at ₹129. These are sample prices. Vegetarian here excludes eggs and allows dairy. Verify your recipes, allergens, sourcing, kitchen practices and photos before inviting real customers. New menu entries require explicit confirmation and the server rejects other diet values and common incompatible ingredient names. Text checks cannot verify an actual ingredient or inspect an uploaded photo.

**Upgrades** keep the existing database. Old incompatible menu records are retired. The first database request that loads orders places affected open orders and plans in Review required. New scheduling, collection, reordering, kitchen preparation and delivery are blocked for those records. Completed records and receipts remain available. The customer can contact Support. As owner, use Overview → Review retired meals or filter Orders and Subscriptions by Review required. Check every affected order and plan, including any already in transit. Contact the customer, verify any pending gateway transactions, agree on a resolution and record the cancellation with a reason. Check Finance and the cancelled record to reconcile payments. Record completed refunds only after returning funds externally. Each held order and subscription is reviewed individually. A new vegetarian order requires a new checkout.

**Audit** is available to the owner. Search by event or request ID, filter by action, user, date, module or operation and export CSV. Request IDs group changes made by the same action. Changes include old and new values, with uploaded images represented by hashes and delivery codes removed. Audit entries also cover sign-in attempts, rejected business actions, scheduling and audit access. Rejections are logged separately after transaction rollback. This is business activity logging. It does not track every page view, browser error or request that never reaches the service. A database outage can also prevent a failure from being recorded. Review hosting logs separately. Protect exports because addresses and customer information are sensitive.

**Release checks** — Run `npm test`, `npm run build`, and `npm run demo`. With the corresponding preview running, use `node check.js` or `node check.js --demo` for storefront checks. Use `node browser-test.js` or `node browser-test.js --demo` for checkout and owner testing on sample data only. The full-stack test adds fictional records to the local database.

## Try locally

Use Node 22.22 or a newer 22.x release. Run `npm ci`, then `npm run dev`. Open http://127.0.0.1:5173 and select Login.

| Local role | Mobile | Code |
| --- | --- | --- |
| Owner | 9000000000 | 654321 |
| Customer | 9111111111 | 123456 |
| Staff | A number registered by the owner in Staff | 654321 |

These defaults live in dev.js only. Use fictional data. The local PostgreSQL directory is .local and is excluded from source control. The browser test creates fictional transactions there.

1. Place a customer order for tomorrow in Test zone with pincode 000000. FIRST10 discounts one order by ₹10 per account. You can preview the price before placing it.
2. In another browser profile, sign in as owner. Under Staff, register a new number as Delivery Personnel. Under Orders confirm the order, then use Kitchen to select tomorrow, start preparation and mark it ready.
3. Select tomorrow in Delivery and assign the rider. Sign in with the rider number to dispatch, record the cash once and enter the delivery code visible in the customer's Orders. Review Finance and Audit as owner.
4. For a subscription, select more than one day or both services. Test using an everyday menu item. Each plan bills once, including all scheduled deliveries. The first cash collection covers the whole subscription.
5. For service in a real area, edit the zone's pincodes and 24-hour delivery times before selecting Restore. Commas separate multiple pincodes and times. The ten suggested Lucknow zones start inactive. Change Settings to set up call and WhatsApp links, the cancellation window, referral amount and COD.
6. Menu ingredients use comma-separated gram quantities such as Rice:100, Atta:90. Kitchen aggregates recipe estimates. Stock consumption and wastage require manual movement entries. A cash purchase with a cost creates a grocery expense. Leave the cost empty for purchases paid later and enter the actual supplier payment once.
7. Under Permissions, add a role and module override. Select all rights you intend to keep, including View. Archive an override to restore default rights. Owner-only safeguards remain on permission management, staff identity changes, settings changes and the audit log.

## Customer and operations updates

- A guest choosing a plan returns home after login with checkout open. Customers can add, edit, remove and set default addresses in My Profile. Order again reuses the prior meal and address. Review the delivery fee and final price before confirming.
- The Orders tab shows progress, the next delivery and balances. My Profile also supports signing out of all sessions. Resend OTP is available in SMS mode after a cooldown.
- The owner overview links to pending confirmations, open requests, ending plans and low stock. Kitchen → Tomorrow includes projected active plan meals. Forecast rows do not create orders or charges. Paused plans and holidays are excluded. Delivery staff can call the customer or open directions.
- If a test site was first opened before test values were configured, the next visit in test mode adds the missing fictional zone. Existing archived zones stay archived.

## Advanced operations

- Create **Meal Options** with prices, limits and recipe ingredients in grams. Orders preserve the selected portions and prices. On a menu item, set a positive **Customize Base** amount to offer a build-your-own meal. A custom meal needs a roti or rice option and a dal or vegetable option. Thali extras can be enabled without a custom base. The seven-day calendar uses existing service availability, holidays, photos and date overrides.
- Customers can change dates before the standard cancellation cutoff. A skipped subscription service becomes a meal after the last scheduled delivery. A move needs an unused date and a valid slot. Pausing takes effect after the current service day. Open plan credits and changes are visible in the account.
- Set **Reward Rules** to enable point awards and limited-use coupons. Points are earned after payment and delivery, and referral awards are made once per referred customer. Birthday awards are claimed on the saved date. Family members are recipient profiles managed from one login. Approved corporate meal requests can be converted to a regular checkout.
- Set **Cost Profiles** for daily service capacity, prep lead time and standard expenses. Kitchen estimates use recipes and the latest matching priced stock purchase. Use matching ingredient names and stock units of g or kg. Ingredient availability and estimated cost stay unknown when records are missing. Use **Meal Costs** to enter actual order-level costs. Finance exports a separate profitability CSV. Contribution uses received revenue and the actual cost where entered.
- Delivery shows routes ordered by time slot and pincode. Maps links cover the first eight listed stops. Dispatchers can requeue failed deliveries after contacting the customer. Cash reconciliation compares counted amounts against recorded cash receipts. It does not post a second receipt.
- Publish **Kitchen Diary** entries for festival menus and kitchen updates. Delivered orders can carry a private thank-you note from staff. Customer ratings stay in the account and staff records.
- New features use the existing PostgreSQL records, permission system and audit log. Owners can assign additional role permissions. No new configurations are seeded. Existing menu examples remain available in test mode.

## Deploy for private testing on Netlify

Use a credit-based Free team. Database compute, bandwidth, functions and production builds share the credit budget. The Free plan pauses projects at the limit. See [pricing](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) and [database setup](https://docs.netlify.com/build/data-and-storage/netlify-database/getting-started/).

1. Put the contents of this project in a private personal Git repository. Exclude .local, .env files, node_modules and dist. In Netlify, import the repository as a new project. Keep the repository root as the base directory. netlify.toml supplies the build command, publish folder, API route and SPA fallback. Uploading just dist omits the backend.
2. Before the first sign-in, set these environment variables for Functions. Use fresh random secrets for both codes and never prefix them with VITE_.

| Variable | Private test value |
| --- | --- |
| OWNER_PHONE | A reserved fictional 10-digit Indian number beginning with 6–9 |
| TEST_CODE | A private random customer test code |
| TEST_STAFF_CODE | A different private random code for staff and owner access |

3. Deploy. The SQL migration in netlify/database/migrations enables database provisioning. Confirm a PostgreSQL database appears under Data & Storage → Database. If automatic provisioning is unavailable, create the database there and redeploy. Netlify supplies NETLIFY_DB_URL. No database password belongs in browser code.
4. Check the api and meals functions in the Functions panel. Open the deployed site, verify owner login, then use a separate customer session to run the steps above. A hosted database starts independently of local data.
5. A daily scheduled function runs at 18:35 UTC, which is 00:05 in India. Signed-in reads and the owner's Run schedule action also reconcile the current day. A PostgreSQL unique index prevents duplicate subscription meals. Pausing and resuming affect the next service day. Set holidays before the service date. The scheduler does not backfill past outage days.

## Optional services

- With no Razorpay credentials the test flow uses cash. To test online checkout set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to a Razorpay test key pair and enable automatic capture. The server creates the order, checks the signature and fetches the captured INR payment before crediting the ledger. Refund entries record refunds already made externally. There is no webhook reconciliation for interrupted checkout. Never use live keys with this build.
- For SMS integration, start with a fresh database and remove both test codes. Set OWNER_PHONE before registration and configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_SERVICE_SID for Twilio Verify. SMS service may cost money and require provider onboarding. Never reuse a database containing shared-code identities for real customers.
- TEST_CODE grants access to every test customer number. TEST_STAFF_CODE grants access to every staff number including the owner. Keep both private. Never distribute the staff code to actual delivery employees. Use isolated test data only.

## Checks and release limits

Run `npm test` for PostgreSQL integration tests, `npm run build` for the deployable frontend and `node browser-test.js` with the local server and Chrome running for the mobile workflow. `node check.js` takes local screenshots.

This is a test implementation. Brand, photos, prices, menus, policy text, slot times and discounts are examples. Confirm them with the operator. Invoices are plain-text payment records. Reminders are in-app. The finance view estimates cash-basis margins and leaves internal transfers out of profit. It does not implement statutory accounting, tax invoices or automated payroll.

Before production, review access controls and privacy, replace shared codes, validate live provider callbacks and refund reconciliation, implement backups and recovery tests, and reconcile missed meal runs. The API loads business records inside a serialized transaction and stores small photographs in JSONB. Move images to object storage and replace bulk reads with indexed, paginated queries before scaling. Export permission controls the export action. Anyone with view permission can still copy visible data.
