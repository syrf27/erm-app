"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useLogin } from "@refinedev/core";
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
import { IconAlertCircle, IconBrandGoogle, IconBuildingBank, IconLock, IconUser } from "@tabler/icons-react";

interface GojagsLoginPageProps {
  authBaseUrl: string;
  clientId?: string;
  demoLoginEnabled?: boolean;
}

function buildSsoUrl(authBaseUrl: string, realm: "sso" | "google", clientId?: string) {
  const normalizedBaseUrl = authBaseUrl.replace(/\/+$/, "");
  const authUrl = normalizedBaseUrl.endsWith("/auth")
    ? normalizedBaseUrl
    : `${normalizedBaseUrl}/auth`;
  const url = new URL(`${authUrl}/gojags/sso/${realm}`);
  if (clientId) url.searchParams.set("client_id", clientId);
  return url.toString();
}

function LoginContent({ authBaseUrl, clientId, demoLoginEnabled = false }: GojagsLoginPageProps) {
  const searchParams = useSearchParams();
  const { mutate: login, isPending: isLoggingIn } = useLogin();
  const [demoUsername, setDemoUsername] = useState("");
  const [demoPassword, setDemoPassword] = useState("");
  const [demoError, setDemoError] = useState<string | null>(null);
  const error = searchParams.get("error");
  const reason = searchParams.get("reason");
  const handleSsoLogin = (realm: "sso" | "google") => {
    window.location.href = buildSsoUrl(authBaseUrl, realm, clientId);
  };
  const handleDemoLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDemoError(null);
    login({ username: demoUsername, password: demoPassword }, {
      onError: (loginError: any) => setDemoError(loginError?.message || "Username atau password salah."),
    });
  };

  return (
    <main className="login-page">
      <style>{`
        * { box-sizing: border-box; }
        .login-page { min-height: 100svh; display: grid; grid-template-columns: minmax(420px, 44%) minmax(0, 1fr); background: #fff; }
        .login-panel { display: flex; align-items: center; justify-content: center; padding: clamp(32px, 5vw, 88px); background: #fff; border-right: 1px solid #e4eaf1; }
        .login-content { width: 100%; max-width: 420px; }
        .login-art { position: relative; min-height: 100svh; overflow: hidden; display: grid; place-items: center; isolation: isolate; padding: clamp(32px, 4vw, 72px); background: linear-gradient(150deg, #e6edf5 0%, #dce7f2 55%, #eaf1f7 100%); }
        .login-art::before { content: ""; position: absolute; width: min(54%, 540px); aspect-ratio: 1; background: url("/gojags.png") center / contain no-repeat; opacity: .075; transform: translate(7%, -9%); pointer-events: none; }
        .login-art img { position: relative; z-index: 1; display: block; width: min(100%, 1050px); height: auto; max-height: min(76svh, 810px); object-fit: contain; object-position: center; filter: drop-shadow(0 25px 35px rgba(27, 48, 73, .14)); }
        @media (max-width: 900px) { .login-page { grid-template-columns: minmax(360px, 48%) minmax(0, 1fr); } .login-art { padding: 24px; } .login-art::before { width: min(72%, 400px); } }
        @media (max-width: 760px) { .login-page { grid-template-columns: 1fr; } .login-panel { min-height: 100svh; padding: 32px 24px; border-right: 0; } .login-art { display: none; } }
      `}</style>

      <section className="login-panel">
        <Paper className="login-content" p={0} bg="transparent">
          <Stack gap="xl">
            <Stack gap={8}>
              <Group gap="sm" mb="sm" style={{ display: "none" }} aria-hidden="true">
                <Image src="/bps-logo.svg" alt="BPS" w={48} h={48} fit="contain" />
                <Image src="/corpu.png" alt="BPS Corporate University" w={48} h={48} fit="contain" />
              </Group>
              <Text size="md" fw={800} c="blue.7" tt="uppercase" style={{ letterSpacing: 2 }}>
                GOJAGS Risk
              </Text>
              <Title order={1} size={36} fw={700} c="#16283f" style={{ letterSpacing: -1.1 }}>
                Selamat datang
              </Title>
              <Text c="dimmed" size="sm">Masuk dengan akun GOJAGS Anda.</Text>
            </Stack>

            {(error || reason) && (
              <Alert icon={<IconAlertCircle size={18} />} color="red" variant="light" radius="md">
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
                  styles={{ root: { height: 54, fontWeight: 650, boxShadow: "0 8px 20px rgba(25, 118, 210, .18)" } }}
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
                  styles={{ root: { height: 50, fontWeight: 600, borderColor: "#d9e1eb" } }}
                >
                  Masuk dengan akun Google
                </Button>
              </Stack>
            ) : (
                <Paper component="form" onSubmit={handleDemoLogin} withBorder p="md" radius="md" mt="sm" bg="gray.0">
                  <Stack gap="sm">
                    <div>
                      <Text fw={700} size="sm">Akses evaluator demo</Text>
                      <Text size="xs" c="dimmed">Gunakan akun ini untuk mencoba data simulasi.</Text>
                    </div>
                    {demoError && <Alert icon={<IconAlertCircle size={16} />} color="red" variant="light" p="xs">{demoError}</Alert>}
                    <TextInput label="Username" placeholder="admin" leftSection={<IconUser size={16} />} value={demoUsername} onChange={(event) => setDemoUsername(event.currentTarget.value)} autoComplete="username" required />
                    <PasswordInput label="Password" placeholder="admin123" leftSection={<IconLock size={16} />} value={demoPassword} onChange={(event) => setDemoPassword(event.currentTarget.value)} autoComplete="current-password" required />
                    <Button type="submit" loading={isLoggingIn} fullWidth variant="light">Masuk ke demo</Button>
                    <Text size="xs" c="dimmed">Username: <b>admin</b> · Password: <b>admin123</b></Text>
                  </Stack>
                </Paper>
            )}

            <Text size="xs" c="dimmed" ta="left">
              Akses aplikasi mengikuti hak akses akun Anda.
            </Text>
          </Stack>
        </Paper>
      </section>

      <section className="login-art" aria-label="GOJAGS Risk visual">
        <Image src="/assets/app_final_v2.png" alt="Tampilan GOJAGS Risk di desktop dan mobile" />
      </section>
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
