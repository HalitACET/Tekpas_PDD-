package com.tekpas.supplychain;

import com.tekpas.batch.BatchProgress;
import com.tekpas.batch.BatchRepository;
import com.tekpas.batch.BatchStatus;
import com.tekpas.common.audit.AuditLog;
import com.tekpas.common.error.ConflictException;
import com.tekpas.common.error.FieldViolation;
import com.tekpas.common.error.InvalidFieldsException;
import com.tekpas.common.error.NotFoundException;
import com.tekpas.request.StepEventKind;
import com.tekpas.request.StepEvents;
import com.tekpas.supplychain.dto.StepRejectRequest;
import java.time.Clock;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The manufacturer's review of submitted data (design v0.4 47a/b): approve, or reject with a reason and the
 * fields to correct. A rejected step gets a new link (46); the old one was used up by the submission.
 */
@Service
public class StepReviewService {

    /**
     * Not a field of the step's data but the Documents section of the supplier's form (design v0.5 A7): the
     * presets "Belge okunaksız" and "Sertifika süresi dolmuş" mark it. Allowed on every step type.
     */
    public static final String DOCUMENTS_FIELD = "documents";

    private final SupplyStepRepository steps;
    private final BatchRepository batches;
    private final BatchProgress progress;
    private final StepEvents events;
    private final AuditLog audit;
    private final Clock clock;

    public StepReviewService(SupplyStepRepository steps, BatchRepository batches, BatchProgress progress,
            StepEvents events, AuditLog audit, Clock clock) {
        this.steps = steps;
        this.batches = batches;
        this.progress = progress;
        this.events = events;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public UUID approve(UUID companyId, UUID userId, UUID stepId) {
        SupplyStep step = submitted(companyId, stepId);
        step.approve(userId, clock.instant());
        events.record(stepId, null, StepEventKind.APPROVED, userId, null, null);
        audit.record(companyId, userId, "STEP", stepId, "APPROVE", Map.of("stepType", step.getStepType().name()));
        progress.refresh(step.getBatchId());
        return step.getBatchId();
    }

    @Transactional
    public UUID reject(UUID companyId, UUID userId, UUID stepId, StepRejectRequest request) {
        SupplyStep step = rejectable(companyId, stepId);
        List<String> allowed = Stream.concat(StepData.fieldsOf(step.getStepType()).stream(), Stream.of(DOCUMENTS_FIELD))
                .toList();
        List<String> fields = List.copyOf(new LinkedHashSet<>(request.fields() == null ? List.of() : request.fields()));
        List<FieldViolation> unknown = fields.stream().filter(f -> !allowed.contains(f))
                .map(f -> new FieldViolation("fields", "NotApplicable", f + " is not a field of a "
                        + step.getStepType() + " step", Map.of("field", f)))
                .toList();
        if (!unknown.isEmpty()) {
            throw new InvalidFieldsException(unknown.toArray(FieldViolation[]::new));
        }
        step.reject(userId, request.reason().trim(), fields, clock.instant());
        events.record(stepId, null, StepEventKind.REJECTED, userId, null, Map.of("fields", fields));
        audit.record(companyId, userId, "STEP", stepId, "REJECT",
                Map.of("stepType", step.getStepType().name(), "fields", fields));
        progress.refresh(step.getBatchId());
        return step.getBatchId();
    }

    /**
     * Submitted data, or approved data of a batch that is not published: a check (LIF-01) can find a mismatch in
     * data already approved, and the supplier is the one to correct it. FIBER is the manufacturer's own and is
     * edited directly.
     */
    private SupplyStep rejectable(UUID companyId, UUID stepId) {
        SupplyStep step = steps.lockForUpdate(stepId, companyId)
                .orElseThrow(() -> new NotFoundException("Step not found"));
        boolean reopening = step.getStatus() == StepStatus.APPROVED && step.getStepType() != StepType.FIBER;
        if (step.getStatus() != StepStatus.SUBMITTED && !reopening) {
            throw ConflictException.state("STEP_NOT_SUBMITTED", "Only submitted or approved data can be rejected");
        }
        if (reopening && batches.findById(step.getBatchId()).map(b -> b.getStatus() == BatchStatus.PUBLISHED)
                .orElse(false)) {
            throw ConflictException.state("BATCH_PUBLISHED", "The batch is published; its chain cannot change");
        }
        return step;
    }

    private SupplyStep submitted(UUID companyId, UUID stepId) {
        SupplyStep step = steps.lockForUpdate(stepId, companyId)
                .orElseThrow(() -> new NotFoundException("Step not found"));
        if (step.getStatus() != StepStatus.SUBMITTED) {
            throw ConflictException.state("STEP_NOT_SUBMITTED", "Only submitted data can be approved or rejected");
        }
        return step;
    }
}
