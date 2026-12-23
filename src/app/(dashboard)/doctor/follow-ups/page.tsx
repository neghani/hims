import { auth } from "@/auth";
import { listUpcomingFollowUps } from "@/modules/clinical/appointments/service";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function FollowUpsPage() {
  const session = await auth();
  const followUps = await listUpcomingFollowUps(session!.employeeId!);

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Next visit (follow-ups)</h2>
      <FollowUpList followUps={followUps} />
    </section>
  );
}

function FollowUpList({
  followUps,
}: {
  followUps: Awaited<ReturnType<typeof listUpcomingFollowUps>>;
}) {
  if (followUps.length === 0) {
    return <p className="text-sm text-slate-600">No upcoming follow-ups scheduled.</p>;
  }

  return (
    <div className="space-y-3">
      {followUps.map((f) => (
        <Card key={f.id}>
          <CardHeader>
            <CardTitle className="text-base">
              {f.appointment.patient.firstName} {f.appointment.patient.lastName}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-700">
            <p>{new Date(f.followUpAt).toLocaleString()}</p>
            <p>{f.reason ?? "Follow-up visit"}</p>
            <p className="text-slate-500">Reminder {f.reminderLeadDays} day(s) before</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}