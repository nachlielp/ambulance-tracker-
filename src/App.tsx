import * as React from "react";
import { Authenticated, AuthLoading, Unauthenticated, useMutation, useQuery } from "convex/react";
import { Navigate, Route, Routes } from "react-router-dom";
import { api } from "../convex/_generated/api";
import { DataProvider, useData } from "@/lib/data";
import { Shell } from "@/components/Shell";
import { Splash } from "@/components/bits";
import { NotMemberScreen, SignInScreen } from "@/pages/Gate";
import { HomePage } from "@/pages/Home";
import { RecordsPage } from "@/pages/Records";
import { TargetPage } from "@/pages/Target";
import { ExportPage } from "@/pages/Export";
import { HistoryPage } from "@/pages/History";
import { AdminPage } from "@/pages/Admin";

export default function App() {
  return (
    <>
      <AuthLoading>
        <Splash />
      </AuthLoading>
      <Unauthenticated>
        <SignInScreen />
      </Unauthenticated>
      <Authenticated>
        <MemberGate />
      </Authenticated>
    </>
  );
}

function MemberGate() {
  const session = useQuery(api.app.session);
  const snapshot = useQuery(api.app.snapshot);
  const linkAccount = useMutation(api.app.linkAccount);
  const linked = session?.status === "member" && session.linked;

  // First sign-in of a member an admin added by email: bind the Clerk account.
  React.useEffect(() => {
    if (session?.status === "member" && !linked) void linkAccount();
  }, [session?.status, linked, linkAccount]);

  if (session === undefined) return <Splash />;
  if (session.status === "not_member") return <NotMemberScreen email={session.email} canClaim={session.can_claim_admin} />;
  if (session.status === "signed_out" || !snapshot) return <Splash />;

  return (
    <DataProvider snapshot={snapshot}>
      <Shell>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/records" element={<RecordsPage />} />
          <Route path="/r/:id" element={<TargetPage />} />
          <Route path="/export" element={<ExportPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/admin" element={<AdminOnly />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </DataProvider>
  );
}

function AdminOnly() {
  const { me } = useData();
  return me.is_admin ? <AdminPage /> : <Navigate to="/" replace />;
}
