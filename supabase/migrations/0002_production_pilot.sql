-- ============================================================================
-- BATON — Production Pilot Hardening, Auth Bootstrap & Token-Scoped Review RPCs
-- Run AFTER 0001_baton_schema.sql in Supabase SQL Editor.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SCHEMA PARITY & PRODUCTION DEFAULTS
-- ----------------------------------------------------------------------------
alter table public.receipts
  add column if not exists payment_method text not null default 'Bank Transfer',
  add column if not exists reference text not null default '';

alter table public.agency_settings
  alter column onboarding_video_url set default '';

update public.agency_settings
set onboarding_video_url = ''
where onboarding_video_url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

insert into public.agency_settings (agency_name, onboarding_video_url)
select 'Faith & Hope', ''
where not exists (select 1 from public.agency_settings);

-- ----------------------------------------------------------------------------
-- 2. AUTH BOOTSTRAP TRIGGER (FIRST USER BECOMES APPROVED ADMIN / CEO)
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_full_name text;
  v_job_title text;
  v_initials text;
  v_words text[];
  v_status public.approval_status;
  v_roles text[];
begin
  select count(*) into v_count from public.profiles;

  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(coalesce(new.email, 'User'), '@', 1)
  );
  v_job_title := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'job_title'), ''),
    case when v_count = 0 then 'Managing Director / Admin' else 'Team Member' end
  );

  v_words := regexp_split_to_array(trim(v_full_name), '\s+');
  if array_length(v_words, 1) >= 2 then
    v_initials := upper(left(v_words[1], 1) || left(v_words[2], 1));
  else
    v_initials := upper(left(v_full_name, 2));
  end if;

  if v_count = 0 then
    v_status := 'approved';
    v_roles := array[
      'admin_ceo',
      'account_manager',
      'planner_writer',
      'head_of_creative',
      'graphic_designer',
      'animator',
      'video_editor',
      'videographer',
      'publisher',
      'finance'
    ];
  else
    v_status := 'pending';
    v_roles := array['planner_writer'];
  end if;

  insert into public.profiles (
    id,
    email,
    full_name,
    job_title,
    roles,
    approval_status,
    assigned_client_ids,
    avatar_initials
  )
  values (
    new.id,
    lower(coalesce(new.email, '')),
    v_full_name,
    v_job_title,
    v_roles,
    v_status,
    '{}',
    coalesce(nullif(v_initials, ''), 'FH')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 3. LOCK DOWN DIRECT PUBLIC ACCESS TO review_links
--    (External customers access review data strictly through token-scoped RPCs)
-- ----------------------------------------------------------------------------
drop policy if exists "Public read active review links by token" on public.review_links;
drop policy if exists "Staff read review links" on public.review_links;

create policy "Staff read review links" on public.review_links
  for select using (public.is_approved_staff());

-- ----------------------------------------------------------------------------
-- 4. STORAGE BUCKET POLICIES (REAL ARTWORK UPLOAD & CLIENT PREVIEW)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('brand-assets', 'brand-assets', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('content-deliverables', 'content-deliverables', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read BATON storage assets" on storage.objects;
create policy "Public read BATON storage assets" on storage.objects
  for select using (bucket_id in ('brand-assets', 'content-deliverables'));

drop policy if exists "Approved staff upload BATON storage assets" on storage.objects;
create policy "Approved staff upload BATON storage assets" on storage.objects
  for insert with check (
    bucket_id in ('brand-assets', 'content-deliverables')
    and public.is_approved_staff()
  );

drop policy if exists "Approved staff update BATON storage assets" on storage.objects;
create policy "Approved staff update BATON storage assets" on storage.objects
  for update using (
    bucket_id in ('brand-assets', 'content-deliverables')
    and public.is_approved_staff()
  );

drop policy if exists "Approved staff delete BATON storage assets" on storage.objects;
create policy "Approved staff delete BATON storage assets" on storage.objects
  for delete using (
    bucket_id in ('brand-assets', 'content-deliverables')
    and public.is_approved_staff()
  );

-- ----------------------------------------------------------------------------
-- 5. WORKFLOW HELPERS FOR POSTGRES RPCs
-- ----------------------------------------------------------------------------
create or replace function public.baton_format_to_role(p_format public.content_format)
returns text
language sql
immutable
as $$
  select case p_format
    when 'static' then 'graphic_designer'
    when 'carousel' then 'graphic_designer'
    when 'animation' then 'animator'
    when 'video_edit' then 'video_editor'
    when 'shoot' then 'videographer'
    else 'graphic_designer'
  end;
$$;

create or replace function public.baton_pick_assignee(p_role text)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select p.id
      from public.profiles p
      where p.approval_status = 'approved'
        and p_role = any(p.roles)
      order by p.created_at asc
      limit 1
    ),
    (
      select p.id
      from public.profiles p
      where p.approval_status = 'approved'
        and 'admin_ceo' = any(p.roles)
      order by p.created_at asc
      limit 1
    )
  );
$$;

-- ----------------------------------------------------------------------------
-- 6. EXTERNAL CLIENT REVIEW PORTAL RPCs (/review/:token)
--    Focused strictly on Monthly Plan & Post Approvals (no internal financial leaks)
-- ----------------------------------------------------------------------------
create or replace function public.public_get_review_meta(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.review_links%rowtype;
  v_client_name text;
  v_plan_title text;
begin
  select *
  into v_link
  from public.review_links
  where token = trim(coalesce(p_token, ''))
    and active = true
    and (expires_at is null or expires_at > now())
  limit 1;

  if not found then
    return jsonb_build_object('valid', false);
  end if;

  select name into v_client_name
  from public.clients
  where id = v_link.client_id;

  if v_link.plan_id is not null then
    select title into v_plan_title
    from public.content_plans
    where id = v_link.plan_id;
  end if;

  return jsonb_build_object(
    'valid', true,
    'clientName', coalesce(v_client_name, 'Client'),
    'requiresPin', (v_link.pin_code is not null and trim(v_link.pin_code) <> ''),
    'planTitle', v_plan_title
  );
end;
$$;

create or replace function public.public_get_review_payload(
  p_token text,
  p_pin text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.review_links%rowtype;
  v_client public.clients%rowtype;
  v_plan jsonb := null;
  v_pieces jsonb := '[]'::jsonb;
begin
  select *
  into v_link
  from public.review_links
  where token = trim(coalesce(p_token, ''))
    and active = true
    and (expires_at is null or expires_at > now())
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;

  if v_link.pin_code is not null and trim(v_link.pin_code) <> '' then
    if trim(coalesce(p_pin, '')) <> trim(v_link.pin_code) then
      return jsonb_build_object('ok', false, 'error', 'invalid_pin');
    end if;
  end if;

  select * into v_client
  from public.clients
  where id = v_link.client_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;

  if v_link.plan_id is not null then
    select jsonb_build_object(
      'id', cp.id,
      'clientId', cp.client_id,
      'title', cp.title,
      'monthKey', cp.month_key,
      'stage', cp.stage,
      'briefNotes', cp.brief_notes,
      'strategySummary', cp.strategy_summary,
      'promotionNotes', cp.promotion_notes,
      'greenlitAt', cp.greenlit_at,
      'greenlitByName', cp.greenlit_by_name,
      'createdAt', cp.created_at,
      'updatedAt', cp.updated_at,
      'items', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', pi.id,
              'planId', pi.plan_id,
              'title', pi.title,
              'platform', pi.platform,
              'format', pi.format,
              'scheduledPostDate', to_char(pi.scheduled_post_date, 'YYYY-MM-DD'),
              'caption', pi.caption,
              'hashtags', pi.hashtags,
              'creativeBrief', pi.creative_brief,
              'boostPlanned', pi.boost_planned,
              'boostBudget', pi.boost_budget
            )
            order by pi.sort_order asc, pi.scheduled_post_date asc
          )
          from public.plan_items pi
          where pi.plan_id = cp.id
        ),
        '[]'::jsonb
      )
    )
    into v_plan
    from public.content_plans cp
    where cp.id = v_link.plan_id
      and cp.client_id = v_client.id;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'clientId', p.client_id,
        'planId', p.plan_id,
        'title', p.title,
        'platform', p.platform,
        'format', p.format,
        'stage', p.stage,
        'holderRole', p.holder_role,
        'scheduledPostDate', to_char(p.scheduled_post_date, 'YYYY-MM-DD'),
        'stageEnteredAt', p.stage_entered_at,
        'creativeBrief', p.creative_brief,
        'caption', p.caption,
        'hashtags', p.hashtags,
        'boostPlanned', p.boost_planned,
        'boostBudget', p.boost_budget,
        'revisionCount', p.revision_count,
        'createdAt', p.created_at,
        'versions', coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', pv.id,
                'pieceId', pv.piece_id,
                'versionNumber', pv.version_number,
                'notes', pv.notes,
                'uploadedById', coalesce(pv.uploaded_by_id::text, ''),
                'uploadedByName', pv.uploaded_by_name,
                'files', pv.files,
                'createdAt', pv.created_at
              )
              order by pv.version_number desc
            )
            from public.piece_versions pv
            where pv.piece_id = p.id
          ),
          '[]'::jsonb
        )
      )
      order by p.scheduled_post_date asc
    ),
    '[]'::jsonb
  )
  into v_pieces
  from public.content_pieces p
  where p.client_id = v_client.id
    and p.stage = 'client_approval';

  return jsonb_build_object(
    'ok', true,
    'client', jsonb_build_object(
      'id', v_client.id,
      'name', v_client.name,
      'primaryContactName', v_client.primary_contact_name
    ),
    'plan', v_plan,
    'pieces', v_pieces
  );
