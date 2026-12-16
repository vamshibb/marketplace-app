import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { Button } from "../../../shared/ui/Button";
import { useCurrentUserQuery } from "../hooks/useCurrentUserQuery";
import { useUpdateProfileMutation } from "../hooks/useUpdateProfileMutation";

interface AccountFormValues {
  displayName: string;
}

export const AccountPage = () => {
  const currentUser = useCurrentUserQuery();
  const updateProfile = useUpdateProfileMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AccountFormValues>({
    defaultValues: {
      displayName: "",
    },
  });

  useEffect(() => {
    if (currentUser.data) {
      reset({
        displayName: currentUser.data.displayName ?? "",
      });
    }
  }, [currentUser.data, reset]);

  const onSubmit = (values: AccountFormValues) => {
    if (currentUser.data?.status === "SUSPENDED") return;
    updateProfile.mutate({
      displayName: values.displayName.trim(),
    });
  };

  if (currentUser.isPending) {
    return <p>Loading account...</p>;
  }

  if (currentUser.isError || !currentUser.data) {
    return <p>Unable to load account.</p>;
  }
  const suspended = currentUser.data.status === "SUSPENDED";

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Account
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your basic profile information.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label
            htmlFor="displayName"
            className="block text-sm font-medium text-slate-700"
          >
            Display name
          </label>

          <input
            id="displayName"
            type="text"
            maxLength={100}
            disabled={suspended}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            {...register("displayName", {
              required: "Display name is required.",
              maxLength: {
                value: 100,
                message: "Display name must be 100 characters or fewer.",
              },
              validate: (value) =>
                value.trim().length > 0 ||
                "Display name is required.",
            })}
          />

          {errors.displayName && (
            <p className="mt-1 text-sm text-red-600">
              {errors.displayName.message}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-slate-700"
          >
            Email
          </label>

          <input
            id="email"
            type="email"
            value={currentUser.data.email}
            readOnly
            className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-slate-600"
          />
        </div>

        {suspended && (
          <p className="text-sm text-amber-800">Profile changes are unavailable while your account is suspended.</p>
        )}

        <Button
          type="submit"
          disabled={updateProfile.isPending || suspended}
        >
          {updateProfile.isPending ? "Saving..." : "Save changes"}
        </Button>
      </form>
    </div>
  );
};
