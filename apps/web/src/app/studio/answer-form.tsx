"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/app/(auth)/fields";
import { answerClaim, type StudioFormState } from "./actions";
import { TextArea } from "./text-area";

export function AnswerForm({ claimId }: { claimId: string }) {
  const [state, action] = useActionState<StudioFormState, FormData>(answerClaim, {});
  return (
    <form action={action} className="mt-4 flex flex-col gap-3">
      <FormError message={state.error} />
      <input type="hidden" name="claimId" value={claimId} />
      <TextArea label="Your answer" name="reply" rows={3} maxLength={2000} required />
      <SubmitButton pendingLabel="Sending…">Send</SubmitButton>
    </form>
  );
}