end;
$$;

create or replace function public.public_submit_review_action(
  p_token text,
  p_pin text,
  p_action text,
  p_target_id uuid,
  p_reviewer_name text,
  p_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_link public.review_links%rowtype;
  v_client public.clients%rowtype;
  v_settings public.agency_settings%rowtype;
  v_plan public.content_plans%rowtype;
  v_piece public.content_pieces%rowtype;
  v_latest_ver public.piece_versions%rowtype;
  v_actor text;
  v_item record;
  v_spawn_count integer := 0;
  v_assignee uuid;
  v_role text;
  v_line_items jsonb := '[]'::jsonb;
  v_group record;
  v_unit_price numeric;
  v_boost_total numeric := 0;
  v_item_count integer := 0;
  v_fallback_rate numeric := 15000;
  v_subtotal numeric := 0;
  v_sscl numeric := 0;
  v_vat numeric := 0;
  v_total numeric := 0;
  v_seq integer;
  v_inv_number text;
  v_issue_date date := current_date;
  v_due_date date;
  v_locked_pack jsonb;
begin
  select *
  into v_link
  from public.review_links
  where token = trim(coalesce(p_token, ''))
    and active = true
    and (expires_at is null or expires_at > now())
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;

  if v_link.pin_code is not null and trim(v_link.pin_code) <> '' then
    if trim(coalesce(p_pin, '')) <> trim(v_link.pin_code) then
      return jsonb_build_object('ok', false, 'error', 'invalid_pin');
    end if;
  end if;

  select * into v_client
  from public.clients
  where id = v_link.client_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invalid_link');
  end if;

  v_actor := coalesce(
    nullif(trim(p_reviewer_name), ''),
    nullif(trim(v_client.primary_contact_name), ''),
    'Client Reviewer'
  );

  if p_action = 'greenlight_plan' then
    select * into v_plan
    from public.content_plans
    where id = p_target_id
      and client_id = v_client.id
    for update;

    if not found then
      return jsonb_build_object('ok', false, 'error', 'plan_not_found');
    end if;

    if v_plan.stage = 'greenlit' then
      return public.public_get_review_payload(p_token, p_pin);
    end if;

    select * into v_settings
    from public.agency_settings
    order by updated_at desc
    limit 1;

    update public.content_plans
    set stage = 'greenlit',
        greenlit_at = now(),
        greenlit_by_name = v_actor,
        updated_at = now()
    where id = v_plan.id;

    -- Spawn Content Pieces from Plan Items
    for v_item in
      select *
      from public.plan_items
      where plan_id = v_plan.id
      order by sort_order asc, scheduled_post_date asc
    loop
      v_role := public.baton_format_to_role(v_item.format);
      v_assignee := coalesce(
        v_item.assigned_creative_id,
        public.baton_pick_assignee(v_role)
      );

      insert into public.content_pieces (
        client_id,
        plan_id,
        plan_item_id,
        title,
        platform,
        format,
        stage,
        holder_role,
        assignee_id,
        scheduled_post_date,
        stage_entered_at,
        creative_brief,
        caption,
        hashtags,
        boost_planned,
        boost_budget,
        revision_count
      )
      values (
        v_client.id,
        v_plan.id,
        v_item.id,
        v_item.title,
        v_item.platform,
        v_item.format,
        'produce',
        v_role,
        v_assignee,
        v_item.scheduled_post_date,
        now(),
        v_item.creative_brief,
        v_item.caption,
        v_item.hashtags,
        v_item.boost_planned,
        v_item.boost_budget,
        0
      );

      v_spawn_count := v_spawn_count + 1;
    end loop;

    -- Build Greenlight Invoice matching buildInvoiceFromPlan()
    if v_client.billing_model in ('retainer', 'hybrid') and coalesce(v_client.monthly_retainer, 0) > 0 then
      v_line_items := v_line_items || jsonb_build_array(
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'description', 'Monthly Agency Retainer (' || v_plan.title || ')',
          'category', 'retainer',
          'quantity', 1,
          'unitPrice', v_client.monthly_retainer,
          'total', v_client.monthly_retainer
        )
      );
      v_subtotal := v_subtotal + v_client.monthly_retainer;
    end if;

    if v_client.billing_model = 'itemized' then
      for v_group in
        select format, count(*) as qty
        from public.plan_items
        where plan_id = v_plan.id
        group by format
      loop
        v_unit_price := coalesce((v_client.itemized_rates ->> v_group.format::text)::numeric, 0);
        if v_unit_price > 0 then
          v_line_items := v_line_items || jsonb_build_array(
            jsonb_build_object(
              'id', gen_random_uuid()::text,
              'description', upper(replace(v_group.format::text, '_', ' ')) || ' Deliverables (' || v_plan.month_key || ')',
              'category', 'deliverable',
              'quantity', v_group.qty,
              'unitPrice', v_unit_price,
              'total', v_group.qty * v_unit_price
            )
          );
          v_subtotal := v_subtotal + (v_group.qty * v_unit_price);
        end if;
      end loop;
    end if;

    select
      coalesce(sum(case when boost_planned then coalesce(boost_budget, 0) else 0 end), 0),
      count(*)
    into v_boost_total, v_item_count
    from public.plan_items
    where plan_id = v_plan.id;

    if v_boost_total > 0 then
      v_line_items := v_line_items || jsonb_build_array(
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'description', 'Planned Paid Media / Ad Boost Pool (' || v_plan.month_key || ')',
          'category', 'boost',
          'quantity', 1,
          'unitPrice', v_boost_total,
          'total', v_boost_total
        )
      );
      v_subtotal := v_subtotal + v_boost_total;
    end if;

    if jsonb_array_length(v_line_items) = 0 then
      v_fallback_rate := coalesce((v_client.itemized_rates ->> 'static')::numeric, 15000);
      v_item_count := greatest(1, v_item_count);
      v_line_items := jsonb_build_array(
        jsonb_build_object(
          'id', gen_random_uuid()::text,
          'description', 'Content Production Deliverables (' || v_plan.title || ')',
          'category', 'deliverable',
          'quantity', v_item_count,
          'unitPrice', v_fallback_rate,
          'total', v_item_count * v_fallback_rate
        )
      );
      v_subtotal := v_item_count * v_fallback_rate;
    end if;

    if v_client.apply_sscl then
      v_sscl := round((v_subtotal * coalesce(v_settings.default_sscl_percent, 2.5)) / 100.0);
    end if;
    if v_client.apply_vat then
      v_vat := round(((v_subtotal + v_sscl) * coalesce(v_settings.default_vat_percent, 18.0)) / 100.0);
    end if;
    v_total := v_subtotal + v_sscl + v_vat;

    select 1041 + count(*) into v_seq from public.invoices;
    loop
      v_inv_number := 'INV-' || to_char(v_issue_date, 'YYYY') || '-' || v_seq::text;
      exit when not exists (select 1 from public.invoices where invoice_number = v_inv_number);
      v_seq := v_seq + 1;
    end loop;

    v_due_date := v_issue_date + coalesce(v_client.payment_terms_days, 14);

    insert into public.invoices (
      invoice_number,
      client_id,
      plan_id,
      currency,
      issue_date,
      due_date,
      subtotal,
      sscl_amount,
      vat_amount,
      total_amount,
      amount_paid,
      status,
      line_items,
      notes,
      issued_trigger
    )
    values (
      v_inv_number,
      v_client.id,
      v_plan.id,
      v_client.currency,
      v_issue_date,
      v_due_date,
      v_subtotal,
      v_sscl,
      v_vat,
      v_total,
      0,
      'issued',
      v_line_items,
      'Automatically issued upon Client Greenlight of "' || v_plan.title || '".',
      'Greenlight · ' || v_plan.month_key
    );

    insert into public.handoff_logs (
      client_id,
      plan_id,
      action,
      from_stage,
      to_stage,
      from_role,
      to_role,
      actor_id,
      actor_name,
      actor_role,
      note
    )
    values (
      v_client.id,
      v_plan.id,
      'Plan Greenlit — Pipeline Spawned & Invoice Issued',
      v_plan.stage::text,
      'greenlit',
      'client',
      'publisher',
      null,
      v_actor,
      'client',
      'Greenlit "' || v_plan.title || '" via external client review link. Spawned ' ||
        v_spawn_count::text || ' production piece(s) and auto-issued ' || v_inv_number || '.'
    );

  elsif p_action = 'request_plan_edits' then
    select * into v_plan
    from public.content_plans
    where id = p_target_id
      and client_id = v_client.id
    for update;

    if not found then
      return jsonb_build_object('ok', false, 'error', 'plan_not_found');
    end if;

    if v_plan.stage = 'greenlit' then
      return jsonb_build_object('ok', false, 'error', 'already_greenlit');
    end if;

    update public.content_plans
    set stage = 'titles_captions',
        updated_at = now()
    where id = v_plan.id;

    insert into public.handoff_logs (
      client_id,
      plan_id,
      action,
      from_stage,
      to_stage,
      from_role,
      to_role,
      actor_id,
      actor_name,
      actor_role,
      note
    )
    values (
      v_client.id,
      v_plan.id,
      'Client Requested Plan Revisions',
      v_plan.stage::text,
      'titles_captions',
      'client',
      'planner_writer',
      null,
      v_actor,
      'client',
      coalesce(nullif(trim(p_note), ''), 'Requested adjustments to monthly plan before Greenlight.')
    );

  elsif p_action = 'approve_piece' then
    select * into v_piece
    from public.content_pieces
    where id = p_target_id
      and client_id = v_client.id
    for update;

    if not found then
      return jsonb_build_object('ok', false, 'error', 'piece_not_found');
    end if;

    if v_piece.stage <> 'client_approval' then
      return public.public_get_review_payload(p_token, p_pin);
    end if;

    select * into v_latest_ver
    from public.piece_versions
    where piece_id = v_piece.id
    order by version_number desc
    limit 1;

    if found then
      v_locked_pack := jsonb_build_object(
        'versionNumber', v_latest_ver.version_number,
        'files', v_latest_ver.files,
        'caption', v_piece.caption,
        'hashtags', v_piece.hashtags,
        'lockedAt', now(),
        'approvedByName', v_actor
      );
    else
      v_locked_pack := jsonb_build_object(
        'versionNumber', 1,
        'files', '[]'::jsonb,
        'caption', v_piece.caption,
        'hashtags', v_piece.hashtags,
        'lockedAt', now(),
        'approvedByName', v_actor
      );
    end if;

    v_assignee := public.baton_pick_assignee('publisher');

    update public.content_pieces
    set stage = 'posting',
        holder_role = 'publisher',
        assignee_id = v_assignee,
        stage_entered_at = now(),
        locked_posting_pack = v_locked_pack
    where id = v_piece.id;

    insert into public.handoff_logs (
      client_id,
      piece_id,
      action,
      from_stage,
      to_stage,
      from_role,
      to_role,
      actor_id,
      actor_name,
      actor_role,
      note
    )
    values (
      v_client.id,
      v_piece.id,
      'Client Approved — Posting Pack v' || coalesce(v_latest_ver.version_number, 1)::text || ' Locked',
      'client_approval',
      'posting',
      'client',
      'publisher',
      null,
      v_actor,
      'client',
      coalesce(nullif(trim(p_note), ''), 'Approved via shared client review link.')
    );

  elsif p_action = 'request_piece_revision' then
    select * into v_piece
    from public.content_pieces
    where id = p_target_id
      and client_id = v_client.id
    for update;

    if not found then
      return jsonb_build_object('ok', false, 'error', 'piece_not_found');
    end if;

    if v_piece.stage <> 'client_approval' then
      return public.public_get_review_payload(p_token, p_pin);
    end if;

    v_role := public.baton_format_to_role(v_piece.format);
    v_assignee := public.baton_pick_assignee(v_role);

    update public.content_pieces
    set stage = 'produce',
        holder_role = v_role,
        assignee_id = v_assignee,
        stage_entered_at = now(),
        revision_count = revision_count + 1,
        locked_posting_pack = null
    where id = v_piece.id;

    insert into public.handoff_logs (
      client_id,
      piece_id,
      action,
      from_stage,
      to_stage,
      from_role,
      to_role,
      actor_id,
      actor_name,
      actor_role,
      note
    )
    values (
      v_client.id,
      v_piece.id,
      'Revision Requested (Client approval)',
      'client_approval',
      'produce',
      'client',
      v_role,
      null,
      v_actor,
      'client',
      coalesce(nullif(trim(p_note), ''), 'Revision requested via shareable review link.')
    );

  else
    return jsonb_build_object('ok', false, 'error', 'unknown_action');
  end if;

  return public.public_get_review_payload(p_token, p_pin);
