import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AboutTeamPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>About Team JeetAdda</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-muted-foreground">
          <p>
            JeetAdda is built for sports and casino fans who want a clean, fast,
            and transparent betting experience.
          </p>
          <p>
            Our mission is to bring live fixtures, competitive odds, and game action
            into one modern platform for Indian users.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
