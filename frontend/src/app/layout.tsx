import "./globals.css";
export const metadata = {
  title: "PulseProtocol • Digital legacy vault",
  description:
    "Encrypted messages for the people you trust, released only after missed check-ins.",
  manifest: "/manifest.json",
  icons: { icon: "/pulse-192.png", apple: "/pulse-180.png" },
  appleWebApp: { capable: true, title: "PulseProtocol" },
};
export const viewport = { themeColor: "#060b10" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