end;
$$;

grant execute on function public.public_get_review_meta(text) to anon, authenticated;
grant execute on function public.public_get_review_payload(text, text) to anon, authenticated;
grant execute on function public.public_submit_review_action(text, text, text, uuid, text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. HARDEN STAFF/CLIENT RLS HELPERS & EXPLICIT WITH CHECK POLICIES
-- ----------------------------------------------------------------------------
create or replace function public.is_approved_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.approval_status = 'approved'
      and coalesce(p.roles <> array['client']::text[], false)
  );
$$;

create or replace function public.can_access_client(target_client_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.approval_status = 'approved'
      and (
        coalesce(p.roles <> array['client']::text[], false)
        or target_client_id = any(p.assigned_client_ids)
      )
  );
$$;

drop policy if exists "Admins manage agency settings" on public.agency_settings;
create policy "Admins manage agency settings" on public.agency_settings
  for all
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.approval_status = 'approved'
        and 'admin_ceo' = any(p.roles)
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.approval_status = 'approved'
        and 'admin_ceo' = any(p.roles)
    )
  );

drop policy if exists "Staff write clients" on public.clients;
create policy "Staff write clients" on public.clients
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "Staff write client files" on public.client_files;
create policy "Staff write client files" on public.client_files
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "Staff or client greenlight update plans" on public.content_plans;
create policy "Staff or client greenlight update plans" on public.content_plans
  for all
  using (public.can_access_client(client_id))
  with check (public.can_access_client(client_id));

