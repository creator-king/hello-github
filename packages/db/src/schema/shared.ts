import { customType } from "drizzle-orm/pg-core";

// PostgreSQL NUMERIC type — used for all monetary values.
// NEVER use float/real for money. NUMERIC(18,2) is exact.
export const numeric = customType<{ data: string; driverData: string }>({
  dataType() {
    return "NUMERIC(18,2)";
  },
});

// Higher precision for share quantities
export const numericQuantity = customType<{ data: string; driverData: string }>({
  dataType() {
    return "NUMERIC(18,6)";
  },
});

// Price precision
export const numericPrice = customType<{ data: string; driverData: string }>({
  dataType() {
    return "NUMERIC(18,4)";
  },
});
