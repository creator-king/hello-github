import { redirect } from "next/navigation";

// Root redirects to login; dashboard layout handles auth guard
export default function RootPage() {
  redirect("/login");
}
