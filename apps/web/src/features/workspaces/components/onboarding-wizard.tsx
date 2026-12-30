"use client";

import { suggestProjectKey, type ProjectType } from "@tracklane/core";
import {
  BriefcaseIcon,
  CheckIcon,
  Code2Icon,
  HeadsetIcon,
  KanbanSquareIcon,
  type LucideIcon,
  MapIcon,
  MegaphoneIcon,
  RepeatIcon,
  SparklesIcon,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useAction } from "next-safe-action/hooks";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { inviteMembersAction } from "@/features/members/server/actions";
import { createProjectAction } from "@/features/projects/server/actions";
import { cn } from "@/lib/utils";
import { TEAM_SIZES, USE_CASES } from "../model";
import { setWorkspaceProfileAction } from "../server/actions";

const STEPS = ["Your team", "Invite teammates", "First project"] as const;

const TEMPLATES: Record<ProjectType, { title: string; description: string; icon: LucideIcon }> = {
  scrum: {
    title: "Scrum",
    description: "Plan work in sprints, groom a backlog and track velocity.",
    icon: RepeatIcon,
  },
  kanban: {
    title: "Kanban",
    description: "Work flows across a board continuously, with WIP limits.",
    icon: KanbanSquareIcon,
  },
};

const USE_CASE_DETAILS: Record<string, { icon: LucideIcon; description: string }> = {
  software: { icon: Code2Icon, description: "Sprints, bugs and releases" },
  it: { icon: HeadsetIcon, description: "Requests, SLAs and approvals" },
  product: { icon: MapIcon, description: "Roadmaps, goals and timelines" },
  marketing: { icon: MegaphoneIcon, description: "Campaigns and launches" },
  ops: { icon: BriefcaseIcon, description: "Recurring work and checklists" },
  other: { icon: SparklesIcon, description: "We'll keep it flexible" },
};

function errorText(err: unknown): string | null {
  if (!err) return null;
  if (typeof err === "object" && err && "message" in err) return String(err.message);
  return String(err);
}

