import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: "Projeto Kobra - Educação em Programação",
  description: "Aprenda programação na sua língua materna",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/kobra-logo-16.png", sizes: "16x16", type: "image/png" },
      { url: "/kobra-logo-32.png", sizes: "32x32", type: "image/png" },
      { url: "/kobra-logo-48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: { url: "/kobra-logo-128.png", sizes: "128x128" },
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
      </head>
      <body className="min-h-screen">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
