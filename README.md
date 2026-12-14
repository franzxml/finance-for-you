# Finance for You

A self-hosted app for tracking personal finances in Indonesian rupiah (IDR). Each installation is designed for one user.

- The Dashboard shows your wallet balances, cash flow for the selected period, balance breakdown and recent transactions.
- Wallets record opening balances and history for cash, bank accounts, e-wallets and savings. Set a balance goal, choose an icon and colour, or upload a wallet logo. You can archive and restore wallets.
- Transactions support income, expenses and transfers with optional fees. Use filters, search and pagination to review your history.
- Categories can be created, edited, archived and restored.
- The Actions menu offers JSON export and a financial data reset that requires the confirmation `RESET`.

Amounts use whole rupiah. Transactions cannot leave a wallet with a negative balance at any point in its history. Transfer principal is excluded from income and expenses. Transfer fees count as expenses.

## Run locally

Install Node.js 26 and npm, and create an empty PostgreSQL database you control. You can use PostgreSQL locally or on Neon.

```sh
npm ci
cp .env.example .env.local
```

Set `DATABASE_URL` for the app and `DATABASE_URL_UNPOOLED` for migrations. Both URLs must point to the same database. On Neon, use the pooled endpoint for the app, the direct endpoint for migrations, and `sslmode=verify-full` on both URLs. For local PostgreSQL without a pooler, use the direct URL for both settings. Store your credentials in your local environment or your hosting provider's secret manager.

```sh
npm run db:migrate
npm run db:check
npm run dev
```

Open <http://127.0.0.1:3000>. To run a production build locally, use `npm run build` and `npm start`. The app has no sign-in. Limit access to a network or device you control. Anyone who can open the app can read and change all its data.

## Upgrade an existing installation

Back up your database before upgrading. Install the new dependencies with `npm ci`, then run `npm run db:migrate` and `npm run db:check` with the same database settings. Restart the app and check the Categories page.

The upgrade translates recognised built-in category names without changing their links to existing transactions. If a name such as **Food** is already taken, the built-in category receives a unique English name such as **Food (Default)**. Categories you created and built-in categories whose names differ from the original defaults keep their names. JSON exports use the names saved in the database.

## Use the app

1. Create a wallet with an opening balance and date. Transactions cannot be dated before the opening balance.
2. Record income, an expense or a transfer. Enter whole amounts with no separators, such as `15000`. The app shows amounts as IDR and uses 24-hour times in your saved time zone.
3. Choose a period in the Dashboard, or use search and filters in Transactions. Restore wallets or categories from their archived lists.
4. Choose **Actions → Export data** to save active transactions together with wallets, categories and supported metadata. Reset permanently deletes transactions, wallets and categories after confirmation.

## Checks

```sh
npm run lint
npm run typecheck
npm run format:check
npm run test:unit
npm run build
```

For integration tests, set `TEST_DATABASE_URL` to a dedicated PostgreSQL database with a name beginning with `finance_for_you_test_`. Run `npm run test:integration`. The tests clear tables in that database, so use a test database separate from your day-to-day records.

## Licence

The project code is available under the MIT licence. Created by [franzxml](https://github.com/franzxml). The interface uses [Lucide](https://lucide.dev/license) icons. Dependencies installed through npm retain their respective licences. [Read the project licence](LICENSE).
