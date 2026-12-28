CREATE OR REPLACE FUNCTION acquire_authority_cas(
    p_transition_id VARCHAR(120),
    p_scope_id VARCHAR(120),
    p_expected_epoch BIGINT,
    p_requested_epoch BIGINT,
    p_expected_holder VARCHAR(64),
    p_candidate_holder VARCHAR(64),
    p_candidate_runtime VARCHAR(255),
    p_candidate_key_fp VARCHAR(255),
    p_nonce VARCHAR(120)
) RETURNS JSONB AS $$
DECLARE
    v_scope RECORD;
    v_trans_rows INTEGER;
    v_scope_rows INTEGER;
BEGIN
    -- 1. Lock the scope row explicitly for update (prevents concurrent race conditions)
    SELECT * INTO v_scope
    FROM veklom_authority_scope_v2
    WHERE scope_id = p_scope_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'SCOPE_NOT_FOUND');
    END IF;

    -- Verify current scope state
    IF v_scope.current_epoch != p_expected_epoch OR v_scope.current_holder != p_expected_holder THEN
        RETURN jsonb_build_object(
            'success', false, 
            'error', 'SCOPE_PRECONDITION_FAILED',
            'current_epoch', v_scope.current_epoch,
            'current_holder', v_scope.current_holder
        );
    END IF;

    -- Verify monotonic increment
    IF p_requested_epoch != p_expected_epoch + 1 THEN
        RETURN jsonb_build_object('success', false, 'error', 'NON_MONOTONIC_EPOCH_INCREMENT');
    END IF;

    -- 2. Lock and update transition record
    UPDATE veklom_authority_transitions_v2
    SET state = 'ACQUIRED',
        acquired_at = CURRENT_TIMESTAMP
    WHERE transition_id = p_transition_id
      AND scope_id = p_scope_id
      AND from_epoch = p_expected_epoch
      AND to_epoch = p_requested_epoch
      AND from_holder = p_expected_holder
      AND candidate_holder = p_candidate_holder
      AND nonce = p_nonce
      AND state = 'RELINQUISHING';

    GET DIAGNOSTICS v_trans_rows = ROW_COUNT;
    IF v_trans_rows != 1 THEN
        RAISE EXCEPTION 'TRANSITION_CAS_FAILED: Expected 1 row updated, got %', v_trans_rows;
    END IF;

    -- 3. Update authority scope
    UPDATE veklom_authority_scope_v2
    SET current_holder = p_candidate_holder,
        current_epoch = p_requested_epoch,
        highest_accepted_epoch = p_requested_epoch,
        runtime_binding_digest = p_candidate_runtime,
        host_public_key_fingerprint = p_candidate_key_fp,
        active_transition_id = p_transition_id,
        updated_at = CURRENT_TIMESTAMP
    WHERE scope_id = p_scope_id
      AND current_epoch = p_expected_epoch
      AND current_holder = p_expected_holder;

    GET DIAGNOSTICS v_scope_rows = ROW_COUNT;
    IF v_scope_rows != 1 THEN
        RAISE EXCEPTION 'SCOPE_CAS_FAILED: Expected 1 row updated, got %', v_scope_rows;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'scope_id', p_scope_id,
        'new_epoch', p_requested_epoch,
        'new_holder', p_candidate_holder,
        'transition_id', p_transition_id
    );
EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$ LANGUAGE plpgsql;
