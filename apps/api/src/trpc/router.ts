import { router } from "./init.js";
import { authRouter } from "./routers/auth.js";
import { accountsRouter } from "./routers/accounts.js";
import { transactionsRouter } from "./routers/transactions.js";
import { budgetsRouter } from "./routers/budgets.js";
import { holdingsRouter } from "./routers/holdings.js";
import { netWorthRouter } from "./routers/net-worth.js";
import { savingsRouter } from "./routers/savings.js";
import { aiRouter } from "./routers/ai.js";

export const appRouter = router({
  auth: authRouter,
  accounts: accountsRouter,
  transactions: transactionsRouter,
  budgets: budgetsRouter,
  holdings: holdingsRouter,
  netWorth: netWorthRouter,
  savings: savingsRouter,
  ai: aiRouter,
});

export type AppRouter = typeof appRouter;
