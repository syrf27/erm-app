import { NextResponse } from "next/server";

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set("auth", "", {
    path: "/",
    maxAge: 0,
    expires: new Date(0),
    sameSite: "lax",
  });
  // Clear the marker from the previous deployment as well, so an existing
  // browser session can sign in again immediately.
  response.cookies.set("auth_revoked", "", {
    path: "/", maxAge: 0, expires: new Date(0), sameSite: "lax",
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
