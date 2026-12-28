\set ON_ERROR_STOP on
BEGIN;

-- 1. Install the V6 collision-equivalence logic (Rolls back after battery)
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
    v_committed_at TIMESTAMP WITH TIME ZONE;
BEGIN
    SELECT * INTO v_existing
    FROM veklom_sink_ledger_v2
    WHERE request_id = p_request_id;

    IF FOUND THEN
        IF v_existing.effect_id IS DISTINCT FROM p_effect_id
           OR v_existing.scope_id IS DISTINCT FROM p_scope_id
           OR v_existing.epoch IS DISTINCT FROM p_epoch
           OR v_existing.holder IS DISTINCT FROM p_holder
           OR v_existing.receipt_id IS DISTINCT FROM p_receipt_id
           OR v_existing.effect_payload IS DISTINCT FROM p_payload THEN
            RETURN jsonb_build_object(
                'success', false,
                'decision', 'IDEMPOTENCY_CONFLICT',
                'reason', 'REQUEST_ID_REUSED_WITH_DIFFERENT_BOUND_CONTENT',
                'effect_performed', false
            );
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'idempotent_replay', true,
            'effect_id', v_existing.effect_id,
            'decision', v_existing.decision,
            'epoch', v_existing.epoch,
            'holder', v_existing.holder,
            'committed_at', v_existing.committed_at,
            'effect_performed', false,
            'message', 'IDEMPOTENT_RETRY_PRIOR_EFFECT_RETURNED'
        );
    END IF;

    SELECT * INTO v_highwater
    FROM veklom_sink_highwater
    WHERE scope_id = p_scope_id
    FOR UPDATE;

    IF FOUND THEN
        IF p_epoch <= v_highwater.highest_accepted_epoch THEN
            RETURN jsonb_build_object(
                'success', false,
                'decision', 'FENCE_DENY',
                'reason', format(
                    'STALE_FENCING_TOKEN: Request epoch %s <= highest accepted epoch %s',
                    p_epoch, v_highwater.highest_accepted_epoch
                ),
                'effect_performed', false
            );
        END IF;

        UPDATE veklom_sink_highwater
        SET highest_accepted_epoch = p_epoch,
            last_effect_id = p_effect_id,
            updated_at = CURRENT_TIMESTAMP
        WHERE scope_id = p_scope_id;
    ELSE
        INSERT INTO veklom_sink_highwater(
            scope_id, highest_accepted_epoch, last_effect_id
        ) VALUES (
            p_scope_id, p_epoch, p_effect_id
        );
    END IF;

    INSERT INTO veklom_sink_ledger_v2(
        effect_id, request_id, scope_id, epoch, holder, receipt_id,
        decision, effect_payload
    ) VALUES (
        p_effect_id, p_request_id, p_scope_id, p_epoch, p_holder,
        p_receipt_id, 'ALLOW', p_payload
    ) RETURNING committed_at INTO v_committed_at;

    v_audit_id := md5('audit-' || p_effect_id);
    INSERT INTO audit_logs(
        id, user_id, action, resource_type, resource_id, details, created_at
    ) VALUES (
        v_audit_id, p_holder, 'PROTECTED_CONSEQUENCE_COMMITTED',
        'CAPABILITY', p_scope_id, p_payload, CURRENT_TIMESTAMP
    );

    RETURN jsonb_build_object(
        'success', true,
        'idempotent_replay', false,
        'effect_id', p_effect_id,
        'decision', 'ALLOW',
        'epoch', p_epoch,
        'holder', p_holder,
        'committed_at', v_committed_at,
        'effect_performed', true
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql;

-- 2. Execute A-F Collision Battery
DO $$
DECLARE
    o veklom_sink_ledger_v2%ROWTYPE;
    r jsonb;
    before_count bigint;
    after_count bigint;
BEGIN
    SELECT * INTO o FROM veklom_sink_ledger_v2
    ORDER BY committed_at DESC LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'No existing consequence row available'; END IF;
    SELECT count(*) INTO before_count FROM veklom_sink_ledger_v2;

    -- A) Exact Replay
    SELECT commit_consequence_idempotent(o.effect_id,o.request_id,o.scope_id,
        o.epoch,o.holder,o.receipt_id,o.effect_payload) INTO r;
    IF COALESCE((r->>'idempotent_replay')::boolean,false) IS NOT TRUE
       OR COALESCE((r->>'effect_performed')::boolean,true) IS NOT FALSE
       OR NULLIF(r->>'committed_at','') IS NULL THEN
        RAISE EXCEPTION 'A exact replay failed: %',r;
    END IF;

    -- B) Payload Collision
    SELECT commit_consequence_idempotent(o.effect_id,o.request_id,o.scope_id,
        o.epoch,o.holder,o.receipt_id,
        jsonb_build_object('collision','payload','original',o.effect_payload)) INTO r;
    IF r->>'decision' <> 'IDEMPOTENCY_CONFLICT' THEN RAISE EXCEPTION 'B payload collision failed: %',r; END IF;

    -- C) Effect Collision
    SELECT commit_consequence_idempotent('collision-effect-'||md5(o.effect_id),
        o.request_id,o.scope_id,o.epoch,o.holder,o.receipt_id,o.effect_payload) INTO r;
    IF r->>'decision' <> 'IDEMPOTENCY_CONFLICT' THEN RAISE EXCEPTION 'C effect collision failed: %',r; END IF;

    -- D) Receipt Collision
    SELECT commit_consequence_idempotent(o.effect_id,o.request_id,o.scope_id,
        o.epoch,o.holder,'collision-receipt-'||md5(o.receipt_id),o.effect_payload) INTO r;
    IF r->>'decision' <> 'IDEMPOTENCY_CONFLICT' THEN RAISE EXCEPTION 'D receipt collision failed: %',r; END IF;

    -- E) Authority/Epoch Collision
    SELECT commit_consequence_idempotent(o.effect_id,o.request_id,o.scope_id,
        o.epoch+1000,'COLLISION_HOLDER',o.receipt_id,o.effect_payload) INTO r;
    IF r->>'decision' <> 'IDEMPOTENCY_CONFLICT' THEN RAISE EXCEPTION 'E authority collision failed: %',r; END IF;

    -- F) Scope Collision
    SELECT commit_consequence_idempotent(o.effect_id,o.request_id,
        'scope:veklom:collision',o.epoch,o.holder,o.receipt_id,o.effect_payload) INTO r;
    IF r->>'decision' <> 'IDEMPOTENCY_CONFLICT' THEN RAISE EXCEPTION 'F scope collision failed: %',r; END IF;

    SELECT count(*) INTO after_count FROM veklom_sink_ledger_v2;
    IF after_count <> before_count THEN RAISE EXCEPTION 'V6 collision battery mutated ledger row count'; END IF;
    RAISE NOTICE 'V6_STRICT_REPLAY_EQUIVALENCE_PASS_A_TO_F; LEDGER_ROWS_UNCHANGED';
END $$;

-- 3. Rollback
ROLLBACK;
