"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function FeedbackPage() {
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>Feedback</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Share your ideas for new features, sports views, and casino game improvements.
          </p>
          <Input
            placeholder="Write your feedback here"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          <Button
            onClick={() => {
              if (!message.trim()) return;
              setSent(true);
            }}
          >
            Submit Feedback
          </Button>
          {sent && (
            <p className="text-sm text-primary">Thanks, your feedback has been noted.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
