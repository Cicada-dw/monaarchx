"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

export default function SupabaseTestPage() {
  const [connection, setConnection] = useState("Checking...");
  const [client, setClient] = useState("Checking...");

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

    // 1. Can the browser reach your Supabase project?
    fetch(`${url}/auth/v1/health`, { headers: { apikey: key } })
      .then((res) =>
        setConnection(
          res.ok
            ? "Connected ✓"
            : `Reached Supabase but got error ${res.status} — check the key`,
        ),
      )
      .catch(() => setConnection("Could not reach Supabase — check the URL"));

    // 2. Does the client file work?
    supabase.auth
      .getSession()
      .then(({ data, error }) =>
        setClient(
          error
            ? `Client error: ${error.message}`
            : data.session
              ? "Client ready · logged in"
              : "Client ready · not logged in yet (expected)",
        ),
      );
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 p-8 text-white">
      <h1 className="text-2xl font-semibold">Supabase test</h1>
      <p className="mt-4">
        Connection: <span className="text-blue-400">{connection}</span>
      </p>
      <p className="mt-2">
        Client: <span className="text-blue-400">{client}</span>
      </p>
    </main>
  );
}
