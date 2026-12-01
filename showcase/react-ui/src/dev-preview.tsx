import { createRoot } from "react-dom/client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TintPicker } from "./tint-picker";
import "../../onboarding/onboarding.css";
import "../../panel/panel.css";
import "./styles.css";

const options = [
  ["teal", "Teal"], ["red", "Red"], ["blue", "Blue"], ["amber", "Amber"],
  ["violet", "Violet"], ["green", "Green"], ["white", "White"],
] as const;

function Preview() {
  const [tint, setTint] = useState("teal");
  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle>Appearance</CardTitle>
        <CardDescription>The real Jarvis palette selector, running inside React.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <TintPicker options={options} value={tint} onChange={setTint} />
        <p className="text-xs text-ink/70" aria-live="polite">Selected color: {tint}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setTint("teal")}>Reset color</Button>
          <Button variant="ghost" size="sm" onClick={() => setTint("violet")}>Try violet</Button>
        </div>
      </CardContent>
    </Card>
  );
}

createRoot(document.getElementById("preview-root")!).render(<Preview />);
