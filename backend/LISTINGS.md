# Listings and potential impact

Apply the new migration to the configured PostgreSQL database before starting
the updated API. From `backend`, with `DATABASE_URL` set in the environment, run
`alembic upgrade head` using the project virtual environment.

Successful app uploads save the front image, listing details, classifier result
and the existing environmental estimate in `listings`. Each user and exact
front-image digest has one record. Retrying the same image returns the existing
record. A different photo or re-encoded copy can create a new record.

`GET /my-listings` returns the current user's listings and totals. `GET
/my-impact` returns totals alone. The upload routes reuse the existing
classification and calculation functions. Totals sum stored estimates once per
listing, including sold listings. Potential reuse items count uploaded listings
and do not indicate confirmed reuse.

The existing development demo login has no backend account. Its listings use
a browser-local demo session identifier and separate demo routes. Only that
identifier is stored in browser storage. Listing records and images remain in
the database. Clearing browser storage loses access to those demo records.
Use the existing account login for persistent account-based listings.

For local development with demo login enabled and no `DATABASE_URL`, demo
listings are saved in `backend/ecothread_demo.sqlite3`. Configured databases
continue to use the existing database and require the migration above. From the
project root, run `./Start-EcoThread.ps1` to start the backend and Vite together.
The development frontend uses Vite's `/api` proxy. Restart Vite after changing
its configuration. Backend startup logs are written under `backend`.

Marketplace publication adds a row in `marketplace_details` for an existing
listing. The original image and report remain in `listings`. Publishing from
My Listings reuses the saved image and report. A new image is classified once
through the existing upload flow. Only active, published Sell listings appear
in Explore Marketplace. Seller location and phone are stored in
`seller_profiles` and displayed on listing details. The form currently uses
NPR for prices. Apply `alembic upgrade head` before using the updated API with
PostgreSQL. The local demo database creates the new tables on startup.

Run `python -B -m unittest test_marketplace_flow -v` from `backend` to check
publication, saved-report reuse, seller details and sold-listing visibility
against an isolated database. This test stubs classification.

Run `python -B -m unittest test_listing_flow -v` from `backend` to exercise
zero, one, multiple and repeated uploads with the real classifier and an
isolated in-memory database. The test requires the existing model weights.
