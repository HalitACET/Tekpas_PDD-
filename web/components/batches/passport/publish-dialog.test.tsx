import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import type { BatchResponse } from "@/lib/api/batches";
import type { PassportVersion } from "@/lib/api/passports";
import tr from "@/messages/tr.json";
import { renderWithIntl } from "@/test/render";

const idle = { data: undefined, isPending: false, isError: false };
const published = { version: 1, digitalLink: "https://kozapass.vercel.app/01/02012345000018/10/KP-2026-0915-A" } as PassportVersion;

vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("./qr-card", () => ({ QrCard: () => null }));
vi.mock("@/lib/api/issues", () => ({ useBatchIssues: () => idle }));
vi.mock("@/lib/api/translations", () => ({ usePassportTranslations: () => idle }));
vi.mock("@/lib/api/passports", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/passports")>()),
  usePassportPreview: () => idle,
  usePublishPassport: () => ({
    ...idle,
    error: null,
    mutate: (_: undefined, { onSuccess }: { onSuccess: (v: PassportVersion) => void }) => onSuccess(published),
  }),
}));

import { PublishDialog } from "./publish-dialog";

const draft = {
  id: "b2",
  batchNo: "KP-2026-0915-A",
  product: { id: "p1", name: "Organik Pamuk Polo", gtin: "02012345000018" },
  chain: { totalSteps: 5, approvedSteps: 5, stepStatuses: [] },
} as unknown as BatchResponse;

describe("PublishDialog success view", () => {
  it("names no older version on a first publish, after the batch is refetched with its passport", async () => {
    const { rerender } = renderWithIntl(<PublishDialog batch={draft} score={undefined} open onClose={() => {}} />);

    await userEvent.click(screen.getByRole("button", { name: "Yayınla" }));
    // The batch query is refetched after publishing: its passport is now the version just published.
    const refetched = { ...draft, passport: { version: 1, withdrawn: false } } as BatchResponse;
    rerender(
      <NextIntlClientProvider locale="tr" messages={tr} timeZone="Europe/Istanbul">
        <PublishDialog batch={refetched} score={undefined} open onClose={() => {}} />
      </NextIntlClientProvider>,
    );

    expect(screen.getByText("Sürüm 1 yayında")).toBeInTheDocument();
    expect(screen.queryByText(/Eski sürüm/)).not.toBeInTheDocument();
  });
});
