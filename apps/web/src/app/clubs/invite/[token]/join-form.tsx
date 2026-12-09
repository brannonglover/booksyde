"use client";

import { useActionState } from "react";
import { FormError, SubmitButton } from "@/app/(auth)/fields";
import { type InviteJoinState, joinWithInvite } from "../../actions";

export function JoinForm({ token }: { token: string }) {
  const [state, action] = useActionState<InviteJoinState, FormData>(joinWithInvite, {});
  return (
    <form action={action} className="flex w-full max-w-sm flex-col gap-3">
      <FormError message={state.error} />
      <input type="hidden" name="token" value={token} />
      <SubmitButton pendingLabel="Joining…">Join the club</SubmitButton>
    </form>
  );
}
