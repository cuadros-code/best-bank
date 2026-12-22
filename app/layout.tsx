import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const letra = Figtree({ subsets: ["latin"], variable: "--f-texto" });

export const metadata: Metadata = {
  title: { default: "Best Bank: compara productos financieros en Colombia", template: "%s | Best Bank" },
  description: "Compara CDT, tarjetas de crédito y préstamos de libre inversión de las entidades vigiladas en Colombia.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO" className={letra.variable}>
      <body>
        <a href="#contenido" className="saltar">Saltar al contenido</a>
        <header className="barra">
          <Link href="/" className="marca" prefetch={false}>Best Bank</Link>
          <Link href="/metodologia/">Cómo calculamos</Link>
        </header>
        {children}
        <footer className="pie">
          <p>Datos de la Superintendencia Financiera y de los tarifarios de cada banco.</p>
          <p>Esto es información, no una recomendación para tu caso. El banco define tu tasa y si te aprueba.</p>
        </footer>
      </body>
    </html>
  );
}