drop policy if exists "Staff write plan items" on public.plan_items;
create policy "Staff write plan items" on public.plan_items
  for all
  using (
    exists (
      select 1 from public.content_plans cp
      where cp.id = plan_id and public.is_approved_staff()
    )
  )
  with check (
    exists (
      select 1 from public.content_plans cp
      where cp.id = plan_id and public.is_approved_staff()
    )
  );

drop policy if exists "Scoped update pieces" on public.content_pieces;
create policy "Scoped update pieces" on public.content_pieces
  for all
  using (public.can_access_client(client_id))
  with check (public.can_access_client(client_id));

drop policy if exists "Staff write versions" on public.piece_versions;
create policy "Staff write versions" on public.piece_versions
  for all
  using (
    exists (
      select 1 from public.content_pieces p
      where p.id = piece_id and public.is_approved_staff()
    )
  )
  with check (
    exists (
      select 1 from public.content_pieces p
      where p.id = piece_id and public.is_approved_staff()
    )
  );

drop policy if exists "Staff write invoices" on public.invoices;
create policy "Staff write invoices" on public.invoices
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "Staff write payments" on public.payments;
create policy "Staff write payments" on public.payments
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "Staff write receipts" on public.receipts;
create policy "Staff write receipts" on public.receipts
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "Staff write reports" on public.campaign_reports;
create policy "Staff write reports" on public.campaign_reports
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "Staff read/write reminders" on public.reminders_log;
create policy "Staff read/write reminders" on public.reminders_log
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());

drop policy if exists "Staff write review links" on public.review_links;
create policy "Staff write review links" on public.review_links
  for all
  using (public.is_approved_staff())
  with check (public.is_approved_staff());
