"use client";
import Link from "next/link";
import MarsWalk from "../../components/MarsWalk";

export default function MarsWalkPage() {
  return (
    <div className="page">
      <header className="hero">Mars Walk</header>

      <div className="container" style={{ maxWidth: "1100px", margin: "0 auto" }}>
        <p style={{ textAlign: "center", opacity: 0.85, marginBottom: "1.5rem" }}>
          Keep walking straight ahead across Amazonis Planitia. Procedurally generated dunes,
          scattered basalt, and a dusty rust-colored sky that never ends.
        </p>

        <MarsWalk />

        <p style={{ textAlign: "center", opacity: 0.7, marginTop: "1.5rem", fontSize: "0.9rem" }}>
          Terrain and rocks are generated from a seeded noise field and recycled ahead of you as
          you go, so the walk has no edge. Distance and pace are tracked at real human walking
          speeds &mdash; Mars is a big place.
        </p>
      </div>

      <div className="container" style={{ maxWidth: "800px", margin: "2rem auto 0", textAlign: "center" }}>
        <Link href="/" style={{ color: "var(--sunset-1)", textDecoration: "none" }}>
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
