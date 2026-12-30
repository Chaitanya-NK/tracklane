"use client";

import { suggestProjectKey, type ProjectType } from "@tracklane/core";
import {
  BriefcaseIcon,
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
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { RadioCard, RadioGroup } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Stepper } from "@/components/ui/stepper";
import { Textarea } from "@/components/ui/textarea";
import { inviteMembersAction } from "@/features/members/server/actions";
import { createProjectAction } from "@/features/projects/server/actions";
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
      <Stepper steps={[...STEPS]} current={step} />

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
            <ChipGroup
              aria-label="Team size"
              value={teamSize ? [teamSize] : []}
              onValueChange={(v) => setTeamSize(v[0] ?? "")}
              className="flex flex-wrap gap-2"
            >
              {TEAM_SIZES.map((s) => (
                <Chip key={s} value={s}>
                  {s}
                </Chip>
              ))}
            </ChipGroup>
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
                const checked = useCases.includes(u.id);
                return (
                  <FieldLabel key={u.id} htmlFor={`use-case-${u.id}`}>
                    <Field orientation="horizontal">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-foreground">
                        <Icon className="size-[18px]" aria-hidden="true" />
                      </span>
                      <FieldContent>
                        <FieldTitle>{u.label}</FieldTitle>
                        <FieldDescription>{description}</FieldDescription>
                      </FieldContent>
                      <Checkbox
                        id={`use-case-${u.id}`}
                        checked={checked}
                        onCheckedChange={(on) =>
                          setUseCases((list) =>
                            on ? [...list, u.id] : list.filter((id) => id !== u.id),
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
            <Alert tone="danger">{errorText(profile.result.serverError)}</Alert>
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
            <Alert tone="danger">{errorText(invite.result.serverError)}</Alert>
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
                  const { title, description, icon: Icon } = TEMPLATES[t];
                  return (
                    <RadioCard
                      key={t}
                      value={t}
                      title={title}
                      description={description}
                      aside={<Icon className="size-5 text-muted-foreground" aria-hidden="true" />}
                    />
                  );
                })}
              </RadioGroup>
            </FieldSet>
          </FieldGroup>
          {project.result.serverError ? (
            <Alert tone="danger">{errorText(project.result.serverError)}</Alert>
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
