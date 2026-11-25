import path from "path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tira a bolinha do Next que fica sobre a página em desenvolvimento.
  devIndicators: false,

  // Há um package-lock.json na pasta do usuário; sem isto o Next acha que a raiz é lá.
  outputFileTracingRoot: __dirname,

  // Seu Paulo Empresas (/firma): pacotes com binário nativo ou fontes próprias rodam
  // direto no Node, sem passar pelo bundler.
  serverExternalPackages: ["@node-rs/argon2", "@react-pdf/renderer", "exceljs"],
  // A logo colorida entra nos PDFs (fechamento e folha do dia), lida do disco no servidor.
  // Junto vai a CA pública do Supabase, para a conexão com o banco ser verificada.
  outputFileTracingIncludes: { "/firma/**": ["./public/logo.png", "./certs/supabase-root-2021.crt"] },

  // A foto do cadastro chega já reduzida (~30 KB), mas em base64 dentro do form.
  experimental: {
    serverActions: { bodySizeLimit: "3mb" },
  },

  async headers() {
    return [
      {
        source: "/delivery/redefinir-senha",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; form-action 'self'; base-uri 'self'" },
        ],
      },
      {
        source: "/firma/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          // Câmera só para o leitor de QR do balcão, e só nesta origem.
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          { key: "Cache-Control", value: "private, no-store" },
          // CSP mínima, sem quebrar os scripts inline do Next: ninguém embute a página,
          // formulários só postam aqui, nada de <object> nem <base> trocada.
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; form-action 'self'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ];
  },

  webpack(config) {
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      "@": path.resolve(__dirname, "src"),
    };
    return config;
  },
};

export default nextConfig;
