import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "IBB — Index du Bonheur Brut",
  description: "La météo émotionnelle de l'humanité en temps réel.",
  manifest: "/manifest.json",
  themeColor: "#05080f",
  viewport: "width=device-width, initial-scale=1, maximum-scale=1",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "IBB",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <head>
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body style={{ margin: 0, padding: 0, background: "#05080f" }}>
        {children}
      </body>
    </html>
  );
}
