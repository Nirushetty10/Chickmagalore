"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { guideFormSchema, guidePayload, type GuideFormValues } from "@/schemas/admin";
import { api, toApiError } from "@/services/api";
import { useAdminItem, useLookup, useSave } from "./adminApi";

interface GuideRecord {
  slug: string;
  title: string;
  summary: string;
  body: string;
  heroImageUrl: string | null;
  heroImageAlt: string | null;
  authorId: string;
  seoTitle: string | null;
  seoDescription: string | null;
  status: GuideFormValues["status"];
}

const EMPTY: GuideFormValues = { slug: "", title: "", summary: "", body: "", heroImageUrl: "", heroImageAlt: "", authorId: "", seoTitle: "", seoDescription: "", status: "DRAFT" };

const toValues = (g: GuideRecord): GuideFormValues => ({
  ...g,
  heroImageUrl: g.heroImageUrl ?? "",
  heroImageAlt: g.heroImageAlt ?? "",
  seoTitle: g.seoTitle ?? "",
  seoDescription: g.seoDescription ?? "",
});

export function GuideForm({ id }: { id?: string }) {
  const existing = useAdminItem<GuideRecord>("guides", id ?? "");
  if (id && existing.isPending) return <Skeleton variant="rounded" height={320} />;
  if (id && existing.error) return <Alert severity="error">{toApiError(existing.error).message}</Alert>;
  return <GuideFormBody id={id} initial={existing.data ? toValues(existing.data) : EMPTY} />;
}

function AddAuthor() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const add = async () => {
    setError(null);
    try {
      await api.post("/admin/authors", { name });
      setName("");
      await qc.invalidateQueries({ queryKey: ["admin", "authors"] });
    } catch (e) {
      setError(toApiError(e).message);
    }
  };
  return (
    <Stack direction="row" spacing={1} alignItems="flex-start">
      <TextField size="small" label="New author name" value={name} onChange={(e) => setName(e.target.value)} error={!!error} helperText={error} />
      <Button onClick={add} disabled={name.trim() === ""}>Add author</Button>
    </Stack>
  );
}

function GuideFormBody({ id, initial }: { id?: string; initial: GuideFormValues }) {
  const router = useRouter();
  const authors = useLookup<{ id: string; name: string }>("authors");
  const save = useSave("guides", id);
  const { register, control, handleSubmit, formState: { errors } } = useForm<GuideFormValues>({ resolver: zodResolver(guideFormSchema), defaultValues: initial });
  const field = (name: keyof GuideFormValues) => ({ ...register(name), error: !!errors[name], helperText: errors[name]?.message });

  return (
    <Stack component="form" spacing={2} noValidate maxWidth={800} onSubmit={handleSubmit((v) => save.mutate(guidePayload(v), { onSuccess: () => router.push("/admin/guides") }))}>
      <Typography variant="h5" component="h1">{id ? "Edit guide" : "New guide"}</Typography>
      {save.isError && <Alert severity="error">{toApiError(save.error).message}</Alert>}
      <TextField label="Title" {...field("title")} />
      <TextField label="Slug" {...field("slug")} helperText={errors.slug?.message ?? "Changing a published slug creates a redirect from the old URL"} />
      <TextField label="Summary" multiline minRows={2} {...field("summary")} />
      <TextField label="Body" multiline minRows={10} {...field("body")} helperText={errors.body?.message ?? "Plain text; blank line starts a new paragraph"} />
      <TextField label="Hero image URL" {...field("heroImageUrl")} />
      <TextField label="Hero image alt text" {...field("heroImageAlt")} />
      <Controller name="authorId" control={control} render={({ field: f }) => (
        <TextField select label="Author" {...f} error={!!errors.authorId} helperText={errors.authorId?.message}>
          {(authors.data ?? []).map((a) => <MenuItem key={a.id} value={a.id}>{a.name}</MenuItem>)}
        </TextField>
      )} />
      <AddAuthor />
      <TextField label="SEO title" {...field("seoTitle")} />
      <TextField label="SEO description" multiline minRows={2} {...field("seoDescription")} />
      <Controller name="status" control={control} render={({ field: f }) => (
        <TextField select label="Status" {...f}>
          <MenuItem value="DRAFT">Draft (not public)</MenuItem>
          <MenuItem value="PUBLISHED">Published</MenuItem>
          <MenuItem value="ARCHIVED">Archived (not public)</MenuItem>
        </TextField>
      )} />
      <Stack direction="row" spacing={2}>
        <Button type="submit" variant="contained" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        <Button onClick={() => router.push("/admin/guides")}>Cancel</Button>
      </Stack>
    </Stack>
  );
}
