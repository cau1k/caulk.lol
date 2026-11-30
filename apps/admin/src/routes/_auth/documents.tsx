import { env } from "@caulk.lol/env/web";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { DownloadIcon } from "lucide-react";

import { useTRPC } from "@/utils/trpc";

export const Route = createFileRoute("/_auth/documents")({ component: Documents });

function Documents() {
  const trpc = useTRPC();
  const documents = useQuery({ ...trpc.documents.queryOptions(), gcTime: 0, staleTime: 0 });

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-medium tracking-tight">Documents</h1>
      {documents.isPending && <p>Loading documents…</p>}
      {documents.isError && <p role="alert">Couldn’t load your documents.</p>}
      {documents.data?.length === 0 && <p>No documents yet.</p>}
      <ul className="divide-y">
        {documents.data?.map(({ id, name }) => (
          <li key={id}>
            <a
              className="flex items-center justify-between gap-4 py-3 text-sm hover:underline"
              href={`${env.VITE_SERVER_URL}/api/documents/${id}`}
              referrerPolicy="no-referrer"
            >
              {name}
              <DownloadIcon className="size-4 shrink-0" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
