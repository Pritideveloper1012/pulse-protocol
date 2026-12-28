"use client";
import { useEffect } from "react";
import { sessionKey } from "@/lib/api";
export default function Start() {
  useEffect(() => {
    if (localStorage.getItem(sessionKey))
      location.replace("/dashboard?create=1");
    else {
      sessionStorage.setItem("pulse.create", "1");
      location.replace("/login");
    }
  }, []);
  return <main className="wrap section">Opening your protocol form…</main>;
}
