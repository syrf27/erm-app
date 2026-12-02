import { DevtoolsProvider } from "@providers/devtools";
import { Refine } from "@refinedev/core";
import { RefineKbar, RefineKbarProvider } from "@refinedev/kbar";
import routerProvider from "@refinedev/nextjs-router";
import { Metadata } from "next";
import React, { Suspense } from "react";

import { authProviderClient } from "@providers/auth-provider/auth-provider.client";
import { dataProvider } from "@providers/data-provider";
import { notificationProvider } from "@providers/notification-provider";
import "@styles/global.css";

import { ColorSchemeScript, MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import "@mantine/core/styles.css";
import "@mantine/notifications/styles.css";
import "@mantine/dates/styles.css";

export const metadata: Metadata = {
  title: "Gojags Risk",
  description: "Gojags Risk",
  icons: {
    icon: "/gojags.png",
    apple: "/gojags.png",
  },
};
 
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ColorSchemeScript />
      </head>
      <body suppressHydrationWarning>
        <RefineKbarProvider>
            <DevtoolsProvider>
              <MantineProvider>
                <Notifications position="bottom-right" />
                <Suspense fallback={null}>
                  <Refine
                    routerProvider={routerProvider}
                    dataProvider={dataProvider}
                    authProvider={authProviderClient}
                    notificationProvider={notificationProvider}
                  resources={[
                    {
                      name: "dashboard",
                      list: "/",
                      meta: { label: "Dashboard" },
                    },
                    {
                      name: "briefing-pimpinan",
                      list: "/briefing-pimpinan",
                      meta: { label: "Insight Risiko" },
                    },
                    {
                      name: "akademi-risiko",
                      list: "/akademi-risiko",
                      meta: { label: "Akademi Risiko" },
                    },
                    {
                      name: "ai-tutor",
                      list: "/ai-tutor",
                      meta: { label: "AI Tutor" },
                    },
                    {
                      name: "manajemen-risiko",
                      meta: { label: "Manajemen Risiko" },
                    },
                    {
                      name: "sasaran",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Sasaran",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "proses-bisnis",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Proses Bisnis",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "pemangku-kepentingan",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Pemangku Kepentingan",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "peraturan-perundangan",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Peraturan Perundangan",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "jenis-risiko",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Jenis Risiko",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "sumber-risiko",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Sumber Risiko",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "kategori-risiko",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Kategori Risiko",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "area-dampak",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Area Dampak",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "level-kemungkinan",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Level Kemungkinan",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "level-dampak",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Level Dampak",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "kriteria-kemungkinan",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Kriteria Kemungkinan",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "kriteria-dampak",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Kriteria Dampak",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "level-risiko",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Level Risiko",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "matriks-risiko",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Matriks Risiko",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "selera-risiko",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Selera Risiko",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "opsi-penanganan",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Opsi Penanganan",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "teams",
                      list: "/manajemen-risiko/penetapan-konteks",
                      meta: {
                        label: "Tim Kerja",
                        parent: "manajemen-risiko",
                        canDelete: true,
                      },
                    },
                    {
                      name: "risk-register",
                      list: "/manajemen-risiko/risk-register",
                      meta: {
                        label: "Risk Register",
                        parent: "manajemen-risiko",
                      },
                    },
                    {
                      name: "identifikasi-risiko",
                      list: "/manajemen-risiko/identifikasi",
                      meta: {
                        label: "Identifikasi Risiko",
                        parent: "manajemen-risiko",
                      },
                    },
                    {
                      name: "analisis-risiko",
                      list: "/manajemen-risiko/analisis",
                      meta: {
                        label: "Analisis Risiko",
                        parent: "manajemen-risiko",
                      },
                    },
                    {
                      name: "evaluasi-risiko",
                      list: "/manajemen-risiko/evaluasi",
                      meta: {
                        label: "Evaluasi Risiko",
                        parent: "manajemen-risiko",
                      },
                    },
                    {
                      name: "rencana-penanganan",
                      list: "/manajemen-risiko/rencana",
                      meta: {
                        label: "Rencana Penanganan",
                        parent: "manajemen-risiko",
                      },
                    },
                    {
                      name: "matriks-risiko",
                      list: "/manajemen-risiko/matriks-risiko",
                      meta: {
                        label: "Matriks Risiko",
                        parent: "manajemen-risiko",
                      },
                    },
                    {
                      name: "pemantauan-risiko",
                      list: "/pemantauan-risiko",
                      meta: { label: "Pemantauan Risiko", parent: "manajemen-risiko" },
                    },
                    // {
                    //   name: "kri",
                    //   list: "/kri",
                    //   meta: { label: "KRI" },
                    // },
                    {
                      name: "pelaporan-risiko",
                      list: "/pelaporan-risiko",
                      meta: { label: "Pelaporan Risiko", parent: "manajemen-risiko" },
                    },
                    {
                      name: "bank-risiko",
                      list: "/bank-risiko",
                      meta: { label: "Bank Risiko", parent: "manajemen-risiko" },
                    },
                    {
                      name: "repositori",
                      list: "/repositori",
                      meta: { label: "Repositori Dokumen" },
                    },
                    {
                      name: "manajemen-akses",
                      meta: { label: "Admin" },
                    },
                    {
                      name: "notification-center",
                      list: "/notification-center",
                      meta: {
                        label: "Notifikasi & Pengingat",
                        parent: "manajemen-risiko",
                      },
                    },
                    {
                      name: "users",
                      list: "/users",
                      meta: {
                        label: "Pengguna",
                        parent: "manajemen-akses",
                      },
                    },
                    {
                      name: "roles",
                      list: "/roles",
                      meta: {
                        label: "Role & Hak Akses",
                        parent: "manajemen-akses",
                      },
                    },
                    {
                      name: "audit-log",
                      list: "/audit-log",
                      meta: {
                        label: "Audit Log",
                        parent: "manajemen-akses",
                      },
                    },
                    {
                      name: "faq",
                      list: "/faq",
                      meta: { label: "FAQ" },
                    },
                  ]}
                  options={{
                    syncWithLocation: true,
                    warnWhenUnsavedChanges: true,
                    reactQuery: {
                      clientConfig: {
                        defaultOptions: {
                          queries: {
                            staleTime: 2 * 60 * 1000,
                            gcTime: 10 * 60 * 1000,
                            refetchOnWindowFocus: false,
                            retry: 1,
                          },
                        },
                      },
                    },
                  }}
                >
                  {children}
                  <Suspense fallback={null}>
                    <RefineKbar />
                  </Suspense>
                  </Refine>
                </Suspense>
              </MantineProvider>
            </DevtoolsProvider>
          </RefineKbarProvider>
          </body>
    </html>
  );
}
