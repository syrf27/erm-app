"use client";

import dynamic from "next/dynamic";
import { Suspense, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useLogin } from "@refinedev/core";
import { useMediaQuery } from "@mantine/hooks";
import {
  Alert,
  Button,
  Center,
  Group,
  Image,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconBrandGoogle,
  IconBuildingBank,
  IconEye,
  IconEyeOff,
  IconLock,
  IconRefresh,
  IconShieldCheck,
  IconUser,
} from "@tabler/icons-react";
import {
  BPS_RISK_MATRIX,
  bpsRiskLevel,
} from "@/lib/akademi-risiko/bps-risk-matrix";
import type { DioramaSimulationMode } from "./login-background-scene";

const LoginBackgroundScene = dynamic(() => import("./login-background-scene"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        background: "linear-gradient(150deg, #e6edf5 0%, #dce7f2 100%)",
      }}
    />
  ),
});

interface GojagsLoginPageProps {
  authBaseUrl: string;
  clientId?: string;
  demoLoginEnabled?: boolean;
}

function buildSsoUrl(
  authBaseUrl: string,
  realm: "sso" | "google",
  clientId?: string
) {
  const normalizedBaseUrl = authBaseUrl.replace(/\/+$/, "");
  const authUrl = normalizedBaseUrl.endsWith("/auth")
    ? normalizedBaseUrl
    : `${normalizedBaseUrl}/auth`;
  const url = new URL(`${authUrl}/gojags/sso/${realm}`);
  if (clientId) url.searchParams.set("client_id", clientId);
  return url.toString();
}

