import "./globals.css";

export const metadata = { title: "Ajaia Docs", description: "Lightweight collaborative documents" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
