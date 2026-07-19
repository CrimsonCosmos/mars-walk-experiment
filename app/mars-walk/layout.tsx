import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mars Walk",
  description: "Walk infinitely forward across a procedurally generated Martian landscape - dunes, rocks, dust, and a rust-colored sky, in real time.",
  openGraph: {
    title: "Mars Walk",
    description: "Walk infinitely forward across a procedurally generated Martian landscape.",
  },
};

export default function MarsWalkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