function LoginContent({
  authBaseUrl,
  clientId,
  demoLoginEnabled = false,
}: GojagsLoginPageProps) {
  const searchParams = useSearchParams();
  const { mutate: login, isPending: isLoggingIn } = useLogin();
  const reducedMotion =
    useMediaQuery("(prefers-reduced-motion: reduce)") ?? false;

  const [demoUsername, setDemoUsername] = useState("");
  const [demoPassword, setDemoPassword] = useState("");
  const [demoError, setDemoError] = useState<string | null>(null);

  const [mode, setMode] = useState<DioramaSimulationMode>("normal");
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({
    row: 4,
    col: 4,
  });
  const [resetCameraSignal, setResetCameraSignal] = useState(0);
  const [cardMinimized, setCardMinimized] = useState(false);

  const error = searchParams.get("error");
  const reason = searchParams.get("reason");

  const activeScore = useMemo(() => {
    const raw = BPS_RISK_MATRIX[selectedCell.row - 1][selectedCell.col - 1];
    if (mode === "mitigated" && raw > 11) {
      return Math.max(5, Math.round(11 - (25 - raw) * 0.2));
    }
    if (mode === "incident") {
      return Math.min(25, raw + 3);
    }
    return raw;
  }, [mode, selectedCell.col, selectedCell.row]);

  const handleSsoLogin = (realm: "sso" | "google") => {
    window.location.href = buildSsoUrl(authBaseUrl, realm, clientId);
  };

  const handleDemoLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDemoError(null);
    login(
      { username: demoUsername, password: demoPassword },
      {
        onError: (loginError: unknown) => {
          const message =
            loginError instanceof Error
              ? loginError.message
              : typeof loginError === "object" &&
                  loginError !== null &&
                  "message" in loginError
                ? String((loginError as { message?: unknown }).message)
                : "Username atau password salah.";
          setDemoError(message);
        },
      }
    );
  };

  const modeLabel =
    mode === "incident"
      ? "Simulasi Risiko"
      : mode === "mitigated"
        ? "Mitigasi Aktif"
        : "Operasional Normal";

  return (
    <main className="login-stage">
      <style>{`
        .login-stage {
          position: relative;
          min-height: 100svh;
          display: grid;
          place-items: center;
          padding: 24px;
          overflow: hidden;
          background: #e6eef6;
          isolation: isolate;
          pointer-events: none;
        }
        .login-card-wrap {
          position: relative;
          z-index: 2;
          width: 100%;
          max-width: 416px;
          pointer-events: auto;
          animation: cardEnter 480ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .login-card {
          width: 100%;
          padding: clamp(26px, 3.6vw, 36px);
          border-radius: 22px;
          background: rgba(255, 255, 255, 0.86);
          backdrop-filter: blur(20px) saturate(135%);
          -webkit-backdrop-filter: blur(20px) saturate(135%);
          border: 1px solid rgba(203, 213, 225, 0.9);
          box-shadow:
            0 28px 60px -20px rgba(15, 23, 42, 0.22),
            0 2px 10px rgba(15, 23, 42, 0.06);
          color: #0f172a;
        }
        .login-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          width: fit-content;
          padding: 4px 11px;
          border-radius: 999px;
          background: #eff6ff;
          border: 1px solid #bfdbfe;
          color: #1d4ed8;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }
        .login-hud {
          position: fixed;
          left: 50%;
          bottom: 18px;
          transform: translateX(-50%);
          z-index: 3;
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          justify-content: center;
          max-width: calc(100vw - 28px);
          padding: 7px 10px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.88);
          backdrop-filter: blur(14px);
          border: 1px solid rgba(203, 213, 225, 0.92);
          box-shadow: 0 12px 32px -12px rgba(15, 23, 42, 0.22);
        }
        .hud-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 11px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          color: #334155;
          background: #f1f5f9;
        }
        .hud-dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: ${mode === "incident" ? "#f97316" : mode === "mitigated" ? "#10b981" : "#2563eb"};
        }
        .hud-btn {
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #1e293b;
          font-size: 11px;
          font-weight: 700;
          padding: 5px 11px;
          border-radius: 999px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: all 140ms ease;
        }
        .hud-btn:hover {
          background: #f8fafc;
          border-color: #94a3b8;
        }
        .hud-btn[data-active="true"] {
          background: #0f172a;
          border-color: #0f172a;
          color: #ffffff;
        }
        .login-top-hint {
          position: fixed;
          top: 16px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 3;
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 6px 14px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.84);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(203, 213, 225, 0.85);
          color: #475569;
          font-size: 11px;
          font-weight: 600;
        }
        @keyframes cardEnter {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media (max-width: 720px) {
          .login-top-hint span { display: none; }
          .login-hud { border-radius: 18px; padding: 8px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .login-card-wrap { animation: none; }
        }
      `}</style>

      {/* Interactive Blender-Style 3D Diorama */}
      <LoginBackgroundScene
        mode={mode}
        selectedRow={selectedCell.row}
        selectedCol={selectedCell.col}
        resetCameraSignal={resetCameraSignal}
        reducedMotion={reducedMotion}
        onModeChange={(nextMode) => setMode(nextMode)}
        onSelectCell={(row, col) => setSelectedCell({ row, col })}
      />

      {/* Top Interactive Hint + Peek Toggle */}
      <div className="login-top-hint">
        <span>Geser layar untuk memutar diorama 3D · Klik blok matriks, tuas, atau gerbang</span>
        <button
          type="button"
          className="hud-btn"
          onClick={() => setCardMinimized((v) => !v)}
        >
          {cardMinimized ? <IconEye size={13} /> : <IconEyeOff size={13} />}
          <span>{cardMinimized ? "Tampilkan Login" : "Fokus 3D"}</span>
        </button>
      </div>

      {/* Centered Login Card */}
      {!cardMinimized && (
        <section
          className="login-card-wrap"
          aria-label="Formulir masuk GOJAGS Risk"
        >
          <Paper className="login-card">
            <Stack gap="lg">
              <Stack gap={8}>
                <Group
                  gap="sm"
                  mb="xs"
                  style={{ display: "none" }}
                  aria-hidden="true"
                >
                  <Image
                    src="/bps-logo.svg"
                    alt="BPS"
                    w={48}
                    h={48}
                    fit="contain"
                  />
                  <Image
                    src="/corpu.png"
                    alt="BPS Corporate University"
                    w={48}
                    h={48}
                    fit="contain"
                  />
                </Group>

                <div className="login-eyebrow">
                  <span>GOJAGS Risk</span>
                </div>

                <Title
                  order={1}
                  size={34}
                  fw={800}
                  c="#0f172a"
                  style={{ letterSpacing: -0.9, lineHeight: 1.12 }}
                >
                  Selamat datang
                </Title>
                <Text c="#475569" size="sm">
                  Masuk dengan akun GOJAGS Anda.
                </Text>
              </Stack>

              {(error || reason) && (
                <Alert
                  icon={<IconAlertCircle size={18} />}
                  color="red"
                  variant="light"
                  radius="md"
                >
                  {reason === "unauthorized"
                    ? "Sesi Anda berakhir. Silakan masuk kembali."
                    : "Login gagal. Periksa akun Anda atau hubungi administrator."}
                </Alert>
              )}

              {!demoLoginEnabled ? (
                <Stack gap="sm">
                  <Button
                    fullWidth
                    size="lg"
                    radius="md"
                    leftSection={<IconBuildingBank size={19} />}
                    onClick={() => handleSsoLogin("sso")}
                    styles={{
                      root: {
                        height: 52,
                        fontWeight: 700,
                        boxShadow: "0 10px 24px -8px rgba(37, 99, 235, 0.45)",
                      },
                    }}
                  >
                    Masuk dengan akun BPS
                  </Button>
                  <Button
                    fullWidth
                    size="md"
                    radius="md"
                    variant="default"
                    leftSection={<IconBrandGoogle size={18} />}
                    onClick={() => handleSsoLogin("google")}
                    styles={{
                      root: {
                        height: 48,
                        fontWeight: 600,
                        borderColor: "#cbd5e1",
                        background: "#ffffff",
                      },
                    }}
                  >
                    Masuk dengan akun Google
                  </Button>
                </Stack>
              ) : (
                <Paper
                  component="form"
                  onSubmit={handleDemoLogin}
                  withBorder
                  p="md"
                  radius="md"
                  bg="gray.0"
                >
                  <Stack gap="sm">
                    <div>
                      <Text fw={700} size="sm">
                        Akses evaluator demo
                      </Text>
                      <Text size="xs" c="dimmed">
                        Gunakan akun ini untuk mencoba data simulasi.
                      </Text>
                    </div>
                    {demoError && (
                      <Alert
                        icon={<IconAlertCircle size={16} />}
                        color="red"
                        variant="light"
                        p="xs"
                      >
                        {demoError}
                      </Alert>
                    )}
                    <TextInput
                      label="Username"
                      placeholder="admin"
                      leftSection={<IconUser size={16} />}
                      value={demoUsername}
                      onChange={(event) =>
                        setDemoUsername(event.currentTarget.value)
                      }
                      autoComplete="username"
                      required
                    />
                    <PasswordInput
                      label="Password"
                      placeholder="admin123"
                      leftSection={<IconLock size={16} />}
                      value={demoPassword}
                      onChange={(event) =>
                        setDemoPassword(event.currentTarget.value)
                      }
                      autoComplete="current-password"
                      required
                    />
                    <Button
                      type="submit"
                      loading={isLoggingIn}
                      fullWidth
                      variant="light"
                    >
                      Masuk ke demo
                    </Button>
                    <Text size="xs" c="dimmed">
                      Username: <b>admin</b> · Password: <b>admin123</b>
                    </Text>
                  </Stack>
                </Paper>
              )}

              <Text size="xs" c="#64748b" ta="center">
                Akses aplikasi mengikuti hak akses akun Anda.
              </Text>
            </Stack>
          </Paper>
        </section>
      )}

      {/* Bottom Diorama Simulation Controls */}
      <div className="login-hud" role="group" aria-label="Kontrol simulasi 3D">
        <span className="hud-pill">
          <span className="hud-dot" aria-hidden="true" />
          <span>
            {modeLabel} · K{selectedCell.row}·D{selectedCell.col} = {activeScore}{" "}
            ({bpsRiskLevel(activeScore)})
          </span>
        </span>

        <button
          type="button"
          className="hud-btn"
          data-active={mode === "incident" || undefined}
          onClick={() => setMode(mode === "incident" ? "normal" : "incident")}
        >
          <span>Simulasi Risiko</span>
        </button>

        <button
          type="button"
          className="hud-btn"
          data-active={mode === "mitigated" || undefined}
          onClick={() =>
            setMode(mode === "mitigated" ? "normal" : "mitigated")
          }
        >
          <IconShieldCheck size={13} />
          <span>Aktifkan Mitigasi</span>
        </button>

        <button
          type="button"
          className="hud-btn"
          onClick={() => setResetCameraSignal((n) => n + 1)}
          title="Reset sudut kamera 3D"
        >
          <IconRefresh size={13} />
          <span>Reset Kamera</span>
        </button>
      </div>
    </main>
  );
}

export function GojagsLoginPage(props: GojagsLoginPageProps) {
  return (
    <Suspense fallback={<Center mih="100vh">Memuat...</Center>}>
      <LoginContent {...props} />
    </Suspense>
  );
}
