import { type NextRequest, NextResponse } from "next/server";
import { getBackend, type DataBackend } from "@/lib/store";
import {
  getDemoSandboxId,
  setDemoSandboxId,
  setSessionMember,
} from "@/lib/session";

/**
 * Backend-agnostic demo entry point. The canonical demo trip (join code RAJ123)
 * is never edited: the first time a browser opens `/demo` we deep-clone it into
 * a per-browser sandbox, remember that sandbox in a cookie, and sign the visitor
 * in as the sandbox admin. Returning visitors are sent straight to their own
 * clone. The canonical Supabase/memory seed therefore stays pristine.
 */
export async function GET(request: NextRequest) {
  const backend = getBackend();

  const sandboxId = await getDemoSandboxId();
  if (sandboxId) {
    const sandbox = await backend.getTrip(sandboxId);
    if (sandbox) return signInAndRedirect(request, backend, sandbox.id);
  }

  const canonical = await backend.getTripByJoinCode("RAJ123");
  if (!canonical) return NextResponse.redirect(new URL("/trips", request.url));

  const clone = await backend.cloneTrip(canonical.id);
  if (!clone) return NextResponse.redirect(new URL("/trips", request.url));

  await setDemoSandboxId(clone.id);
  return signInAndRedirect(request, backend, clone.id);
}

/** Sign this browser in as the trip's admin (falling back to its first member). */
async function signInAndRedirect(
  request: NextRequest,
  backend: DataBackend,
  tripId: string
) {
  const members = await backend.listMembers(tripId);
  const admin = members.find((m) => m.role === "admin") ?? members[0];
  if (admin) await setSessionMember(tripId, admin.id);
  return NextResponse.redirect(new URL(`/trips/${tripId}`, request.url));
}
