-- Non-US founder package: the EIN line's package price (owner without a US SSN or ITIN).
-- Formation ($99) + first year of registered agent ($119) + this line ($81) = $299 plus the
-- state's formation fee. Its own price variant, so no other checkout ever charges it.
-- Only where the EIN filing type is seeded (it is in production). Inserted unapproved: live checkout refuses it until the price is approved in /admin/pricing.
insert into public.service_prices (filing_type_code, state_code, entity_type, service_fee_cents, approved, active, price_variant, notes)
select 'ein_assistance', null, 'llc', 8100, false, true, 'founder_package',
       'EIN for an owner without a US SSN or ITIN, inside the non-US founder package (WY, NM, MT LLCs). Package total $299 + state fee.'
where exists (select 1 from public.filing_types where code = 'ein_assistance')
  and not exists (
  select 1 from public.service_prices
  where filing_type_code = 'ein_assistance' and price_variant = 'founder_package' and active
);
