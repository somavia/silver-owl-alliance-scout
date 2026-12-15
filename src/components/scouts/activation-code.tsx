import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

/** Shows text to copy (one code, or a whole list) with a button that confirms the copy. */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(
          () => setCopied(true),
          () => setCopied(false),
        )
      }
      className="min-h-12 shrink-0 rounded-xl px-3.5 text-sm font-bold"
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

export function ActivationCode({ code, student }: { code: string; student: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <p
        aria-label={`Activation code for ${student}`}
        className="font-mono text-lg font-semibold tracking-[0.08em] select-all"
      >
        {code}
      </p>
      <CopyButton text={code} label="Copy" />
    </div>
  );
}
