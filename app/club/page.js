import ClubClient from "./ClubClient";
import { clubMetadata } from "@/lib/publicAccess.mjs";

// Render the public offer on the server. The member lookup stays in the browser.
export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }) {
  return clubMetadata(await searchParams);
}

export default function ClubPage() {
  return <ClubClient />;
}
