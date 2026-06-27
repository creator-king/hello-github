export type PlaidWebhookType =
  | "TRANSACTIONS"
  | "ITEM"
  | "AUTH"
  | "ASSETS"
  | "INVESTMENTS_TRANSACTIONS";

export type PlaidTransactionsSyncWebhook = {
  webhook_type: "TRANSACTIONS";
  webhook_code: "SYNC_UPDATES_AVAILABLE" | "INITIAL_UPDATE" | "HISTORICAL_UPDATE";
  item_id: string;
  new_transactions?: number;
  removed_transactions?: string[];
};

export type PlaidItemWebhook = {
  webhook_type: "ITEM";
  webhook_code: "ERROR" | "PENDING_EXPIRATION" | "USER_PERMISSION_REVOKED";
  item_id: string;
  error?: {
    error_code: string;
    error_message: string;
  };
};

export type PlaidWebhook = PlaidTransactionsSyncWebhook | PlaidItemWebhook;
