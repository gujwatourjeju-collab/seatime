import { accountDelete } from './core.mjs';
Deno.serve(accountDelete({
 url:Deno.env.get('SUPABASE_URL'),
 enabled:Deno.env.get('ACCOUNT_DELETE_QA_MODE'),
 fixtureUid:Deno.env.get('ACCOUNT_DELETE_QA_FIXTURE_UID'),
 apiKey:Deno.env.get('SUPABASE_ANON_KEY'),
 serviceKey:Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
}));
