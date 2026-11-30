import "server-only";
import { cookies } from "next/headers";
import { INTERNAL_COOKIE } from "./internal";

/** Whether this request comes from a browser we marked as ours. False outside a request. */
export async function isInternalBrowser(): Promise<boolean> {
  try {
    return (await cookies()).get(INTERNAL_COOKIE)?.value === "1";
  } catch {
    return false;
  }
}
