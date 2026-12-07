"use client";

import dynamic from "next/dynamic";
import { Suspense, useState, type FormEvent } from "react";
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
  IconLock,
  IconSparkles,
  IconUser,
  IconWaveSine,
} from "@tabler/icons-react";
import type { LoginSceneTheme } from "./login-background-scene";

const LoginBackgroundScene = dynamic(() => import("./login-background-scene"), {
  ssr: false,
  loading: () => (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        background:
          "radial-gradient(circle at 20% 25%, rgba(56,189,248,0.22), transparent 50%), linear-gradient(145deg, #040914 0%, #0b162c 100%)",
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

const THEME_OPTIONS: { id: LoginSceneTheme; label: string }[] = [
  { id: "constellation", label: "Constellation" },
  { id: "aurora", label: "Aurora" },
  { id: "shield", label: "Shield" },
];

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
  const [sceneTheme, setSceneTheme] = useState<LoginSceneTheme>("constellation");
  const [pulseCount, setPulseCount] = useState(0);

  const error = searchParams.get("error");
  const reason = searchParams.get("reason");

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
          background: #040914;
          isolation: isolate;
        }
        .login-vignette {
          position: fixed;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background:
            radial-gradient(circle at 50% 48%, rgba(15, 23, 42, 0.14) 0%, rgba(4, 9, 20, 0.64) 100%);
        }
        .login-card-wrap {
          position: relative;
          z-index: 2;
          width: 100%;
          max-width: 440px;
          animation: cardFloatIn 560ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .login-card {
          width: 100%;
          padding: clamp(28px, 4vw, 40px);
          border-radius: 26px;
          background: rgba(12, 20, 38, 0.72);
          backdrop-filter: blur(22px) saturate(145%);
          -webkit-backdrop-filter: blur(22px) saturate(145%);
          border: 1px solid rgba(148, 163, 184, 0.25);
          box-shadow:
            0 30px 70px -18px rgba(2, 6, 23, 0.78),
            inset 0 1px 0 rgba(255, 255, 255, 0.12);
          color: #f8fafc;
        }
        .login-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          width: fit-content;
          padding: 5px 12px;
          border-radius: 999px;
          background: rgba(56, 189, 248, 0.14);
          border: 1px solid rgba(56, 189, 248, 0.35);
          color: #7dd3fc;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.14em;
          text-transform: uppercase;
        }
        .login-pulse-dot {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: #34d399;
          box-shadow: 0 0 10px #34d399;
        }
        .login-hud {
          position: fixed;
          right: 20px;
          bottom: 20px;
          z-index: 2;
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          padding: 6px 8px;
          border-radius: 999px;
          background: rgba(12, 20, 38, 0.74);
          backdrop-filter: blur(14px);
          border: 1px solid rgba(148, 163, 184, 0.24);
          box-shadow: 0 12px 30px rgba(2, 6, 23, 0.45);
        }
        .login-hud-btn {
          border: none;
          background: transparent;
          color: #cbd5e1;
          font-size: 11px;
          font-weight: 700;
          padding: 6px 11px;
          border-radius: 999px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          transition: all 150ms ease;
        }
        .login-hud-btn:hover {
          color: #ffffff;
          background: rgba(148, 163, 184, 0.16);
        }
        .login-hud-btn[data-active="true"] {
          background: linear-gradient(135deg, #0284c7, #2563eb);
          color: #ffffff;
        }
        .login-hint {
          position: fixed;
          left: 20px;
          bottom: 24px;
          z-index: 2;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 7px 13px;
          border-radius: 999px;
          background: rgba(12, 20, 38, 0.62);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(148, 163, 184, 0.18);
          color: #94a3b8;
          font-size: 11px;
          font-weight: 600;
          pointer-events: none;
        }
        @keyframes cardFloatIn {
          from { opacity: 0; transform: translateY(18px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (max-width: 720px) {
          .login-hint { display: none; }
          .login-hud {
            left: 50%;
            right: auto;
            transform: translateX(-50%);
            bottom: 14px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .login-card-wrap { animation: none; }
        }
      `}</style>

      {/* Interactive 3D Three.js Background */}
      <LoginBackgroundScene
        theme={sceneTheme}
        pulseCount={pulseCount}
        reducedMotion={reducedMotion}
        onBackgroundInteract={() => setPulseCount((c) => c + 1)}
      />

      <div className="login-vignette" aria-hidden="true" />

      {/* Centered Frosted Glass Login Card */}
      <section className="login-card-wrap" aria-label="Formulir masuk GOJAGS Risk">
        <Paper className="login-card">
          <Stack gap="lg">
            <Stack gap={10}>
              <Group
                gap="sm"
                mb="xs"
                style={{ display: "none" }}
                aria-hidden="true"
              >
                <Image src="/bps-logo.svg" alt="BPS" w={48} h={48} fit="contain" />
                <Image
                  src="/corpu.png"
                  alt="BPS Corporate University"
                  w={48}
                  h={48}
                  fit="contain"
                />
              </Group>

              <div className="login-eyebrow">
                <span className="login-pulse-dot" aria-hidden="true" />
                <span>GOJAGS Risk</span>
              </div>

              <Title
                order={1}
                size={34}
                fw={800}
                c="#f8fafc"
                style={{ letterSpacing: -0.9, lineHeight: 1.12 }}
              >
                Selamat datang
              </Title>
              <Text c="#94a3b8" size="sm">
                Masuk dengan akun GOJAGS Anda untuk mengelola profil risiko
                organisasi.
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
                      background:
                        "linear-gradient(135deg, #0284c7 0%, #2563eb 60%, #4f46e5 100%)",
                      boxShadow: "0 12px 28px -8px rgba(37, 99, 235, 0.58)",
                    },
                  }}
                >
                  Masuk dengan akun BPS
                </Button>
                <Button
                  fullWidth
                  size="md"
                  radius="md"
                  variant="light"
                  leftSection={<IconBrandGoogle size={18} />}
                  onClick={() => handleSsoLogin("google")}
                  styles={{
                    root: {
                      height: 48,
                      fontWeight: 600,
                      background: "rgba(255, 255, 255, 0.08)",
                      color: "#f8fafc",
                      border: "1px solid rgba(148, 163, 184, 0.26)",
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
                p="md"
                radius="md"
                style={{
                  background: "rgba(15, 23, 42, 0.65)",
                  border: "1px solid rgba(148, 163, 184, 0.22)",
                }}
              >
                <Stack gap="sm">
                  <div>
                    <Text fw={700} size="sm" c="#f8fafc">
                      Akses evaluator demo
                    </Text>
                    <Text size="xs" c="#94a3b8">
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
                    styles={{
                      label: { color: "#cbd5e1" },
                      input: {
                        background: "rgba(15, 23, 42, 0.85)",
                        color: "#f8fafc",
                        borderColor: "rgba(148, 163, 184, 0.28)",
                      },
                    }}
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
                    styles={{
                      label: { color: "#cbd5e1" },
                      input: {
                        background: "rgba(15, 23, 42, 0.85)",
                        color: "#f8fafc",
                        borderColor: "rgba(148, 163, 184, 0.28)",
                      },
                    }}
                  />
                  <Button
                    type="submit"
                    loading={isLoggingIn}
                    fullWidth
                    variant="gradient"
                    gradient={{ from: "cyan", to: "blue", deg: 135 }}
                  >
                    Masuk ke demo
                  </Button>
                  <Text size="xs" c="#94a3b8">
                    Username: <b>admin</b> · Password: <b>admin123</b>
                  </Text>
                </Stack>
              </Paper>
            )}

            <Text size="xs" c="#94a3b8" ta="center">
              Akses aplikasi mengikuti hak akses akun Anda.
            </Text>
          </Stack>
        </Paper>
      </section>

      {/* Interactive Background Controls */}
      <div className="login-hint" aria-hidden="true">
        <IconSparkles size={13} color="#38bdf8" />
        <span>Gerakkan kursor atau klik latar 3D untuk berinteraksi</span>
      </div>

      <div
        className="login-hud"
        role="group"
        aria-label="Kontrol animasi latar"
      >
        {THEME_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            className="login-hud-btn"
            data-active={sceneTheme === option.id || undefined}
            onClick={() => setSceneTheme(option.id)}
          >
            {option.label}
          </button>
        ))}
        <button
          type="button"
          className="login-hud-btn"
          onClick={() => setPulseCount((c) => c + 1)}
          title="Kirim gelombang energi 3D"
        >
          <IconWaveSine size={13} />
          <span>Pulse</span>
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
