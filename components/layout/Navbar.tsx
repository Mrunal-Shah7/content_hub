"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  Dropdown,
  Input,
  Label,
  Modal,
  Text,
  TextField,
} from "@heroui/react";
import { useOverlayState } from "@heroui/react";
import type { SessionUser } from "@/lib/auth";
import { ClientSwitcher } from "./ClientSwitcher";

type NavbarProps = {
  user: SessionUser;
};

export function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const pwdModal = useOverlayState();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdLoading, setPwdLoading] = useState(false);
  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "U";

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.push("/login");
    router.refresh();
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPwdError(null);
    setPwdLoading(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        setPwdError(data.message ?? "Could not update password");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      pwdModal.close();
    } finally {
      setPwdLoading(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--seo-border)] bg-[var(--seo-panel)]">
        <div className="flex h-14 w-full items-center gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="seo-display text-lg font-semibold tracking-tight text-[var(--seo-ink)]">
              SEO Content Platform
            </span>
            <div className="hidden pl-1 sm:block">
              <ClientSwitcher />
            </div>
          </div>
          <div className="flex items-center justify-end gap-3">
            <div className="sm:hidden">
              <ClientSwitcher />
            </div>
            <Dropdown.Root>
            <Dropdown.Trigger
                className="flex items-center gap-2 rounded-full border border-[var(--seo-border)] bg-white px-2 py-1.5 text-left outline-none transition hover:bg-slate-50"
                aria-label="Open profile menu"
              >
                <span className="flex size-8 items-center justify-center rounded-full bg-[var(--seo-accent)]/10 text-xs font-semibold text-[var(--seo-accent)]">
                  {initials}
                </span>
                <span className="hidden max-w-[9rem] truncate text-sm font-medium text-[var(--seo-ink)] md:block">
                  {user.name}
                </span>
              </Dropdown.Trigger>
              <Dropdown.Popover className="min-w-[12rem]">
                <Dropdown.Menu>
                  <Dropdown.Item className="pointer-events-none cursor-default">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-[var(--seo-ink)]">{user.name}</span>
                      <span className="text-xs text-[var(--seo-mute)]">{user.role}</span>
                    </div>
                  </Dropdown.Item>
                  <Dropdown.Item
                    className="text-sm"
                    onPress={() => {
                      setPwdError(null);
                      pwdModal.open();
                    }}
                  >
                    Change Password
                  </Dropdown.Item>
                  <Dropdown.Item className="text-sm text-red-600" onPress={() => void handleLogout()}>
                    Logout
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown.Root>
          </div>
        </div>
      </header>

      <Modal.Root state={pwdModal}>
        <Modal.Backdrop isDismissable>
          <Modal.Container placement="center" size="md">
            <Modal.Dialog aria-label="Change password">
              <Modal.Header>
                <Modal.Heading className="seo-display text-lg">Change password</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <form id="change-password-form" className="flex flex-col gap-4" onSubmit={handlePasswordSubmit}>
                  <TextField.Root name="currentPassword" type="password" isRequired className="flex flex-col gap-1.5">
                    <Label>Current password</Label>
                    <Input
                      value={currentPassword}
                      onChange={(ev) => setCurrentPassword(ev.target.value)}
                      autoComplete="current-password"
                      placeholder="••••••••"
                    />
                  </TextField.Root>
                  <TextField.Root name="newPassword" type="password" isRequired className="flex flex-col gap-1.5">
                    <Label>New password</Label>
                    <Input
                      value={newPassword}
                      onChange={(ev) => setNewPassword(ev.target.value)}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                    />
                  </TextField.Root>
                  {pwdError ? (
                    <Text className="text-sm text-red-600" role="alert">
                      {pwdError}
                    </Text>
                  ) : null}
                </form>
              </Modal.Body>
              <Modal.Footer className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onPress={() => pwdModal.close()}
                  isDisabled={pwdLoading}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form="change-password-form"
                  isPending={pwdLoading}
                  className="bg-[var(--seo-accent)] text-[var(--seo-void)]"
                >
                  Update
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </>
  );
}
