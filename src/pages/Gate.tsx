import * as React from "react";
import { SignInButton, SignOutButton } from "@clerk/clerk-react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { errorMessage } from "@/lib/app";
import { IconAmbulance, IconBag, IconPulse, IconShare } from "@/components/Icons";

function GateFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-[18px] py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src="/favicon.svg" alt="" className="mb-4 h-16 w-16 rounded-2xl shadow-[0_3px_0_#9d174d]" />
          <p className="kicker mb-1 text-brand">צוות בית אל</p>
          <h1 className="text-3xl">ניהול חוסרים</h1>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SignInScreen() {
  return (
    <GateFrame>
      <div className="card p-5">
        <ul className="mb-5 space-y-3 text-sm">
          {[
            { icon: IconAmbulance, text: "חוסרים באמבולנסים ובציוד ALS — במקום אחד" },
            { icon: IconBag, text: "תיק אישי לכל כונן, עם עריכה לבעל התיק" },
            { icon: IconShare, text: "הודעת חוסרים מוכנה לקבוצה בלחיצה" },
            { icon: IconPulse, text: "היסטוריה מלאה: מי הוסיף, עדכן והשלים" },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-tint text-lg text-brand">
                <Icon />
              </span>
              {text}
            </li>
          ))}
        </ul>
        <SignInButton mode="modal">
          <Button variant="primary" className="w-full">
            כניסה למערכת
          </Button>
        </SignInButton>
        <p className="mt-3 text-center text-xs text-muted">
          הכניסה לחברי הצוות בלבד. מנהל הצוות מוסיף אתכם לפי כתובת המייל.
        </p>
      </div>
    </GateFrame>
  );
}

export function NotMemberScreen({ email, canClaim }: { email: string; canClaim: boolean }) {
  const claimAdmin = useMutation(api.app.claimAdmin);
  const { toast } = useToast();
  const [name, setName] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  return (
    <GateFrame>
      <div className="card p-5">
        <h2 className="text-lg">החשבון עדיין לא בצוות</h2>
        <p className="mt-1 text-sm text-muted">
          התחברת עם <span className="num font-bold text-ink">{email || "חשבון ללא מייל"}</span>. בקשו ממנהל
          הצוות להוסיף את המייל הזה ב<b>ניהול ← משתמשים</b>, ואז רעננו את הדף.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()}>רענון</Button>
          <SignOutButton>
            <Button variant="ghost">התנתקות</Button>
          </SignOutButton>
        </div>
      </div>

      {canClaim && (
        <form
          className="card mt-4 p-5"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await claimAdmin({ name });
              toast("ברוכים הבאים — את/ה מנהל/ת הצוות", "success");
            } catch (err) {
              toast(errorMessage(err), "danger");
              setBusy(false);
            }
          }}
        >
          <p className="kicker mb-1 text-brand">הפעלה ראשונה</p>
          <h2 className="text-lg">אין עדיין מנהל פעיל</h2>
          <p className="mt-1 text-sm text-muted">
            המנהל הראשון שמתחבר מקבל הרשאות ניהול ויכול להוסיף את שאר הצוות.
          </p>
          <Label htmlFor="claim-name" className="mt-4 mb-1.5 block">
            השם שלך
          </Label>
          <Input
            id="claim-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="שם מלא"
            autoComplete="name"
            required
          />
          <Button type="submit" variant="primary" className="mt-4 w-full" disabled={busy || !name.trim()}>
            הצטרפות כמנהל ראשון
          </Button>
        </form>
      )}
    </GateFrame>
  );
}
