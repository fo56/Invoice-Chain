"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, UserCircle, ArrowLeft, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import KycForm from "@/components/auth/KycForm";
import WalletLogin from "@/components/auth/WalletLogin";
import { getMyProfile, updateMyProfile } from "@/lib/api";

export default function ProfilePage() {
  const {
    user: currentUser,
    profile,
    isAuthenticated,
    isLoading: authLoading,
    refreshProfile,
  } = useAuth();

  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    company: "",
  });

  const fetchProfile = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    try {
      const res = await getMyProfile();
      setForm({
        fullName: res.user.full_name ?? "",
        phone: res.user.phone ?? "",
        company: res.user.company_name ?? "",
      });
    } catch (err) {
      toast.error("Could not load profile data.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const isFormValid = form.fullName.trim().length > 2;

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) {
      toast.error("Full name must be at least 3 characters.");
      return;
    }

    setSaving(true);
    try {
      await updateMyProfile({
        full_name: form.fullName.trim(),
        phone: form.phone.trim(),
        company_name: form.company.trim(),
      });

      await refreshProfile();
      toast.success("Profile updated successfully");
    } catch (err: any) {
      const msg = err.response?.data?.detail || "Update failed";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    const role = currentUser?.role?.toLowerCase();

    if (role?.includes("admin")) {
      router.push("/admin/dashboard");
      return;
    }

    if (role?.includes("investor")) router.push("/investor/marketplace");
    else router.push("/sme/dashboard");
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-[80vh] w-full items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-sm text-muted animate-pulse">
            Loading profile...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell bg-canvas min-h-screen">
      <div className="page-container animate-in fade-in duration-500 py-10">
        <div className="mb-10 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-normal tracking-tight text-ink">
              Account Settings
            </h1>
            <p className="text-muted text-lg mt-2">
              Manage your identity and blockchain connections.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleBack}
            className="hidden sm:flex rounded-full border-hairline bg-surface-soft text-ink hover:bg-surface-strong h-10 px-6"
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <KycForm />
            <div className="surface-card p-6">
              <h3 className="text-lg font-medium text-ink mb-4">Blockchain Links</h3>
              <WalletLogin />
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="surface-card overflow-hidden flex flex-col">
              <div className="bg-surface-soft px-8 py-4 border-b border-hairline flex items-center gap-3">
                <UserCircle className="h-5 w-5 text-primary" />
                <h2 className="font-medium text-ink">Personal Details</h2>
              </div>

              <form onSubmit={onSave} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label
                      htmlFor="fullName"
                      className="text-xs uppercase font-semibold text-muted tracking-wide"
                    >
                      Full Name
                    </Label>
                    <Input
                      id="fullName"
                      value={form.fullName}
                      className="h-12 rounded-md px-4 py-[14px] border-hairline focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-primary font-medium text-ink bg-canvas"
                      onChange={(e) =>
                        setForm({ ...form, fullName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label
                      htmlFor="phone"
                      className="text-xs uppercase font-semibold text-muted tracking-wide"
                    >
                      Phone Number
                    </Label>
                    <Input
                      id="phone"
                      value={form.phone}
                      className="h-12 rounded-md px-4 py-[14px] border-hairline focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-primary font-medium text-ink bg-canvas"
                      onChange={(e) =>
                        setForm({ ...form, phone: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="company"
                    className="text-xs uppercase font-semibold text-muted tracking-wide"
                  >
                    Company Name
                  </Label>
                  <Input
                    id="company"
                    value={form.company}
                    className="h-12 rounded-md px-4 py-[14px] border-hairline focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-primary font-medium text-ink bg-canvas"
                    onChange={(e) =>
                      setForm({ ...form, company: e.target.value })
                    }
                  />
                </div>

                <div className="pt-4 border-t border-hairline flex justify-end">
                  <Button type="submit" disabled={saving || !isFormValid} className="rounded-full bg-primary hover:bg-primary-active text-on-primary h-11 px-6 font-semibold">
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-2 h-4 w-4" />
                    )}
                    {saving ? "Saving..." : "Update Profile"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
