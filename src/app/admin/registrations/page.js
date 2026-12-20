"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import RegistrationsAdmin from "../../components/registrations/RegistrationsAdmin";

export default function RegistrationsPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let isAdmin = false;
    try {
      isAdmin = JSON.parse(localStorage.getItem("eccf_session") || "null")?.role === "admin";
    } catch {
      isAdmin = false;
    }
    if (!isAdmin) {
      router.replace("/");
      return;
    }
    setReady(true);
  }, [router]);

  if (!ready) {
    return (
      <div className="loader-container">
        <div className="spinner"></div>
        <p>Checking access…</p>
      </div>
    );
  }

  return <RegistrationsAdmin />;
}