export function OnboardingWizard({
  slug,
  workspaceName,
  initialTeamSize,
  initialUseCases,
}: {
  slug: string;
  workspaceName: string;
  initialTeamSize: string | null;
  initialUseCases: string[];
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [teamSize, setTeamSize] = useState(initialTeamSize ?? "");
  const [useCases, setUseCases] = useState<string[]>(initialUseCases);
  const [emails, setEmails] = useState("");
  const [invited, setInvited] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [keyEdited, setKeyEdited] = useState(false);
  const [type, setType] = useState<ProjectType>(
    useCases.includes("it") || useCases.includes("ops") ? "kanban" : "scrum",
  );

  const profile = useAction(setWorkspaceProfileAction, { onSuccess: () => setStep(1) });
  const invite = useAction(inviteMembersAction, {
    onSuccess: ({ data }) => {
      setInvited(data?.invited.length ?? 0);
      setStep(2);
    },
  });
  const project = useAction(createProjectAction);

  const parsedEmails = emails
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);
  const inviteErrors = invite.result.validationErrors as
    { emails?: { _errors?: string[] } } | undefined;
  const projectErrors = project.result.validationErrors as
    Record<string, { _errors?: string[] }> | undefined;

  return (
    <div className="space-y-8">
      <ol className="flex items-start" aria-label="Setup progress">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-2 last:flex-none">
            <div className="flex items-center">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors",
                  i < step && "border-primary bg-primary text-primary-foreground",
                  i === step && "border-primary text-primary ring-4 ring-primary/15",
                  i > step && "text-muted-foreground",
                )}
                aria-hidden="true"
              >
                {i < step ? <CheckIcon className="size-4" /> : i + 1}
              </span>
              {i < STEPS.length - 1 ? (
                <span
                  className={cn(
                    "mx-3 h-0.5 flex-1 rounded-full",
                    i < step ? "bg-primary" : "bg-border",
                  )}
                  aria-hidden="true"
                />
              ) : null}
            </div>
            <span
              className={cn(
                "text-xs whitespace-nowrap",
                i === step ? "font-medium" : "text-muted-foreground",
              )}
              aria-current={i === step ? "step" : undefined}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <form
          className="flex flex-col gap-8"
          onSubmit={(e) => {
            e.preventDefault();
            profile.execute({ slug, teamSize, useCases });
          }}
        >
          <FieldSet>
            <FieldLegend>How big is your team?</FieldLegend>
            <ToggleGroup
              type="single"
              variant="outline"
              value={teamSize}
              onValueChange={setTeamSize}
              className="flex-wrap"
            >
              {TEAM_SIZES.map((s) => (
                <ToggleGroupItem key={s} value={s} aria-label={`Team size ${s}`}>
                  {s}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </FieldSet>
          <FieldSet>
            <FieldLegend>What will you use {workspaceName} for?</FieldLegend>
            <FieldDescription>
              Pick all that apply. We&apos;ll suggest the right project template.
            </FieldDescription>
            <div className="grid gap-3 sm:grid-cols-2">
              {USE_CASES.map((u) => {
                const { icon: Icon, description } = USE_CASE_DETAILS[u.id] ?? {
                  icon: SparklesIcon,
                  description: "",
                };
                return (
                  <FieldLabel key={u.id} htmlFor={`use-case-${u.id}`}>
                    <Field orientation="horizontal">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Icon className="size-[18px]" aria-hidden="true" />
                      </span>
                      <FieldContent>
                        <FieldTitle>{u.label}</FieldTitle>
                        <FieldDescription>{description}</FieldDescription>
                      </FieldContent>
                      <Checkbox
                        id={`use-case-${u.id}`}
                        checked={useCases.includes(u.id)}
                        onCheckedChange={(on) =>
                          setUseCases((list) =>
                            on === true ? [...list, u.id] : list.filter((id) => id !== u.id),
                          )
                        }
                      />
                    </Field>
                  </FieldLabel>
                );
              })}
            </div>
          </FieldSet>
          {profile.result.serverError ? (
            <Alert variant="destructive">
              <AlertDescription>{errorText(profile.result.serverError)}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setStep(1)}>
              Skip
            </Button>
            <Button type="submit" disabled={profile.isPending}>
              {profile.isPending ? <Spinner /> : null}
              Continue
            </Button>
          </div>
        </form>
      ) : null}

      {step === 1 ? (
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (!parsedEmails.length) return setStep(2);
            invite.execute({ slug, emails: parsedEmails, role: "member" });
          }}
        >
          <Field data-invalid={!!inviteErrors?.emails}>
            <FieldLabel htmlFor="onboarding-emails">Invite teammates</FieldLabel>
            <Textarea
              id="onboarding-emails"
              rows={4}
              placeholder={"alex@company.com, sam@company.com"}
              value={emails}
              onChange={(e) => setEmails(e.target.value)}
              aria-invalid={!!inviteErrors?.emails}
            />
            {inviteErrors?.emails ? (
              <FieldError>
                {inviteErrors.emails._errors?.[0] ?? "Check the email addresses"}
              </FieldError>
            ) : (
              <FieldDescription>
                Separate addresses with commas or new lines. They join as members.
              </FieldDescription>
            )}
          </Field>
          {invite.result.serverError ? (
            <Alert variant="destructive">
              <AlertDescription>{errorText(invite.result.serverError)}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex justify-between gap-2">
            <Button type="button" variant="ghost" onClick={() => setStep(0)}>
              Back
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                Skip
              </Button>
              <Button type="submit" disabled={invite.isPending}>
                {invite.isPending ? <Spinner /> : null}
                {parsedEmails.length
                  ? `Send ${parsedEmails.length} invite${parsedEmails.length === 1 ? "" : "s"}`
                  : "Continue"}
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {step === 2 ? (
        <form
          className="space-y-6"
          onSubmit={(e) => {
            e.preventDefault();
            project.execute({ slug, name, key, type });
          }}
        >
          {invited ? (
            <p role="status" className="text-sm text-muted-foreground">
              {invited} invitation{invited === 1 ? "" : "s"} sent.
            </p>
          ) : null}
          <FieldGroup>
            <Field data-invalid={!!projectErrors?.name}>
              <FieldLabel htmlFor="onboarding-project">Project name</FieldLabel>
              <Input
                id="onboarding-project"
                placeholder="Website relaunch"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!keyEdited) setKey(suggestProjectKey(e.target.value));
                }}
              />
              {projectErrors?.name?._errors?.[0] ? (
                <FieldError>{projectErrors.name._errors[0]}</FieldError>
              ) : null}
            </Field>
            <Field data-invalid={!!projectErrors?.key}>
              <FieldLabel htmlFor="onboarding-key">Key</FieldLabel>
              <Input
                id="onboarding-key"
                className="w-32 uppercase"
                value={key}
                maxLength={10}
                onChange={(e) => {
                  setKeyEdited(true);
                  setKey(e.target.value.toUpperCase());
                }}
              />
              {projectErrors?.key?._errors?.[0] ? (
                <FieldError>{projectErrors.key._errors[0]}</FieldError>
              ) : (
                <FieldDescription>
                  Issues will be numbered {key || "KEY"}-1, {key || "KEY"}-2…
                </FieldDescription>
              )}
            </Field>
            <FieldSet>
              <FieldLegend variant="label">Template</FieldLegend>
              <RadioGroup
                value={type}
                onValueChange={(v) => setType(v as ProjectType)}
                className="grid gap-3 sm:grid-cols-2"
              >
                {(Object.keys(TEMPLATES) as ProjectType[]).map((t) => {
                  const Icon = TEMPLATES[t].icon;
                  return (
                    <FieldLabel key={t} htmlFor={`onboarding-type-${t}`}>
                      <Field orientation="horizontal">
                        <Icon className="size-5 shrink-0 text-primary" aria-hidden="true" />
                        <FieldContent>
                          <FieldTitle>{TEMPLATES[t].title}</FieldTitle>
                          <FieldDescription>{TEMPLATES[t].description}</FieldDescription>
                        </FieldContent>
                        <RadioGroupItem value={t} id={`onboarding-type-${t}`} />
                      </Field>
                    </FieldLabel>
                  );
                })}
              </RadioGroup>
            </FieldSet>
          </FieldGroup>
          {project.result.serverError ? (
            <Alert variant="destructive">
              <AlertDescription>{errorText(project.result.serverError)}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex justify-between gap-2">
            <Button type="button" variant="ghost" onClick={() => setStep(1)}>
              Back
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => router.push(`/${slug}` as Route)}
              >
                Skip for now
              </Button>
              <Button type="submit" disabled={project.isPending || !name || !key}>
                {project.isPending ? <Spinner /> : null}
                Create project
              </Button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}
