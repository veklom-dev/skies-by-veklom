CREATE OR REPLACE FUNCTION commit_consequence_idempotent(
    p_effect_id VARCHAR(120),
    p_request_id VARCHAR(120),
    p_scope_id VARCHAR(120),
    p_epoch BIGINT,
    p_holder VARCHAR(64),
    p_receipt_id VARCHAR(120),
    p_payload JSONB
) RETURNS JSONB AS $$
DECLARE
    v_existing RECORD;
    v_highwater RECORD;
    v_audit_id VARCHAR(36);
BEGIN
    -- 1. Check idempotency first: if request_id already processed, return prior outcome
    SELECT * INTO v_existing
    FROM veklom_sink_ledger_v2
    WHERE request_id = p_request_id;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'idempotent_replay', true,
            'effect_id', v_existing.effect_id,
            'decision', v_existing.decision,
            'epoch', v_existing.epoch,
            'holder', v_existing.holder,
            'message', 'IDEMPOTENT_RETRY_PRIOR_EFFECT_RETURNED'
        );
    END IF;

    -- 2. Lock and check sink-level high-water mark
    SELECT * INTO v_highwater
    FROM veklom_sink_highwater
    WHERE scope_id = p_scope_id
    FOR UPDATE;

    IF FOUND THEN
        -- Strictly increasing fencing token invariant
        IF p_epoch <= v_highwater.highest_accepted_epoch THEN
            RETURN jsonb_build_object(
                'success', false,
                'decision', 'FENCE_DENY',
                'reason', format('STALE_FENCING_TOKEN: Request epoch %s <= highest accepted epoch %s', p_epoch, v_highwater.highest_accepted_epoch),
                'effect_performed', false
            );
        END IF;

        -- Update highwater mark
        UPDATE veklom_sink_highwater
        SET highest_accepted_epoch = p_epoch,
            last_effect_id = p_effect_id,
            updated_at = CURRENT_TIMESTAMP
        WHERE scope_id = p_scope_id;
    ELSE
        INSERT INTO veklom_sink_highwater (scope_id, highest_accepted_epoch, last_effect_id)
        VALUES (p_scope_id, p_epoch, p_effect_id);
    END IF;

    -- 3. Atomically commit consequence effect
    INSERT INTO veklom_sink_ledger_v2 
    (effect_id, request_id, scope_id, epoch, holder, receipt_id, decision, effect_payload)
    VALUES (p_effect_id, p_request_id, p_scope_id, p_epoch, p_holder, p_receipt_id, 'ALLOW', p_payload);

    -- 4. Record to production audit_logs with standard 32-char MD5 hex ID
    v_audit_id := md5('audit-' || p_effect_id);
    INSERT INTO audit_logs (id, user_id, action, resource_type, resource_id, details, created_at)
    VALUES (v_audit_id, p_holder, 'PROTECTED_CONSEQUENCE_COMMITTED', 'CAPABILITY', p_scope_id, p_payload, CURRENT_TIMESTAMP);

    RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', false,
        'effect_id', p_effect_id,
        'decision', 'ALLOW',
        'epoch', p_epoch,
        'holder', p_holder,
        'effect_performed', true
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql;
