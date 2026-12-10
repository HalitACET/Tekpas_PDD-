import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { ChainStep } from "@/lib/api/batches";
import { renderWithIntl } from "@/test/render";

vi.mock("@/components/documents/documents-section", () => ({ DocumentsSection: () => null }));
vi.mock("./request-dialog", () => ({ RequestDialog: () => null }));
vi.mock("@/lib/api/batches", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/batches")>()),
  useApproveStep: () => ({ mutate: vi.fn(), isPending: false }),
  useRejectStep: () => ({ mutate: vi.fn(), isPending: false }),
  useSaveOrigin: () => ({ mutate: vi.fn(), isPending: false }),
}));

import { StepPanel } from "./step-panel";

// jsdom has no layout: the correction form brings itself into view.
Element.prototype.scrollIntoView = vi.fn();

const fabric = (status: ChainStep["status"]): ChainStep => ({
  id: "s3",
  stepType: "FABRIC",
  status,
  sortOrder: 3,
  inputStepIds: [],
  documentCount: 0,
  unreviewedDocumentCount: 0,
  updatedAt: "2026-10-20T10:00:00Z",
  submittedAt: "2026-10-19T10:00:00Z",
  approvedAt: status === "APPROVED" ? "2026-10-20T10:00:00Z" : null,
  supplier: { id: "sup", name: "Demirtaş Örme Kumaş A.Ş.", city: "Bursa" } as ChainStep["supplier"],
  data: {} as ChainStep["data"],
});

function renderPanel(step: ChainStep, { published = false, requestOnOpen = false } = {}) {
  renderWithIntl(
    <Sheet open>
      <SheetContent closeLabel="Kapat">
        <StepPanel
          batch={{ id: "b1", batchNo: "KP-2026-0929-A", productName: "Organik Pamuk Polo", published }}
          step={step}
          reviewer
          canWrite
          requestOnOpen={requestOnOpen}
        />
      </SheetContent>
    </Sheet>,
  );
}

describe("StepPanel correction request", () => {
  it("sends approved data back while the batch is not published", () => {
    renderPanel(fabric("APPROVED"));

    expect(screen.getByRole("button", { name: "Düzeltme iste" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Adımı onayla" })).toBeDisabled();
  });

  it("keeps approved data of a published batch as it is", () => {
    renderPanel(fabric("APPROVED"), { published: true });

    expect(screen.getByRole("button", { name: "Düzeltme iste" })).toBeDisabled();
  });

  it("opens the correction form at once from an alert's link", () => {
    renderPanel(fabric("APPROVED"), { requestOnOpen: true });

    expect(screen.getByRole("heading", { name: "Düzeltme iste" })).toBeInTheDocument();
  });

  it("asks nothing of a step without data", () => {
    renderPanel(fabric("PENDING"));

    expect(screen.getByRole("button", { name: "Düzeltme iste" })).toBeDisabled();
  });
});
